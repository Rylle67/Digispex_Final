/* Wishlist & Saved Custom PC Builds Engine */

// --- Saved Custom PC Builds Storage Helpers ---
function _getSavedBuildsKey() {
  const u = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  return u ? 'ds_saved_builds_u_' + u.id : 'ds_saved_builds_guest';
}

function _loadSavedBuilds() {
  try {
    const data = JSON.parse(localStorage.getItem(_getSavedBuildsKey()) || '[]');
    return Array.isArray(data) ? data : [];
  } catch (e) {
    return [];
  }
}

function _saveSavedBuilds(list) {
  try {
    localStorage.setItem(_getSavedBuildsKey(), JSON.stringify(list));
  } catch (e) { }
  _updateWishlistBadge();
}

let _currentWishlistTab = 'products';

// Switch Wishlist Sub-Tabs (Saved Products vs Saved Custom Builds)
function switchWishlistTab(tab) {
  _currentWishlistTab = tab;
  const isProd = tab === 'products';

  const btnProd = document.getElementById('wlTabProducts');
  const btnBuilds = document.getElementById('wlTabBuilds');
  if (btnProd) btnProd.classList.toggle('active', isProd);
  if (btnBuilds) btnBuilds.classList.toggle('active', !isProd);

  const prodGrid = document.getElementById('wishlistGrid');
  const buildsGrid = document.getElementById('wishlistBuildsGrid');
  const emptyBox = document.getElementById('wishlistEmpty');

  if (isProd) {
    if (buildsGrid) buildsGrid.style.display = 'none';
    renderWishlistPage();
  } else {
    if (prodGrid) prodGrid.style.display = 'none';
    renderWishlistBuilds();
  }
}
window.switchWishlistTab = switchWishlistTab;

