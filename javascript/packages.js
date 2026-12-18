/* Package Customization Engine */

// PHP conversion rate 
const PHP = 57;

// Package Definitions

const PACKAGES = [];

/* Dynamically derive package categories */
const _BASE_PKG_CAT_ORDER = ['Gaming', 'Creator', 'Office', 'School', 'Workstation', 'Streaming'];
function getPkgCategories() {
  const pkgs = _getPackages();
  const catSet = new Set(pkgs.map(p => p.category).filter(Boolean));
  const ordered = _BASE_PKG_CAT_ORDER.filter(c => catSet.has(c));
  catSet.forEach(c => { if (!ordered.includes(c)) ordered.push(c); });
  return ['All', ...ordered];
}
const PKG_CATEGORIES = new Proxy([], {
  get(target, prop) {
    const cats = getPkgCategories();
    if (prop === 'length') return cats.length;
    if (typeof cats[prop] === 'function') return cats[prop].bind(cats);
    const idx = Number(prop);
    if (!isNaN(idx)) return cats[idx];
    return cats[prop];
  }
});

/* Read from localStorage */
function _getPackages() {
  try {
    const saved = JSON.parse(localStorage.getItem('ds_custom_packages') || 'null');
    if (Array.isArray(saved)) return saved;
  } catch (e) { }
  return [];
}

const _pkgCustom = {};
let currentPkgCategory = 'All';

function _getPkgSlots(pkg) {
  if (!pkg) return {};
  return Object.assign({}, pkg.slots || {}, _pkgCustom[pkg.id] || {});
}

function _getPkgColor(pkg) {
  const catColors = {
    'Gaming': '#3b82f6',
    'Creator': '#a855f7',
    'Office': '#06b6d4',
    'School': '#f59e0b',
    'Workstation': '#ef4444',
    'Streaming': '#ec4899'
  };
  return _pkgCustom[pkg.id]?._ui_color || 
         pkg.slots?._ui_color || 
         pkg.color || 
         catColors[pkg.category] || 
         '#3b82f6';
}

function _pkgRawTotal(pkg) {
  const slots = _getPkgSlots(pkg);
  return Object.entries(slots).reduce((s, [slot, id]) => {
    if (!id || typeof id !== 'string' || slot.startsWith('_') || slot.endsWith('_variantIdx')) return s;
    const p = getProduct(id);
    if (!p) return s;
    let eff = getEffectivePrice(id);
    const vIdx = slots[slot + '_variantIdx'] ?? slots.slotVariants?.[slot] ?? null;
    if (vIdx !== null && typeof getComponentVariants === 'function') {
      const vars = getComponentVariants(p);
      if (vars && vars[vIdx] && vars[vIdx].price_php) {
        eff = vars[vIdx].price_php;
      }
    }
    return s + eff;
  }, 0) / PHP;
}

function _pkgIncludes(pkg, max) {
  const slots = _getPkgSlots(pkg);
  const labels = {
    CPU: 'Processor', GPU: 'Graphics', Motherboard: 'Motherboard', RAM: 'Memory',
    Storage: 'Storage', PSU: 'Power Supply', Cooling: 'Cooling', Case: 'Case'
  };
  return Object.entries(slots).filter(([slot, id]) => id && typeof id === 'string' && !slot.startsWith('_') && !slot.endsWith('_variantIdx')).slice(0, max || 5).map(([slot, id]) => {
    const p = getProduct(id);
    let vText = '';
    const vIdx = slots[slot + '_variantIdx'] ?? slots.slotVariants?.[slot] ?? null;
    if (p && vIdx !== null && typeof getComponentVariants === 'function') {
      const vars = getComponentVariants(p);
      if (vars && vars[vIdx]) {
        const vName = (vars[vIdx].name || vars[vIdx].label || '').toString().trim();
        if (vName) vText = ` (${vName})`;
      }
    }
    return `${labels[slot] || slot}: ${p ? p.name + vText : '—'}`;
  });
}

