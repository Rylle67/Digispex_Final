// Rig Rating Logic

/**
 * Unified Component Scorer
 * Returns a 0-100 score for any product based on hardware metrics.
 * Used by both Benchmark and Rig Rating for consistency.
 */
function scoreComponent(p) {
  if (!p) return 0;
  const m = resolveHardwareMetrics(p);
  if (!m) return 0;

  switch (p.cat) {
    case 'CPU':
      // CPU Score: Weighted average of Single-core (45%) and Multi-core (55%) performance
      return m.single * 0.45 + m.multi * 0.55;
    case 'GPU':
      // GPU Score: Weighted average of Gaming performance (80%) and Ray Tracing (20%)
      return m.gaming * 0.8 + (m.rt || 0) * 0.2;
    default:
      // Other components: Use speed or raw score
      return m.speed || m.score || 0;
  }
}

/** 
 * Extracts wattage from PSU product.
 */
function tryParseWattage(p) {
  if (!p) return 0;
  if (p.wattage && !isNaN(p.wattage)) return parseInt(p.wattage);

  const lookIn = (p.name + ' ' + (p.specs || '')).toLowerCase();
  const match = lookIn.match(/(\d{3,4})\s*(w|watt|watts)\b/);
  if (match && match[1]) return parseInt(match[1]);

  if (p.cat === 'PSU' && p.specs) {
    const specMatch = p.specs.match(/(\d{3,4})/);
    if (specMatch && specMatch[1]) return parseInt(specMatch[1]);
  }

  return 0;
}

function calcRigRating(build) {
  const cpu = build.CPU ? getProduct(build.CPU) : null;
  const gpu = build.GPU ? getProduct(build.GPU) : null;
  const ram = build.RAM ? getProduct(build.RAM) : null;
  const stor = build.Storage ? getProduct(build.Storage) : null;
  const mb = build.Motherboard ? getProduct(build.Motherboard) : null;
  const psu = build.PSU ? getProduct(build.PSU) : null;
  const cooler = build.Cooling ? getProduct(build.Cooling) : null;

  // 1. Base Component Scores (Deterministic)
  const cpuScore = scoreComponent(cpu);
  const gpuScore = scoreComponent(gpu);
  const ramScore = scoreComponent(ram);
  const storScore = scoreComponent(stor);

  const cpuHasIgpu = cpu && (typeof hasIntegratedGraphics === 'function' ? hasIntegratedGraphics(cpu) : false);
  let effectiveGpuScore = gpuScore;
  if (!gpu && cpuHasIgpu) {
    // iGPU score estimation based on CPU performance
    effectiveGpuScore = Math.max(18, Math.min(45, Math.round(cpuScore * 0.40)));
  }

  // 2. Final System Score (Weighted)
  let finalScore = (effectiveGpuScore * 0.45) + (cpuScore * 0.35) + (ramScore * 0.10) + (storScore * 0.10);

  // 3. Synergy Bonuses
  // Platform Match (+3): Same-gen CPU + MB platform
  if (cpu && mb && cpu.platform === mb.platform) finalScore += 3;
  // RAM Spec Match (+2): Check if RAM speed matches CPU recommended
  if (ram && cpu && ram.speed && cpu.ram_spec && parseInt(ram.speed) <= parseInt(cpu.ram_spec)) finalScore += 2;
  // NVMe Bonus (+2)
  if (stor && (stor.name + (stor.specs || '')).toLowerCase().includes('nvme')) finalScore += 2;

  // 4. System Balance (Bottleneck)
  const gap = cpuScore - (gpu ? gpuScore : effectiveGpuScore);
  let bottleneck = 'Balanced';
  if (!gpu && cpuHasIgpu) {
    bottleneck = 'Integrated Graphics (APU)';
  } else if (gpuScore > 0 && cpuScore > 0) {
    if (gap < -25) {
      bottleneck = 'CPU Bottleneck';
      finalScore -= (Math.abs(gap) - 25) * 0.55; 
    } else if (gap > 35) {
      bottleneck = 'GPU Bottleneck';
      finalScore -= (gap - 35) * 0.25; 
    }
  }

  // 5. Sustained Load & Thermal Throttling
  // High TDP (>125W) with no/stock cooler penalty
  const cpuTdp = cpu?.tdp || cpu?.wattage || 0;
  if (cpuTdp > 125 && (!cooler || cooler.name.toLowerCase().includes('stock'))) {
    finalScore -= 10; // Thermal Throttling Penalty
  } else if (cpuScore >= 80 && !cooler) {
    finalScore -= 8;
  }

  // PSU Efficiency Check
  if (typeof calculateTotalDraw === 'function') {
    const { total: draw } = calculateTotalDraw(build);
    const psuCap = tryParseWattage(psu);
    if (psuCap > 0 && draw > psuCap * 0.9) finalScore -= 12;
  }

  finalScore = Math.max(0, Math.min(100, Math.round(finalScore)));

  const report = {
    final: finalScore,
    cpu: Math.round(cpuScore),
    gpu: gpu ? Math.round(gpuScore) : (cpuHasIgpu ? Math.round(effectiveGpuScore) : 0),
    isIgpu: !gpu && cpuHasIgpu,
    ram: Math.round(ramScore),
    storage: Math.round(storScore),
    bottleneck: bottleneck,
    gamingTier: (!gpu && cpuHasIgpu) ? '720p / Light Gaming' : (gpuScore > 85 ? '4K' : gpuScore > 60 ? '1440p' : '1080p')
  };

  const isEstimate = !cpu || (!gpu && !cpuHasIgpu) || !ram || !stor || !build.Motherboard;
  return { score: finalScore, isEstimate, report };
}