// Render Wishlist Page (Saved Products Tab)
function renderWishlistPage() {
  const grid = document.getElementById('wishlistGrid');
  const empty = document.getElementById('wishlistEmpty');
  const countEl = document.getElementById('wishlistPageCount');
  const prodBadge = document.getElementById('wlProdCount');
  const buildBadge = document.getElementById('wlBuildCount');

  const builds = _loadSavedBuilds();
  if (buildBadge) buildBadge.textContent = builds.length;

  /* Pull live wishlist IDs */
  const ids = typeof _wishlist !== 'undefined' ? _wishlist : [];

  /* Build product list — include custom products and laptops */
  const customProducts = (function () {
    try { return JSON.parse(localStorage.getItem('ds_custom_products') || '[]'); }
    catch { return []; }
  })();
  const allProducts = typeof _getAllProducts === 'function'
    ? _getAllProducts()
    : [...(typeof PRODUCTS !== 'undefined' ? PRODUCTS : []), ...customProducts];

  /* Auto-clean orphaned wishlist IDs */
  const allProductIds = new Set(allProducts.map(p => p.id));
  const orphanedIds = ids.filter(id => !allProductIds.has(id));
  if (orphanedIds.length) {
    orphanedIds.forEach(id => {
      const idx = ids.indexOf(id);
      if (idx !== -1) ids.splice(idx, 1);
    });
    if (typeof _saveWishlist === 'function') _saveWishlist(ids);
  }

  const wishlisted = allProducts.filter(p => ids.includes(p.id));
  if (prodBadge) prodBadge.textContent = wishlisted.length;

  // If on builds tab, render builds view
  if (_currentWishlistTab === 'builds') {
    renderWishlistBuilds();
    return;
  }

  if (countEl) countEl.textContent = `${wishlisted.length} saved item${wishlisted.length !== 1 ? 's' : ''}`;

  /* Toggle empty state for products */
  if (!wishlisted.length) {
    if (grid) { grid.innerHTML = ''; grid.style.display = 'none'; }
    if (empty) {
      empty.style.display = 'flex';
      const title = document.getElementById('wishlistEmptyTitle');
      const sub = document.getElementById('wishlistEmptySub');
      const btn = document.getElementById('wishlistEmptyBtn');
      if (title) title.textContent = 'Your product wishlist is empty';
      if (sub) sub.textContent = 'Browse the catalog and tap the heart icon on any component or laptop to save it here.';
      if (btn) { btn.textContent = 'Browse Store'; btn.setAttribute('onclick', "showPage('store')"); }
    }
    _updateWishlistBadge();
    return;
  }

  if (empty) empty.style.display = 'none';
  if (grid) grid.style.display = '';

  grid.innerHTML = wishlisted.map(p => {
    const status   = typeof getStockStatus === 'function' ? getStockStatus(p.id) : 'normal';
    const isOOS    = status === 'outofstock';
    const isSale   = status === 'sale';
    const isLow    = status === 'lowstock';
    const effPrice = typeof getEffectivePrice === 'function' ? getEffectivePrice(p.id) : (p.price * 57);

    const priceLine = isSale
      ? `<span class="wl-price wl-price-sale">&#8369;${effPrice.toLocaleString()}</span>
         <span class="wl-price-original">&#8369;${Math.round(p.price * 57).toLocaleString()}</span>`
      : `<span class="wl-price">&#8369;${effPrice.toLocaleString()}</span>`;

    let discountPct = 15;
    try {
      const scaleCfg = JSON.parse(localStorage.getItem('ds_sale_config') || '{}');
      if (scaleCfg[p.id]?.discount) discountPct = Math.round(scaleCfg[p.id].discount * 100);
    } catch(e) {}

    const badge = isOOS ? '<span class="wl-badge wl-badge-oos">Out of Stock</span>'
      : isLow  ? '<span class="wl-badge wl-badge-low">Low Stock</span>'
      : isSale ? `<span class="wl-badge wl-badge-sale">Sale &minus;${discountPct}%</span>`
      : '';

    const cartBtn = isOOS
      ? `<button class="wl-cart-btn" disabled>Sold Out</button>`
      : `<button class="wl-cart-btn" onclick="addToCart('${p.id}');renderWishlistPage()">Add to Cart</button>`;

    const removeBtn = `<button class="wl-remove-btn"
      onclick="removeFromWishlistPage('${p.id}')"
      title="Remove from wishlist"
      aria-label="Remove from wishlist">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor"
           stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
      </svg>
    </button>`;

    const imgHtml = typeof productImg === 'function'
      ? productImg(p.id, 'card')
      : `<img src="" alt="${p.name}" class="product-photo product-photo--card">`;

    const ratingBadge = typeof getProductRatingBadge === 'function'
      ? getProductRatingBadge(p.id)
      : '';

    const _wlClickFn = p.cat === 'Laptop'
      ? `openLaptopDetail('${p.id}')`
      : `openProductModal('${p.id}')`;

    return `
      <div class="wl-card${isOOS ? ' wl-card-oos' : ''}" data-pid="${p.id}">
        <div class="wl-card-img" onclick="${_wlClickFn}">
          ${imgHtml}
          ${badge}
          ${removeBtn}
        </div>
        <div class="wl-card-body">
          <div class="wl-card-cat">${p.cat}</div>
          <div class="wl-card-name" onclick="${_wlClickFn}">${p.name}</div>
          <div class="wl-card-specs">${p.specs}</div>
          ${ratingBadge ? `<div class="wl-rating">${ratingBadge}</div>` : ''}
          <div class="wl-card-footer">
            <div class="wl-price-wrap">${priceLine}</div>
            ${cartBtn}
          </div>
        </div>
      </div>`;
  }).join('');

  _updateWishlistBadge();
}