function _renderPkgCard(pkg) {
  const raw = _pkgRawTotal(pkg);
  const includes = _pkgIncludes(pkg, 5);
  const color = _getPkgColor(pkg);
  return `
<div class="package-card ${pkg.featured ? 'featured' : ''}" style="--pc-color:${color}">
  ${pkg.featured ? '<div class="featured-ribbon">Popular</div>' : ''}
  <div class="package-card-banner"></div>
  <div class="package-card-body">
    <div class="package-name">${pkg.name}</div>
    <div class="package-tagline">${pkg.tagline}</div>
    <div class="package-includes">
      ${includes.map(i => `<div class="pkg-include-row"><div class="dot"></div><span>${i}</span></div>`).join('')}
      <div class="pkg-include-row" style="color:var(--text3);font-style:italic">
        <div class="dot" style="background:var(--text3)"></div>
        <span>+ ${Object.keys(pkg.slots).length - 5} more components</span>
      </div>
    </div>
    <div class="package-price-row">
      <div class="pkg-price-now">&#8369;${Math.round(_pkgRawTotal(pkg) * PHP).toLocaleString()}</div>
    </div>
    <div class="pkg-btn-row">
      <button class="btn-pkg-customize" onclick="openPkgCustomizer('${pkg.id}')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:4px">
          <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/>
          <circle cx="12" cy="12" r="3"/>
        </svg>
        Customize
      </button>
      <button class="btn-pkg-grab"      onclick="grabPackage('${pkg.id}')">Add to Cart &rarr;</button>
    </div>
  </div>
</div>`;
}

function renderFeaturedPackages() {
  const el = document.getElementById('featuredPackages');
  if (!el) return;
  el.innerHTML = _getPackages().filter(p => p.featured).map(_renderPkgCard).join('');
}

function renderAllPackages() {
  const el = document.getElementById('allPackagesGrid');
  if (!el) return;
  const list = currentPkgCategory === 'All'
    ? _getPackages()
    : _getPackages().filter(p => p.category === currentPkgCategory);
  el.innerHTML = list.map(_renderPkgCard).join('');
}

function renderPkgCatStrip() {
  const el = document.getElementById('pkgCatStrip');
  if (!el) return;
  el.innerHTML = PKG_CATEGORIES.map(c =>
    `<button class="pkg-cat-btn ${currentPkgCategory === c ? 'active' : ''}"
             onclick="setPkgCategory('${c}')">${c}</button>`
  ).join('');
}

function setPkgCategory(cat) {
  currentPkgCategory = cat;
  renderPkgCatStrip();
  renderAllPackages();
}

// Package Customizer Modal Logic

let _custPkgId = null;
let _swapSlot = null;

function openPkgCustomizer(pkgId) {
  const pkg = _getPackages().find(p => p.id === pkgId);
  if (!pkg) return;
  _custPkgId = pkgId;
  document.getElementById('pkgCustTitle').textContent = pkg.name;
  _renderCustBody(pkg);
  document.getElementById('pkgCustomizerModal').classList.add('open');
}

function _renderCustBody(pkg) {
  const slots = _getPkgSlots(pkg);
  const labels = {
    CPU: 'Processor', GPU: 'Graphics Card', Motherboard: 'Motherboard',
    RAM: 'Memory', Storage: 'Storage', PSU: 'Power Supply', Cooling: 'CPU Cooler', Case: 'Case'
  };

  let slotsHtml = '';
  for (const [slot, pid] of Object.entries(slots)) {
    if (!pid || typeof pid !== 'string' || slot.startsWith('_') || slot.endsWith('_variantIdx')) continue;
    const p = getProduct(pid);
    if (!p) continue;
    let eff = getEffectivePrice(pid);
    let vBadge = '';
    const vIdx = slots[slot + '_variantIdx'] ?? slots.slotVariants?.[slot] ?? null;
    if (vIdx !== null && typeof getComponentVariants === 'function') {
      const vars = getComponentVariants(p);
      if (vars && vars[vIdx]) {
        if (vars[vIdx].price_php) eff = vars[vIdx].price_php;
        const vName = (vars[vIdx].name || vars[vIdx].label || '').toString().trim();
        if (vName) vBadge = ` <span style="font-size:0.75rem;color:var(--accent);font-weight:600">(${vName})</span>`;
      }
    }
    slotsHtml += `
    <div class="pkg-cust-slot">
      <div class="pkg-slot-hd">
        <div class="pkg-slot-label">${labels[slot] || slot}</div>
        <button class="btn-pkg-swap" onclick="openPkgSwap('${slot}','${pkg.id}')">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:2px">
            <path d="m16 3 4 4-4 4"/>
            <path d="M20 7H4"/>
            <path d="m8 21-4-4 4-4"/>
            <path d="M4 17h16"/>
          </svg>
          Swap
        </button>
      </div>
      <div class="pkg-slot-item">
        <div class="pkg-slot-info">
          <div class="pkg-slot-name">${p.name}${vBadge}</div>
          <div class="pkg-slot-specs">${p.specs}</div>
        </div>
        <div class="pkg-slot-price">&#8369;${eff.toLocaleString()}</div>
      </div>
    </div>`;
  }

  const raw = _pkgRawTotal(pkg);

  const sumLines = Object.entries(slots).map(([slot, pid]) => {
    if (!pid || typeof pid !== 'string' || slot.startsWith('_') || slot.endsWith('_variantIdx')) return '';
    const p = getProduct(pid);
    let eff = getEffectivePrice(pid);
    let vText = '';
    const vIdx = slots[slot + '_variantIdx'] ?? slots.slotVariants?.[slot] ?? null;
    if (p && vIdx !== null && typeof getComponentVariants === 'function') {
      const vars = getComponentVariants(p);
      if (vars && vars[vIdx]) {
        if (vars[vIdx].price_php) eff = vars[vIdx].price_php;
        const vName = (vars[vIdx].name || vars[vIdx].label || '').toString().trim();
        if (vName) vText = ` (${vName})`;
      }
    }
    return p ? `<div class="pkg-sum-row"><span>${(labels[slot] || slot) + vText}</span><span>&#8369;${eff.toLocaleString()}</span></div>` : '';
  }).join('');

  const summaryHtml = `
  <div class="pkg-cust-summary">
    <div class="pkg-sum-title">${pkg.name}</div>
    <div class="pkg-sum-rows">${sumLines}</div>
    <div class="pkg-sum-total"><span>Package Total</span><span>&#8369;${Math.round(_pkgRawTotal(pkg) * PHP).toLocaleString()}</span></div>
    <button class="btn-pkg-add-all"
            onclick="grabPackage('${pkg.id}');document.getElementById('pkgCustomizerModal').classList.remove('open')">
      Add Package to Cart
    </button>
    <button class="btn-pkg-build-use" onclick="usePackageInBuilder('${pkg.id}')">
      Use in PC Builder
    </button>
  </div>`;

  document.getElementById('pkgCustBody').innerHTML = `<div class="pkg-cust-slots">${slotsHtml}</div>${summaryHtml}`;
}