function getRigLabel(score) {
  let label = 'Entry-level', color = '#22c55e';
  if (score >= 85) { label = 'Enthusiast / Flagship'; color = '#ff0044'; }
  else if (score >= 65) { label = 'High-end'; color = '#ff6b35'; }
  else if (score >= 50) { label = 'Upper Mid-range'; color = '#f59e0b'; }
  else if (score >= 35) { label = 'Mid-range'; color = '#3b82f6'; }
  
  return { label: label.toUpperCase(), color };
}

let _ratingTimer = null;

function animateRigRating(ratingObj) {
  const el = document.getElementById('rigRatingValue');
  const arc = document.getElementById('rigRatingArc');
  const badge = document.getElementById('rigRatingBadge');
  if (!el || !arc) return;

  const target = ratingObj?.score ?? 0;
  const isEstimate = ratingObj?.isEstimate ?? false;

  const { label, color } = getRigLabel(target);
  let cur = parseInt(el.textContent) || 0;

  clearInterval(_ratingTimer);
  if (cur === target) { _setRating(target, label, color, el, arc, badge, isEstimate, ratingObj.report); return; }

  const step = target > cur ? 1 : -1;
  const circ = 2 * Math.PI * 42;

  _ratingTimer = setInterval(() => {
    cur += step;
    arc.style.strokeDasharray = circ;
    arc.style.strokeDashoffset = circ * (1 - cur / 100);
    arc.style.stroke = color;
    el.textContent = cur;
    el.style.color = color;

    if ((step === 1 && cur >= target) || (step === -1 && cur <= target)) {
      clearInterval(_ratingTimer);
      _setRating(target, label, color, el, arc, badge, isEstimate, ratingObj.report);
    }
  }, 12);
}

function _setRating(score, label, color, el, arc, badge, isEstimate, report) {
  el.textContent = score;
  el.style.color = color;
  
  // Show estimation label if applicable
  badge.innerHTML = `${label} ${isEstimate ? '<div style="font-size:0.6rem;opacity:0.8;font-weight:400;margin-top:2px">(Estimated)</div>' : ''}`;
  
  badge.style.color = color;
  badge.style.borderColor = color + '44';
  badge.style.background = color + '11';

  // Update breakdown
  const bd = document.getElementById('rigBreakdown');
  if (bd && report) {
    if (document.getElementById('rbGamingTier')) {
      document.getElementById('rbGamingTier').textContent = report.gamingTier ? (report.gamingTier + ' Ready') : '1080p';
    }
    document.getElementById('rbCPU').textContent = report.cpu;
    document.getElementById('rbGPU').textContent = report.gpu + (report.isIgpu ? ' (iGPU)' : '');
    document.getElementById('rbMisc').textContent = Math.round((report.ram + report.storage) / 2);
    
    const bnk = document.getElementById('rbBottleneck');
    bnk.textContent = report.bottleneck;
    bnk.style.color = report.bottleneck === 'Balanced' ? 'var(--green)' : 'var(--yellow)';
  } else if (bd) {
    bd.style.display = 'none';
  }
}