// Render Saved Custom PC Builds Tab
function renderWishlistBuilds() {
  const buildsGrid = document.getElementById('wishlistBuildsGrid');
  const empty = document.getElementById('wishlistEmpty');
  const countEl = document.getElementById('wishlistPageCount');
  const buildBadge = document.getElementById('wlBuildCount');
  const prodBadge = document.getElementById('wlProdCount');

  const builds = _loadSavedBuilds();
  const ids = typeof _wishlist !== 'undefined' ? _wishlist : [];
  if (buildBadge) buildBadge.textContent = builds.length;
  if (prodBadge) prodBadge.textContent = ids.length;

  if (countEl) countEl.textContent = `${builds.length} saved custom build${builds.length !== 1 ? 's' : ''}`;

  if (!buildsGrid) return;

  if (!builds.length) {
    buildsGrid.innerHTML = '';
    buildsGrid.style.display = 'none';
    if (empty) {
      empty.style.display = 'flex';
      const title = document.getElementById('wishlistEmptyTitle');
      const sub = document.getElementById('wishlistEmptySub');
      const btn = document.getElementById('wishlistEmptyBtn');
      if (title) title.textContent = 'No saved custom PC builds';
      if (sub) sub.textContent = 'Design your ideal custom system in the PC Builder and tap "Save Build to Wishlist" to keep it here.';
      if (btn) { btn.textContent = 'Open PC Builder'; btn.setAttribute('onclick', "showPage('builder')"); }
    }
    _updateWishlistBadge();
    return;
  }

  if (empty) empty.style.display = 'none';
  buildsGrid.style.display = 'grid';

  buildsGrid.innerHTML = builds.map(b => {
    const slots = b.slots || {};
    const slotKeys = ['CPU', 'Motherboard', 'RAM', 'GPU', 'Storage', 'PSU', 'Cooling', 'Case'];
    const partsRows = slotKeys.map(k => {
      const pid = slots[k];
      if (!pid) return '';
      const p = typeof getProduct === 'function' ? getProduct(pid) : null;
      const name = p ? p.name : pid;
      return `
        <div class="wl-build-slot-row">
          <span class="wl-build-slot-label">${k}</span>
          <span class="wl-build-slot-name" title="${name}">${name}</span>
        </div>`;
    }).join('');

    const formattedTotal = Number(b.totalPHP || 0).toLocaleString();

    return `
      <div class="wl-build-card" data-build-id="${b.id}">
        <div>
          <div class="wl-build-header">
            <div>
              <div class="wl-build-title">${b.name || 'Custom PC Build'}</div>
              <div class="wl-build-meta">${b.date || 'Saved Build'} &bull; ${b.partCount || Object.values(slots).filter(Boolean).length}/8 Components</div>
            </div>
            <span class="wl-build-badge" style="color:${b.tierColor || 'var(--accent)'};border-color:${(b.tierColor || '#3b82f6')}44;background:${(b.tierColor || '#3b82f6')}18">
              ${b.tierLabel || 'CUSTOM RIG'}
            </span>
          </div>

          <div class="wl-build-slots-list">
            ${partsRows || '<div style="color:var(--text3);font-size:0.75rem;padding:4px 0">No parts recorded</div>'}
          </div>

          <div class="wl-build-price-tag">&#8369;${formattedTotal}</div>
        </div>

        <div class="wl-build-actions">
          <button class="btn-wl-build-load" onclick="loadSavedBuildIntoBuilder('${b.id}')" title="Load into PC Builder">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>
            </svg>
            Edit in Builder
          </button>
          <button class="btn-wl-build-cart" onclick="addSavedBuildToCart('${b.id}')" title="Add as a bundle to cart">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>
            </svg>
            Add to Cart
          </button>
          <button class="btn-wl-build-del" onclick="deleteSavedBuild('${b.id}')" title="Delete Saved Build" aria-label="Delete">
            &times;
          </button>
        </div>
      </div>
    `;
  }).join('');

  _updateWishlistBadge();
}
window.renderWishlistBuilds = renderWishlistBuilds;

// --- Actions for Custom Builds ---