function openPkgSwap(slot, pkgId) {
  _swapSlot = slot;
  _custPkgId = pkgId;
  const pkg = _getPackages().find(p => p.id === pkgId);
  const current = _getPkgSlots(pkg)[slot];
  const labels = {
    CPU: 'Processor', GPU: 'Graphics Card', Motherboard: 'Motherboard',
    RAM: 'Memory', Storage: 'Storage', PSU: 'Power Supply', Cooling: 'CPU Cooler', Case: 'Case'
  };

  document.getElementById('pkgSwapTitle').textContent = 'Choose ' + (labels[slot] || slot);

  const _swapCustom = (function () { try { return JSON.parse(localStorage.getItem('ds_custom_products') || '[]'); } catch (e) { return []; } })();
  const _swapAll = [...(typeof _getAllProducts === 'function' ? _getAllProducts() : []), ..._swapCustom];
  const candidates = _swapAll.filter(p => p.cat === slot && p.id !== current);

  document.getElementById('pkgSwapList').innerHTML = candidates.length
    ? candidates.map(p => `
      <div class="pkg-swap-item" onclick="applyPkgSwap('${p.id}')">
        <div class="pkg-swap-info">
          <div class="pkg-swap-name">${p.name}</div>
          <div class="pkg-swap-spec">${p.specs}</div>
        </div>
        <div class="pkg-swap-price">&#8369;${getEffectivePrice(p.id).toLocaleString()}</div>
      </div>`).join('')
    : '<p style="color:var(--text3);text-align:center;padding:1.5rem">No alternatives available.</p>';

  document.getElementById('pkgSwapModal').classList.add('open');
}

function applyPkgSwap(productId) {
  if (!_custPkgId || !_swapSlot) return;
  if (!_pkgCustom[_custPkgId]) _pkgCustom[_custPkgId] = {};
  _pkgCustom[_custPkgId][_swapSlot] = productId;
  document.getElementById('pkgSwapModal').classList.remove('open');
  const pkg = _getPackages().find(p => p.id === _custPkgId);
  if (pkg) _renderCustBody(pkg);
  showToast('Component swapped!', 'success');
}

function grabPackage(pkgId) {
  const pkg = _getPackages().find(p => p.id === pkgId);
  if (!pkg) return;
  const slots = _getPkgSlots(pkg);
  const slotVariants = {};
  if (slots.RAM_variantIdx !== undefined && slots.RAM_variantIdx !== null) {
    slotVariants.RAM = Number(slots.RAM_variantIdx);
  } else if (slots.slotVariants && slots.slotVariants.RAM !== undefined) {
    slotVariants.RAM = Number(slots.slotVariants.RAM);
  }
  DB.cartAddBundle(slots, pkg.name || 'Custom PC Package', 1, slotVariants);
  renderNav();
  showPage('cart');
  showToast((pkg.name || 'Package') + ' added to cart as a bundle!', 'success');
}