function openSmoothnessInfoModal() {
  const modal = document.getElementById('smoothnessInfoModal');
  if (modal) modal.classList.add('open');
}

function closeSmoothnessInfoModal() {
  const modal = document.getElementById('smoothnessInfoModal');
  if (modal) modal.classList.remove('open');
}

function calculateTotalDraw(build) {
  let draw = 0;
  let hasMissingData = false;
  let componentCount = 0;

  for (const slotKey in build) {
    const pId = build[slotKey];
    if (!pId) continue;
    
    const p = getProduct(pId);
    if (!p || p.cat === 'PSU' || p.cat === 'Case') continue;

    componentCount++;
    
    // Primary wattage sources (prioritizing explicit powerDraw field)
    let pWatts = p.powerDraw || p.wattage || p.tdp || p.power || 0;
    
    // Fallback/Default wattages if missing
    if (pWatts === 0) {
      if (p.cat === 'CPU') pWatts = 65; // Safe average for non-K/non-X
      else if (p.cat === 'GPU') pWatts = 150; // Mid-range fallback
      else if (p.cat === 'RAM') pWatts = 5;
      else if (p.cat === 'Storage') pWatts = 7;
      else if (p.cat === 'Cooling') pWatts = p.specs?.toLowerCase().includes('liquid') ? 15 : 4;
      else if (p.cat === 'Motherboard') pWatts = 40;
      
      if (pWatts > 0) hasMissingData = true; // We guessed, so it's less "accurate"
    }
    
    draw += pWatts;
  }

  // Base load (Motherboard is often in builder, but fans/controllers are not)
  // If motherboard isn't selected, add a base for it + fans
  const hasMB = Object.values(build).some(id => getProduct(id)?.cat === 'Motherboard');
  const baseLoad = hasMB ? 25 : 65; // 25 for fans/misc, 65 if MB also missing
  
  if (componentCount > 0) {
    draw += baseLoad;
  }

  return { total: Math.round(draw), isEstimate: hasMissingData || componentCount < 4 };
}

// Power Meter Logic

function updatePowerMeter(build) {
  const psu = build.PSU ? getProduct(build.PSU) : null;
  const { total: draw, isEstimate } = calculateTotalDraw(build);
  
  const cap = tryParseWattage(psu);
  const rawPct = cap > 0 ? (draw / cap) * 100 : 0;
  const pct = Math.min(100, rawPct);
  
  // Safety status logic (matching benchmarking engine)
  const stLabel = rawPct > 100 ? 'Overload' : rawPct > 90 ? 'Critical' : rawPct > 75 ? 'Caution' : 'Safe';
  const color = rawPct > 100 ? '#ef4444' : rawPct > 90 ? '#ef4444' : rawPct > 75 ? '#f59e0b' : '#22c55e';

  const fill = document.getElementById('powerFill');
  if (fill) {
    fill.style.width = pct + '%';
    fill.style.background = color;
  }

  const pDraw = document.getElementById('powerDraw');
  if (pDraw) {
    pDraw.innerHTML = `${draw}W draw ${isEstimate ? '<span style="font-size:0.75rem;opacity:0.7;font-weight:400">(Estimated)</span>' : ''}`;
  }

  const pPSU = document.getElementById('powerPSU');
  if (pPSU) pPSU.textContent = cap ? cap + 'W PSU' : (psu ? 'Unidentified Capacity' : 'No PSU');

  const pPct = document.getElementById('powerPct');
  if (pPct) {
    pPct.textContent = cap ? Math.round(rawPct) + '% load' : '—';
    pPct.style.color = color;
  }

  const pStatus = document.getElementById('powerStatus');
  if (pStatus) {
    pStatus.textContent = cap ? stLabel : '';
    pStatus.style.color = color;
  }
}


// Wishlist Logic

function _getWishlistKey() {
  try {
    const u = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
    return u ? 'ds_wishlist_u_' + u.id : null;
  } catch { return null; }
}