// 1. Open Save Custom Build Modal from PC Builder
function openSaveBuildModal() {
  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user) {
    if (typeof openLoginModal === 'function') openLoginModal();
    if (typeof showToast === 'function') showToast('Please sign in to save custom builds to your wishlist', 'error');
    return;
  }

  const build = typeof DB !== 'undefined' ? DB.getBuild() : {};
  const selectedSlots = Object.entries(build).filter(([_, pid]) => Boolean(pid));

  if (selectedSlots.length === 0) {
    if (typeof showToast === 'function') showToast('Please select components in the PC Builder before saving', 'error');
    return;
  }

  let totalPHP = 0;
  const partsSummary = selectedSlots.map(([slot, pid]) => {
    const p = typeof getProduct === 'function' ? getProduct(pid) : null;
    const eff = typeof getEffectivePrice === 'function' ? getEffectivePrice(pid) : (p ? p.price * 57 : 0);
    totalPHP += eff;
    return `<strong>${slot}:</strong> ${p ? p.name : pid}`;
  });

  const cpu = build.CPU && typeof getProduct === 'function' ? getProduct(build.CPU) : null;
  const gpu = build.GPU && typeof getProduct === 'function' ? getProduct(build.GPU) : null;

  let defaultName = 'Custom PC Build';
  if (cpu && gpu) {
    const cpuShort = cpu.name.split(' ').slice(0, 3).join(' ');
    const gpuShort = gpu.name.split(' ').slice(0, 3).join(' ');
    defaultName = `${cpuShort} + ${gpuShort} Rig`;
  } else if (cpu) {
    defaultName = `${cpu.name.split(' ').slice(0, 3).join(' ')} System`;
  }

  const nameInput = document.getElementById('saveBuildNameInput');
  const previewBox = document.getElementById('saveBuildSummaryPreview');

  if (nameInput) nameInput.value = defaultName;
  if (previewBox) {
    previewBox.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span style="font-weight:600;color:var(--text)">${selectedSlots.length}/8 Components Configured</span>
        <span style="font-family:'JetBrains Mono',monospace;font-size:1.05rem;font-weight:700;color:var(--accent)">₱${totalPHP.toLocaleString()}</span>
      </div>
      <div style="font-size:0.75rem;color:var(--text3);line-height:1.5">
        ${partsSummary.slice(0, 4).join('<br>')}
        ${partsSummary.length > 4 ? `<div style="font-style:italic;margin-top:3px">+ ${partsSummary.length - 4} more components</div>` : ''}
      </div>
    `;
  }

  const modal = document.getElementById('saveBuildModal');
  if (modal) modal.classList.add('open');
}
window.openSaveBuildModal = openSaveBuildModal;

// 2. Confirm and Save Configuration to Wishlist
function confirmSaveBuildToWishlist() {
  const build = typeof DB !== 'undefined' ? DB.getBuild() : {};
  const selectedSlots = Object.entries(build).filter(([_, pid]) => Boolean(pid));
  if (selectedSlots.length === 0) return;

  const nameInput = document.getElementById('saveBuildNameInput');
  const customName = (nameInput && nameInput.value.trim()) ? nameInput.value.trim() : 'Custom PC Build';

  let totalPHP = 0;
  selectedSlots.forEach(([_, pid]) => {
    totalPHP += typeof getEffectivePrice === 'function' ? getEffectivePrice(pid) : 0;
  });

  const ratingObj = typeof calcRigRating === 'function' ? calcRigRating(build) : null;
  const tier = ratingObj && typeof getRigLabel === 'function'
    ? getRigLabel(ratingObj.score)
    : { label: 'CUSTOM RIG', color: '#ff6b35' };

  const savedBuilds = _loadSavedBuilds();
  const newBuild = {
    id: 'bld_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name: customName,
    slots: { ...build },
    totalPHP: Math.round(totalPHP),
    tierLabel: tier.label,
    tierColor: tier.color,
    partCount: selectedSlots.length,
    date: `${String(new Date().getMonth() + 1).padStart(2, '0')}/${String(new Date().getDate()).padStart(2, '0')}/${new Date().getFullYear()}`
  };

  savedBuilds.unshift(newBuild);
  _saveSavedBuilds(savedBuilds);

  const modal = document.getElementById('saveBuildModal');
  if (modal) modal.classList.remove('open');

  if (typeof showToast === 'function') {
    showToast(`"${customName}" saved to your Wishlist!`, 'success');
  }

  // If currently viewing wishlist, refresh
  const wlPage = document.getElementById('page-wishlist');
  if (wlPage && wlPage.classList.contains('active')) {
    if (_currentWishlistTab === 'builds') renderWishlistBuilds();
    else renderWishlistPage();
  }
}
window.confirmSaveBuildToWishlist = confirmSaveBuildToWishlist;

// 3. Load Saved Build into PC Builder
function loadSavedBuildIntoBuilder(buildId) {
  const builds = _loadSavedBuilds();
  const b = builds.find(x => x.id === buildId);
  if (!b) return;

  if (typeof DB !== 'undefined' && typeof DB.buildSave === 'function') {
    DB.buildSave({ ...b.slots });
  }

  if (typeof showPage === 'function') showPage('builder');
  if (typeof renderBuilder === 'function') renderBuilder();

  if (typeof showToast === 'function') {
    showToast(`Loaded "${b.name}" into PC Builder!`, 'success');
  }
}
window.loadSavedBuildIntoBuilder = loadSavedBuildIntoBuilder;

// 4. Add Saved Custom Build directly to Cart as a Bundle
function addSavedBuildToCart(buildId) {
  const builds = _loadSavedBuilds();
  const b = builds.find(x => x.id === buildId);
  if (!b) return;

  if (typeof DB !== 'undefined' && typeof DB.cartAddBundle === 'function') {
    DB.cartAddBundle(b.slots, b.name || 'Custom PC Build', 1);
  }

  if (typeof renderNav === 'function') renderNav();
  if (typeof renderCart === 'function') renderCart();

  if (typeof showToast === 'function') {
    showToast(`"${b.name}" added to cart as a bundle!`, 'success');
  }
}
window.addSavedBuildToCart = addSavedBuildToCart;

// 5. Delete Saved Custom Build
function deleteSavedBuild(buildId) {
  let builds = _loadSavedBuilds();
  const target = builds.find(x => x.id === buildId);
  builds = builds.filter(x => x.id !== buildId);
  _saveSavedBuilds(builds);

  renderWishlistBuilds();

  if (typeof showToast === 'function') {
    showToast(target ? `Removed "${target.name}" from wishlist` : 'Build removed from wishlist', 'info');
  }
}
window.deleteSavedBuild = deleteSavedBuild;

// Remove Item from Product Wishlist and Re-render
function removeFromWishlistPage(productId) {
  if (typeof _wishlist === 'undefined') return;
  const i = _wishlist.indexOf(productId);
  if (i !== -1) {
    _wishlist.splice(i, 1);
    if (typeof _saveWishlist === 'function') {
      _saveWishlist(_wishlist);
    } else {
      try { localStorage.setItem('nexus_wishlist', JSON.stringify(_wishlist)); } catch {}
    }
  }

  document.querySelectorAll(`.wishlist-btn[data-pid="${productId}"]`).forEach(btn => {
    btn.classList.remove('wishlisted');
  });

  renderWishlistPage();
  if (typeof showToast === 'function') showToast('Removed from wishlist', 'info');
}

// Update Nav Badge (combines product wishlist + saved custom builds)
function _updateWishlistBadge() {
  const badge = document.getElementById('wishlistNavBadge');
  if (!badge) return;

  const ids = typeof _wishlist !== 'undefined' ? _wishlist : [];
  const prodCount = ids.filter(id => typeof getProduct === 'function' ? !!getProduct(id) : true).length;
  const builds = _loadSavedBuilds();
  const buildCount = builds.length;

  const totalCount = prodCount + buildCount;

  badge.textContent = totalCount;
  badge.style.display = totalCount > 0 ? 'inline-flex' : 'none';

  const prodBadge = document.getElementById('wlProdCount');
  const buildBadge = document.getElementById('wlBuildCount');
  if (prodBadge) prodBadge.textContent = prodCount;
  if (buildBadge) buildBadge.textContent = buildCount;
}

// Initial Badge Update
document.addEventListener('DOMContentLoaded', () => {
  _updateWishlistBadge();
});