function usePackageInBuilder(pkgId) {
  const pkg = _getPackages().find(p => p.id === pkgId);
  if (!pkg) return;
  DB.buildSave({ ..._getPkgSlots(pkg) });
  document.getElementById('pkgCustomizerModal').classList.remove('open');
  showPage('builder');
  renderBuilder();
  showToast('Package loaded into PC Builder!', 'success');
}

// Laptop Store Logic

const LAPTOP_CATEGORIES_NAV = ['All', 'Gaming', 'Ultrabook', 'Office', 'Creator', 'Budget'];

const USE_BADGE = {
  Gaming: 'badge-gaming',
  Creator: 'badge-creator',
  Ultrabook: 'badge-ultrabook',
  Office: 'badge-office',
  Budget: 'badge-budget',
};

function _buildCustomLaptopMeta(p) {
  if (!p) return { use: 'Office', brand: '', screen: '', specs2: '', table: {} };
  const specs = p.specs || '';
  const name = p.name || '';
  
  // 1. Resolve Screen Size
  const screenMatch = (name + ' ' + specs).match(/(\d{2}(?:\.\d)?)["”]/);
  const screen = screenMatch ? screenMatch[1] + '"' : '';

  // 2. Resolve Brand
  const brands = ['ASUS', 'MSI', 'Acer', 'Dell', 'HP', 'Lenovo', 'Razer', 'Apple', 'Samsung',
    'Gigabyte', 'LG', 'Huawei', 'Toshiba', 'Sony', 'Microsoft', 'Google', 'Honor'];
  const brand = brands.find(b => name.toLowerCase().includes(b.toLowerCase())) || '';

  // 3. Resolve Usage Category
  let use = p.laptopType || p.use || '';
  if (!use) {
    const lower = (name + ' ' + specs).toLowerCase();
    const isGaming = ['gaming', 'rtx', 'rx ', 'gtx', 'rog', 'tuf', 'legion', 'razer', 'predator', 'omen', 'nitro', 'strix', 'zephyrus', 'alienware'].some(k => lower.includes(k));
    const isCreatorArray = ['macbook', 'xps', 'creator', 'studio', 'proart', 'vivobook pro', 'zenbook pro'].some(k => lower.includes(k));
    const isUltrabook = ['ultrabook', 'zenbook', 'spectre', 'swift', 'air', 'slim', 'gram', 'surface', 'matebook'].some(k => lower.includes(k));
    const isBudget = ['budget', 'aspire', 'ideapad', 'vivobook', 'inspiron', 'chromebook', 'vostro'].some(k => lower.includes(k));
    
    if (isGaming) use = 'Gaming';
    else if (isCreatorArray) use = 'Creator';
    else if (isUltrabook) use = 'Ultrabook';
    else if (isBudget) use = 'Budget';
    else use = 'Office';
  }

  // 4. Resolve Spec Chips (CPU / GPU / RAM)
  const specs2 = specs.split('/').slice(0, 3).map(s => s.trim()).join(' / ');

  // 5. Build Detail Table
  const table = {};
  specs.split('/').forEach(seg => {
    const s = seg.trim();
    if (!s) return;
    if (/ryzen|intel|apple m|core i|athlon|celeron|pentium/i.test(s)) table['CPU'] = s;
    else if (/rtx|rx |gtx|radeon|iris|uhd|gpu|graphics/i.test(s)) table['GPU'] = s;
    else if (/gb\s*ddr|gb\s*lpddr|gb\s*unified|ram/i.test(s)) table['RAM'] = s;
    else if (/tb|gb\s*nvme|gb\s*ssd|emmc|hdd/i.test(s)) table['Storage'] = s;
    else if (/hz|fhd|qhd|4k|oled|retina|ips|display/i.test(s)) table['Display'] = s;
  });
  
  if (!Object.keys(table).length) table['Details'] = specs;

  return { use, brand, screen, specs2, table };
}

function _getLaptopMeta(productId, product) {
  // Always derive dynamically to ensure data consistency
  return _buildCustomLaptopMeta(product);
}

let currentLaptopFilter = 'All';

function renderLaptopTags() {
  const el = document.getElementById('laptopTags');
  if (!el) return;
  el.innerHTML = LAPTOP_CATEGORIES_NAV.map(c =>
    `<button class="laptop-tag ${currentLaptopFilter === c ? 'active' : ''}"
             onclick="setLaptopFilter('${c}')">${c}</button>`
  ).join('');
}

function setLaptopFilter(cat) {
  currentLaptopFilter = cat;
  renderLaptopTags();
  renderLaptops();
}

function renderLaptops() {
  const el = document.getElementById('laptopsGrid');
  if (!el) return;
  const q = (document.getElementById('laptopSearch')?.value || '').toLowerCase();
  const sort = document.getElementById('laptopSort')?.value || 'default';
  const _customProds = (function () { try { return JSON.parse(localStorage.getItem('ds_custom_products') || '[]'); } catch (e) { return []; } })();
  const _allProds = [...(typeof _getAllProducts === 'function' ? _getAllProducts() : [])];
  let items = _allProds.filter(p => p.cat === 'Laptop');
  if (currentLaptopFilter !== 'All') {
    items = items.filter(p => {
      const m = _getLaptopMeta(p.id, p);
      return m && m.use === currentLaptopFilter;
    });
  }
  if (q) items = items.filter(p =>
    p.name.toLowerCase().includes(q) || p.specs.toLowerCase().includes(q)
  );
  if (sort === 'price-asc') items = [...items].sort((a, b) => a.price - b.price);
  if (sort === 'price-desc') items = [...items].sort((a, b) => b.price - a.price);
  if (sort === 'name') items = [...items].sort((a, b) => a.name.localeCompare(b.name));
  const _lapSubEl = document.getElementById('laptopSubtitle');
  if (_lapSubEl) {
    const totalLaptops = _allProds.filter(p => p.cat === 'Laptop').length;
    _lapSubEl.textContent = totalLaptops + ' models \u2014 Gaming, Ultrabook, Office and Creator laptops';
  }
  el.innerHTML = items.length
    ? items.map(p => {
      const m = _getLaptopMeta(p.id, p);
      const badge = USE_BADGE[m.use] || 'badge-office';
      const status = typeof getStockStatus !== 'undefined' ? getStockStatus(p.id) : 'normal';
      const isLow = status === 'lowstock';
      const isOOS = status === 'outofstock';
      const chips = (m.specs2 || p.specs).split('/').slice(0, 3)
        .map(s => `<span class="spec-chip">${s.trim()}</span>`).join('');
      const _customImgs = (function () { try { return JSON.parse(localStorage.getItem('ds_custom_images') || '{}'); } catch (e) { return {}; } })();
      const _imgSrc = _customImgs[p.id] || m.imageUrl || null;

      const qtyDisplay = typeof INVENTORY !== 'undefined' ? INVENTORY.getDisplayQty(p.id) : '';
      const qtyClass = isOOS ? 'inv-card-qty inv-card-qty-oos'
        : isLow ? 'inv-card-qty inv-card-qty-low'
          : 'inv-card-qty inv-card-qty-ok';
      const qtyPill = qtyDisplay
        ? `<div class="inv-card-qty-wrap"><span class="${qtyClass}">${qtyDisplay}</span></div>`
        : '';

      const wishlisted = typeof isWishlisted === 'function' ? isWishlisted(p.id) : false;

      return `
        <div class="laptop-card" onclick="openLaptopDetail('${p.id}')">
          <div class="laptop-card-img-col">
            ${_imgSrc
          ? `<img class="laptop-card-img" src="${_imgSrc}" alt="${p.name}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
          : ''}
            <div class="laptop-card-img-placeholder" style="${_imgSrc ? 'display:none' : ''}">${(m.brand || p.cat || 'IMG').substring(0, 4).toUpperCase()}</div>
            ${isLow ? '<div class="stock-badge low-badge">LOW STOCK</div>' : ''}
            ${isOOS ? '<div class="stock-badge oos-badge">OUT OF STOCK</div>' : ''}
            <button class="wishlist-btn ${wishlisted ? 'wishlisted' : ''}" data-pid="${p.id}"
              onclick="event.stopPropagation();toggleWishlist('${p.id}',this)"
              title="${wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}"
              aria-label="${wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}">
              <svg width="15" height="15" viewBox="0 0 24 24"
                   fill="${wishlisted ? 'currentColor' : 'none'}"
                   stroke="currentColor" stroke-width="2"
                   stroke-linecap="round" stroke-linejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
              </svg>
            </button>
          </div>
          <div class="laptop-card-body">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:.4rem">
              <span class="laptop-use-badge ${badge}" style="position:static;display:inline-block">${m.use || 'Laptop'}</span>
              ${typeof getProductRatingBadge === 'function' ? getProductRatingBadge(p.id) : ''}
            </div>
            <div class="laptop-brand">${m.brand || ''} ${m.screen ? '· ' + m.screen : ''}</div>
            <div class="laptop-name">${p.name}</div>
            <div class="laptop-spec-chips">${chips}</div>
            ${qtyPill}
            <div class="laptop-footer">
              <div class="laptop-price">&#8369;${getEffectivePrice(p.id).toLocaleString()}</div>
              ${isOOS
                ? `<button class="btn-laptop-add" disabled style="opacity:.4" onclick="event.stopPropagation()">Sold Out</button>`
                : `<button class="btn-laptop-add" onclick="event.stopPropagation();addToCart('${p.id}')">Add to Cart</button>`}
            </div>
          </div>
        </div>`;
    }).join('')
    : '<div style="grid-column:1/-1;text-align:center;padding:3rem;color:var(--text3)">No laptops found</div>';
}

function openLaptopDetail(pid) {
  const p = getProduct(pid);
  if (!p) return;
  const m = _getLaptopMeta(pid, p);

  // ── Status ──
  const status = typeof getStockStatus !== 'undefined' ? getStockStatus(pid) : 'normal';
  const isOOS = status === 'outofstock';
  const isSale = status === 'sale';
  const isLow = status === 'lowstock';

  // ── Images ──
  const _dImgs = (function () { try { return JSON.parse(localStorage.getItem('ds_custom_images') || '{}'); } catch (e) { return {}; } })();
  const mainSrc = _dImgs[pid] || m.imageUrl || makePlaceholder('Laptop');
  const hasImg = !!(_dImgs[pid] || m.imageUrl);

  // ── Reviews & Sales ──
  const reviews = (typeof getProductReviews === 'function') ? getProductReviews(pid) : [];
  const avg = reviews.length ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) : 0;
  const reviewCount = reviews.length;
  const soldCount = p.soldCount || 0;

  // ── Stock ──
  const qty = typeof INVENTORY !== 'undefined' ? INVENTORY.getQty(pid) : null;
  const qtyDisplay = typeof INVENTORY !== 'undefined' ? INVENTORY.getDisplayQty(pid) : '';
  const curStock = qty !== null ? qty : (p.stockQty !== undefined ? p.stockQty : 1);
  const meterHtml = qty !== null ? `
    <div class="inv-meter-wrap" style="margin-top:4px">
      <div class="inv-meter-track">
        <div class="inv-meter-fill ${qty <= 5 ? 'inv-meter-fill-low' : 'inv-meter-fill-ok'}" style="width:${Math.min(100, (qty / 20) * 100)}%"></div>
      </div>
    </div>` : '';

  // ── Variants Resolution ──
  let variants = [];
  try {
    let raw = p.variants;
    if (typeof raw === 'string' && raw.trim()) {
      try { raw = JSON.parse(raw); } catch (e) {}
    }
    if (typeof raw === 'string' && raw.trim()) {
      try { raw = JSON.parse(raw); } catch (e) {}
    }
    if (Array.isArray(raw)) variants = raw;
  } catch (e) {
    variants = [];
  }

  // Prune any previously auto-synthesized tier variants from past run (preserve only what admin put)
  if (variants.length === 3 && variants[1]?.price_php === variants[0]?.price_php + 4500 && variants[2]?.price_php === variants[0]?.price_php + 9000) {
    variants = [variants[0]];
    p.variants = variants;
    try {
      const customs = JSON.parse(localStorage.getItem('ds_custom_products') || '[]');
      const cp = customs.find(item => item.id === pid);
      if (cp) {
        cp.variants = variants;
        localStorage.setItem('ds_custom_products', JSON.stringify(customs));
      }
    } catch (e) {}
  }

  // ── Prices ──
  let effPrice = getEffectivePrice(pid);
  if (variants.length > 0 && variants[0].price_php) effPrice = variants[0].price_php;
  const basePHP = Math.round(p.price * PHP);

  // ── Price HTML ──
  let priceInner = '';
  if (isSale) {
    const discount = Math.round((1 - effPrice / basePHP) * 100);
    priceInner = `<span class="pdm-price pdm-price-sale">&#8369;${effPrice.toLocaleString()}</span>
      <span class="pdm-price-original">&#8369;${basePHP.toLocaleString()}</span>
      <span class="pdm-price-discount">-${discount}%</span>`;
  } else {
    priceInner = `<span class="pdm-price">&#8369;${effPrice.toLocaleString()}</span>`;
  }

  // ── Rating row ──
  const starsHtml = typeof _starsHtml === 'function' ? _starsHtml(Math.round(avg), 14) : '';
  const ratingRow = reviewCount > 0
    ? `<div class="pdm-rating-row">
        <span class="pdm-rating-score">${avg.toFixed(1)}</span>
        ${starsHtml}
        <span class="pdm-rating-sep"></span>
        <span class="pdm-rating-count">${reviewCount} Ratings</span>
        <span class="pdm-rating-sep"></span>
        <span class="pdm-sold-count">${soldCount} Sold</span>
      </div>`
    : `<div class="pdm-rating-row"><span style="color:var(--text3)">No ratings yet</span><span class="pdm-rating-sep"></span><span class="pdm-sold-count">${soldCount} Sold</span></div>`;

  // ── Specs table ──
  const tableRows = m.table
    ? Object.entries(m.table).map(([k, v]) =>
      `<tr><td>${k}</td><td style="color:var(--text)">${v}</td></tr>`).join('')
    : `<tr><td>Specs</td><td style="color:var(--text)">${p.specs}</td></tr>`;

  // ── Description ──
  const _custDescs = (function () { try { return JSON.parse(localStorage.getItem('ds_custom_descs') || '{}'); } catch (e) { return {}; } })();
  const descTxt = _custDescs[pid] || p.description || `The ${p.name} is a high-performance ${m.use} laptop.`;

  // ── Stock badge ──
  const stockBadge = isOOS ? '<span class="inv-modal-pill inv-pill-oos">Out of Stock</span>'
    : isLow ? '<span class="inv-modal-pill inv-pill-low">Low Stock</span>'
      : isSale ? '<span class="inv-modal-pill inv-pill-sale">On Sale</span>'
        : '<span class="inv-modal-pill inv-pill-ok">In Stock</span>';

  // Variant Buttons HTML
  let variantRowHtml = '';
  if (variants.length > 0) {
    const varBtns = variants.map((v, i) => {
      const capLabel = v.label || (v.ram && v.storage 
        ? `${v.ram >= 1000 ? (v.ram / 1000) + ' TB' : v.ram + ' GB'} RAM / ${v.storage >= 1000 ? (v.storage / 1000) + ' TB' : v.storage + ' GB'} SSD` 
        : (v.capacity >= 1000 ? (v.capacity / 1000) + ' TB' : v.capacity + ' GB'));
      const vStock = (v.stock !== undefined && Number(v.stock) > 0)
        ? Number(v.stock)
        : (v.qty !== undefined && Number(v.qty) > 0)
          ? Number(v.qty)
          : curStock;
      const isVOOS = vStock <= 0;
      return `<button class="pdm-variant-btn ${i === 0 ? 'active' : ''} ${isVOOS ? 'variant-oos' : ''}" data-variant-idx="${i}" data-variant-price="${v.price_php}" data-variant-stock="${vStock}" onclick="_pdmSelectVariant(this, '${pid}')">
        <span class="pdm-var-title">${capLabel}</span>
        <span class="pdm-var-stock-badge" style="font-size:0.68rem;display:block;margin-top:2px;font-weight:700;color:${isVOOS ? 'var(--red)' : vStock <= 10 ? 'var(--yellow)' : 'var(--text3)'}">${isVOOS ? 'Out of stock' : `${vStock} left`}</span>
      </button>`;
    }).join('');
    variantRowHtml = `
      <div class="pdm-info-row" style="grid-template-columns: 120px 1fr">
        <span class="pdm-info-label">Configuration</span>
        <span class="pdm-info-value">
          <div class="pdm-variant-row">${varBtns}</div>
        </span>
      </div>`;
  }

  // ── Build HTML ──
  document.getElementById('laptopDetailBody').innerHTML = `
    <div class="pdm-layout">
      <!-- LEFT: Image Gallery -->
      <div class="pdm-gallery">
        <div class="pdm-main-img" id="pdmMainImg">
          <img src="${mainSrc}" alt="${p.name.replace(/"/g, '&quot;')}" ${!hasImg ? 'class="product-photo--placeholder"' : ''}>
        </div>
        <div class="pdm-thumb-row">
          <div class="pdm-thumb active"><img src="${mainSrc}" alt="Main"></div>
        </div>
        <div class="pdm-guarantee">
           <svg class="pdm-guarantee-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
           <div>100% Authentic • Lowest Price Guaranteed • Free & Easy Returns</div>
        </div>
      </div>

      <!-- RIGHT: Product Info -->
      <div class="pdm-info">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
          <span class="laptop-use-badge ${USE_BADGE[m.use] || 'badge-office'}" style="position:static;display:inline-block">${m.use || 'Laptop'}</span>
          <span style="font-size:0.75rem;color:var(--text3);font-weight:600">${m.brand || ''} ${m.screen ? '· ' + m.screen : ''}</span>
        </div>
        <div class="pdm-name">${p.name}</div>
        ${ratingRow}

        <!-- Price Block -->
        <div class="pdm-price-block" id="pdmPriceBlock">
          ${priceInner}
        </div>

        <!-- Info Rows -->
        <div class="pdm-info-rows">
          ${variantRowHtml}
          <div class="pdm-info-row" style="grid-template-columns: 120px 1fr">
            <span class="pdm-info-label">Availability</span>
            <span class="pdm-info-value">
              <div class="pdm-stock-row">
                ${stockBadge}
                <span style="color:var(--text3);font-size:0.75rem;margin-left:4px">${qtyDisplay}</span>
              </div>
              ${meterHtml}
            </span>
          </div>
        </div>

        <!-- Quantity Picker -->
        <div class="pdm-info-row" style="border-bottom:none;padding-bottom:0;grid-template-columns: 120px 1fr">
          <span class="pdm-info-label">Quantity</span>
          <span class="pdm-info-value">
            <div style="display:flex;align-items:center;gap:0">
              <div class="pdm-qty-wrap">
                <button class="pdm-qty-btn" onclick="_pdmQty(-1,'${pid}', this)" ${isOOS ? 'disabled' : ''}>−</button>
                <input class="pdm-qty-input" id="pdmQtyInput" type="text" value="1" readonly>
                <button class="pdm-qty-btn" onclick="_pdmQty(1,'${pid}', this)" ${isOOS ? 'disabled' : ''}>+</button>
              </div>
            </div>
          </span>
        </div>

        <!-- Action Buttons -->
        <div class="pdm-actions" style="margin-top:1.5rem">
          ${isOOS
      ? '<button class="pdm-add-btn" disabled>Sold Out</button><button class="pdm-buy-btn" disabled>Sold Out</button>'
      : `<button class="pdm-add-btn" onclick="_pdmAddToCart('${pid}', this)" style="white-space:nowrap;font-size:0.85rem">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
              Add To Cart
            </button>
            <button class="pdm-buy-btn" onclick="_pdmBuyNow('${pid}', this)" style="white-space:nowrap;font-size:0.85rem">Buy Now</button>`
    }
          <button class="pdm-wishlist-btn ${typeof isWishlisted === 'function' && isWishlisted(pid) ? 'wishlisted' : ''}" data-pid="${pid}"
            onclick="toggleWishlist('${pid}', this)"
            title="${typeof isWishlisted === 'function' && isWishlisted(pid) ? 'Remove from wishlist' : 'Save to wishlist'}"
            aria-label="${typeof isWishlisted === 'function' && isWishlisted(pid) ? 'Remove from wishlist' : 'Save to wishlist'}">
            <svg width="18" height="18" viewBox="0 0 24 24"
                 fill="${typeof isWishlisted === 'function' && isWishlisted(pid) ? 'currentColor' : 'none'}"
                 stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
          </button>
        </div>

        <div class="pdm-divider"></div>

        <!-- Specs -->
        <div class="pdm-section-label">Technical Specifications</div>
        <table class="laptop-spec-table" style="margin-top:0.5rem">${tableRows}</table>

        <!-- Description -->
        <div class="pdm-section-label">About this laptop</div>
        <div class="pdm-desc-text" style="font-size:0.85rem;line-height:1.6;color:var(--text2)">${descTxt}</div>
      </div>
    </div>

    <!-- Reviews -->
    <div class="pdm-reviews">
      <div class="review-section" id="reviewSection-${pid}"></div>
    </div>`;

  if (typeof renderReviewSection === 'function') {
    setTimeout(() => renderReviewSection(pid), 80);
  }

  document.getElementById('laptopDetailModal').classList.add('open');
}

//  Modal overlay close handlers 

['pkgCustomizerModal', 'pkgSwapModal', 'laptopDetailModal'].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', e => {
    if (e.target === el) el.classList.remove('open');
  });
});

//  Initial renders 

renderFeaturedPackages();
renderLaptopTags();
renderLaptops();

/* If the user is on the packages page, ensure it renders on load */
(function() {
  const activePage = document.querySelector('.page.active');
  if (activePage && activePage.id === 'page-packages') {
    renderPkgCatStrip();
    renderAllPackages();
  }
})();

/* Refresh packages when admin saves changes in another tab */
window.addEventListener('storage', function (e) {
  if (e.key === 'ds_custom_packages') {
    renderFeaturedPackages();
    renderAllPackages();
  }
});

// packages.js loaded