function _loadWishlist() {
  const key = _getWishlistKey();
  if (!key) return [];
  try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
}

function _saveWishlist(list) {
  const key = _getWishlistKey();
  if (!key) return;
  try { localStorage.setItem(key, JSON.stringify(list)); } catch { }
  if (typeof SB !== 'undefined') SB.pushWishlist(list);
}

let _wishlist = _loadWishlist();

function _reloadWishlist() {
  _wishlist.length = 0;
  const fresh = _loadWishlist();
  fresh.forEach(id => _wishlist.push(id));
  if (typeof _updateWishlistBadge === 'function') _updateWishlistBadge();
}

function toggleWishlist(productId, btn) {
  if (typeof getCurrentUser === 'function' && !getCurrentUser()) {
    if (typeof openLoginModal === 'function') openLoginModal();
    showToast('Sign in to save items to your wishlist', 'error');
    return;
  }
  const i = _wishlist.indexOf(productId);
  const isAdding = i === -1;
  if (isAdding) {
    _wishlist.push(productId);
    showToast('Saved to wishlist', 'success');
  } else {
    _wishlist.splice(i, 1);
    showToast('Removed from wishlist', 'info');
  }

  // Update caller button
  if (btn) {
    btn.classList.toggle('wishlisted', isAdding);
    btn.title = isAdding ? 'Remove from wishlist' : 'Save to wishlist';
    const svg = btn.querySelector('svg');
    if (svg) svg.setAttribute('fill', isAdding ? 'currentColor' : 'none');
  }

  // Synchronize any other buttons matching this product on the screen
  document.querySelectorAll(`.wishlist-btn[data-pid="${productId}"], .pdm-wishlist-btn[data-pid="${productId}"]`).forEach(el => {
    if (el === btn) return;
    el.classList.toggle('wishlisted', isAdding);
    el.title = isAdding ? 'Remove from wishlist' : 'Save to wishlist';
    const svg = el.querySelector('svg');
    if (svg) svg.setAttribute('fill', isAdding ? 'currentColor' : 'none');
  });

  _saveWishlist(_wishlist);
  if (typeof _updateWishlistBadge === 'function') _updateWishlistBadge();
}

function isWishlisted(id) {
  if (typeof getCurrentUser === 'function' && !getCurrentUser()) return false;
  return _wishlist.includes(id);
}


// Flash Deals Logic

function getDailyDeals() {
  const stock = (function () {
    try { return JSON.parse(localStorage.getItem('ds_stock') || '{}'); }
    catch { return {}; }
  })();

  const saleConfig = (function () {
    try { return JSON.parse(localStorage.getItem('ds_sale_config') || '{}'); }
    catch { return {}; }
  })();

  const allItems = typeof _getAllProducts === 'function' ? _getAllProducts() : [];

  return allItems.map(p => {
    if (!p || !p.id) return null;

    // Check status via stock dictionary, product field, or getStockStatus
    let st = (stock[p.id] || p.stockStatus || p.stock_status || '').toLowerCase().trim();
    if (st === 'on sale' || st === 'onsale') st = 'sale';
    if (typeof getStockStatus === 'function') {
      const computed = getStockStatus(p.id);
      if (computed === 'sale') st = 'sale';
      else if (st === 'sale' && computed !== 'sale') return null; // Expired or future sale date
    } else if (st !== 'sale') {
      return null;
    }

    if (st !== 'sale') return null;

    // Fetch sale config
    let config = saleConfig[p.id];
    if (!config) {
      if (p.saleConfig) config = p.saleConfig;
      else if (p.sale_config) {
        try { config = typeof p.sale_config === 'string' ? JSON.parse(p.sale_config) : p.sale_config; } catch (e) { }
      }
    }
    config = config || {};

    // Date range check (safe YYYY-MM-DD string comparison)
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const startStr = config.startDate ? String(config.startDate).split('T')[0] : '';
    const endStr = config.endDate ? String(config.endDate).split('T')[0] : '';

    if (startStr && startStr > todayStr) {
      return null; // Hasn't started yet
    }
    if (endStr && endStr < todayStr) {
      return null; // Expired
    }

    let pct = 0.15;
    if (config.discount !== undefined && config.discount !== null && config.discount !== '') {
      const parsed = parseFloat(config.discount);
      if (!isNaN(parsed) && parsed > 0) {
        pct = parsed > 1 ? parsed / 100 : parsed;
      }
    }

    const wasPHP = p.price_php ? Math.round(p.price_php) : Math.round((p.price || 0) * 57);
    let effPrice = typeof getEffectivePrice === 'function' ? getEffectivePrice(p.id) : 0;
    if (!effPrice || effPrice >= wasPHP) {
      effPrice = Math.round(wasPHP * (1 - pct));
    }

    return {
      product: p,
      pct: pct,
      wasPricePHP: wasPHP,
      salePricePHP: effPrice,
      endDate: endStr
    };
  }).filter(Boolean);
}

function renderDeals() {
  const section = document.getElementById('flashDealsSection');
  const el = document.getElementById('dealCards');
  if (!el) return;

  const deals = getDailyDeals();

  if (!deals || !deals.length) {
    if (section) section.style.display = 'none';
    el.innerHTML = '';
    return;
  }

  if (section) {
    section.style.display = '';
    // Ensure the section is fully visible even if scroll-reveal observer has not fired
    const block = section.querySelector('.section-block');
    if (block) {
      block.classList.add('visible', 'revealed');
    }
  }

  el.innerHTML = deals.map((d, i) => {
    const isLaptop = d.product.cat === 'Laptop';
    const clickHandler = isLaptop
      ? `openLaptopDetail('${d.product.id}')`
      : `openProductModal('${d.product.id}')`;

    let isOOS = false;
    if (typeof INVENTORY !== 'undefined') {
      const q = INVENTORY.getQty(d.product.id);
      if (q !== null && q <= 0) isOOS = true;
    }

    const expiryTag = d.endDate
      ? `<span class="deal-expiry-tag" style="position:absolute; top:12px; left:12px; font-size:0.6rem; font-weight:700; background:rgba(0,0,0,0.65); color:#fbbf24; padding:2px 7px; border-radius:4px; text-transform:uppercase; letter-spacing:0.5px; z-index:2; border:1px solid rgba(251,191,36,0.3);">Ends ${new Date(d.endDate + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>`
      : '';

    return `
    <div class="deal-card${isOOS ? ' card-oos' : ''}" style="animation-delay:${i * 0.08}s; cursor:pointer;" onclick="if(event.target.closest('.btn-deal')) return; ${clickHandler}">
      <div class="deal-badge">${Math.round(d.pct * 100)}% OFF</div>
      ${expiryTag}
      <div class="deal-img-area">
        ${typeof productImg === 'function' ? productImg(d.product.id, 'card') : ''}
      </div>
      <div class="deal-cat-label">${d.product.cat || 'Component'}</div>
      <div class="deal-name" title="${(d.product.name || '').replace(/"/g, '&quot;')}">${d.product.name || 'Product'}</div>
      <div class="deal-specs">${d.product.specs || ''}</div>
      <div class="deal-prices">
        <span class="deal-was">₱${d.wasPricePHP.toLocaleString()}</span>
        <span class="deal-now">₱${d.salePricePHP.toLocaleString()}</span>
      </div>
      ${isOOS 
        ? `<button class="btn-deal" style="opacity:0.6; cursor:not-allowed;" disabled>Out of Stock</button>`
        : `<button class="btn-deal" onclick="addToCart('${d.product.id}', 1); if(window._flyToCartAnim) _flyToCartAnim(event)">Grab Deal &rarr;</button>`
      }
    </div>`;
  }).join('');
}

window.addEventListener('storage', function (e) {
  if (!e.key || e.key === 'ds_stock' || e.key === 'ds_sale_config' || e.key === 'ds_custom_products') {
    if (typeof renderDeals === 'function') renderDeals();
  }
});


// Sorting Logic

let currentSort = 'default';

function setSort(val) {
  currentSort = val;
  renderStore();
}

function applySortFilter(items) {
  if (currentSort === 'price-asc') return [...items].sort((a, b) => a.price - b.price);
  if (currentSort === 'price-desc') return [...items].sort((a, b) => b.price - a.price);
  if (currentSort === 'name') return [...items].sort((a, b) => a.name.localeCompare(b.name));
  if (currentSort === 'wishlist') return items.filter(p => _wishlist.includes(p.id));
  return items;
}
