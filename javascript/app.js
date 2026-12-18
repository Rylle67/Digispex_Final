
/**
 * Calculates shipping fee based on delivery destination (Inside GenSan vs Outside GenSan)
 */
function calculateOrderShippingFee(isPickup, hasBundle, addressStr) {
  if (isPickup) {
    return { fee: 0, label: 'Store Pickup (FREE)', type: 'pickup' };
  }
  const cleanAddr = (addressStr || '').toLowerCase();
  if (!cleanAddr.trim()) {
    return { fee: 0, label: 'Local GenSan Delivery (FREE)', type: 'local_gensan' };
  }
  const isLocal = cleanAddr.includes('general santos') || cleanAddr.includes('gensan') || cleanAddr.includes('gsc') || cleanAddr.includes('9500');
  if (isLocal) {
    return { fee: 0, label: 'Local GenSan Delivery (FREE)', type: 'local_gensan' };
  }
  // Outside GenSan -> Standard Provincial Courier Delivery
  const fee = hasBundle ? 250 : 150;
  const label = hasBundle ? 'Provincial Courier (PC Rig / Bulky: &#8369;250)' : 'Provincial Courier (Outside GenSan: &#8369;150)';
  return { fee: fee, label: label, type: 'provincial_courier' };
}
window.calculateOrderShippingFee = calculateOrderShippingFee;

function toggleCheckoutAddressEdit() {
  const fields = ['coStreet', 'coRegion', 'coZip', 'additionalInfo'];
  const first = document.getElementById(fields[0]);
  const isRead = first ? first.readOnly : false;
  fields.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.readOnly = !isRead;
  });
  const btn = document.getElementById('coEditAddressBtn');
  if (btn) btn.innerHTML = isRead ? '&#10003; Lock Address' : '&#9999;&#65039; Edit / Custom Address';
  if (isRead && first) {
    first.focus();
    if (typeof showToast === 'function') showToast('Address unlocked. You can enter any address inside or outside GenSan.', 'info');
  }
  _populateOrderSummary();
}
window.toggleCheckoutAddressEdit = toggleCheckoutAddressEdit;

function onCheckoutAddressChange() {
  _populateOrderSummary();
}
window.onCheckoutAddressChange = onCheckoutAddressChange;

function formatMMDDYYYY(val, withTime = false) {
  if (!val) return 'â€”';
  const d = (val instanceof Date) ? val : new Date(val);
  if (isNaN(d.getTime())) return String(val);

  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const yyyy = d.getFullYear();
  const dateStr = `${mm}/${dd}/${yyyy}`;

  if (!withTime) return dateStr;

  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  const strHours = String(hours).padStart(2, '0');

  return `${dateStr}, ${strHours}:${minutes} ${ampm}`;
}
window.formatMMDDYYYY = formatMMDDYYYY;
var currentFilter = window.currentFilter || 'All';
var currentSlotKey = window.currentSlotKey || null;
var currentOrderTab = window.currentOrderTab || 'All';
window.currentFilter = currentFilter;
window.currentSlotKey = currentSlotKey;
window.currentOrderTab = currentOrderTab;

const SLOT_ICONS = {
  CPU: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 9h6v6H9zM12 2v2M12 20v2M2 12h2M20 12h2M15 2v2M15 20v2M9 2v2M9 20v2M2 15h2M20 15h2M2 9h2M20 9h2"/></svg>`,
  GPU: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 12h4M14 12h4M2 10h2M20 10h2M7 18v2M17 18v2"/></svg>`,
  Motherboard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="20" height="20" rx="2"/><path d="M6 6h4v4H6zM14 6h4v4h-4zM6 14h12v4H6zM12 2v4M12 18v4M2 12h4M18 12h4"/></svg>`,
  RAM: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="8" width="20" height="8" rx="1"/><path d="M5 8v8M9 8v8M13 8v8M17 8v8"/></svg>`,
  Storage: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M8 14h.01M12 14h.01"/></svg>`,
  PSU: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 8v8M8 12h8M7 3v2M17 3v2M7 19v2M17 19v2"/></svg>`,
  Cooling: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="9"/><path d="M12 12L3 12M12 12L21 12M12 12L12 3M12 12L12 21"/></svg>`,
  Case: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 4h16v16H4zM4 8h16M4 16h16M8 4v16M16 4v16"/></svg>`
};

// Initialize state
DB.init();
renderNav();
renderStore();
renderBuilder();
renderCart();
if (typeof renderFeaturedPackages === 'function') renderFeaturedPackages();
if (typeof renderDeals === 'function') renderDeals();

// Listen for "Not Static" Live Updates (Supabase Realtime)
window.addEventListener('ds_data_synced', () => {
  renderStore();
  renderNav();
  if (typeof renderLaptops === 'function') renderLaptops();
  if (typeof renderAllPackages === 'function') renderAllPackages();
  if (typeof renderFeaturedPackages === 'function') renderFeaturedPackages();
  if (typeof renderDeals === 'function') renderDeals();
  const builderPage = document.getElementById('page-builder');
  if (builderPage && builderPage.classList.contains('active')) renderBuilder();
  if (typeof renderOrders === 'function') renderOrders();
});

// Centralized Realtime Order Update Handler (Instant Customer UI Sync)
function handleRealtimeOrderUpdate(order) {
  if (!order || (!order.id && !order.orderId)) return;
  const orderId = order.id || order.orderId;
  const newStatus = order.status || order.newStatus;
  console.log('[APP] Realtime order update received:', orderId, newStatus);

  try {
    const sess = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
    const prefix = sess && sess.id ? `u_${sess.id}_` : 'guest_';
    const ordersKey = `ds_${prefix}orders`;
    let localOrders = JSON.parse(localStorage.getItem(ordersKey) || '[]');
    let idx = localOrders.findIndex(o => o.id === orderId);

    // Fallback search across guest orders if not found in user orders
    let targetKey = ordersKey;
    if (idx === -1 && prefix !== 'guest_') {
      const guestOrders = JSON.parse(localStorage.getItem('ds_guest_orders') || '[]');
      const gIdx = guestOrders.findIndex(o => o.id === orderId);
      if (gIdx !== -1) {
        idx = gIdx;
        localOrders = guestOrders;
        targetKey = 'ds_guest_orders';
      }
    }

    if (idx !== -1) {
      localOrders[idx] = {
        ...localOrders[idx],
        status: newStatus || localOrders[idx].status,
        payment_status: order.payment_status || order.paymentStatus || localOrders[idx].payment_status,
        shippedAt: order.shipped_at || order.shippedAt || localOrders[idx].shippedAt,
        deliveredAt: order.delivered_at || order.deliveredAt || localOrders[idx].deliveredAt,
        receivedAt: order.received_at || order.receivedAt || localOrders[idx].receivedAt,
        cancelledAt: order.cancelled_at || order.cancelledAt || localOrders[idx].cancelledAt,
        readyAt: order.ready_at || order.readyAt || localOrders[idx].readyAt,
        verifiedAt: order.verified_at || order.verifiedAt || localOrders[idx].verifiedAt,
        tracking_number: order.tracking_number || order.trackingNumber || localOrders[idx].tracking_number
      };
      localStorage.setItem(targetKey, JSON.stringify(localOrders));
      console.log('[APP] Order status patched in localStorage:', orderId, '->', newStatus);
    }
  } catch (e) {
    console.warn('[APP] Failed to patch order in localStorage:', e);
  }

  // Immediately refresh orders UI without waiting for network pull
  if (typeof renderOrders === 'function') renderOrders();
  if (typeof renderNav === 'function') renderNav();

  // If live tracking modal is open for this order, refresh it immediately
  const trackingModal = document.getElementById('orderTrackingModal');
  if (trackingModal && trackingModal.classList.contains('open') && window._activeTrackingOrder && window._activeTrackingOrder.id === orderId) {
    if (typeof openOrderTrackingModal === 'function') {
      openOrderTrackingModal(orderId);
    }
  }

  // If status is not 'received', pull fresh cloud data in background to ensure sync
  if (newStatus !== 'received' && typeof SB !== 'undefined' && SB.pull) {
    SB.pull().then(() => {
      if (typeof renderOrders === 'function') renderOrders();
      if (typeof renderNav === 'function') renderNav();
    }).catch(() => {});
  }
}
window.handleRealtimeOrderUpdate = handleRealtimeOrderUpdate;

// Listen for global and broadcast order updates
window.addEventListener('ds_order_updated', (e) => {
  handleRealtimeOrderUpdate(e.detail);
});

if (typeof NOTIFY !== 'undefined' && NOTIFY.initRealtimeSync) {
  NOTIFY.initRealtimeSync(
    // onReviews
    () => {
      if (typeof renderStore === 'function') renderStore();
      if (typeof renderLaptops === 'function') renderLaptops();
      if (typeof renderPackages === 'function') renderPackages();
      if (typeof renderOrders === 'function') renderOrders();
    },
    // onOrderUpdate — fires when Supabase updates an order row
    (order) => {
      handleRealtimeOrderUpdate(order);
    },
    // onMessage
    (msg) => {
      if (typeof handleIncomingRealtimeMessage === 'function') {
        handleIncomingRealtimeMessage(msg);
      }
    }
  );
}

// Global Event Listeners for Real-time reactivity
window.addEventListener('ds_notification_received', (e) => {
  const notif = e.detail;
  console.log('[APP] Global notification event:', notif?.type);
  if (notif && notif.type === 'order_status') {
    const orderId = notif.orderId;
    const statusKey = notif.extra?.statusKey || notif.statusKey;
    if (orderId && statusKey) {
      handleRealtimeOrderUpdate({ id: orderId, orderId, status: statusKey });
    } else {
      if (typeof renderOrders === 'function') renderOrders();
    }
  }
  if (typeof renderNav === 'function') renderNav();
});

document.getElementById('bmGameListGrid').innerHTML = GAMES.map(g =>
  `<div class="bm-glp-item">
    <img class="bm-glp-logo" src="${g.logo}" alt="${g.name}" loading="lazy"
         onerror="this.style.display='none';this.nextElementSibling.style.display='inline'">
    <span class="bm-glp-icon-fallback" style="display:none">${g.icon}</span>
    <span>${g.name}</span>
  </div>`
).join('');

// Modal event listeners
['selectModal', 'checkoutModal', 'benchmarkModal', 'productDetailModal', 'smoothnessInfoModal', 'buildQuotationModal'].forEach(id => {
  const _el = document.getElementById(id);
  if (!_el) return;
  _el.addEventListener('click', e => {
    if (e.target === _el) {
      _el.classList.remove('open');
      if (id === 'benchmarkModal') closeBenchmarkModal();
      if (id === 'smoothnessInfoModal') closeSmoothnessInfoModal();
      if (id === 'buildQuotationModal') closeBuildQuotationModal();
    }
  });
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  ['selectModal', 'checkoutModal', 'benchmarkModal', 'productDetailModal', 'smoothnessInfoModal', 'buildQuotationModal']
    .forEach(id => document.getElementById(id)?.classList.remove('open'));
  closeBenchmarkModal();
  closeSmoothnessInfoModal();
  closeBuildQuotationModal();
});


// Page Routing 

function showPage(id) {
  // Reset pages and tabs
  document.querySelectorAll('.page').forEach(p => {
    p.classList.remove('active');
    p.style.animation = 'none';
  });
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));

  const targetPage = document.getElementById('page-' + id);
  if (targetPage) {
    targetPage.classList.add('active');
    // Restart animation
    targetPage.style.animation = 'none';
    void targetPage.offsetWidth;
    targetPage.style.animation = '';
  }

  // Highlight the matching tab by checking its onclick value, not by index
  document.querySelectorAll('.nav-tab').forEach(t => {
    const fn = t.getAttribute('onclick') || '';
    if (fn.includes("'" + id + "'") || fn.includes('"' + id + '"')) {
      t.classList.add('active');
    }
  });

  // Close mobile sidebar if open
  const sidebar = document.getElementById('mobileSidebar');
  if (sidebar && sidebar.classList.contains('open')) {
    toggleMobileSidebar();
  }

  if (id === 'cart') {
    renderCart();
  }
  if (id === 'orders') {
    if (typeof getCurrentUser === 'function' && !getCurrentUser()) {
      if (typeof openLoginModal === 'function') openLoginModal();
      showToast('Sign in to view your orders', 'error');
      showPage('store');
      return;
    }
    renderOrders();
  }
  if (id === 'builder') {
    // Dismiss any lingering open modal backdrops that could intercept clicks
    document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
    renderBuilder();
  }
  if (id === 'packages') {
    if (typeof renderAllPackages === 'function') renderAllPackages();
    if (typeof renderPkgCatStrip === 'function') renderPkgCatStrip();
  }
  if (id === 'laptops') { if (typeof renderLaptops === 'function') renderLaptops(); if (typeof renderLaptopTags === 'function') renderLaptopTags(); }
  if (id === 'wishlist') {
    // Auth check
    if (typeof getCurrentUser === 'function' && !getCurrentUser()) {
      if (typeof openLoginModal === 'function') openLoginModal();
      showToast('Sign in to view your wishlist', 'error');
      showPage('store');
      return;
    }
    if (typeof renderWishlistPage === 'function') renderWishlistPage();
    // Set count text
    const countEl = document.getElementById('wishlistPageCount');
    if (countEl) {
      const n = typeof _wishlist !== 'undefined' ? _wishlist.length : 0;
      countEl.textContent = n + ' saved item' + (n !== 1 ? 's' : '');
    }
  }
  if (id === 'home' && typeof renderDeals === 'function') renderDeals();
  if (id !== 'profile' && typeof revertPendingAvatar === 'function') {
    revertPendingAvatar();
  }
  if (id === 'profile') {
    if (typeof getCurrentUser === 'function' && !getCurrentUser()) {
      if (typeof openLoginModal === 'function') openLoginModal();
      showToast('Sign in to view your profile', 'error');
      showPage('store');
      return;
    }
    if (typeof loadProfileData === 'function') loadProfileData();
  }

  // Dynamic Browser Tab Titles (Hides raw file names)
  const PAGE_TITLES = {
    home: 'Digispex — Premium PC Parts & Custom Builds',
    store: 'Digispex — Component Store',
    laptops: 'Digispex — Gaming Laptops',
    packages: 'Digispex — Curated PC Packages',
    builder: 'Digispex — Custom PC Builder',
    cart: 'Digispex — Shopping Cart',
    wishlist: 'Digispex — Saved Wishlist',
    orders: 'Digispex — My Orders',
    profile: 'Digispex — My Profile'
  };
  if (PAGE_TITLES[id]) {
    document.title = PAGE_TITLES[id];
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}
window.showPage = showPage;

// Floating Quick-Action Bar & Back to Top Controller
function updateQuickBar() {
  const fqbCart = document.getElementById('fqbCartBadge');
  if (fqbCart && typeof DB !== 'undefined' && DB.getCart) {
    const cart = DB.getCart();
    const count = cart.reduce((sum, item) => {
      if (item.type === 'bundle') {
        const hasParts = Object.values(item.slots || {}).some(Boolean);
        return sum + (hasParts ? (item.qty || 1) : 0);
      }
      return sum + (item.productId ? (item.qty || 1) : 0);
    }, 0);
    fqbCart.textContent = count;
  }

  const fqbBuild = document.getElementById('fqbBuildBadge');
  if (fqbBuild && typeof DB !== 'undefined' && DB.getBuild) {
    const build = DB.getBuild();
    const pickedCount = Object.keys(build).filter(k => build[k] && typeof build[k] === 'string' && !k.includes('_variantIdx')).length;
    if (pickedCount > 0) {
      fqbBuild.textContent = `${pickedCount}/8`;
      fqbBuild.style.display = 'inline-block';
    } else {
      fqbBuild.style.display = 'none';
    }
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('scroll', () => {
    const topBtn = document.getElementById('fqbBackToTopBtn');
    const divider = document.querySelector('.fqb-divider-top');
    const show = window.scrollY > 280;
    if (topBtn) topBtn.style.display = show ? 'inline-flex' : 'none';
    if (divider) divider.style.display = show ? 'block' : 'none';
  }, { passive: true });
}

function renderNav() {
  const loggedIn = typeof getCurrentUser === 'function' && !!getCurrentUser();
  updateQuickBar();

  /* Cart count logic */
  const cartCountEl = document.getElementById('cartCount');
  if (cartCountEl) {
    /* Count valid items: both regular items and bundle items */
    const cart = DB.getCart();
    const validCount = cart.reduce((sum, item) => {
      if (item.type === 'bundle') {
        const hasParts = Object.values(item.slots || {}).some(Boolean);
        return sum + (hasParts ? (item.qty || 1) : 0);
      }
      const p = getProduct(item.productId);
      return sum + (p ? (item.qty || 1) : 0);
    }, 0);

    const prevCount = cartCountEl.textContent;
    cartCountEl.textContent = validCount;

    if (String(prevCount) !== String(validCount)) {
      cartCountEl.classList.remove('bump');
      void cartCountEl.offsetWidth;
      cartCountEl.classList.add('bump');
      setTimeout(() => cartCountEl.classList.remove('bump'), 500);
    }
  }

  /* Cart button visibility */
  const cartBtn = document.getElementById('navCartBtn');
  if (cartBtn) cartBtn.style.display = '';

  /* Wishlist visibility */
  const wishlistTab = document.getElementById('navWishlistTab');
  if (wishlistTab) wishlistTab.style.display = '';

  /* Orders & Profile visibility */
  const ordersTab = document.getElementById('navOrdersTab');
  const profileTab = document.getElementById('navProfileTab');
  if (ordersTab) ordersTab.style.display = loggedIn ? '' : 'none';
  if (profileTab) profileTab.style.display = loggedIn ? '' : 'none';

  /* Mobile sidebar visibility */
  const sideWishlist = document.getElementById('sidebarWishlist');
  const sideOrders = document.getElementById('sidebarOrders');
  const sideProfile = document.getElementById('sidebarProfile');
  const sideGuest = document.getElementById('sidebarAuthGuest');
  const sideUser = document.getElementById('sidebarAuthUser');
  if (sideWishlist) sideWishlist.style.display = loggedIn ? '' : 'none';
  if (sideOrders) sideOrders.style.display = loggedIn ? '' : 'none';
  if (sideProfile) sideProfile.style.display = loggedIn ? '' : 'none';
  if (sideGuest) sideGuest.style.display = loggedIn ? 'none' : 'flex';
  if (sideUser) sideUser.style.display = loggedIn ? 'flex' : 'none';

  if (loggedIn) {
    const user = getCurrentUser();
    const sideUserLabel = document.getElementById('sidebarUserLabel');
    if (sideUserLabel) sideUserLabel.textContent = user.email.split('@')[0];
  }
}

function toggleMobileSidebar() {
  const sidebar = document.getElementById('mobileSidebar');
  const overlay = document.getElementById('sidebarOverlay');
  const btn = document.getElementById('mobileNavToggle');

  if (!sidebar || !overlay) return;

  const isOpen = sidebar.classList.contains('open');

  if (isOpen) {
    sidebar.classList.remove('open');
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  } else {
    sidebar.classList.add('open');
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
}


// Store Functions

/* Data sync listener */
window.addEventListener('storage', function (e) {
  if (e.key === 'ds_custom_products' || e.key === 'ds_custom_images' || e.key === 'ds_hidden_products' || e.key === 'ds_stock' || e.key === 'ds_sale_config') {
    if (typeof renderProducts === 'function') renderProducts();
    if (typeof renderStore === 'function') renderStore(); // updated to run renderStore
    if (typeof renderLaptops === 'function') renderLaptops();
    if (typeof renderDeals === 'function') renderDeals();
    const builderPage = document.getElementById('page-builder');
    if (builderPage && builderPage.classList.contains('active') && typeof renderBuilder === 'function') renderBuilder();
  }

  /* Indicator & Order sync */
  if (e.key && (e.key.includes('orders') || e.key.includes('cart'))) {
    renderNav();
  }
});

/* Product deletion listener */
window.addEventListener('ds:product:deleted', function (e) {
  const pid = e.detail?.productId;
  if (!pid) return;
  // Remove from cart
  try { DB.cartRemove(pid); } catch (err) { }
  // Remove from wishlist
  if (typeof _wishlist !== 'undefined' && Array.isArray(_wishlist)) {
    const idx = _wishlist.indexOf(pid);
    if (idx !== -1) {
      _wishlist.splice(idx, 1);
      if (typeof _saveWishlist === 'function') _saveWishlist(_wishlist);
    }
  }
  // Refresh UI
  renderNav();
  const active = document.querySelector('.page.active');
  if (active) {
    const page = active.id.replace('page-', '');
    if (page === 'cart' && typeof renderCart === 'function') renderCart();
    if (page === 'wishlist' && typeof renderWishlistPage === 'function') renderWishlistPage();
    if (page === 'store' && typeof renderStore === 'function') renderStore();
    if (page === 'builder' && typeof renderBuilder === 'function') renderBuilder();
  }
});

let _storeSearchTimer = null;
function debouncedRenderStore(delay = 180) {
  clearTimeout(_storeSearchTimer);
  _storeSearchTimer = setTimeout(() => {
    if (typeof renderStore === 'function') renderStore();
  }, delay);
}
window.debouncedRenderStore = debouncedRenderStore;

let _laptopSearchTimer = null;
function debouncedRenderLaptops(delay = 180) {
  clearTimeout(_laptopSearchTimer);
  _laptopSearchTimer = setTimeout(() => {
    if (typeof renderLaptops === 'function') renderLaptops();
  }, delay);
}
window.debouncedRenderLaptops = debouncedRenderLaptops;

function renderStore() {
  const stock = (function () { try { return JSON.parse(localStorage.getItem('ds_stock') || '{}'); } catch (e) { return {}; } })();
  const q = (document.getElementById('searchInput')?.value || '').toLowerCase();

  document.getElementById('filterBar').innerHTML = getStoreCategories().map(cat =>
    `<button class="filter-btn ${currentFilter === cat ? 'active' : ''}"
             onclick="setFilter('${cat}')">${cat}</button>`
  ).join('');

  // Merge catalog + any admin-added custom products
  const _cp = (function () { try { return JSON.parse(localStorage.getItem("ds_custom_products") || "[]"); } catch (e) { return []; } })();
  let items = [...(typeof _getAllProducts === 'function' ? _getAllProducts() : [])];
  // Filter laptops out of main grid
  if (currentFilter === 'All') {
    items = items.filter(p => p.cat !== 'Laptop');
  } else if (currentFilter === 'Laptop') {
    // Show laptops page
    showPage('laptops');
    return;
  } else {
    items = items.filter(p => p.cat === currentFilter);
  }
  if (q) items = items.filter(p =>
    p.name.toLowerCase().includes(q) ||
    p.specs.toLowerCase().includes(q) ||
    p.cat.toLowerCase().includes(q)
  );
  items = applySortFilter(items);

  // Set store subtitle
  const _storeSubEl = document.getElementById('storeSubtitle');
  if (_storeSubEl) {
    const totalComponents = _getAllProducts().filter(p => p.cat !== 'Laptop').length;
    _storeSubEl.textContent = totalComponents + ' products from top manufacturers';
  }

  document.getElementById('productsGrid').innerHTML = items.length
    ? items.map(p => {
      const wishlisted = isWishlisted(p.id);
      const status = getStockStatus(p.id);
      const isOOS = status === 'outofstock';
      const isSale = status === 'sale';
      const isLow = status === 'lowstock';

      const salePrice = getEffectivePrice(p.id);
      const isSaleActive = status === 'sale';

      const saleCfg = (function () { try { return JSON.parse(localStorage.getItem('ds_sale_config') || '{}'); } catch (e) { return {}; } })();
      const cfg = saleCfg[p.id] || {};
      const discountPct = cfg.discount || 0.15;

      // Stock indicator
      const qtyDisplay = typeof INVENTORY !== 'undefined' ? INVENTORY.getDisplayQty(p.id) : '';
      const qtyClass = isOOS ? 'inv-card-qty inv-card-qty-oos'
        : isLow ? 'inv-card-qty inv-card-qty-low'
          : 'inv-card-qty inv-card-qty-ok';
      const qtyPill = qtyDisplay
        ? `<div class="inv-card-qty-wrap"><span class="${qtyClass}">${qtyDisplay}</span></div>`
        : '';

      const _loggedIn = typeof getCurrentUser === 'function' && !!getCurrentUser();
      // Product click handler
      const _clickFn = p.cat === 'Laptop' ? `openLaptopDetail('${p.id}')` : `openProductModal('${p.id}')`;

      let saleBadgeHtml = '';
      if (isSale) {
        const pctLabel = Math.round(discountPct * 100);
        saleBadgeHtml = `<div class="stock-badge sale-badge">SALE &minus;${pctLabel}%</div>`;
        if (cfg.endDate) {
          const dateStr = formatMMDDYYYY(cfg.endDate);
          saleBadgeHtml += `<div class="sale-expiry-tag">Ends ${dateStr}</div>`;
        }
      } else if (stock[p.id] === 'sale' && cfg.startDate) {
        // It's manually marked 'sale' in DB but getStockStatus says normal because of future date
        const startStr = formatMMDDYYYY(cfg.startDate);
        saleBadgeHtml = `<div class="stock-badge future-badge">starts ${startStr}</div>`;
      }
      return `<div class="product-card${isOOS ? ' card-oos' : isLow ? ' card-lowstock' : ''}" data-pid="${p.id}" onclick="${_clickFn}">
          <div class="product-image-area">
            ${productImg(p.id, 'card')}
            ${saleBadgeHtml}
            ${isLow ? '<div class="stock-badge low-badge">LOW STOCK</div>' : ''}
            ${isOOS ? '<div class="stock-badge oos-badge">OUT OF STOCK</div>' : ''}
          </div>
          ${_loggedIn ? `<button class="wishlist-btn ${wishlisted ? 'wishlisted' : ''}" data-pid="${p.id}"
            onclick="event.stopPropagation();toggleWishlist('${p.id}',this)"
            title="${wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}"
            aria-label="${wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}">
            <svg width="15" height="15" viewBox="0 0 24 24"
                 fill="${wishlisted ? 'currentColor' : 'none'}"
                 stroke="currentColor" stroke-width="2"
                 stroke-linecap="round" stroke-linejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
          </button>` : ''}
          <div class="product-info">
            <div class="product-cat">${p.cat}</div>
            <div class="product-name">${p.name}</div>
            <div class="product-specs">${p.specs}</div>
            ${qtyPill}
            ${(function () {
          const bs = p.benchScore || 0;
          if (!bs) return '';
          let bc = '#6b7280', bl = '';
          if (bs >= 95) { bc = '#ef4444'; bl = 'Flagship'; }
          else if (bs >= 80) { bc = '#f97316'; bl = 'High-End'; }
          else if (bs >= 55) { bc = '#2563eb'; bl = 'Mid-Range'; }
          else if (bs >= 30) { bc = '#22c55e'; bl = 'Budget'; }
          else { bc = '#94a3b8'; bl = 'Entry'; }
          return `<div class="pdm-card-bench">
                <div class="pdm-card-bench-track">
                  <div class="pdm-card-bench-fill" style="width:${bs}%;background:${bc}"></div>
                </div>
                <span class="pdm-card-bench-label" style="color:${bc}">${bs} ${bl}</span>
              </div>`;
        })()}
            ${typeof getProductRatingBadge === 'function' ? getProductRatingBadge(p.id) : ''}
            <div class="product-footer">
              <div>
                ${isSale
          ? `<div style="display:flex;align-items:baseline;gap:0.4rem">
                       <div class="product-price" style="color:var(--yellow)">&#8369;${salePrice.toLocaleString()}</div>
                       <div style="font-size:0.72rem;color:var(--text3);text-decoration:line-through">&#8369;${Math.round(p.price * 57).toLocaleString()}</div>
                     </div>`
          : `<div class="product-price">&#8369;${Math.round(p.price * 57).toLocaleString()}</div>`
        }
              </div>
              <div style="display:flex;gap:0.4rem">
                <div></div>
                ${isOOS
          ? '<button class="add-cart-btn" style="opacity:0.4;cursor:not-allowed" disabled>Sold Out</button>'
          : `<button class="add-cart-btn" onclick="event.stopPropagation();addToCart('${p.id}'); _flyToCartAnim(event)">+ Add</button>`
        }
              </div>
            </div>
          </div>
        </div>`;
    }).join('')
    : `<div style="color:var(--text3);grid-column:1/-1;text-align:center;padding:3rem">
         ${currentSort === 'wishlist' ? 'Nothing saved yet' : 'No results'}
       </div>`;
}

function setFilter(cat) {
  currentFilter = cat;
  renderStore();
}


// Cart Functions 

function addToCart(productId, qty = 1, variantIdx = null) {
  let safeVIdx = (variantIdx !== null && variantIdx !== undefined && !isNaN(Number(variantIdx))) ? Number(variantIdx) : null;
  const safeQty = parseInt(qty, 10) || 1;

  const p = typeof getProduct === 'function' ? getProduct(productId) : null;
  if (safeVIdx === null && p && Array.isArray(p.variants) && p.variants.length > 0) {
    safeVIdx = 0;
  }

  // Check stock availability (including variant check)
  if (typeof INVENTORY !== 'undefined') {
    const cart = DB.getCart();
    const already = cart
      .filter(i => i.productId === productId && (i.variantIdx ?? null) === safeVIdx)
      .reduce((s, i) => s + i.qty, 0);
    const check = INVENTORY.canFulfill(productId, already + safeQty, safeVIdx);
    if (!check.ok) {
      showToast(check.message || 'Not enough stock available.', 'error');
      return false;
    }
  }

  DB.cartAdd(productId, safeQty, safeVIdx);
  renderNav();

  let msg = p ? p.name : 'Item';
  if (p && safeVIdx !== null && p.variants?.[safeVIdx]) {
    const v = p.variants[safeVIdx];
    const capLabel = v.label || (v.ram && v.storage ? `${v.ram >= 1000 ? (v.ram / 1000) + ' TB' : v.ram + ' GB'} RAM / ${v.storage >= 1000 ? (v.storage / 1000) + ' TB' : v.storage + ' GB'} SSD` : (v.capacity >= 1000 ? (v.capacity / 1000) + ' TB' : v.capacity + ' GB'));
    msg += ` (${capLabel})`;
  }
  showToast(msg + ' added to cart', 'success');
  return true;
}



function _getItemPricePHP(item) {
  if (!item) return 0;
  if (item.type === 'bundle' && item.slots) {
    return Object.entries(item.slots).reduce((sum, [slotKey, pid]) => {
      if (!pid || typeof pid !== 'string' || slotKey.endsWith('_variantIdx')) return sum;
      const p = typeof getProduct === 'function' ? getProduct(pid) : null;
      if (!p) return sum;
      const vIdx = item.slotVariants?.[slotKey] ?? item.slots?.[slotKey + '_variantIdx'] ?? null;
      if (vIdx !== null && typeof getComponentVariants === 'function') {
        const vars = getComponentVariants(p);
        if (vars && vars[vIdx] && vars[vIdx].price_php) {
          return sum + vars[vIdx].price_php;
        }
      }
      return sum + (p ? getEffectivePrice(pid) : 0);
    }, 0);
  }
  const p = typeof getProduct === 'function' ? getProduct(item.productId) : null;
  if (!p) return 0;
  if (item.variantIdx !== null && p.variants?.[item.variantIdx]) {
    return p.variants[item.variantIdx].price_php;
  }
  return getEffectivePrice(item.productId);
}

function _resolveItemPricePhp(item, order) {
  if (!item) return 0;
  if (item.price_php !== undefined && item.price_php !== null && !isNaN(Number(item.price_php)) && Number(item.price_php) > 0) {
    return Number(item.price_php);
  }

  if (item.isBundle || item.type === 'bundle') {
    if (item.bundleItems && Array.isArray(item.bundleItems) && item.bundleItems.length) {
      const bSum = item.bundleItems.reduce((acc, b) => {
        const bp = b.price_php || (b.productId && typeof getProduct === 'function' && getProduct(b.productId) ? getEffectivePrice(b.productId) : 0);
        if (bp > 0) return acc + bp;
        const rawB = typeof b.price === 'string' ? parseFloat(b.price.replace(/,/g, '')) : (Number(b.price) || 0);
        return acc + (rawB < 1000 && rawB > 0 ? Math.round(rawB * 57) : rawB);
      }, 0);
      if (bSum > 0) return bSum;
    }
    if (item.slots) {
      const bSum = Object.entries(item.slots).reduce((acc, [slotKey, pid]) => {
        if (!pid || typeof pid !== 'string' || slotKey.endsWith('_variantIdx')) return acc;
        const p = typeof getProduct === 'function' ? getProduct(pid) : null;
        if (!p) return acc;
        const vIdx = item.slotVariants?.[slotKey] ?? item.slots?.[slotKey + '_variantIdx'] ?? null;
        if (vIdx !== null && typeof getComponentVariants === 'function') {
          const vars = getComponentVariants(p);
          if (vars && vars[vIdx] && vars[vIdx].price_php) {
            return acc + vars[vIdx].price_php;
          }
        }
        return acc + (p ? (typeof getEffectivePrice === 'function' ? getEffectivePrice(pid) : (p.price || 0)) : 0);
      }, 0);
      if (bSum > 0) return bSum;
    }
  }

  if (item.productId && typeof getProduct === 'function') {
    const p = getProduct(item.productId);
    if (p && typeof getEffectivePrice === 'function') {
      const eff = getEffectivePrice(item.productId);
      if (eff > 0) return eff;
    }
  }

  const pPrice = typeof item.price === 'string' ? parseFloat(item.price.replace(/,/g, '')) : (Number(item.price) || 0);
  const ordTotal = typeof order?.total === 'string' ? parseFloat(order.total.replace(/,/g, '')) : (Number(order?.total) || 0);

  if (ordTotal > 500 && pPrice > 0 && (pPrice * (item.qty || 1)) < (ordTotal * 0.45)) {
    return Math.round(pPrice * 57);
  }

  if (ordTotal > 500 && pPrice > 0 && Math.abs(pPrice - (ordTotal / 1.12)) < Math.abs((pPrice * 57) - (ordTotal / 1.12))) {
    return Math.round(pPrice);
  }

  return pPrice < 2500 && pPrice > 0 ? Math.round(pPrice * 57) : Math.round(pPrice);
}

window._editingCartBundleId = null;

function editCartBundle(bundleId) {
  const cart = DB.getCart();
  const bundle = cart.find(i => (i.id && i.id === bundleId) || (i.type === 'bundle' && i.id === bundleId));
  if (!bundle || !bundle.slots) {
    showToast('Bundle not found in cart', 'error');
    return;
  }

  window._editingCartBundleId = bundleId;
  const buildToLoad = { ...bundle.slots };
  if (bundle.slotVariants) {
    Object.entries(bundle.slotVariants).forEach(([slot, vIdx]) => {
      buildToLoad[slot + '_variantIdx'] = vIdx;
    });
  }
  DB.buildSave(buildToLoad);
  showPage('builder');
  renderBuilder();
  showToast('Loaded ' + (bundle.name || 'Custom PC Build') + ' into PC Builder. Make your changes and click "Update Bundle in Cart".', 'info');

  const slotsEl = document.getElementById('builderSlots');
  if (slotsEl) slotsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cancelBundleEdit() {
  window._editingCartBundleId = null;
  renderBuilder();
  showToast('Bundle editing cancelled', 'info');
}

function toggleBundleParts(bundleId, toggleEl) {
  const list = document.getElementById('bundle-parts-' + bundleId);
  if (!list) return;
  const isHidden = (list.style.display === 'none' || !list.style.display);
  list.style.display = isHidden ? 'flex' : 'none';
  if (toggleEl) {
    toggleEl.classList.toggle('expanded', isHidden);
    const count = list.querySelectorAll('.cart-bundle-part-row').length;
    const labelSpan = toggleEl.querySelector('span');
    if (labelSpan) {
      labelSpan.textContent = isHidden ? `Hide components (${count})` : `View components (${count})`;
    }
  }
}

function updateQty(idOrPid, delta, variantIdx = null) {
  /* When increasing, check available stock first */
  if (delta > 0 && typeof INVENTORY !== 'undefined') {
    const cart = DB.getCart();
    const item = cart.find(i => (i.id && i.id === idOrPid) || (i.productId === idOrPid && (i.variantIdx ?? null) === (variantIdx ?? null)));
    if (item) {
      if (item.type === 'bundle' && item.slots) {
        const testCart = cart.map(i => i === item ? { ...i, qty: i.qty + delta } : i);
        const problems = INVENTORY.validateCart(testCart);
        if (problems.length) {
          showToast('Stock issue for bundle: ' + problems.map(p => p.message).join(', '), 'error');
          return;
        }
      } else if (item.productId) {
        const check = INVENTORY.canFulfill(item.productId, (item.qty || 0) + delta, item.variantIdx ?? null);
        if (!check.ok) {
          showToast(check.message || 'Not enough stock available.', 'error');
          return;
        }
      }
    }
  }

  DB.cartUpdateQty(idOrPid, delta, variantIdx);
  renderCart();
  renderNav();
}

function removeFromCart(idOrPid, variantIdx = null) {
  // If the removed bundle was being edited, reset editing state
  if (window._editingCartBundleId && window._editingCartBundleId === idOrPid) {
    window._editingCartBundleId = null;
  }
  DB.cartRemove(idOrPid, variantIdx);
  renderCart();
  renderNav();
}

/* Ghost dot animation */
function _flyToCartAnim(event) {
  const ghost = document.getElementById('flyCartGhost');
  const cartBtn = document.getElementById('navCartBtn');
  if (!ghost || !cartBtn || !event) return;

  // Determine start position
  let startX, startY;
  if (event && event.clientX) {
    startX = event.clientX;
    startY = event.clientY;
  } else {
    // Fallback: center of viewport
    startX = window.innerWidth / 2;
    startY = window.innerHeight / 2;
  }

  const cartRect = cartBtn.getBoundingClientRect();
  const endX = cartRect.left + cartRect.width / 2;
  const endY = cartRect.top + cartRect.height / 2;

  ghost.style.left = startX + 'px';
  ghost.style.top = startY + 'px';
  ghost.classList.remove('animate');
  void ghost.offsetWidth; // force reflow

  // Animate using Web Animations API for precise control
  const anim = ghost.animate([
    { left: startX + 'px', top: startY + 'px', opacity: 1, transform: 'scale(1)' },
    { left: ((startX + endX) / 2) + 'px', top: (Math.min(startY, endY) - 50) + 'px', opacity: 0.8, transform: 'scale(0.7)', offset: 0.5 },
    { left: endX + 'px', top: endY + 'px', opacity: 0, transform: 'scale(0.2)' }
  ], {
    duration: 550,
    easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
    fill: 'forwards'
  });

  ghost.style.opacity = '1';
  anim.onfinish = () => {
    ghost.style.opacity = '0';
  };
}

function renderCart() {
  const el = document.getElementById('cartContent');

  const cart = DB.getCart();

  /* Auto-clean orphaned cart items (products that no longer exist, or bundles with no valid slots) */
  const orphaned = cart.filter(item => {
    if (item.type === 'bundle') {
      const pids = Object.values(item.slots || {}).filter(Boolean);
      return pids.length === 0;
    }
    return !getProduct(item.productId);
  });
  if (orphaned.length) {
    orphaned.forEach(item => DB.cartRemove(item.id || item.productId));
    renderNav();
    /* Re-read cleaned cart */
    return renderCart();
  }

  if (!cart.length) {
    el.innerHTML = `<div class="empty-state">
      <h3>Cart is empty</h3>
      <p>Browse components or start a custom build</p><br>
      <div style="display:flex;gap:0.75rem;justify-content:center;flex-wrap:wrap">
        <button class="btn-primary" onclick="showPage('store')">Shop Now</button>
        <button class="btn-secondary" onclick="showPage('builder')">PC Builder</button>
      </div>
    </div>`;
    return;
  }

  // Validate all items
  const cartProblems = typeof INVENTORY !== 'undefined' ? INVENTORY.validateCart(cart) : [];
  const problemIds = new Set(cartProblems.map(p => p.productId));

  const rows = cart.map(item => {
    // 1. Bundle Item Rendering
    if (item.type === 'bundle') {
      const slotEntries = Object.entries(item.slots || {}).filter(([k, pid]) => Boolean(pid) && !k.endsWith('_variantIdx'));
      const bundleUnitPrice = _getItemPricePHP(item);
      const casePid = item.slots ? item.slots.Case : null;
      const caseProd = casePid ? getProduct(casePid) : null;

      const bundleHasStockIssue = slotEntries.some(([slotKey, pid]) => problemIds.has(pid));
      const bundleOosLabel = bundleHasStockIssue
        ? `<span class="cart-item-oos-label">Stock Issue</span>`
        : '';

      const partRows = slotEntries.map(([slotKey, pid]) => {
        const p = getProduct(pid);
        let eff = p ? getEffectivePrice(pid) : 0;
        let variantBadge = '';
        const vIdx = item.slotVariants?.[slotKey] ?? item.slots?.[slotKey + '_variantIdx'] ?? null;
        if (p && vIdx !== null && typeof getComponentVariants === 'function') {
          const vars = getComponentVariants(p);
          if (vars && vars[vIdx]) {
            if (vars[vIdx].price_php) eff = vars[vIdx].price_php;
            const vName = (vars[vIdx].name || vars[vIdx].label || (vars[vIdx].capacity ? vars[vIdx].capacity + ' GB' : '')).toString().replace(/^undefined$/i, '').trim();
            if (vName) {
              variantBadge = ` <span style="font-size:0.75rem; color:var(--accent); font-weight:600;">(${vName})</span>`;
            }
          }
        }
        return `
          <div class="cart-bundle-part-row">
            <span class="cart-bundle-slot-tag">${slotKey}</span>
            <span class="cart-bundle-part-name">${p ? p.name : pid}${variantBadge}</span>
            <span class="cart-bundle-part-price">&#8369;${eff.toLocaleString()}</span>
          </div>`;
      }).join('');

      return `<div class="cart-item cart-item-bundle${bundleHasStockIssue ? ' cart-item-oos' : ''}">
        <div class="cart-item-img cart-item-bundle-img">
          ${caseProd ? productImg(caseProd.id, 'cart') : `<div class="bundle-icon-wrap"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><circle cx="12" cy="14" r="4"/><line x1="12" y1="6" x2="12.01" y2="6"/></svg></div>`}
        </div>
        <div class="cart-item-info">
          <div class="cart-bundle-title-row">
            <div class="cart-item-name">${item.name || 'Custom PC Build'}${bundleOosLabel}</div>
            <span class="cart-bundle-badge">BUNDLE</span>
          </div>
          <div class="cart-item-sub">${slotEntries.length} Component${slotEntries.length !== 1 ? 's' : ''} Included</div>
          
          <button type="button" class="cart-bundle-parts-toggle" onclick="toggleBundleParts('${item.id}', this)">
            <span>View components (${slotEntries.length})</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <div class="cart-bundle-parts-list" id="bundle-parts-${item.id}" style="display:none">
            ${partRows}
          </div>
        </div>

        <div class="cart-bundle-actions">
          <button class="btn-edit-bundle" onclick="editCartBundle('${item.id}')" title="Edit this build in PC Builder">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 20h9"/>
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
            </svg>
            <span>Edit Build</span>
          </button>
        </div>

        <div class="cart-item-qty">
          <button class="qty-btn" onclick="updateQty('${item.id}',-1)">&minus;</button>
          <span class="qty-val">${item.qty}</span>
          <button class="qty-btn" onclick="updateQty('${item.id}',+1)" ${bundleHasStockIssue ? 'disabled' : ''}>+</button>
        </div>
        <div class="cart-item-price">&#8369;${(bundleUnitPrice * item.qty).toLocaleString()}</div>
        <button class="remove-btn" onclick="removeFromCart('${item.id}')" title="Remove bundle">Remove</button>
      </div>`;
    }

    // 2. Standard Individual Product
    const p = getProduct(item.productId);
    if (!p) return '';

    let effectivePrice = getEffectivePrice(item.productId);
    let variantLabel = '';

    // Handle variants
    if (item.variantIdx !== null && p.variants?.[item.variantIdx]) {
      const v = p.variants[item.variantIdx];
      effectivePrice = v.price_php;
      const type = p.cat === 'RAM' ? 'RAM' : p.cat === 'Storage' ? 'Storage' : '';
      const capLabel = v.label || (v.ram && v.storage ? `${v.ram >= 1000 ? (v.ram / 1000) + ' TB' : v.ram + ' GB'} RAM / ${v.storage >= 1000 ? (v.storage / 1000) + ' TB' : v.storage + ' GB'} SSD` : `${v.capacity >= 1000 ? (v.capacity / 1000) + ' TB' : v.capacity + ' GB'} ${type}`.trim());
      variantLabel = ` · <span style="color:var(--accent);font-weight:600">${capLabel}</span>`;
    }

    const itemKey = item.variantIdx !== null && item.variantIdx !== undefined ? `${item.productId}__v${item.variantIdx}` : item.productId;
    const prob = cartProblems.find(x => x.key === itemKey || (x.productId === item.productId && (x.variantIdx ?? null) === (item.variantIdx ?? null)));
    const hasStockIssue = !!prob || problemIds.has(itemKey);
    const oosLabel = hasStockIssue
      ? `<span class="cart-item-oos-label">${prob?.available === 0 ? 'Out of Stock' : 'Low Stock'}</span>`
      : '';

    const varIdxArg = item.variantIdx !== null ? `, ${item.variantIdx}` : '';

    return `<div class="cart-item${hasStockIssue ? ' cart-item-oos' : ''}">
      <div class="cart-item-img">
        ${productImg(p.id, 'cart')}
      </div>
      <div class="cart-item-info">
        <div class="cart-item-name">${p.name}${oosLabel}</div>
        <div class="cart-item-sub">${p.cat}${variantLabel}</div>
      </div>
      <div class="cart-item-qty">
        <button class="qty-btn" onclick="updateQty('${p.id}',-1${varIdxArg})">&minus;</button>
        <span class="qty-val">${item.qty}</span>
        <button class="qty-btn" onclick="updateQty('${p.id}',+1${varIdxArg})" ${hasStockIssue ? 'disabled' : ''}>+</button>
      </div>
      <div class="cart-item-price">&#8369;${(effectivePrice * item.qty).toLocaleString()}</div>
      <button class="remove-btn" onclick="removeFromCart('${p.id}'${varIdxArg})" title="Remove item">Remove</button>
    </div>`;
  }).join('');

  /* Cart alert HTML */
  const alertHtml = cartProblems.length
    ? `<div class="inv-cart-alert visible">
        <div class="inv-cart-alert-title">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          Stock Availability Issue
        </div>
        <ul class="inv-cart-alert-list">
          ${cartProblems.map(p => `<li class="inv-cart-alert-item">${p.name}: ${p.message}</li>`).join('')}
        </ul>
      </div>`
    : '';

  const sub = cart.reduce((s, item) => {
    return s + (_getItemPricePHP(item) / 57 * (item.qty || 1));
  }, 0);
  const shipping = 0;
  const total = sub;

  el.innerHTML = `
    ${alertHtml}
    <div class="cart-items">${rows}</div>
    <div class="cart-summary">
      <div class="summary-lines">
        <div class="summary-line"><span>Subtotal</span><span>&#8369;${Math.round(sub * 57).toLocaleString()}</span></div>
        <div class="summary-line"><span>Shipping</span><span style="color:var(--green);font-weight:600">FREE</span></div>
        <div class="summary-line total"><span>Total</span><span>&#8369;${Math.round(total * 57).toLocaleString()}</span></div>
      </div>
      <button class="btn-primary" style="width:100%" onclick="openCheckout()">Checkout &rarr;</button>
    </div>`;
}


// Checkout & Orders 

/* Toggle summary */
function toggleOrderSummary() {
  const panel = document.getElementById('coSummaryPanel');
  const arrow = document.getElementById('coSummaryArrow');
  const open = panel.style.display === 'none';
  panel.style.display = open ? 'block' : 'none';
  arrow.innerHTML = open ? '&#9650;' : '&#9660;';
}

function updateCheckoutPaymentDisplay() {
  const methodInput = document.getElementById('selectedPaymentMethod');
  const method = methodInput ? methodInput.value : '';

  const card = document.getElementById('coPaymentCard');
  const icon = document.getElementById('coPaymentCardIcon');
  const title = document.getElementById('coPaymentCardTitle');
  const sub = document.getElementById('coPaymentCardSub');
  const tag = document.getElementById('coPaymentStatusTag');
  const action = document.getElementById('coPaymentCardAction');
  const btnText = document.getElementById('coPlaceOrderBtnText');
  const stepPayment = document.getElementById('dsStepPayment');
  const line2 = document.getElementById('dsLine2');

  const cart = (typeof DB !== 'undefined' && DB.getCart) ? DB.getCart() : [];
  const subPHP = cart.reduce((s, item) => s + ((typeof _getItemPricePHP === 'function' ? _getItemPricePHP(item) : 0) * (item.qty || 1)), 0);
  let discountPHP = 0;
  if (window._appliedPromo) {
    if (window._appliedPromo.type === 'percent') {
      discountPHP = subPHP * (window._appliedPromo.value / 100);
    } else {
      discountPHP = Number(window._appliedPromo.value) || 0;
    }
  }
  const totalPHP = Math.max(0, subPHP - discountPHP);

  if (method) {
    if (card) card.classList.add('selected');
    if (stepPayment) {
      stepPayment.classList.add('done');
      stepPayment.classList.remove('active');
    }
    if (line2) line2.classList.add('active');

    if (tag) {
      tag.innerHTML = '<span style="color:#10b981;font-weight:700">&#10003; Ready</span>';
    }

    if (action) {
      action.innerHTML = '<span>Change</span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg>';
    }

    if (btnText) {
      btnText.textContent = 'Place Order \u2022 \u20B1' + Math.round(totalPHP).toLocaleString();
    }

    if (method === 'gcash') {
      if (icon) icon.innerHTML = '<img src="https://wp.logos-download.com/wp-content/uploads/2020/06/GCash_Logo.png?dl" alt="GCash" style="height:20px;max-width:32px;object-fit:contain;">';
      if (title) title.textContent = 'GCash e-Wallet';
      if (sub) sub.textContent = 'Instant & secure checkout via GCash';
    } else if (method === 'paymaya' || method === 'maya') {
      if (icon) icon.innerHTML = '<img src="https://www.logo.wine/a/logo/Maya_(mobile_wallet)/Maya_(mobile_wallet)-Logo.wine.svg" alt="Maya" style="height:22px;max-width:34px;object-fit:contain;">';
      if (title) title.textContent = 'Maya e-Wallet';
      if (sub) sub.textContent = 'Instant & secure checkout via Maya';
    } else if (method === 'cod') {
      if (icon) icon.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><line x1="6" y1="12" x2="6.01" y2="12"/><line x1="18" y1="12" x2="18.01" y2="12"/></svg>';
      if (title) title.textContent = 'Cash on Delivery (COD)';
      if (sub) sub.textContent = 'Pay with cash upon arrival at your doorstep';
    } else if (method === 'pickup') {
      if (icon) icon.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>';
      if (title) title.textContent = 'In-Store Pickup (Pay on Pickup)';
      if (sub) sub.textContent = 'Collect at DigiSpex HQ & inspect before paying';
    } else {
      if (icon) icon.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>';
      if (title) title.textContent = method.toUpperCase();
      if (sub) sub.textContent = 'Selected payment method';
    }
  } else {
    if (card) card.classList.remove('selected');
    if (stepPayment) {
      stepPayment.classList.remove('done');
      stepPayment.classList.remove('active');
    }
    if (line2) line2.classList.remove('active');

    if (tag) {
      tag.textContent = 'Required';
      tag.style.color = '';
    }

    if (icon) {
      icon.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>';
    }

    if (title) title.textContent = 'Select Payment Method';
    if (sub) sub.textContent = 'GCash, Maya, Cash on Delivery, or Store Pickup';

    if (action) {
      action.innerHTML = '<span>Choose</span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg>';
    }

    if (btnText) {
      btnText.textContent = 'Proceed to Payment';
    }
  }
}

function handleCheckoutSubmit(e) {
  if (e) e.preventDefault();

  const form = document.getElementById('checkoutForm');
  if (form && !form.checkValidity()) {
    form.reportValidity();
    return;
  }

  const method = document.getElementById('selectedPaymentMethod')?.value || '';
  if (!method) {
    if (typeof openPaymentReview === 'function') {
      openPaymentReview();
    }
    return;
  }

  placeOrder(e);
}

function _populateOrderSummary() {
  const cart = DB.getCart();
  const subPHP = cart.reduce((s, item) => {
    return s + (_getItemPricePHP(item) * (item.qty || 1));
  }, 0);

  let discountPHP = 0;
  if (window._appliedPromo) {
    if (window._appliedPromo.type === 'percent') {
      discountPHP = subPHP * (window._appliedPromo.value / 100);
    } else {
      discountPHP = Number(window._appliedPromo.value) || 0;
    }
  }

  const selectedMethod = document.getElementById('selectedPaymentMethod')?.value || '';
  const isPickup = selectedMethod === 'pickup';
  const hasBundle = cart.some(item => item.type === 'bundle' || item.isBundle);

  const discountedSub = Math.max(0, subPHP - discountPHP);
  let shippingPHP = 0;
  const totalPHP = discountedSub + shippingPHP;

  document.getElementById('coSummaryTotal').innerHTML = '&#8369;' + Math.round(totalPHP).toLocaleString();

  document.getElementById('coSummaryItems').innerHTML = cart.map(item => {
    if (item.type === 'bundle') {
      const eff = _getItemPricePHP(item);
      const partCount = Object.values(item.slots || {}).filter(Boolean).length;
      return '<div class="co-sum-item">'
        + '<span class="co-sum-name">' + (item.name || 'Custom PC Build') + ' <small style="color:var(--accent)">(' + partCount + ' parts)</small>' + (item.qty > 1 ? ' &times;' + item.qty : '') + '</span>'
        + '<span class="co-sum-price">&#8369;' + (eff * item.qty).toLocaleString() + '</span>'
        + '</div>';
    }
    const p = getProduct(item.productId);
    if (!p) return '';
    const eff = _getItemPricePHP(item);
    return '<div class="co-sum-item">'
      + '<span class="co-sum-name">' + p.name + (item.qty > 1 ? ' &times;' + item.qty : '') + '</span>'
      + '<span class="co-sum-price">&#8369;' + (eff * item.qty).toLocaleString() + '</span>'
      + '</div>';
  }).join('');

  let discountRow = '';
  if (window._appliedPromo) {
    discountRow = `<div class="co-sum-row"><span style="color:var(--accent)">Promo Discount (${window._appliedPromo.code})</span><span style="color:var(--accent)">-&#8369;${Math.round(discountPHP).toLocaleString()}</span></div>`;
  }

  const shippingLabel = (shippingPHP === 0 
    ? '<span style="color:var(--green)">FREE (' + (isPickup ? 'Store Pickup' : 'GenSan Delivery') + ')</span>' 
    : '&#8369;' + Math.round(shippingPHP).toLocaleString() + ' <small style="color:var(--text3);font-size:0.72rem">(' + (hasBundle ? 'Provincial Rig' : 'Provincial Courier') + ')</small>');

  document.getElementById('coSummaryBreakdown').innerHTML =
    '<div class="co-sum-row"><span>Subtotal</span><span>&#8369;' + Math.round(subPHP).toLocaleString() + '</span></div>' +
    discountRow +
    '<div class="co-sum-row"><span>Shipping' + (isPickup ? ' (Store Pickup)' : '') + '</span><span>' + shippingLabel + '</span></div>' +
    '<div class="co-sum-total-row"><span>Total</span><span>&#8369;' + Math.round(totalPHP).toLocaleString() + '</span></div>';

  if (typeof updateCheckoutPaymentDisplay === 'function') {
    updateCheckoutPaymentDisplay();
  }
}

function isPromoDateActive(startDateStr, endDateStr) {
  const now = new Date();

  if (startDateStr) {
    const start = new Date(startDateStr);
    if (!isNaN(start.getTime())) {
      const hasSpecificTime = String(startDateStr).includes('T') || String(startDateStr).includes(':');
      if (hasSpecificTime) {
        // Parse nominal wall-clock time from the string components (in case server/database timezone offset shifted it)
        const match = String(startDateStr).match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?/);
        let wallClockStartMs = start.getTime();
        if (match) {
          const [, y, m, d, hr, mn, sc] = match;
          wallClockStartMs = new Date(Number(y), Number(m) - 1, Number(d), Number(hr), Number(mn), Number(sc || 0), 0).getTime();
        }

        // Active if current time has reached EITHER the strict timestamp OR the nominal wall-clock timestamp
        const effectiveStart = Math.min(start.getTime(), wallClockStartMs);
        if (now.getTime() < effectiveStart) {
          return { active: false, reason: 'not_yet_active' };
        }
      } else {
        const datePartMatch = String(startDateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
        let startDayMs;
        if (datePartMatch) {
          const [, y, m, d] = datePartMatch;
          startDayMs = new Date(Number(y), Number(m) - 1, Number(d), 0, 0, 0, 0).getTime();
        } else {
          startDayMs = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 0, 0, 0, 0).getTime();
        }
        const todayStartMs = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();

        if (startDayMs > todayStartMs) {
          return { active: false, reason: 'not_yet_active' };
        }
      }
    }
  }

  if (endDateStr) {
    const end = new Date(endDateStr);
    if (!isNaN(end.getTime())) {
      const hasSpecificTime = String(endDateStr).includes('T') || String(endDateStr).includes(':');
      if (hasSpecificTime) {
        const match = String(endDateStr).match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?/);
        let wallClockEndMs = end.getTime();
        if (match) {
          const [, y, m, d, hr, mn, sc] = match;
          wallClockEndMs = new Date(Number(y), Number(m) - 1, Number(d), Number(hr), Number(mn), Number(sc || 59), 999).getTime();
        }
        const effectiveEnd = Math.max(end.getTime(), wallClockEndMs);

        if (now.getTime() > effectiveEnd) {
          return { active: false, reason: 'expired' };
        }
      } else {
        const datePartMatch = String(endDateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
        let endDayMs;
        if (datePartMatch) {
          const [, y, m, d] = datePartMatch;
          endDayMs = new Date(Number(y), Number(m) - 1, Number(d), 23, 59, 59, 999).getTime();
        } else {
          endDayMs = new Date(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59, 999).getTime();
        }
        const effectiveEnd = Math.max(end.getTime(), endDayMs);

        if (now.getTime() > effectiveEnd) {
          return { active: false, reason: 'expired' };
        }
      }
    }
  }

  return { active: true };
}
window.isPromoDateActive = isPromoDateActive;

function getPromoUsageFromOrders(code) {
  if (!code) return { count: 0, users: [] };
  const cleanCode = String(code).trim().toUpperCase();
  let rawOrders = [];
  try {
    if (typeof DB !== 'undefined' && DB.getOrders) {
      const dbO = DB.getOrders();
      if (Array.isArray(dbO)) rawOrders.push(...dbO);
    } else if (typeof _getAllOrders === 'function') {
      const allO = _getAllOrders();
      if (Array.isArray(allO)) rawOrders.push(...allO);
    }
  } catch (e) { }

  try {
    Object.keys(localStorage).forEach(k => {
      if (k.endsWith('orders')) {
        try {
          const parsed = JSON.parse(localStorage.getItem(k) || '[]');
          if (Array.isArray(parsed)) rawOrders.push(...parsed);
        } catch (e) { }
      }
    });
  } catch (e) { }

  if (Array.isArray(window._cachedRemoteOrders)) {
    rawOrders.push(...window._cachedRemoteOrders);
  }

  // Deduplicate orders strictly by unique ID so orders found in multiple stores are never counted twice
  const dedupedMap = new Map();
  rawOrders.forEach(o => {
    if (o && (o.id || o.order_id)) {
      const idKey = String(o.id || o.order_id).trim().toUpperCase();
      if (!dedupedMap.has(idKey)) {
        dedupedMap.set(idKey, o);
      }
    }
  });
  const orders = Array.from(dedupedMap.values());

  const matchingOrders = orders.filter(o => {
    if (!o || o.status === 'cancelled') return false;
    const directCode = String(o.promo_code || o.promoCode || '').trim().toUpperCase();
    if (directCode === cleanCode) return true;
    if (typeof o.notes === 'string' && o.notes.toUpperCase().includes(`[PROMO:${cleanCode}]`)) return true;
    if (Array.isArray(o.items) && o.items.some(it => String(it?.promo_code || it?.promoCode || '').trim().toUpperCase() === cleanCode)) return true;
    return false;
  });

  const users = matchingOrders.map(o => o.userId || o.user_id || o.email || o.customer_email || o.customer).filter(Boolean);
  return {
    count: matchingOrders.length,
    users: Array.from(new Set(users))
  };
}
window.getPromoUsageFromOrders = getPromoUsageFromOrders;

async function fetchRealtimePromoUsage(code) {
  if (!code) return { count: 0, users: [] };
  const cleanCode = String(code).trim().toUpperCase();

  if (window.SBClient) {
    try {
      const { data: remoteOrders, error } = await window.SBClient
        .from('orders')
        .select('id, user_id, customer_email, customer_name, status, notes, items')
        .neq('status', 'cancelled');

      if (!error && Array.isArray(remoteOrders)) {
        window._cachedRemoteOrders = remoteOrders;
      }
    } catch (err) {
      console.warn('[SB] fetchRealtimePromoUsage error:', err);
    }
  }
  return getPromoUsageFromOrders(cleanCode);
}
window.fetchRealtimePromoUsage = fetchRealtimePromoUsage;

function recordPromoUsage(code, user) {
  if (!code) return;
  try {
    const cleanCode = String(code).trim().toUpperCase();
    const promos = JSON.parse(localStorage.getItem('ds_promo_codes') || '[]');
    const promo = promos.find(p => p.code?.trim().toUpperCase() === cleanCode);
    if (!promo) return;

    if (!Array.isArray(promo.usedBy)) promo.usedBy = [];
    const identifier = (typeof user === 'object' && user) ? (user.id || user.email || user.username) : (user || null);
    if (identifier && !promo.usedBy.includes(identifier)) {
      promo.usedBy.push(identifier);
    }

    const orderStats = getPromoUsageFromOrders(cleanCode);
    const calculatedCount = Math.max(orderStats.count, promo.usedBy.length, 1);
    promo.timesUsed = calculatedCount;
    promo.times_used = calculatedCount;

    localStorage.setItem('ds_promo_codes', JSON.stringify(promos));
    if (typeof SB !== 'undefined' && SB.pushPromoCode) {
      SB.pushPromoCode(promo);
    }
  } catch (err) {
    console.error('Error recording promo usage:', err);
  }
}

async function applyPromoCode() {
  const inputEl = document.getElementById('coPromoCodeInput');
  const code = inputEl ? inputEl.value.trim().toUpperCase() : '';
  const msgEl = document.getElementById('coPromoMsg');
  if (!code) {
    if (msgEl) msgEl.innerHTML = '<span style="color:var(--red)">Please enter a promo code</span>';
    return;
  }

  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user) {
    window._appliedPromo = null;
    if (msgEl) msgEl.innerHTML = '<span style="color:var(--red)">Please sign in to your account to use promo codes</span>';
    _populateOrderSummary();
    return;
  }

  if (msgEl) msgEl.innerHTML = '<span style="color:var(--text3)">Checking promo code...</span>';

  // Live Server Sync: refresh promo definitions directly from Supabase so usageLimit is never lost
  let remoteChecked = false;
  let remoteActiveCodes = null;
  if (window.SBClient) {
    try {
      const { data: remotePromos, error } = await window.SBClient.from('promo_codes').select('*');
      if (!error && Array.isArray(remotePromos)) {
        remoteChecked = true;
        remoteActiveCodes = new Set(remotePromos.map(p => String(p.code || '').trim().toUpperCase()));
        if (remotePromos.length === 0) {
          localStorage.setItem('ds_promo_codes', '[]');
        } else {
          let localPromos = [];
          try { localPromos = JSON.parse(localStorage.getItem('ds_promo_codes') || '[]'); } catch(e) {}
          const merged = remotePromos.map(p => {
            let meta = {};
            let baseType = p.type || 'percent';
            if (typeof p.type === 'string') {
              if (p.type.startsWith('json:')) {
                try { meta = JSON.parse(p.type.slice(5)); baseType = meta.baseType || 'percent'; } catch(e) {}
              } else if (p.type.startsWith('{')) {
                try { meta = JSON.parse(p.type); baseType = meta.baseType || 'percent'; } catch(e) {}
              }
            }
            const existing = localPromos.find(lp => lp.code?.trim().toUpperCase() === p.code?.trim().toUpperCase());
            const rawLimit = p.usage_limit != null ? p.usage_limit : (p.usageLimit != null ? p.usageLimit : (meta.usageLimit != null ? meta.usageLimit : (existing?.usageLimit != null ? existing.usageLimit : null)));
            const startDate = p.start_date || p.startDate || meta.startDate || existing?.startDate || null;
            const endDate = p.end_date || p.endDate || meta.endDate || existing?.endDate || null;
            return {
              code: p.code,
              type: baseType,
              value: p.value,
              startDate,
              endDate,
              usageLimit: rawLimit != null && rawLimit !== '' ? Number(rawLimit) : null,
              timesUsed: existing?.timesUsed || 0,
              usedBy: existing?.usedBy || []
            };
          });
          localStorage.setItem('ds_promo_codes', JSON.stringify(merged));
        }
      }
    } catch(err) {
      console.warn('[SB] Failed to refresh promos in applyPromoCode:', err);
    }
  }

  // If live server confirmed this promo is not in active promos, reject immediately
  if (remoteChecked && remoteActiveCodes && !remoteActiveCodes.has(code)) {
    window._appliedPromo = null;
    if (msgEl) msgEl.innerHTML = '<span style="color:var(--red)">Invalid promo code</span>';
    _populateOrderSummary();
    return;
  }

  const promos = JSON.parse(localStorage.getItem('ds_promo_codes') || '[]');
  const promo = promos.find(p => p.code?.trim().toUpperCase() === code);

  if (promo) {
    const dateStatus = isPromoDateActive(promo.startDate, promo.endDate);
    if (!dateStatus.active) {
      window._appliedPromo = null;
      if (msgEl) {
        msgEl.innerHTML = dateStatus.reason === 'not_yet_active'
          ? '<span style="color:var(--red)">Promo code is not yet active</span>'
          : '<span style="color:var(--red)">Promo code has expired</span>';
      }
      _populateOrderSummary();
      return;
    }

    // Get real-world usage stats across all customers on live server
    const orderStats = await fetchRealtimePromoUsage(code);
    const rawLimit = promo.usageLimit != null ? promo.usageLimit : (promo.usage_limit != null ? promo.usage_limit : null);
    const limit = (rawLimit != null && rawLimit !== '' && Number(rawLimit) > 0) ? Number(rawLimit) : null;

    const timesUsed = Math.max(
      orderStats.count,
      Array.isArray(promo.usedBy) ? promo.usedBy.length : 0
    );

    // Check usage limit
    if (limit != null && timesUsed >= limit) {
      window._appliedPromo = null;
      if (msgEl) msgEl.innerHTML = `<span style="color:var(--red)">This voucher has reached its maximum usage limit (${limit}/${limit})</span>`;
      _populateOrderSummary();
      return;
    }

    // Check 1 per account rule
    const userIdentifiers = [user.id, user.email, user.username, user.name].filter(Boolean);
    const promoUsedBy = Array.isArray(promo.usedBy) ? promo.usedBy : [];
    const alreadyUsed = userIdentifiers.some(uid => promoUsedBy.includes(uid) || orderStats.users.includes(uid));

    if (alreadyUsed) {
      window._appliedPromo = null;
      if (msgEl) msgEl.innerHTML = '<span style="color:var(--red)">You have already used this voucher (limit 1 per account)</span>';
      _populateOrderSummary();
      return;
    }

    window._appliedPromo = promo;
    const discountText = promo.type === 'percent' ? `${promo.value}% OFF` : `\u20b1${Number(promo.value).toLocaleString()} OFF`;
    const limitInfo = limit ? ` (${timesUsed}/${limit} used)` : '';
    if (msgEl) msgEl.innerHTML = `<span style="color:var(--green);font-weight:600">✓ Promo applied: ${discountText}${limitInfo}</span>`;
    _populateOrderSummary();
  } else {
    window._appliedPromo = null;
    if (msgEl) msgEl.innerHTML = '<span style="color:var(--red)">Invalid promo code</span>';
    _populateOrderSummary();
  }
}
window.applyPromoCode = applyPromoCode;


/* Payment methods */
function _bindPaymentMethods() {
  document.querySelectorAll('input[name="paymentMethod"]').forEach(radio => {
    radio.addEventListener('change', function () {
      document.querySelectorAll('.co-pm-card').forEach(c => c.classList.remove('selected'));
      this.closest('.co-pm-card').classList.add('selected');
      _showPaymentInstructions(this.value);
    });
  });
}

function _showPaymentInstructions(method) {
  const el = document.getElementById('coPaymentInstructions');
  if (!el) return;
  el.style.display = 'none';
}

async function openCheckout() {
  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user) {
    if (typeof openLoginModal === 'function') openLoginModal();
    showToast('Please sign in to checkout', 'error');
    return;
  }
  if (!DB.getCartCount()) return;

  // Pre-fill user info
  const emailEl = document.getElementById('email');
  const fNameEl = document.getElementById('firstName');
  const lNameEl = document.getElementById('lastName');
  const addressEl = document.getElementById('coStreet');
  const cityEl = document.getElementById('coRegion');
  const zipEl = document.getElementById('coZip');
  const phoneEl = document.getElementById('phone');

  if (phoneEl && user) {
    if (window.SBClient) {
      try {
        const { data: profile } = await window.SBClient.from('profiles').select('phone').eq('id', user.id).single();
        if (profile && profile.phone) {
          phoneEl.value = profile.phone;
        }
      } catch (e) { }
    } else {
      const spPhone = document.getElementById('spPhoneInput')?.value;
      if (spPhone) phoneEl.value = spPhone;
    }
  }

  if (emailEl) {
    emailEl.value = user.email || '';
    emailEl.readOnly = true;
  }

  try {
    let addresses = [];
    try { addresses = JSON.parse(localStorage.getItem(`ds_user_addresses_${user.id}`)); } catch (e) { }

    if (!Array.isArray(addresses) || addresses.length === 0) {
      const savedAddress = JSON.parse(localStorage.getItem(`ds_user_address_${user.id}`));
      if (savedAddress && (savedAddress.street || savedAddress.region || savedAddress.zip)) {
        addresses = [{
          id: 'addr_' + Date.now(),
          fullName: savedAddress.fullName || '',
          phone: savedAddress.phone || '',
          street: savedAddress.street || '',
          region: savedAddress.region || '',
          zip: savedAddress.zip || '',
          additionalInfo: savedAddress.additionalInfo || '',
          isDefault: true
        }];
        localStorage.setItem(`ds_user_addresses_${user.id}`, JSON.stringify(addresses));
      }
    }

    if (Array.isArray(addresses)) {
      addresses = addresses.filter(a => !a.isArchived && !a.archived);
    }

    const addressDropdown = document.getElementById('coSavedAddresses');
    const addressGroup = document.getElementById('coSavedAddressesGroup');
    const additionalInfoEl = document.getElementById('additionalInfo');

    if (addresses && addresses.length > 0) {
      if (addressGroup) addressGroup.style.display = 'block';
      if (addressDropdown) {
        addressDropdown.innerHTML = addresses.map(a => `<option value="${a.id}">${a.street}, ${a.region} ${a.zip}</option>`).join('');

        const defaultAddr = addresses.find(a => a.isDefault) || addresses[0];
        if (defaultAddr) addressDropdown.value = defaultAddr.id;

        if (addressEl) { addressEl.value = defaultAddr.street || ''; addressEl.readOnly = true; }
        if (cityEl) { cityEl.value = defaultAddr.region || ''; cityEl.readOnly = true; }
        if (zipEl) { zipEl.value = defaultAddr.zip || ''; zipEl.readOnly = true; }
        if (additionalInfoEl) { additionalInfoEl.value = defaultAddr.additionalInfo || ''; additionalInfoEl.readOnly = true; }
        if (phoneEl && defaultAddr.phone) phoneEl.value = defaultAddr.phone;
        if (defaultAddr.fullName) {
          const parts = defaultAddr.fullName.trim().split(/\s+/);
          if (parts.length > 1) {
            if (fNameEl) fNameEl.value = parts[0];
            if (lNameEl) lNameEl.value = parts.slice(1).join(' ');
          } else {
            if (fNameEl) fNameEl.value = defaultAddr.fullName;
          }
        }

        window._coSavedAddresses = addresses;
      }
    } else {
      if (addressGroup) addressGroup.style.display = 'none';
    }
  } catch (e) { }

  const fullName = user.name || user.user_metadata?.name || user.user_metadata?.full_name || '';
  if (fullName) {
    const parts = fullName.trim().split(/\s+/);
    if (parts.length > 1) {
      if (fNameEl) { fNameEl.value = parts[0]; fNameEl.readOnly = true; }
      if (lNameEl) { lNameEl.value = parts.slice(1).join(' '); lNameEl.readOnly = true; }
    } else {
      if (fNameEl) { fNameEl.value = fullName; fNameEl.readOnly = true; }
      if (lNameEl) { lNameEl.value = ''; lNameEl.readOnly = true; }
    }
  } else {
    // If no name found, at least keep them read-only if we want to enforce account-only info
    if (fNameEl) fNameEl.readOnly = true;
    if (lNameEl) lNameEl.readOnly = true;
  }

  document.getElementById('checkoutModal').classList.add('open');
  _populateOrderSummary();
}

function applySavedAddress() {
  const addressDropdown = document.getElementById('coSavedAddresses');
  const addressEl = document.getElementById('coStreet');
  const cityEl = document.getElementById('coRegion');
  const zipEl = document.getElementById('coZip');
  const additionalInfoEl = document.getElementById('additionalInfo');
  const phoneEl = document.getElementById('phone');
  const fNameEl = document.getElementById('firstName');
  const lNameEl = document.getElementById('lastName');

  if (!addressDropdown || !window._coSavedAddresses) return;

  const selectedId = addressDropdown.value;
  if (!selectedId) {
    if (addressEl) addressEl.value = '';
    if (cityEl) cityEl.value = '';
    if (zipEl) zipEl.value = '';
    if (additionalInfoEl) additionalInfoEl.value = '';
    return;
  }

  const addr = window._coSavedAddresses.find(a => a.id === selectedId);
  if (addr) {
    if (addressEl) { addressEl.value = addr.street || ''; addressEl.readOnly = true; }
    if (cityEl) { cityEl.value = addr.region || ''; cityEl.readOnly = true; }
    if (zipEl) { zipEl.value = addr.zip || ''; zipEl.readOnly = true; }
    if (additionalInfoEl) { additionalInfoEl.value = addr.additionalInfo || ''; additionalInfoEl.readOnly = true; }
    if (phoneEl && addr.phone) phoneEl.value = addr.phone;
    _populateOrderSummary(); // after applySavedAddress
    if (addr.fullName) {
      const parts = addr.fullName.trim().split(/\s+/);
      if (parts.length > 1) {
        if (fNameEl) fNameEl.value = parts[0];
        if (lNameEl) lNameEl.value = parts.slice(1).join(' ');
      } else {
        if (fNameEl) fNameEl.value = addr.fullName;
        if (lNameEl) lNameEl.value = '';
      }
    }
  }
}

window._pendingOrder = null;

async function placeOrder(e) {
  e.preventDefault();

  const cart = DB.getCart();
  if (!cart.length) return;

  const _pmf = document.getElementById('selectedPaymentMethod');
  const method = _pmf ? { value: _pmf.value || '' } : null;
  if (!method || !method.value) { showToast('Please select a payment method via Review & Pay', 'error'); return; }

  // Stock validation
  if (typeof INVENTORY !== 'undefined') {
    const problems = INVENTORY.validateCart(cart);
    if (problems.length) {
      const names = problems.map(p =>
        `${p.name}: only ${p.available} unit${p.available !== 1 ? 's' : ''} left`
      ).join('; ');
      showToast('Stock issue — ' + names, 'error');
      renderCart(); /* refresh cart to show updated state */
      return;
    }
  }

  const subPHP = cart.reduce((s, item) => {
    return s + (_getItemPricePHP(item) * (item.qty || 1));
  }, 0);

  let discountPHP = 0;
  if (window._appliedPromo) {
    const promoCode = window._appliedPromo.code?.trim().toUpperCase();
    const dateStatus = typeof isPromoDateActive === 'function'
      ? isPromoDateActive(window._appliedPromo.startDate, window._appliedPromo.endDate)
      : { active: true };
    if (!dateStatus.active) {
      showToast(dateStatus.reason === 'not_yet_active' ? 'Promo code is not yet active' : 'Promo code has expired', 'error');
      window._appliedPromo = null;
      _populateOrderSummary();
      return;
    }
    const orderStats = typeof fetchRealtimePromoUsage === 'function'
      ? await fetchRealtimePromoUsage(promoCode)
      : (typeof getPromoUsageFromOrders === 'function' ? getPromoUsageFromOrders(promoCode) : { count: 0, users: [] });
    const rawLimit = window._appliedPromo.usageLimit != null ? window._appliedPromo.usageLimit : (window._appliedPromo.usage_limit != null ? window._appliedPromo.usage_limit : null);
    const limit = (rawLimit != null && rawLimit !== '' && Number(rawLimit) > 0) ? Number(rawLimit) : null;
    const timesUsed = Math.max(
      orderStats.count,
      (Array.isArray(window._appliedPromo.usedBy) ? window._appliedPromo.usedBy.length : 0)
    );

    if (limit != null && timesUsed >= limit) {
      showToast(`Promo ${promoCode} has reached its maximum usage limit (${limit}/${limit}) and was removed.`, 'error');
      window._appliedPromo = null;
      _populateOrderSummary();
      return;
    }

    if (window._appliedPromo.type === 'percent') {
      discountPHP = subPHP * (window._appliedPromo.value / 100);
    } else {
      discountPHP = Number(window._appliedPromo.value) || 0;
    }
  }

  const isPickup = (method.value === 'pickup');
  const hasBundle = cart.some(item => item.type === 'bundle' || item.isBundle);
  const discountedSub = Math.max(0, subPHP - discountPHP);
  let shippingPHP = 0;
  const totalPHP = discountedSub + shippingPHP;

  const coords = document.getElementById('mapCoords')?.value || '';

  const order = {
    id: 'DS-' + Date.now().toString(36).toUpperCase(),
    items: cart.map(item => {
      if (item.type === 'bundle') {
        const eff = _getItemPricePHP(item);
        const bundleItems = Object.entries(item.slots || {}).filter(([k, pid]) => Boolean(pid) && !k.endsWith('_variantIdx')).map(([slot, pid]) => {
          const p = getProduct(pid);
          let effP = p ? getEffectivePrice(pid) : 0;
          let variantName = '';
          const vIdx = item.slotVariants?.[slot] ?? item.slots?.[slot + '_variantIdx'] ?? null;
          if (p && vIdx !== null && typeof getComponentVariants === 'function') {
            const vars = getComponentVariants(p);
            if (vars && vars[vIdx]) {
              if (vars[vIdx].price_php) effP = vars[vIdx].price_php;
              variantName = (vars[vIdx].name || vars[vIdx].label || (vars[vIdx].capacity ? vars[vIdx].capacity + ' GB' : '')).toString().replace(/^undefined$/i, '').trim();
            }
          }
          return {
            slot,
            productId: pid,
            name: p ? (p.name + (variantName ? ` (${variantName})` : '')) : pid,
            variant: variantName,
            variantIdx: vIdx,
            price: effP / 57,
            price_php: effP
          };
        });
        return {
          name: item.name || 'Custom PC Build (Bundle)',
          qty: item.qty || 1,
          price: eff / 57,
          price_php: eff,
          productId: item.id || 'bundle_pc',
          isBundle: true,
          type: 'bundle',
          slots: item.slots,
          bundleItems: bundleItems
        };
      }
      const p = getProduct(item.productId);
      const eff = _getItemPricePHP(item);
      let variantLabel = '';
      if (p && item.variantIdx !== null && item.variantIdx !== undefined && p.variants?.[item.variantIdx]) {
        const v = p.variants[item.variantIdx];
        variantLabel = v.label || (v.capacity ? v.capacity + ' GB' : '');
      }
      return {
        name: p ? (p.name + (variantLabel ? ` (${variantLabel})` : '')) : item.productId,
        qty: item.qty || 1,
        price: eff / 57,
        price_php: eff,
        productId: item.productId,
        variantIdx: item.variantIdx ?? null,
        variant: variantLabel || null
      };
    }),
    subtotal: Math.round(subPHP),
    vat: 0,
    shipping_fee: shippingPHP,
    total: Math.round(totalPHP),
    promo_code: window._appliedPromo ? window._appliedPromo.code : null,
    discount_amount: Math.round(discountPHP),
    status: 'pending',
    date: formatMMDDYYYY(new Date(), true),
    customer: document.getElementById('firstName').value + ' ' + document.getElementById('lastName').value,
    email: document.getElementById('email').value,
    phone: document.getElementById('phone')?.value || '',
    payment: method.value,
    payment_method: method.value,
    payment_reference: '',
    pickup_code: isPickup ? ('PK-' + Math.floor(1000 + Math.random() * 9000)) : null,
    payment_status: ['gcash', 'paymaya', 'maya'].includes(method.value.toLowerCase()) ? 'paid' : 'pending',
    delivery_method: isPickup ? 'Store Pickup' : 'standard',
    delivery_address: isPickup ? 'Store Pickup (DigiSpex Store, General Santos City)' : (document.getElementById('coStreet')?.value?.trim() || ''),
    delivery_city: isPickup ? 'General Santos City' : (document.getElementById('coRegion')?.value?.trim() || ''),
    address: isPickup ? 'DigiSpex Store, General Santos City (In-Store Pickup)' : (
      [
        document.getElementById('coStreet')?.value?.trim(),
        document.getElementById('coRegion')?.value?.trim(),
        document.getElementById('coZip')?.value?.trim()
      ].filter(Boolean).join(', ') + (document.getElementById('additionalInfo')?.value?.trim() ? ` (${document.getElementById('additionalInfo').value.trim()})` : '')
    ),
    additionalInfo: document.getElementById('additionalInfo')?.value?.trim() || '',
    notes: isPickup ? 'Pay-on-pickup order' : (document.getElementById('additionalInfo')?.value?.trim() || ''),
    coords: coords || null,
    userId: (typeof getCurrentUser === 'function' && getCurrentUser()) ? getCurrentUser().id : null,
  };

  // Populate dynamic header and destination details in Confirmation Modal
  if (isPickup) {
    document.getElementById('amzAddress').innerHTML = `
      <strong>${order.customer}</strong><br>
      <span style="color:var(--accent);font-weight:600">Store Pickup</span> &bull; DigiSpex Store, General Santos City<br>
      ${order.phone}
    `;
  } else {
    document.getElementById('amzAddress').innerHTML = `
      <strong>${order.customer}</strong><br>
      ${order.address}<br>
      ${order.phone}
    `;
  }

  // Format payment method name nicely
  const paymentLabels = { cod: 'Cash on Delivery', gcash: 'GCash', paymaya: 'Maya', pickup: 'Pay-on-pickup' };
  document.getElementById('amzPayment').textContent = paymentLabels[order.payment.toLowerCase()] || order.payment;

  // Format confirmation list with exact unit prices (product name, quantity, price per item)
  const amzItemsHtml = order.items.map(i => {
    const unitPrice = Math.round(i.price * 57);
    const totalPrice = unitPrice * i.qty;
    const bundleSubItems = (i.isBundle && i.bundleItems && i.bundleItems.length)
      ? `<div style="font-size:0.75rem;color:var(--text3);margin-top:4px;padding-left:8px;border-left:2px solid var(--accent);display:flex;flex-direction:column;gap:2px">
          ${i.bundleItems.map(b => `<span><strong>${b.slot}:</strong> ${b.name}</span>`).join('')}
         </div>`
      : '';

    return `
      <div class="amz-item-row" style="display:flex; justify-content:space-between; align-items:flex-start; padding:10px 12px; background:var(--surface2); border-radius:8px; border:1px solid var(--border); margin-bottom:8px;">
        <div style="display:flex; flex-direction:column; gap:4px; text-align:left; flex:1">
          <div style="display:flex;align-items:center;gap:6px">
            <span style="font-weight:600; color:var(--text); font-size:0.88rem;">${i.name}</span>
            ${i.isBundle ? '<span style="font-size:0.65rem;padding:1px 6px;border-radius:4px;background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;font-weight:700">BUNDLE</span>' : ''}
          </div>
          <span style="font-size:0.78rem; color:var(--text3);">
            Qty: <strong style="color:var(--accent); font-weight:700;">${i.qty}</strong> &bull; &#8369;${unitPrice.toLocaleString()} each
          </span>
          ${bundleSubItems}
        </div>
        <span style="font-family:'JetBrains Mono',monospace; font-weight:700; color:var(--text); font-size:0.92rem; min-width:85px; text-align:right; margin-left:8px">
          &#8369;${totalPrice.toLocaleString()}
        </span>
      </div>
    `;
  }).join('');
  document.getElementById('amzItems').innerHTML = amzItemsHtml;

  document.getElementById('amzSubtotal').innerHTML = `&#8369;${Math.round(subPHP).toLocaleString()}`;
  document.getElementById('amzShipping').innerHTML = (shippingPHP === 0 ? '<span style="color:var(--green);font-weight:700">FREE</span>' : `&#8369;${Math.round(shippingPHP).toLocaleString()}`);
  if (document.getElementById('amzTax')) document.getElementById('amzTax').innerHTML = `&#8369;0`;
  document.getElementById('amzTotal').innerHTML = `&#8369;${Math.round(totalPHP).toLocaleString()}`;

  window._pendingOrder = order;
  document.getElementById('amzConfirmModal').classList.add('open');
}

async function createPayMongoCheckout(order, method) {
  if (!window.SBClient) throw new Error('Supabase not initialized');

  const baseUrl = window.location.protocol === 'file:'
    ? 'http://localhost'
    : window.location.href.split('?')[0];

  const { data, error } = await window.SBClient.rpc('create_paymongo_checkout', {
    p_amount: Math.round(order.total * 100),
    p_description: 'Digispex Order ' + order.id,
    p_reference: order.id,
    p_method: method,
    p_success_url: baseUrl + '?pm_success=' + order.id,
    p_cancel_url: baseUrl + '?pm_cancel=' + order.id
  });

  if (error) throw new Error(error.message);
  if (data?.errors) throw new Error(data.errors[0].detail);

  return data.data.attributes.checkout_url;
}

function finalizeOrder() {
  const order = window._pendingOrder;
  if (!order) return;
  // Show the custom confirmation dialog instead of placing immediately
  document.getElementById('orderFinalConfirmModal').classList.add('open');
}

async function executeFinalizeOrder() {
  const order = window._pendingOrder;
  if (!order) return;

  // Close confirmation dialog
  document.getElementById('orderFinalConfirmModal').classList.remove('open');

  if (['gcash', 'paymaya', 'maya'].includes(order.payment.toLowerCase())) {
    try {
      showToast('Redirecting to PayMongo Checkout...', 'info');
      const checkoutUrl = await createPayMongoCheckout(order, order.payment);
      order.status = 'payment_pending';
      const currentCart = DB.getCart();
      localStorage.setItem('ds_pending_checkout_' + order.id, JSON.stringify(order));
      localStorage.setItem('ds_pending_cart_' + order.id, JSON.stringify(currentCart));
      // Do NOT clear cart here — cart is only cleared once payment is successfully scanned and confirmed (pm_success).
      // If customer does not scan or abandons payment, items remain in cart.
      window._pendingOrder = null;
      window.location.href = checkoutUrl;
      return;
    } catch (err) {
      console.error('PayMongo error:', err);
      showToast('Payment initialization failed: ' + err.message, 'error');
      return;
    }
  }
  // Real-Time Stock Deduction when buyer places order (including variants)
  if (!order.stock_deducted && typeof INVENTORY !== 'undefined' && Array.isArray(order.items)) {
    INVENTORY.deductOrderItems(order.items, 'sale', `Order Placed: ${order.id}`);
    order.stock_deducted = true;
  }

  await DB.addOrder(order);

  if (window._appliedPromo || order.promo_code) {
    const promoCode = (window._appliedPromo && window._appliedPromo.code) || order.promo_code;
    const u = (typeof getCurrentUser === 'function' && getCurrentUser()) ? getCurrentUser() : (order.userId || order.email);
    recordPromoUsage(promoCode, u);
    window._appliedPromo = null;
  }

  DB.cartClear();
  window._pendingOrder = null;
  const _spm = document.getElementById('selectedPaymentMethod');
  if (_spm) _spm.value = '';
  if (typeof updateCheckoutPaymentDisplay === 'function') updateCheckoutPaymentDisplay();
  document.getElementById('amzConfirmModal').classList.remove('open');
  document.getElementById('checkoutModal').classList.remove('open');
  renderNav();
  renderCart();
  if (typeof renderStore === 'function') renderStore();
  if (typeof renderLaptops === 'function') renderLaptops();
  if (typeof renderBuilder === 'function') renderBuilder();

  // Push notification
  if (typeof NOTIFY !== 'undefined') {
    NOTIFY.onOrderPlaced(order, order.userId);
    // Notify admin ONLY if there is a message (Additional Info)
    if (order.additionalInfo) {
      NOTIFY.pushOrderMessage(order.id, order.additionalInfo);
    }
  } else if (typeof pushNotification === 'function') {
    pushNotification(order.id, 'processing');
  }

  // Confirmation toast
  showToast('Order placed! ' + order.id, 'success');
  const _orderPm = (order.payment || order.payment_method || '').toLowerCase();
  const _isCODOrder = _orderPm === 'cod' || _orderPm.includes('cod') || _orderPm.includes('cash on delivery') || order.delivery_method === 'Store Pickup' || _orderPm.includes('pickup');
  if (_isCODOrder) {
    currentOrderTab = 'To Ship';
    document.querySelectorAll('.order-tab-btn').forEach(b => {
      b.classList.toggle('active', b.textContent.trim() === 'To Ship');
    });
  }
  setTimeout(() => showPage('orders'), 1200);
}

function setOrderTab(tab, btn) {
  currentOrderTab = tab;
  if (btn) {
    document.querySelectorAll('.order-tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }
  renderOrders();
}

function renderOrders() {
  const el = document.getElementById('ordersContent');

  /* Guest guard */
  if (typeof getCurrentUser === 'function' && !getCurrentUser()) {
    el.innerHTML = `<div class="empty-state">
      <h3>Sign in to view your orders</h3>
      <p>Your order history is only available to logged-in users.</p><br>
      <button class="btn-primary" onclick="openLoginModal()">Sign In</button>
    </div>`;
    return;
  }

  const allOrders = DB.getOrders();
  let filtered = allOrders;

  // Filter based on tab
  if (currentOrderTab !== 'All') {
    filtered = allOrders.filter(o => {
      const st = (o.status || '').toLowerCase();
      const pm = (o.payment || o.payment_method || '').toLowerCase();
      const isCOD = pm === 'cod' || pm.includes('cod') || pm.includes('cash on delivery');
      const isPick = o.delivery_method === 'Store Pickup' || ['pickup', 'pay_on_pickup', 'pay-on-pickup'].includes(pm) || pm.includes('pickup');
      const isCashDeferred = isCOD || isPick;
      const isPaid = (o.payment_status || '').toLowerCase() === 'paid';

      if (currentOrderTab === 'To Pay') {
        // COD and Store Pickup NEVER enter To Pay (payment is collected upon delivery/pickup)
        if (isCashDeferred) return false;
        // If already paid via online payment, it is not in To Pay
        if (isPaid) return false;
        return st === 'pending' || st === 'to_pay' || st === 'pending_verification' || st === 'payment_pending';
      }

      if (currentOrderTab === 'To Ship') {
        // Shipped, delivered, received, or cancelled orders are not in To Ship
        if (st === 'cancelled' || st === 'shipped' || st === 'delivered' || st === 'received' || st === 'ready_for_pickup' || st === 'ready_to_pickup') {
          return false;
        }
        // COD and Store Pickup go DIRECTLY to To Ship immediately
        if (isCashDeferred) return true;
        // Online payments enter To Ship once paid or once processing/confirmed
        return isPaid || st === 'processing' || st === 'confirmed' || st === 'pending';
      }

      if (currentOrderTab === 'To Receive') {
        return st === 'shipped' || st === 'delivered' || st === 'ready_for_pickup' || st === 'ready_to_pickup' || st === 'out_delivery';
      }

      if (currentOrderTab === 'Completed') {
        return st === 'received' || st === 'return_requested';
      }

      if (currentOrderTab === 'Cancelled') {
        return st === 'cancelled' || st === 'returned' || st === 'refunded';
      }

      return true;
    });
  }

  if (!filtered.length) {
    const emptyMsgs = {
      'All': { title: 'No orders yet', sub: 'Your history shows up here after checkout' },
      'To Pay': { title: 'No orders to pay', sub: 'You have no pending payments' },
      'To Ship': { title: 'No orders to ship', sub: 'All your orders are being processed or awaiting verification' },
      'To Receive': { title: 'No orders to receive', sub: 'No parcels or pickups are currently ready' },
      'Completed': { title: 'No completed orders', sub: 'Orders you receive will appear here' },
      'Cancelled': { title: 'No cancelled orders', sub: 'You have no cancelled orders' }
    };
    const msg = emptyMsgs[currentOrderTab] || emptyMsgs['All'];

    el.innerHTML = `<div class="order-empty-state">
      <div class="order-empty-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>
        </svg>
      </div>
      <div class="order-empty-title">${msg.title}</div>
      <div class="order-empty-sub">${msg.sub}</div>
      ${currentOrderTab === 'All' ? '<button class="btn-primary btn-sm" onclick="showPage(\'store\')">Explore Products</button>' : ''}
    </div>`;
    return;
  }

  el.innerHTML = filtered.map(o => {
    let items = o.items;
    if (typeof items === 'string') {
      try { items = JSON.parse(items); } catch { items = []; }
    }
    if (!Array.isArray(items)) items = [];

    const pm = (o.payment || o.payment_method || '').toLowerCase();
    const isPick = o.delivery_method === 'Store Pickup' || ['pickup', 'pay_on_pickup', 'pay-on-pickup'].includes(pm) || pm.includes('pickup');
    const stKey = (o.status || 'pending').toLowerCase();
    let stLabel = o.status || 'pending';
    if (stKey === 'pending' || stKey === 'pending_verification') {
      stLabel = 'Pending Verification';
    } else if (stKey === 'ready_for_pickup' || stKey === 'ready_to_pickup') {
      stLabel = 'Ready to Pick up';
    } else if (stKey === 'cancel_requested') {
      stLabel = 'Cancel Requested';
    } else if (stKey === 'return_requested') {
      stLabel = 'Return Requested';
    } else if (stKey === 'returned' || stKey === 'refunded') {
      stLabel = 'Returned & Refunded';
    } else if (stKey === 'received' && isPick) {
      stLabel = 'Claimed & Completed';
    }

    const custName = o.customer || o.customer_name || o.email || 'Customer';
    const rawOrderDate = o.date || o.created_at;
    const parsedOrderDate = rawOrderDate ? new Date(rawOrderDate) : null;
    const dateDisplay = (parsedOrderDate && !isNaN(parsedOrderDate.getTime()))
      ? parsedOrderDate.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
      : (rawOrderDate || '—');
    const stepMap = { 'pending': 1, 'pending_verification': 1, 'to_pay': 1, 'verified': 2, 'confirmed': 2, 'processing': 3, 'shipped': 4, 'out_delivery': 4, 'ready_for_pickup': 4, 'ready_to_pickup': 4, 'delivered': 5, 'received': 5, 'return_requested': 5, 'returned': 5, 'refunded': 5 };
    const curStep = stepMap[stKey] || (stKey === 'cancelled' ? 0 : 1);
    const pct = stKey === 'cancelled' ? 0 : ((curStep - 1) / 4) * 100;
    const totalVal = Number(o.total || 0);

    return `
    <div class="order-card">
      <div class="order-header">
        <div>
          <div class="order-id">${o.id || '—'}</div>
          <div style="font-size:0.8rem;color:var(--text3);margin-top:2px">${dateDisplay} · ${custName}</div>
        </div>
        <span class="order-status ${(stKey === 'pending' || stKey === 'pending_verification') ? 'pending' : (o.status || 'pending')}">${stLabel}</span>
      </div>

      ${stKey !== 'cancelled' ? `
      <div class="order-stepper">
        <div class="order-stepper-track"></div>
        <div class="order-stepper-progress" style="width: ${pct}%"></div>
        <div class="order-step-node ${curStep > 1 ? 'completed' : ''} ${curStep === 1 ? 'current' : ''}">
          <div class="order-step-icon">${curStep >= 1 ? '&#10003;' : '1'}</div>
          <span class="order-step-title">Placed</span>
        </div>
        <div class="order-step-node ${curStep > 2 ? 'completed' : ''} ${curStep === 2 ? 'current' : ''}">
          <div class="order-step-icon">${curStep >= 2 ? '&#10003;' : '2'}</div>
          <span class="order-step-title">Verified</span>
        </div>
        <div class="order-step-node ${curStep > 3 ? 'completed' : ''} ${curStep === 3 ? 'current' : ''}">
          <div class="order-step-icon">${curStep >= 3 ? '&#10003;' : '3'}</div>
          <span class="order-step-title">Processing</span>
        </div>
        <div class="order-step-node ${curStep > 4 ? 'completed' : ''} ${curStep === 4 ? 'current' : ''}">
          <div class="order-step-icon">${curStep >= 4 ? '&#10003;' : '4'}</div>
          <span class="order-step-title">${isPick ? 'Ready' : 'Shipped'}</span>
        </div>
        <div class="order-step-node ${curStep >= 5 ? 'completed' : ''} ${curStep === 5 ? 'current' : ''}">
          <div class="order-step-icon">${curStep >= 5 ? '&#10003;' : '5'}</div>
          <span class="order-step-title">${isPick ? 'Claimed' : 'Received'}</span>
        </div>
      </div>` : ''}

      ${(o.partChangeRequest && o.partChangeRequest.status === 'pending_customer') ? `
      <div class="order-part-change-banner" style="margin: 0.85rem 0; padding: 0.95rem 1.1rem; background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.35); border-radius: 8px; display: flex; flex-direction: column; gap: 8px;">
        <div style="display:flex; align-items:flex-start; gap:10px">
          <span style="font-size:1.3rem; line-height:1">⚠️</span>
          <div style="flex:1">
            <div style="font-weight:700; color:#f59e0b; font-size:0.88rem; margin-bottom:3px">
              Component Change Request from Admin
            </div>
            <div style="font-size:0.82rem; color:var(--text); line-height:1.45; margin-bottom:6px">
              The admin notified you that your chosen <strong>${o.partChangeRequest.slot}</strong> (<em>${o.partChangeRequest.originalProductName}</em>) is currently out of stock or requires a change:
            </div>
            <div style="background:rgba(0,0,0,0.25); padding:0.6rem 0.85rem; border-radius:6px; font-size:0.8rem; color:var(--text2); margin-bottom:8px; border-left:3px solid #f59e0b; line-height:1.4">
              &ldquo;${o.partChangeRequest.message || o.partChangeRequest.reason}&rdquo;
            </div>
            ${o.partChangeRequest.suggestedProductId ? `
            <div style="margin-bottom:8px; font-size:0.82rem; display:flex; align-items:center; gap:6px; flex-wrap:wrap">
              <span style="color:var(--text3)">Suggested Alternative:</span>
              <strong style="color:var(--text)">${o.partChangeRequest.suggestedProductName}</strong>
              ${o.partChangeRequest.priceDiff !== 0 ? `<span style="font-family:'JetBrains Mono'; font-size:0.8rem; font-weight:700; color:${o.partChangeRequest.priceDiff > 0 ? '#ef4444' : '#10b981'}">(${o.partChangeRequest.priceDiff > 0 ? '+' : '-'}&#8369;${Math.abs(o.partChangeRequest.priceDiff).toLocaleString()})</span>` : '<span style="color:var(--text3); font-size:0.75rem">(Same price)</span>'}
            </div>` : ''}
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-top:4px">
              ${o.partChangeRequest.suggestedProductId ? `
              <button type="button" class="btn-primary" style="padding:0.4rem 0.9rem; font-size:0.8rem; background:#10b981; border-color:#10b981; font-weight:700; display:inline-flex; align-items:center; gap:5px" onclick="customerAcceptPartChange('${o.id}')">
                ✓ Accept Suggested Alternative
              </button>` : ''}
              <button type="button" class="btn-secondary" style="padding:0.4rem 0.9rem; font-size:0.8rem; display:inline-flex; align-items:center; gap:5px" onclick="openChat('${o.id}')">
                💬 Discuss with Seller in Chat
              </button>
            </div>
          </div>
        </div>
      </div>` : ''}
      ${(o.partChangeRequest && o.partChangeRequest.status === 'completed') ? `
      <div style="margin: 0.5rem 0; padding: 0.5rem 0.75rem; background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.25); border-radius: 6px; font-size: 0.78rem; color: #10b981; display: flex; align-items: center; gap: 6px;">
        <span>✓</span> <span>PC component change applied: <strong>${o.partChangeRequest.slot}</strong> was updated to <strong>${o.partChangeRequest.suggestedProductName || 'replacement part'}</strong>.</span>
      </div>` : ''}

      ${(o.status === 'return_requested' || (o.returnRefundRequest && o.returnRefundRequest.status === 'pending')) ? `
      <div class="order-part-change-banner" style="margin: 0.85rem 0; padding: 0.95rem 1.1rem; background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.35); border-radius: 8px; display: flex; flex-direction: column; gap: 6px;">
        <div style="display:flex; align-items:flex-start; gap:10px">
          <span style="font-size:1.3rem; line-height:1">🔄</span>
          <div style="flex:1">
            <div style="font-weight:700; color:#ef4444; font-size:0.88rem; margin-bottom:2px">
              Return / Refund Request Pending Review
            </div>
            <div style="font-size:0.8rem; color:var(--text); line-height:1.45">
              Requested: <strong>${(o.returnRefundRequest && o.returnRefundRequest.type) || 'Return & Refund'}</strong> &middot; Reason: <strong>${(o.returnRefundRequest && o.returnRefundRequest.reason) || o.cancellationReason || 'Product issue'}</strong>
            </div>
            ${(o.returnRefundRequest && o.returnRefundRequest.notes) ? `<div style="background:rgba(0,0,0,0.2); padding:0.5rem 0.75rem; border-radius:6px; font-size:0.75rem; color:var(--text2); margin-top:4px; font-style:italic">&ldquo;${o.returnRefundRequest.notes}&rdquo;</div>` : ''}
            <div style="display:flex; align-items:center; gap:8px; margin-top:8px">
              <button type="button" class="btn-secondary" style="padding:0.35rem 0.8rem; font-size:0.78rem; display:inline-flex; align-items:center; gap:5px" onclick="openChat('${o.id}')">
                💬 Discuss with Seller in Chat
              </button>
            </div>
          </div>
        </div>
      </div>` : ''}

      ${(o.status === 'returned' || o.status === 'refunded' || (o.returnRefundRequest && o.returnRefundRequest.status === 'approved')) ? `
      <div style="margin: 0.5rem 0; padding: 0.65rem 0.85rem; background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.25); border-radius: 6px; font-size: 0.8rem; color: #10b981; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px;">
        <div style="display:flex; align-items:center; gap:6px">
          <span>✓</span> <span><strong>Return &amp; Refund Processed:</strong> Order has been refunded. Thank you!</span>
        </div>
        <button type="button" class="btn-secondary" style="padding:0.25rem 0.65rem; font-size:0.72rem" onclick="openChat('${o.id}')">💬 Chat</button>
      </div>` : ''}

      ${(o.returnRefundRequest && o.returnRefundRequest.status === 'rejected') ? `
      <div style="margin: 0.5rem 0; padding: 0.65rem 0.85rem; background: rgba(239, 68, 68, 0.06); border: 1px solid rgba(239, 68, 68, 0.25); border-radius: 6px; font-size: 0.78rem; color: var(--red); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px;">
        <div>
          <strong>Return Request Rejected:</strong> ${o.returnRefundRequest.rejectReason || 'Does not meet store return policy.'}
        </div>
        <button type="button" class="btn-secondary" style="padding:0.25rem 0.65rem; font-size:0.72rem" onclick="openChat('${o.id}')">💬 Contact Support</button>
      </div>` : ''}

      <div class="order-items-list">
        ${items.map(i => {
          const qty = Number(i.qty || 1);
          const phpPrice = _resolveItemPricePhp(i, o);
          const bundleSub = (i.isBundle && i.bundleItems && i.bundleItems.length)
            ? `<div style="font-size:0.72rem;color:var(--text3);margin-top:3px;padding-left:6px;border-left:2px solid var(--accent);line-height:1.4">
                ${i.bundleItems.map(b => `${b.slot}: ${b.name}`).join(' · ')}
               </div>`
            : '';

          return `<div class="order-item-row" style="flex-direction:column;align-items:stretch">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span>${i.name || i.productId || 'Item'} &times;${qty} ${(i.isBundle || i.type === 'bundle') ? '<span style="font-size:0.65rem;padding:1px 5px;border-radius:4px;background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;font-weight:700">BUNDLE</span>' : ''}</span>
              <span>&#8369;${(phpPrice * qty).toLocaleString()}</span>
            </div>
            ${bundleSub}
          </div>`;
        }).join('')}
      </div>
      ${o.deliveryPhoto ? `
      <div class="pod-customer-banner" style="margin: 0.75rem 0; padding: 0.75rem 0.95rem; background: rgba(34, 197, 94, 0.08); border: 1px solid rgba(34, 197, 94, 0.28); border-radius: 8px; display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap;">
        <div style="display:flex; align-items:center; gap:0.75rem;">
          <img src="${o.deliveryPhoto}" alt="Proof of Delivery" style="width: 48px; height: 48px; object-fit: cover; border-radius: 6px; border: 1px solid rgba(34,197,94,0.4); cursor: pointer;" onclick="viewDeliveryProofPhotoCustomer('${o.id}')">
          <div>
            <div style="font-size: 0.8rem; font-weight: 700; color: #16a34a; display: flex; align-items: center; gap: 5px;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
              Proof of Delivery Photo Captured
            </div>
            <div style="font-size: 0.72rem; color: var(--text3); margin-top: 2px;">
              ${o.deliveredAt ? 'Delivered ' + new Date(o.deliveredAt).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' }) : 'Delivered'}
              ${o.receivedBy ? ' &bull; Recipient: ' + o.receivedBy : ''}
              ${o.deliveryNotes ? ' &bull; ' + o.deliveryNotes : ''}
            </div>
          </div>
        </div>
        <button type="button" class="btn-action" style="font-size:0.75rem; padding:4px 10px; background:rgba(34,197,94,0.15); color:#16a34a; border:1px solid rgba(34,197,94,0.3); border-radius:6px; cursor:pointer; font-weight:600" onclick="viewDeliveryProofPhotoCustomer('${o.id}')">
          View Photo
        </button>
      </div>` : ''}
      ${(o.verifiedAt || o.shippedAt || o.readyAt || o.deliveredAt || o.receivedAt) ? `
      <div class="order-timeline" style="margin: 0.75rem 0; padding: 0.65rem 0; border-top: 1px dashed var(--border); border-bottom: 1px dashed var(--border); display: flex; flex-direction: column; gap: 4px;">
        ${o.verifiedAt ? `<div style="display:flex; justify-content:space-between; font-size:0.72rem; color:#10b981"><span>Verified by Admin:</span><span>${new Date(o.verifiedAt).toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></div>` : ''}
        ${o.readyAt ? `<div style="display:flex; justify-content:space-between; font-size:0.72rem; color:#06b6d4"><span>Ready for Pickup:</span><span>${new Date(o.readyAt).toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></div>` : ''}
        ${o.shippedAt ? `<div style="display:flex; justify-content:space-between; font-size:0.72rem; color:var(--text3)"><span>Shipped on:</span><span>${new Date(o.shippedAt).toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></div>` : ''}
        ${o.deliveredAt ? `<div style="display:flex; justify-content:space-between; font-size:0.72rem; color:var(--text3)"><span>Delivered on:</span><span>${new Date(o.deliveredAt).toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></div>` : ''}
        ${o.receivedAt ? `<div style="display:flex; justify-content:space-between; font-size:0.72rem; color:var(--accent)"><span>${isPick ? 'Claimed on:' : 'Received on:'}</span><span>${new Date(o.receivedAt).toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></div>` : ''}
      </div>` : ''}
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem">
        <span style="font-size:0.8rem;color:var(--text3)">${items.length} item(s)</span>
        <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap">
          <button class="btn-trk-live" onclick="openOrderTrackingModal('${o.id}')" title="Track live package status and courier updates">
            <span class="trk-live-dot"></span> Track Order
          </button>
          ${o.status === 'pending' || o.status === 'pending_verification' || o.status === 'confirmed' || o.status === 'processing' ? `<button class="btn-secondary" style="background:rgba(239,68,68,0.06);color:var(--red);border-color:rgba(239,68,68,0.2)" onclick="requestCancelOrder('${o.id}')">Cancel Order</button>` : ''}
          ${o.status === 'cancel_requested' ? `<span style="font-size:0.75rem;padding:0.3rem 0.75rem;border-radius:20px;background:rgba(245,158,11,0.12);color:#f59e0b;border:1px solid rgba(245,158,11,0.3);font-weight:600">⏳ Cancellation Pending Review</span>` : ''}
          ${(!isPick && o.status === 'delivered') ? `<button class="btn-received" onclick="markOrderAsReceived('${o.id}', this)">Received</button>` : ''}
          ${o.status === 'received' && (!o.returnRefundRequest || o.returnRefundRequest.status === 'rejected') ? `<button class="btn-secondary" style="font-size:0.75rem;padding:0.35rem 0.85rem;background:rgba(239,68,68,0.06);color:var(--red);border-color:rgba(239,68,68,0.25);display:inline-flex;align-items:center;gap:4px" onclick="openReturnRefundModal('${o.id}')">Return / Refund</button>` : ''}
          ${o.status === 'return_requested' ? `<span style="font-size:0.75rem;padding:0.3rem 0.75rem;border-radius:20px;background:rgba(239,68,68,0.12);color:#ef4444;border:1px solid rgba(239,68,68,0.3);font-weight:600">Return/Refund Pending Review</span>` : ''}
          ${o.status === 'returned' || o.status === 'refunded' ? `<span style="font-size:0.75rem;padding:0.3rem 0.75rem;border-radius:20px;background:rgba(147,51,234,0.12);color:#a855f7;border:1px solid rgba(147,51,234,0.3);font-weight:600">✓ Returned / Refunded</span>` : ''}
          ${o.status === 'received' && !o.rating ? `<button class="btn-primary" style="font-size:0.75rem;padding:0.35rem 0.85rem" onclick="openOrderRatingModal('${o.id}')">Rate Experience</button>` : ''}
          ${o.rating ? `<div style="display:flex;align-items:center;gap:4px;font-size:0.85rem;color:var(--yellow)">${'\u2605'.repeat(o.rating)}${'\u2606'.repeat(5 - o.rating)}</div>` : ''}
          
          <button class="btn-msg-seller" onclick="openChat('${o.id}')"> Message Seller</button>
          <button class="btn-secondary" style="font-size:0.75rem;padding:0.35rem 0.85rem;display:flex;align-items:center;gap:0.35rem" onclick="downloadReceipt('${o.id}')">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Receipt
          </button>
          <span style="font-family:'JetBrains Mono';font-size:1rem;color:var(--accent);font-weight:700">&#8369;${totalVal.toLocaleString()}</span>
        </div>
      </div>
    </div>`;
  }).join('');
}

function requestCancelOrder(orderId) {
  const orders = DB.getOrders();
  const order = orders.find(o => o.id === orderId);
  if (!order) return;

  // Prevent duplicate requests
  if (order.status === 'cancel_requested') {
    showToast('A cancellation request is already pending admin review.', 'info');
    return;
  }

  // Store target and open the reason modal
  window._cancelTargetOrderId = orderId;

  // Reset modal state
  document.querySelectorAll('.cancel-chip').forEach(c => c.classList.remove('selected'));
  const textarea = document.getElementById('crReasonText');
  if (textarea) { textarea.value = ''; }
  const charCount = document.getElementById('crCharCount');
  if (charCount) charCount.textContent = '0';
  const submitBtn = document.getElementById('crSubmitBtn');
  if (submitBtn) submitBtn.disabled = true;

  document.getElementById('cancelReasonModal').classList.add('open');
}

function selectCancelChip(chipEl) {
  // Toggle selection
  const isSelected = chipEl.classList.contains('selected');
  document.querySelectorAll('.cancel-chip').forEach(c => c.classList.remove('selected'));
  if (!isSelected) chipEl.classList.add('selected');

  // Enable/disable submit button
  _updateCrSubmitState();
}

// Called by textarea oninput (wired below via DOMContentLoaded)
function _crTextareaInput() {
  const ta = document.getElementById('crReasonText');
  const cc = document.getElementById('crCharCount');
  if (ta && cc) cc.textContent = ta.value.length;
  _updateCrSubmitState();
}

function _updateCrSubmitState() {
  const hasChip = !!document.querySelector('.cancel-chip.selected');
  const hasText = (document.getElementById('crReasonText')?.value.trim().length || 0) > 0;
  const btn = document.getElementById('crSubmitBtn');
  if (btn) btn.disabled = !(hasChip || hasText);
}

async function submitCancelRequest() {
  const orderId = window._cancelTargetOrderId;
  if (!orderId) return;

  const selectedChip = document.querySelector('.cancel-chip.selected');
  const customText = document.getElementById('crReasonText')?.value.trim() || '';
  const chipReason = selectedChip ? selectedChip.textContent.trim() : '';
  const fullReason = [chipReason, customText].filter(Boolean).join(' — ');

  if (!fullReason) {
    showToast('Please select or type a reason.', 'error');
    return;
  }

  try {
    const orders = DB.getOrders();
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    const prevStatus = order.status || 'pending';
    const nowIso = new Date().toISOString();

    // 1. Mark order as cancelled immediately upon customer request
    order.status = 'cancelled';
    order.cancelledAt = nowIso;
    order.cancellationReason = 'Cancelled by Customer: ' + fullReason;

    // 2. Restore item quantity (variant or standard) if previously verified/deducted
    const wasDeducted = order.stock_deducted || !!order.verifiedAt || !!order.verified_at || ['processing', 'shipped', 'ready_for_pickup', 'ready_to_pickup', 'delivered', 'received'].includes(prevStatus);
    if (wasDeducted && !order.stock_restored && typeof INVENTORY !== 'undefined' && Array.isArray(order.items)) {
      INVENTORY.restoreOrderItems(order.items, 'order_cancelled', `Customer Cancelled: ${orderId}`);
      order.stock_deducted = false;
      order.stock_restored = true;
    }

    const sess = JSON.parse(localStorage.getItem('ds_auth_session') || '{}');
    if (sess && sess.id) {
      const localKey = `ds_u_${sess.id}_orders`;
      localStorage.setItem(localKey, JSON.stringify(orders));
    }

    // Also update in ds_orders and ds_admin_synced_orders so admin panel is immediately up to date
    try {
      const allOrders = JSON.parse(localStorage.getItem('ds_orders') || '[]');
      const match = allOrders.find(o => o.id === orderId);
      if (match) {
        match.status = 'cancelled';
        match.cancelledAt = nowIso;
        match.cancellationReason = order.cancellationReason;
        match.stock_deducted = false;
        match.stock_restored = true;
        localStorage.setItem('ds_orders', JSON.stringify(allOrders));
      }
    } catch (e) {}

    try {
      const synced = JSON.parse(localStorage.getItem('ds_admin_synced_orders') || '[]');
      const match = synced.find(o => o.id === orderId);
      if (match) {
        match.status = 'cancelled';
        match.cancelledAt = nowIso;
        match.cancellationReason = order.cancellationReason;
        match.stock_deducted = false;
        match.stock_restored = true;
        localStorage.setItem('ds_admin_synced_orders', JSON.stringify(synced));
      }
    } catch (e) {}

    // Close modal, re-render
    document.getElementById('cancelReasonModal')?.classList.remove('open');
    renderOrders();

    // Sync status to Supabase
    if (typeof SB !== 'undefined') {
      await SB.updateOrderStatus(orderId, 'cancelled', {
        cancelledAt: nowIso,
        paymentMethod: order.payment_method || order.payment || 'cod'
      });
      if (window.SBClient) {
        await window.SBClient.from('orders')
          .update({ notes: (order.notes ? order.notes + '\n' : '') + '[CANCELLED BY CUSTOMER] ' + fullReason })
          .eq('id', orderId);
      }
    }

    // Notify admin
    if (typeof NOTIFY !== 'undefined' && NOTIFY.pushCancelRequest) {
      NOTIFY.pushCancelRequest(orderId, fullReason, order.customer || 'Customer');
    }

    // Audit log
    if (typeof SB !== 'undefined' && SB.pushAuditEntry) {
      SB.pushAuditEntry({
        type: 'order_cancelled_by_customer',
        orderId,
        reason: fullReason,
        customer: order.customer,
        timestamp: nowIso
      });
    }

    showToast('Order cancelled. Item quantity has been returned to inventory.', 'success');

  } catch (err) {
    console.error('[Orders] Cancel request error:', err);
    showToast('Failed to send cancellation request.', 'error');
  }
}

// Wire up textarea character counter on load
document.addEventListener('DOMContentLoaded', () => {
  const ta = document.getElementById('crReasonText');
  if (ta) ta.addEventListener('input', _crTextareaInput);
});



const _processingOrders = new Set();

async function markOrderAsReceived(orderId, btn) {
  // Hard lock: prevent any double-call for the same order
  if (_processingOrders.has(orderId)) {
    console.warn('[Orders] markOrderAsReceived called twice for', orderId, '- ignoring.');
    return;
  }
  _processingOrders.add(orderId);

  if (!confirm('Confirm you have received all items in this order? This will update the status to Received.')) {
    _processingOrders.delete(orderId);
    return;
  }

  try {
    const orders = DB.getOrders();
    const order = orders.find(o => o.id === orderId);

    // Prevent double deduction if already received or stock already deducted
    if (order && (order.status === 'received' || order.stock_deducted)) {
      showToast('Order is already marked as Received.', 'info');
      return;
    }

    // Improve button handling: if passed directly, use it, otherwise fallback to selector
    const targetBtn = btn || document.querySelector(`button[onclick*="markOrderAsReceived('${orderId}')"]`);
    if (targetBtn) {
      targetBtn.disabled = true;
      targetBtn.textContent = ''; // Clear button text as requested
      targetBtn.style.padding = '0';
      targetBtn.style.width = '0';
      targetBtn.style.opacity = '0';
    }

    // Deduct stock upon receipt — guarded by status check above and stock_deducted flag
    if (order && !order.stock_deducted && order.items && typeof INVENTORY !== 'undefined') {
      const notes = `Order: ${orderId}`;
      if (typeof INVENTORY.deductOrderItems === 'function') {
        INVENTORY.deductOrderItems(order.items, 'order_received', notes);
      } else {
        order.items.forEach(item => {
          const itemQty = Number(item.qty) || 1;
          if (item.type === 'bundle' || item.isBundle || item.slots) {
            if (item.slots) {
              Object.values(item.slots).forEach(pid => {
                if (pid) INVENTORY.deduct(pid, itemQty, 'order_received', `${notes} · ${item.name || 'Bundle'}`);
              });
            } else if (Array.isArray(item.bundleItems)) {
              item.bundleItems.forEach(b => {
                const pid = b.productId || b.id;
                if (pid) INVENTORY.deduct(pid, itemQty, 'order_received', `${notes} · ${item.name || 'Bundle'}`);
              });
            }
          } else if (item.productId && item.productId !== 'bundle_pc') {
            INVENTORY.deduct(item.productId, itemQty, 'order_received', notes, item.variantIdx ?? null);
          }
        });
      }
    }

    // Persist status change (single call, always)
    await DB.updateOrderStatus(orderId, 'received', {
      receivedAt: new Date().toISOString(),
      stock_deducted: true
    });

    // Broadcast so admin panel updates in real-time
    if (typeof SB !== 'undefined' && typeof SB.broadcastRefresh === 'function') {
      SB.broadcastRefresh();
    }

    showToast('Order marked as Received!', 'success');
    renderOrders();
    openOrderRatingModal(orderId);
  } catch (err) {
    console.error('[Orders] Receive error:', err);
    showToast('Failed to update status.', 'error');
  } finally {
    _processingOrders.delete(orderId);
  }
}

async function customerAcceptPartChange(orderId) {
  try {
    const orders = DB.getOrders();
    const order = orders.find(o => o.id === orderId);
    if (!order || !order.partChangeRequest || !order.partChangeRequest.suggestedProductId) {
      showToast('No alternative component proposal found for this order.', 'error');
      return;
    }

    const req = order.partChangeRequest;
    if (req.status !== 'pending_customer') {
      showToast('This change request has already been processed.', 'info');
      return;
    }

    const newProd = typeof getProduct === 'function' ? getProduct(req.suggestedProductId) : null;
    const newPrice = req.suggestedProductPrice || (newProd ? (typeof getEffectivePrice === 'function' ? getEffectivePrice(req.suggestedProductId) : (newProd.price_php || newProd.price)) : 0);

    let oldProductId = req.originalProductId;
    let items = order.items;
    if (typeof items === 'string') {
      try { items = JSON.parse(items); } catch(e) { items = []; }
    }

    const bItem = items.find(i => (i.isBundle || i.type === 'bundle') && Array.isArray(i.bundleItems));
    if (bItem) {
      const comp = bItem.bundleItems.find(b => b.slot === req.slot);
      if (comp) {
        oldProductId = comp.productId || oldProductId;
        comp.productId = req.suggestedProductId;
        comp.name = req.suggestedProductName || newProd?.name || comp.name;
        comp.price = newPrice;
        comp.price_php = newPrice;
      }
      if (bItem.slots) {
        bItem.slots[req.slot] = req.suggestedProductId;
      }
      const bundleSum = bItem.bundleItems.reduce((acc, b) => {
        const bp = b.price_php || (b.productId && typeof getProduct === 'function' && getProduct(b.productId) ? (typeof getEffectivePrice === 'function' ? getEffectivePrice(b.productId) : b.price) : (Number(b.price) || 0));
        return acc + bp;
      }, 0);
      bItem.price = bundleSum;
      bItem.price_php = bundleSum;
    }

    // Recalculate totals
    const newSubtotal = items.reduce((acc, it) => {
      const p = it.price_php || it.price || 0;
      return acc + (Number(p) * (it.qty || 1));
    }, 0);
    order.items = items;
    order.subtotal = newSubtotal;
    const vat = Number(order.vat || 0);
    const shipping = Number(order.shipping_fee || 0);
    order.total = newSubtotal + vat + shipping;

    // Mark request completed
    order.partChangeRequest.status = 'completed';
    order.partChangeRequest.completedAt = new Date().toISOString();

    // Inventory adjustments if stock already deducted
    if (order.stock_deducted && typeof INVENTORY !== 'undefined') {
      if (oldProductId) {
        INVENTORY.restore(oldProductId, 1, 'customer_part_swap', `Customer accepted swap for order ${orderId}`);
      }
      INVENTORY.deduct(req.suggestedProductId, 1, 'customer_part_swap', `Customer accepted swap for order ${orderId}`);
    }

    // Persist to user storage and all local caches
    const sess = JSON.parse(localStorage.getItem('ds_auth_session') || '{}');
    const localKey = sess.id ? `ds_u_${sess.id}_orders` : 'ds_guest_orders';
    localStorage.setItem(localKey, JSON.stringify(orders));

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.includes('orders')) continue;
      try {
        const arr = JSON.parse(localStorage.getItem(key) || '[]');
        if (Array.isArray(arr)) {
          let modified = false;
          arr.forEach(o => {
            if (o && o.id === orderId) {
              o.items = order.items;
              o.subtotal = order.subtotal;
              o.total = order.total;
              o.partChangeRequest = order.partChangeRequest;
              modified = true;
            }
          });
          if (modified) localStorage.setItem(key, JSON.stringify(arr));
        }
      } catch(e) {}
    }

    // Send chat confirmation
    if (typeof CHAT !== 'undefined' && CHAT.sendCustomer) {
      CHAT.sendCustomer(orderId, `I have accepted the suggested replacement for the ${req.slot}: "${req.suggestedProductName || newProd?.name}". Thank you!`);
    }

    // Notify Admin
    if (typeof NOTIFY !== 'undefined' && NOTIFY.pushCustomerMsg) {
      NOTIFY.pushCustomerMsg(orderId, `Customer accepted part change for order #${orderId}: ${req.slot} -> ${req.suggestedProductName}`);
    }

    // Sync to Supabase
    if (typeof SB !== 'undefined' && SB.updateOrderStatus) {
      await SB.updateOrderStatus(orderId, order.status, {
        items: order.items,
        subtotal: order.subtotal,
        total: order.total,
        partChangeRequest: order.partChangeRequest
      }).catch(e => console.warn('[App] Supabase updateOrderStatus failed:', e));
    }

    showToast('Part replacement accepted! Your PC build order has been updated.', 'success');
    renderOrders();
  } catch (err) {
    console.error('[App] Error in customerAcceptPartChange:', err);
    showToast('Failed to accept part change.', 'error');
  }
}
window.customerAcceptPartChange = customerAcceptPartChange;

// ── Customer Return / Refund Request Handlers ──
let _rrTargetOrderId = null;
let _rrUploadedPhotoBase64 = null;

function openReturnRefundModal(orderId) {
  const orders = DB.getOrders();
  const order = orders.find(o => o.id === orderId);
  if (!order) return;

  _rrTargetOrderId = orderId;
  _rrUploadedPhotoBase64 = null;

  const idBadge = document.getElementById('rrOrderIdBadge');
  if (idBadge) idBadge.textContent = `#${orderId}`;

  // Populate order summary
  const summaryEl = document.getElementById('rrOrderItemsSummary');
  if (summaryEl) {
    const items = Array.isArray(order.items) ? order.items : [];
    summaryEl.innerHTML = `
      <div style="font-weight:600;color:var(--text);margin-bottom:4px">Order Summary</div>
      <div style="color:var(--text2);margin-bottom:4px">${items.map(i => `${i.name || i.productId} &times; ${i.qty || 1}`).join(', ')}</div>
      <div style="color:var(--text3);font-size:0.75rem">Order Total: <strong style="color:var(--green)">&#8369;${Number(order.total || 0).toLocaleString()}</strong> &middot; Received: ${order.receivedAt ? formatMMDDYYYY(order.receivedAt, true) : 'Delivered'}</div>
    `;
  }

  // Reset fields
  document.querySelectorAll('.rr-chip').forEach(c => c.classList.remove('selected'));
  const radio = document.querySelector('input[name="rrTypeRadio"][value="Return & Refund"]');
  if (radio) radio.checked = true;

  const ta = document.getElementById('rrNotesText');
  if (ta) ta.value = '';
  const cc = document.getElementById('rrCharCount');
  if (cc) cc.textContent = '0';

  const fileInp = document.getElementById('rrPhotoFileInput');
  if (fileInp) fileInp.value = '';
  const urlInp = document.getElementById('rrPhotoUrlInput');
  if (urlInp) urlInp.value = '';

  const prevCont = document.getElementById('rrPhotoPreviewContainer');
  if (prevCont) prevCont.style.display = 'none';

  _updateRrSubmitState();
  document.getElementById('returnRefundModal').classList.add('open');
}
window.openReturnRefundModal = openReturnRefundModal;

function closeReturnRefundModal() {
  const modal = document.getElementById('returnRefundModal');
  if (modal) modal.classList.remove('open');
}
window.closeReturnRefundModal = closeReturnRefundModal;

function selectRrChip(chipEl) {
  const isSelected = chipEl.classList.contains('selected');
  document.querySelectorAll('.rr-chip').forEach(c => c.classList.remove('selected'));
  if (!isSelected) chipEl.classList.add('selected');
  _updateRrSubmitState();
}
window.selectRrChip = selectRrChip;

function _rrTextareaInput() {
  const ta = document.getElementById('rrNotesText');
  const cc = document.getElementById('rrCharCount');
  if (ta && cc) cc.textContent = ta.value.length;
  _updateRrSubmitState();
}
window._rrTextareaInput = _rrTextareaInput;

function _updateRrSubmitState() {
  const hasChip = !!document.querySelector('.rr-chip.selected');
  const hasNotes = (document.getElementById('rrNotesText')?.value.trim().length || 0) > 0;
  const btn = document.getElementById('rrSubmitBtn');
  if (btn) btn.disabled = !(hasChip || hasNotes);
}
window._updateRrSubmitState = _updateRrSubmitState;

function _handleRrPhotoUpload(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  if (file.size > 5 * 1024 * 1024) {
    showToast('Image size exceeds 5MB limit.', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onload = ev => {
    _rrUploadedPhotoBase64 = ev.target.result;
    const img = document.getElementById('rrPhotoPreviewImg');
    const container = document.getElementById('rrPhotoPreviewContainer');
    if (img && container) {
      img.src = _rrUploadedPhotoBase64;
      container.style.display = 'block';
    }
  };
  reader.readAsDataURL(file);
}
window._handleRrPhotoUpload = _handleRrPhotoUpload;

function _handleRrPhotoUrl(val) {
  const trimmed = (val || '').trim();
  const img = document.getElementById('rrPhotoPreviewImg');
  const container = document.getElementById('rrPhotoPreviewContainer');
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:image')) {
    _rrUploadedPhotoBase64 = trimmed;
    if (img && container) {
      img.src = trimmed;
      container.style.display = 'block';
    }
  } else if (!trimmed && !_rrUploadedPhotoBase64) {
    if (container) container.style.display = 'none';
  }
}
window._handleRrPhotoUrl = _handleRrPhotoUrl;

function _clearRrPhoto() {
  _rrUploadedPhotoBase64 = null;
  const fileInp = document.getElementById('rrPhotoFileInput');
  if (fileInp) fileInp.value = '';
  const urlInp = document.getElementById('rrPhotoUrlInput');
  if (urlInp) urlInp.value = '';
  const container = document.getElementById('rrPhotoPreviewContainer');
  if (container) container.style.display = 'none';
}
window._clearRrPhoto = _clearRrPhoto;

async function submitReturnRefundRequest() {
  const orderId = _rrTargetOrderId;
  if (!orderId) return;

  const orders = DB.getOrders();
  const order = orders.find(o => o.id === orderId);
  if (!order) {
    showToast('Order not found.', 'error');
    return;
  }

  const selectedType = document.querySelector('input[name="rrTypeRadio"]:checked')?.value || 'Return & Refund';
  const selectedChip = document.querySelector('.rr-chip.selected');
  const customText = document.getElementById('rrNotesText')?.value.trim() || '';
  const chipReason = selectedChip ? selectedChip.textContent.trim() : '';
  const fullReason = [chipReason, customText].filter(Boolean).join(' — ');

  if (!fullReason) {
    showToast('Please select a reason or provide a description.', 'error');
    return;
  }

  try {
    const reqData = {
      type: selectedType,
      reason: fullReason,
      notes: customText,
      photoProof: _rrUploadedPhotoBase64 || null,
      requestedAt: new Date().toISOString(),
      status: 'pending'
    };

    order.status = 'return_requested';
    order.returnRefundRequest = reqData;

    // Save to local storage
    const sess = JSON.parse(localStorage.getItem('ds_auth_session') || '{}');
    const localKey = sess.id ? `ds_u_${sess.id}_orders` : 'ds_guest_orders';
    localStorage.setItem(localKey, JSON.stringify(orders));

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.includes('orders')) continue;
      try {
        const arr = JSON.parse(localStorage.getItem(key) || '[]');
        if (Array.isArray(arr)) {
          let modified = false;
          arr.forEach(o => {
            if (o && o.id === orderId) {
              o.status = 'return_requested';
              o.returnRefundRequest = reqData;
              modified = true;
            }
          });
          if (modified) localStorage.setItem(key, JSON.stringify(arr));
        }
      } catch(e) {}
    }

    closeReturnRefundModal();
    renderOrders();

    // Send chat message to seller
    if (typeof CHAT !== 'undefined' && CHAT.sendCustomer) {
      const msgText = `[${selectedType} Request] Reason: ${fullReason}`;
      CHAT.sendCustomer(orderId, msgText, reqData.photoProof);
    }

    // Push notification to admin
    if (typeof NOTIFY !== 'undefined' && NOTIFY.pushCustomerMsg) {
      NOTIFY.pushCustomerMsg(orderId, `Customer requested ${selectedType} for order #${orderId}`);
    }

    // Sync to Supabase
    if (typeof SB !== 'undefined') {
      await SB.updateOrderStatus(orderId, 'return_requested', {
        returnRefundRequest: reqData,
        notes: (order.notes ? order.notes + '\n' : '') + `[RETURN REQUEST: ${selectedType}] ` + fullReason
      }).catch(e => console.warn('[App] Supabase return request sync failed:', e));
    }

    showToast('Return / refund request submitted! Our team will review it shortly.', 'success');
  } catch (err) {
    console.error('[App] Error in submitReturnRefundRequest:', err);
    showToast('Failed to submit request.', 'error');
  }
}
window.submitReturnRefundRequest = submitReturnRefundRequest;

let activeRatingOrderId = null;

function openOrderRatingModal(orderId) {
  activeRatingOrderId = orderId;
  document.getElementById('ratingOrderId').textContent = '#' + orderId;
  document.getElementById('orderFeedback').value = '';
  setOrderStarRating(0);
  document.getElementById('orderRatingModal').classList.add('open');
}

function setOrderStarRating(n) {
  const container = document.getElementById('orderStarRating');
  container.dataset.rating = n;
  container.querySelectorAll('.star-btn').forEach((btn, i) => {
    btn.classList.toggle('active', i < n);
  });

  const hint = document.getElementById('ratingHint');
  const labels = ['Tap a star to rate', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent!'];
  hint.textContent = labels[n] || labels[0];
  hint.style.color = n > 0 ? 'var(--yellow)' : 'var(--text3)';
}

function submitOrderRating() {
  const rating = parseInt(document.getElementById('orderStarRating').dataset.rating || '0');
  const feedback = document.getElementById('orderFeedback').value.trim();

  if (rating === 0) {
    showToast('Please select a star rating', 'error');
    return;
  }

  const orders = DB.getOrders();
  const idx = orders.findIndex(o => o.id === activeRatingOrderId);
  if (idx !== -1) {
    orders[idx].rating = rating;
    orders[idx].feedback = feedback;

    // Save locally
    const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
    const prefix = user && user.id ? `ds_u_${user.id}_` : 'ds_guest_';
    localStorage.setItem(prefix + 'orders', JSON.stringify(orders));

    // Sync to Supabase if available
    if (typeof SB !== 'undefined' && SB.updateOrderRating) {
      SB.updateOrderRating(activeRatingOrderId, rating, feedback);
    }

    // NEW: Sync order rating to each product in the order (Product Reviews)
    if (typeof addBatchReviewFromOrder === 'function') {
      addBatchReviewFromOrder(activeRatingOrderId, rating, feedback);
    }
  }

  document.getElementById('orderRatingModal').classList.remove('open');
  showToast('Thank you for your feedback!', 'success');
  renderOrders();
}

// ── Smart Build Recommender ────────────────────────────────────

let _recommenderUseCase = 'Office/Study';
let _recommenderBudget = 'Budget';

function setRecommenderUseCase(useCase, btn) {
  _recommenderUseCase = useCase;
  if (btn) {
    const group = document.getElementById('rcUseCaseGroup');
    if (group) group.querySelectorAll('.rc-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }
}

function setRecommenderBudget(budget, btn) {
  _recommenderBudget = budget;
  if (btn) {
    const group = document.getElementById('rcBudgetGroup');
    if (group) group.querySelectorAll('.rc-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }
}

function generateRecommendation() {
  const allProducts = typeof _getAllProducts === 'function' ? _getAllProducts() : [];

  // Budget Limits (PHP)
  const budgetLimits = {
    'Budget': 35000,
    'Mid-Range': 70000,
    'High-End': 120000,
    'Enthusiast': 9999999
  };

  const targetBudget = budgetLimits[_recommenderBudget] || 40000;

  // Allocate budget percentages based on use case
  let alloc = { CPU: 0.25, GPU: 0.35, MB: 0.15, RAM: 0.10, Stor: 0.05, PSU: 0.05, Case: 0.05, Cool: 0.0 };

  if (_recommenderUseCase === 'Gaming') {
    alloc = { CPU: 0.20, GPU: 0.45, MB: 0.10, RAM: 0.08, Stor: 0.05, PSU: 0.06, Case: 0.06, Cool: 0.0 };
  } else if (_recommenderUseCase === 'Content Creation') {
    alloc = { CPU: 0.35, GPU: 0.25, MB: 0.12, RAM: 0.12, Stor: 0.08, PSU: 0.05, Case: 0.03, Cool: 0.0 };
  } else if (_recommenderUseCase === 'Office/Study') {
    alloc = { CPU: 0.35, GPU: 0.15, MB: 0.20, RAM: 0.10, Stor: 0.05, PSU: 0.08, Case: 0.07, Cool: 0.0 };
  }

  // Filter valid items in stock
  let items = allProducts.filter(p => getStockStatus(p.id) !== 'outofstock');

  function getParts(cat) { return items.filter(p => p.cat === cat).sort((a, b) => getEffectivePrice(a.id) - getEffectivePrice(b.id)); }

  const cpus = getParts('CPU');
  const gpus = getParts('GPU');
  const mbs = getParts('Motherboard');
  const rams = getParts('RAM');
  const stors = getParts('Storage');
  const psus = getParts('PSU');
  const coolers = getParts('Cooling');
  const cases = getParts('Case');

  // Select CPU closest to target alloc without going over significantly
  let bestCpu = cpus.filter(p => getEffectivePrice(p.id) <= targetBudget * (alloc.CPU + 0.1)).pop() || cpus[0];
  if (!bestCpu) { showToast('Not enough parts to build', 'error'); return; }

  // Select MB compatible with CPU
  const cpuPlat = inferProductPlatform(bestCpu);
  let validMbs = mbs.filter(p => isSocketCompatible(p.socket, cpuPlat.socket));
  let bestMb = validMbs.filter(p => getEffectivePrice(p.id) <= targetBudget * (alloc.MB + 0.1)).pop() || validMbs[0];
  if (!bestMb) { showToast('No compatible motherboard found', 'error'); return; }

  // Select RAM compatible with platform
  const platMemType = inferProductPlatform(bestMb).memType || cpuPlat.memType || getSocketMemType(bestMb.socket) || getSocketMemType(cpuPlat.socket);
  let validRams = rams;
  if (platMemType) {
    validRams = rams.filter(p => isMemCompatible(inferProductPlatform(p).memType, platMemType));
  }
  let bestRam = validRams.filter(p => getEffectivePrice(p.id) <= targetBudget * (alloc.RAM + 0.1)).pop() || validRams[0];
  if (!bestRam) { showToast('No compatible RAM found', 'error'); return; }

  // Select GPU
  let bestGpu = gpus.filter(p => getEffectivePrice(p.id) <= targetBudget * (alloc.GPU + 0.1)).pop() || gpus[0];
  if (!bestGpu && _recommenderUseCase !== 'Office/Study') { showToast('No GPU found', 'error'); return; }

  // Select Storage
  let bestStor = stors.filter(p => getEffectivePrice(p.id) <= targetBudget * (alloc.Stor + 0.1)).pop() || stors[0];

  // Select Case (compatible with MB form factor and GPU length)
  let validCases = cases.filter(c => {
    if (bestMb && c.supported_form_factors && !c.supported_form_factors.toUpperCase().includes((bestMb.form_factor || '').toUpperCase())) return false;
    if (bestGpu && c.max_gpu_length && (bestGpu.length_mm || 0) > c.max_gpu_length) return false;
    return true;
  });
  let bestCase = validCases.filter(p => getEffectivePrice(p.id) <= targetBudget * (alloc.Case + 0.1)).pop() || validCases[0];

  // Calculate required power so far
  const tempBuild = { CPU: bestCpu.id, GPU: bestGpu ? bestGpu.id : null, Motherboard: bestMb.id, RAM: bestRam.id, Storage: bestStor ? bestStor.id : null, Case: bestCase ? bestCase.id : null };
  const { total: estPower } = calculateTotalDraw(tempBuild);
  const recPower = Math.round(estPower * 1.3);

  // Select PSU
  let validPsus = psus.filter(p => tryParseWattage(p) >= recPower);
  if (!validPsus.length) validPsus = psus.filter(p => tryParseWattage(p) >= estPower); // fallback
  let bestPsu = validPsus.filter(p => getEffectivePrice(p.id) <= targetBudget * (alloc.PSU + 0.1)).pop() || validPsus[0];

  // Select Cooler
  let bestCooler = null;
  const tdp = bestCpu.tdp || 65;
  if (tdp > 90) {
    let validCoolers = coolers;
    bestCooler = validCoolers.filter(p => getEffectivePrice(p.id) <= targetBudget * 0.1).pop() || validCoolers[0];
  }

  // Construct final build
  const finalBuild = {
    CPU: bestCpu.id,
    Motherboard: bestMb.id,
    RAM: bestRam.id
  };
  if (bestGpu) finalBuild.GPU = bestGpu.id;
  if (bestStor) finalBuild.Storage = bestStor.id;
  if (bestCase) finalBuild.Case = bestCase.id;
  if (bestPsu) finalBuild.PSU = bestPsu.id;
  if (bestCooler) finalBuild.Cooling = bestCooler.id;

  // Save and render
  DB.buildSave(finalBuild);
  renderBuilder();
  showToast(`Recommended rig generated for ${_recommenderUseCase} (${_recommenderBudget})`, 'success');

  document.getElementById('builderSlots').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// PC Builder Functions 

/**
 * Infers socket and memory type for a single product from its name/specs
 */
function inferProductPlatform(p) {
  if (!p) return { socket: null, memType: null };
  let socket = p.socket || null;
  let memType = p.memType || null;

  const text = (p.name + ' ' + (p.specs || '')).toUpperCase();

  if (!socket) {
    if (text.includes('AM5') || text.includes('B650') || text.includes('X670') || text.includes('A620')) socket = 'AM5';
    else if (text.includes('AM4') || text.includes('B550') || text.includes('X570') || text.includes('B450') || text.includes('A320') || text.includes('A520') || text.includes('B350') || text.includes('X370')) socket = 'AM4';
    else if (text.includes('1700') || text.includes('Z790') || text.includes('B760') || text.includes('B660') || text.includes('H610') || text.includes('Z690')) socket = 'LGA1700';
    else if (text.includes('1851') || text.includes('Z890')) socket = 'LGA1851';
  }

  if (!memType) {
    if (text.includes('DDR5') || text.includes('6000') || text.includes('5200') || text.includes('5600') || text.includes('4800')) memType = 'DDR5';
    else if (text.includes('DDR4') || text.includes('3200') || text.includes('3600') || text.includes('3000') || text.includes('2666') || text.includes('2400')) memType = 'DDR4';
    else if (socket) memType = getSocketMemType(socket);
  }

  return { socket, memType };
}

function getPlatformInfo(build, ignoreKey = null) {
  const cpuId = build.CPU && ignoreKey !== 'CPU' ? build.CPU : null;
  const mbId = build.Motherboard && ignoreKey !== 'Motherboard' ? build.Motherboard : null;
  const ramId = build.RAM && ignoreKey !== 'RAM' ? build.RAM : null;

  const cpu = getProduct(cpuId);
  const mb = getProduct(mbId);
  const ram = getProduct(ramId);

  // Use the new inference logic for all
  const cpuPlat = inferProductPlatform(cpu);
  const mbPlat = inferProductPlatform(mb);
  const ramPlat = inferProductPlatform(ram);

  let socket = mbPlat.socket || cpuPlat.socket || null;
  // Order of priority for memType: MB > CPU > RAM
  let memType = mbPlat.memType || cpuPlat.memType || ramPlat.memType || null;

  return {
    socket: socket,
    memType: memType,
    source: mb ? 'Motherboard' : (cpu ? 'CPU' : (ram ? 'RAM' : null))
  };
}


function renderBuilder() {
  const build = DB.getBuild();
  const platform = getPlatformInfo(build);
  const _customImgs = (function () { try { return JSON.parse(localStorage.getItem('ds_custom_images') || '{}'); } catch (e) { return {}; } })();
  let total = 0, count = 0;
  let shopTotal = 0;

  // Render slots
  const slotsHtml = BUILDER_SLOTS.map((slot, index) => {
    const sel = build[slot.key] ? getProduct(build[slot.key]) : null;
    let eff = 0;
    let variants = [];
    let selectedVariant = null;
    if (sel) {
      eff = getEffectivePrice(sel.id);
      if (typeof getComponentVariants === 'function') {
        variants = getComponentVariants(sel) || [];
        if (variants.length > 0) {
          const vKey = slot.key + '_variantIdx';
          let vIdx = build[vKey];
          if (vIdx === undefined || vIdx === null || vIdx < 0 || vIdx >= variants.length) {
            vIdx = 0;
            build[vKey] = 0;
          }
          selectedVariant = variants[vIdx];
          if (selectedVariant && selectedVariant.price_php) {
            eff = selectedVariant.price_php;
          }
        }
      }
      total += (eff / 57);
      count++;
      shopTotal += eff;
    }

    let hint = '';
    if (!sel && platform) {
      if (slot.key === 'Motherboard' && platform.socket) hint = _lockBadge('Req. ' + platform.socket);
      else if (slot.key === 'RAM') {
        const req = platform.memType || (build.Motherboard ? (getProduct(build.Motherboard) || {}).memType : null);
        if (req) hint = _lockBadge('Req. ' + req);
      }
    }

    let socketBadge = '';
    if (slot.key === 'CPU' && sel) {
      const colors = { AM4: '#ff6b35', AM5: '#ff4444', LGA1700: '#2563eb', LGA1851: '#00aaff' };
      const c = colors[sel.socket] || '#fff';
      socketBadge = `<span style="font-size:0.65rem;padding:1px 7px;border-radius:4px;font-weight:700;background:rgba(255,255,255,0.06);color:${c};border:1px solid ${c}33">${sel.socket}</span>`;
    }

    // Availability check for selected part
    let availBadge = '';
    let availNotice = '';
    let isSelOOS = false;
    if (sel) {
      const stockInfo = typeof getProductStockInfo === 'function' ? getProductStockInfo(sel.id) : { isAvailable: true };
      if (!stockInfo.isAvailable) {
        isSelOOS = true;
        availBadge = `<span class="slot-stock-badge oos">Not Available</span>`;
        availNotice = `<div class="slot-stock-notice oos">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          Out of Stock — Please select an available replacement
        </div>`;
      } else if (stockInfo.isLowStock) {
        availBadge = `<span class="slot-stock-badge low">Low Stock (${stockInfo.qty || 1} left)</span>`;
      }
    }

    // Product image/icon
    const imgSrc = sel ? (_customImgs[sel.id] || sel.image || sel.imageUrl || sel.image_url || null) : null;
    const catIcon = SLOT_ICONS[slot.key] || SLOT_ICONS.Case;
    const slotIconHtml = imgSrc
      ? `<div class="slot-icon slot-icon-img"><img src="${imgSrc}" alt="${sel.name}"></div>`
      : `<div class="slot-icon">${catIcon}</div>`;

    const priceHtml = sel ? `<div class="slot-price">&#8369;${eff.toLocaleString()}</div>` : '';

    let variantBadge = '';
    let variantPillsHtml = '';
    if (sel && variants.length > 1 && slot.key === 'RAM') {
      const activeIdx = build[slot.key + '_variantIdx'] ?? 0;
      if (selectedVariant) {
        const vName = (selectedVariant.name || selectedVariant.label || (selectedVariant.capacity ? selectedVariant.capacity + ' GB' : '')).toString().replace(/^undefined$/i, '').trim();
        if (vName) {
          variantBadge = `<span class="slot-variant-badge">${vName}</span>`;
        }
      }
      variantPillsHtml = `
        <div class="slot-variant-pills-row" onclick="event.stopPropagation()">
          <span class="slot-variant-pills-title">Variant:</span>
          ${variants.map((v, vi) => {
            const isSelected = vi === activeIdx;
            const vName = (v.name || v.label || (v.capacity ? v.capacity + ' GB' : `Option ${vi + 1}`)).toString().replace(/^undefined$/i, '').trim() || `Option ${vi + 1}`;
            return `<button type="button" class="slot-variant-pill ${isSelected ? 'active' : ''}" onclick="selectSlotVariant('${slot.key}', ${vi}, event)">
              <span>${vName}</span>
              <span class="slot-variant-pill-price">&#8369;${(v.price_php || 0).toLocaleString()}</span>
            </button>`;
          }).join('')}
        </div>`;
    }

    const isReq = typeof isSlotRequired === 'function' ? isSlotRequired(slot, build) : slot.required;
    const cpuProd = build.CPU ? getProduct(build.CPU) : null;
    const cpuHasIgpu = cpuProd && (typeof hasIntegratedGraphics === 'function' ? hasIntegratedGraphics(cpuProd) : false);

    let optLabel = isReq ? '' : '<span style="opacity:0.5"> (Optional)</span>';
    let igpuActiveBadge = '';
    let emptySlotText = 'Choose ' + slot.label;
    let effectivePriceHtml = priceHtml;

    if (slot.key === 'GPU' && cpuHasIgpu) {
      const igpuName = typeof getCpuIgpuName === 'function' ? getCpuIgpuName(cpuProd) : 'Integrated Graphics';
      optLabel = `<span style="font-size:0.68rem;padding:2px 6px;border-radius:4px;background:rgba(16,185,129,0.12);color:#10b981;border:1px solid rgba(16,185,129,0.25);margin-left:6px;font-weight:600">Optional · iGPU: ${igpuName}</span>`;
      if (!sel) {
        igpuActiveBadge = `<span style="font-size:0.68rem;padding:2px 8px;border-radius:4px;background:rgba(16,185,129,0.15);color:#10b981;font-weight:700;letter-spacing:0.3px;display:inline-flex;align-items:center;gap:4px">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
          ACTIVE: ${igpuName}
        </span>`;
        emptySlotText = `Using CPU Integrated Graphics (${igpuName})`;
        effectivePriceHtml = `<div class="slot-price" style="color:#10b981;font-size:0.8rem;font-weight:700">Included with CPU</div>`;
      }
    }

    return `<div class="builder-slot ${sel ? 'slot-filled' : ''} ${isSelOOS ? 'slot-unavailable' : ''}" role="button" tabindex="0" onclick="openSlotModal('${slot.key}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openSlotModal('${slot.key}');}">
      <div class="step-num">${index + 1}</div>
      ${slotIconHtml}
      <div class="slot-info">
        <div class="slot-label">${slot.label}${optLabel}${hint}</div>
        <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap">
          <div class="slot-name ${sel ? '' : 'empty'}">${sel ? sel.name : emptySlotText}</div>
          ${socketBadge}
          ${variantBadge}
          ${igpuActiveBadge}
          ${availBadge}
        </div>
        ${availNotice}
        ${sel ? `<div style="font-size:0.72rem;color:var(--text3);margin-top:2px;max-width:320px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${sel.specs || ''}</div>` : ''}
        ${variantPillsHtml}
      </div>
      <div class="slot-right">
        ${effectivePriceHtml}
        <div class="slot-actions" style="margin-top:0.4rem">
          ${sel ? `<button class="slot-btn remove" onclick="event.stopPropagation(); removeSlot('${slot.key}')">×</button>` : (!sel && slot.key === 'GPU' && cpuHasIgpu ? `<button class="slot-btn" style="color:#10b981;border-color:rgba(16,185,129,0.3);font-size:0.68rem;padding:2px 8px;width:auto;height:auto;border-radius:4px" onclick="event.stopPropagation(); openSlotModal('${slot.key}')">+ Add Dedicated GPU</button>` : '')}
        </div>
      </div>
    </div>`;
  }).join('');

  // Check if editing a cart bundle
  let editBannerHtml = '';
  if (window._editingCartBundleId) {
    const cart = DB.getCart();
    const editingBundle = cart.find(i => (i.id && i.id === window._editingCartBundleId) || (i.type === 'bundle' && i.id === window._editingCartBundleId));
    if (editingBundle) {
      editBannerHtml = `
        <div class="builder-edit-banner">
          <div class="builder-edit-banner-info">
            <span class="builder-edit-badge">EDITING BUNDLE</span>
            <span>Modifying <strong>${editingBundle.name || 'Custom PC Build'}</strong> in your Cart</span>
          </div>
          <div class="builder-edit-banner-actions">
            <button class="btn-cancel-edit-bundle" onclick="cancelBundleEdit()">Cancel Edit</button>
            <button class="btn-save-edit-bundle" onclick="addBuilderToCart()">Update in Cart &rarr;</button>
          </div>
        </div>`;
    } else {
      window._editingCartBundleId = null;
    }
  }

  document.getElementById('builderSlots').innerHTML = editBannerHtml + slotsHtml;

  let unavailableCount = 0;
  const unavailableNames = [];

  const cpuItem = build.CPU ? getProduct(build.CPU) : null;
  const cpuHasIgpuSummary = cpuItem && (typeof hasIntegratedGraphics === 'function' ? hasIntegratedGraphics(cpuItem) : false);
  let igpuSummaryLine = '';
  if (!build.GPU && cpuHasIgpuSummary) {
    const igpuName = typeof getCpuIgpuName === 'function' ? getCpuIgpuName(cpuItem) : 'iGPU';
    igpuSummaryLine = `<div class="summary-line" style="background:rgba(16,185,129,0.05);border:1px solid rgba(16,185,129,0.18);border-radius:6px;padding:4px 8px;margin-bottom:4px">
      <span>Graphics Card <span style="font-size:0.75rem;color:#10b981;font-weight:600">(Integrated: ${igpuName})</span></span>
      <span style="color:#10b981;font-size:0.8rem;font-weight:700">Included</span>
    </div>`;
  }

  document.getElementById('summaryLines').innerHTML = igpuSummaryLine + BUILDER_SLOTS.map(slot => {
    const sel = build[slot.key] ? getProduct(build[slot.key]) : null;
    if (!sel) return '';
    let eff = getEffectivePrice(sel.id);
    let variantLabel = '';
    if (typeof getComponentVariants === 'function') {
      const vars = getComponentVariants(sel);
      const vIdx = build[slot.key + '_variantIdx'] ?? 0;
      if (vars && vars[vIdx]) {
        if (vars[vIdx].price_php) eff = vars[vIdx].price_php;
        const vName = (vars[vIdx].name || vars[vIdx].label || (vars[vIdx].capacity ? vars[vIdx].capacity + ' GB' : '')).toString().replace(/^undefined$/i, '').trim();
        if (vName) {
          variantLabel = ` <span style="font-size:0.75rem;color:var(--accent);font-weight:600">(${vName})</span>`;
        }
      }
    }
    const isAvail = typeof isProductAvailable === 'function' ? isProductAvailable(sel.id) : true;
    if (!isAvail) {
      unavailableCount++;
      unavailableNames.push(sel.name);
    }
    return `<div class="summary-line ${!isAvail ? 'summary-line-oos' : ''}">
      <span>${slot.label}${variantLabel} ${!isAvail ? '<span style="font-size:0.65rem;color:var(--red,#ef4444);font-weight:700;margin-left:4px">(Out of Stock)</span>' : ''}</span>
      <span>&#8369;${eff.toLocaleString()}</span>
    </div>`;
  }).join('');

  document.getElementById('buildTotal').innerHTML = `<span>Total</span><span>&#8369;${shopTotal.toLocaleString()}</span>`;

  const totalRequired = BUILDER_SLOTS.filter(s => (typeof isSlotRequired === 'function' ? isSlotRequired(s, build) : s.required)).length;
  const countRequired = BUILDER_SLOTS.filter(s => (typeof isSlotRequired === 'function' ? isSlotRequired(s, build) : s.required) && build[s.key]).length;
  document.getElementById('partCount').textContent = countRequired + '/' + totalRequired + ' essential parts';
  updateQuickBar();

  // Update Add to Cart button label if editing or if unavailable parts exist
  const addBtn = document.querySelector('#page-builder .summary-card .btn-primary');
  const existingAlert = document.getElementById('builderOosAlert');
  if (unavailableCount > 0) {
    if (!existingAlert && addBtn) {
      const alertDiv = document.createElement('div');
      alertDiv.id = 'builderOosAlert';
      alertDiv.className = 'builder-oos-summary-alert';
      alertDiv.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.5" style="flex-shrink:0;margin-top:2px"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        <div>
          <strong style="color:#ef4444">${unavailableCount} part${unavailableCount > 1 ? 's' : ''} not available:</strong> ${unavailableNames.join(', ')}. Please replace unavailable parts before purchasing.
        </div>`;
      addBtn.parentElement.insertBefore(alertDiv, addBtn);
    } else if (existingAlert) {
      existingAlert.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.5" style="flex-shrink:0;margin-top:2px"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        <div>
          <strong style="color:#ef4444">${unavailableCount} part${unavailableCount > 1 ? 's' : ''} not available:</strong> ${unavailableNames.join(', ')}. Please replace unavailable parts before purchasing.
        </div>`;
    }
  } else if (existingAlert) {
    existingAlert.remove();
  }

  if (addBtn) {
    if (window._editingCartBundleId) {
      addBtn.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:4px">
          <polyline points="20 6 9 17 4 12"/>
        </svg> Update Bundle in Cart`;
      addBtn.classList.add('btn-update-bundle');
    } else {
      addBtn.textContent = 'Add Build to Cart';
      addBtn.classList.remove('btn-update-bundle');
    }
  }

  try {
    animateRigRating(calcRigRating(build));
    updatePowerMeter(build);
    runCompatCheck(build);
  } catch (err) {
    console.warn('[PCBuilder] Non-critical UI update failed after selection:', err);
    // We continue so the user can still interact with the slots
  }
}

function _lockBadge(text) {
  return `<span style="font-size:0.65rem;background:rgba(37,99,235,0.1);color:var(--accent);border:1px solid rgba(37,99,235,0.2);padding:1px 7px;border-radius:4px;font-weight:600">${text}</span>`;
}

window._slotModalState = {
  slotKey: null,
  slot: null,
  notice: '',
  searchQuery: '',
  products: []
};

function openSlotModal(slotKey) {
  console.log('[PCBuilder] Opening slot:', slotKey);
  try {
    currentSlotKey = slotKey;
    const slot = BUILDER_SLOTS.find(s => s.key === slotKey);
    if (!slot) {
      console.error('[PCBuilder] Invalid slotKey:', slotKey);
      return;
    }

    // Dismiss any stuck modal overlays that could be intercepting clicks
    document.querySelectorAll('.modal-overlay.open').forEach(m => {
      if (m.id !== 'selectModal') m.classList.remove('open');
    });

    const build = DB.getBuild();
    const platform = getPlatformInfo(build, slotKey);
    let notice = '';

    // Get Shop products and filter out invalid/null products
    let rawProducts = (typeof getProductsByCategory === 'function' ? getProductsByCategory(slot.cat) : []) || [];
    let products = rawProducts.filter(p => p && p.id != null);

    // EMERGENCY BYPASS: Ensure non-platform components are never locked
    if (['Storage', 'Cooling', 'PSU', 'Case', 'GPU'].includes(slotKey)) {
      products = products.map(p => ({ ...p, _locked: false, _lockReason: null }));
    }

    // Diagnostic Log
    console.log('[PCBuilder] Opening Slot:', slotKey, 'Products Count:', products.length);
    localStorage.setItem('ds_last_slot_open', slotKey + '_' + Date.now());

    // 1. Socket Compatibility (CPU <-> Motherboard) - ONLY for CPU/MB slots
    const isPlatformSlot = ['Motherboard', 'CPU'].includes(slotKey);
    const isRamSlot = (slotKey === 'RAM');

    if (isPlatformSlot && (platform.socket || platform.memType)) {
      products = products.map(p => {
        try {
          const pPlat = inferProductPlatform(p);
          const socket = pPlat.socket;
          const memType = pPlat.memType;

          // Socket mismatch
          if (platform.socket && socket && !isSocketCompatible(socket, platform.socket)) {
            return { ...p, _locked: true, _lockReason: `Incompatible Socket (Needs ${platform.socket})` };
          }

          // Memory type mismatch
          if (platform.memType && memType && !isMemCompatible(memType, platform.memType)) {
            return { ...p, _locked: true, _lockReason: `Incompatible Memory (Needs ${platform.memType})` };
          }
        } catch(e) {}
        return p;
      });

      let msg = '';
      if (platform.socket && platform.memType) msg = `<strong>${platform.socket}</strong> and <strong>${platform.memType}</strong>`;
      else if (platform.socket) msg = `<strong>${platform.socket}</strong>`;
      else msg = `<strong>${platform.memType}</strong>`;
      notice = _compat(`Showing compatible parts for ${msg}.`);
    }

    // 2. RAM Compatibility (MemType) - ONLY for RAM slot
    if (isRamSlot && platform.memType) {
      products = products.map(p => {
        try {
          const pPlat = inferProductPlatform(p);
          const memType = pPlat.memType;
          if (memType && !isMemCompatible(memType, platform.memType)) {
            return { ...p, _locked: true, _lockReason: `Incompatible RAM (Needs ${platform.memType})` };
          }
        } catch(e) {}
        return p;
      });
      notice = _compat(`Showing <strong>${platform.memType}</strong> compatible kits.`);
    }

    // 3. Motherboard -> RAM Compatibility (if no CPU yet) - ONLY for RAM slot
    if (isRamSlot && !platform.memType && build.Motherboard) {
      try {
        const mb = getProduct(build.Motherboard);
        const targetMem = mb?.memType || getSocketMemType(mb?.socket);
        if (targetMem) {
          products = products.map(p => {
            try {
              const pPlat = inferProductPlatform(p);
              const memType = pPlat.memType;
              if (memType && !isMemCompatible(memType, targetMem)) {
                return { ...p, _locked: true, _lockReason: `Needs ${targetMem} for board` };
              }
            } catch(e) {}
            return p;
          });
          notice = _compat(`Showing <strong>${targetMem}</strong> compatible kits.`);
        }
      } catch(e) {}
    }

    // 4. Motherboard -> Case Compatibility (Form Factor)
    if (slotKey === 'Motherboard' && build.Case) {
      try {
        const chasis = getProduct(build.Case);
        if (chasis && chasis.supported_form_factors) {
          const suppList = chasis.supported_form_factors.toUpperCase().split(',').map(s => s.trim());
          products = products.map(p => {
            if (p._locked) return p;
            if (p.form_factor && !suppList.includes(p.form_factor.toUpperCase())) {
              return { ...p, _locked: true, _lockReason: `Not supported by ${chasis.name}` };
            }
            return p;
          });
        }
      } catch(e) {}
    }

    // 4b. Motherboard -> GPU Form Factor Compatibility
    if (slotKey === 'Motherboard' && build.GPU) {
      try {
        const gpu = getProduct(build.GPU);
        if (gpu && gpu.supported_form_factors) {
          const suppList = gpu.supported_form_factors.toUpperCase().split(',').map(s => s.trim());
          products = products.map(p => {
            if (p._locked) return p;
            if (p.form_factor && !suppList.includes(p.form_factor.toUpperCase())) {
              return { ...p, _locked: true, _lockReason: `GPU requires ${gpu.supported_form_factors} board` };
            }
            return p;
          });
        }
      } catch(e) {}
    }

    // 5. GPU -> Case Clearance Compatibility (Length)
    if (slotKey === 'GPU' && build.Case) {
      try {
        const chasis = getProduct(build.Case);
        const cMax = resolveCaseMaxGpuLengthMm(chasis);
        if (cMax > 0) {
          products = products.map(p => {
            if (p._locked) return p;
            const gLen = resolveGpuLengthMm(p);
            if (gLen > cMax) {
              return { ...p, _locked: true, _lockReason: `Too long for case (${gLen}mm > ${cMax}mm max)` };
            }
            return p;
          });
        }
      } catch(e) {}
    }

    // 5b. GPU -> Motherboard Form Factor Compatibility
    if (slotKey === 'GPU' && build.Motherboard) {
      try {
        const mb = getProduct(build.Motherboard);
        if (mb && mb.form_factor) {
          const mbFf = mb.form_factor.toUpperCase();
          products = products.map(p => {
            if (p._locked) return p;
            if (p.supported_form_factors) {
              const suppList = p.supported_form_factors.toUpperCase().split(',').map(s => s.trim());
              if (!suppList.includes(mbFf)) {
                return { ...p, _locked: true, _lockReason: `Doesn't fit ${mb.form_factor} motherboard` };
              }
            }
            return p;
          });
        }
      } catch(e) {}
    }

    // 6. Case -> Compatibility Checks (Inverted: filter cases that don't fit current parts)
    if (slotKey === 'Case' && (build.GPU || build.Motherboard || build.Cooling)) {
      try {
        const gpu = build.GPU ? getProduct(build.GPU) : null;
        const mb = build.Motherboard ? getProduct(build.Motherboard) : null;
        const cooler = build.Cooling ? getProduct(build.Cooling) : null;
        const gLen = resolveGpuLengthMm(gpu);
        const coolHeight = resolveCoolerHeightMm(cooler);
        const isLiquid = cooler ? (((cooler.specs || '') + (cooler.name || '')).toLowerCase().includes('aio') || ((cooler.specs || '') + (cooler.name || '')).toLowerCase().includes('liquid')) : false;

        products = products.map(p => {
          if (p._locked) return p;
          const cMaxGpu = resolveCaseMaxGpuLengthMm(p);
          if (gLen > 0 && cMaxGpu > 0 && gLen > cMaxGpu) {
            return { ...p, _locked: true, _lockReason: `GPU clearance (${cMaxGpu}mm) too small for GPU (${gLen}mm)` };
          }
          if (mb && mb.form_factor && p.supported_form_factors) {
            const suppList = p.supported_form_factors.toUpperCase().split(',').map(s => s.trim());
            if (!suppList.includes(mb.form_factor.toUpperCase())) {
              return { ...p, _locked: true, _lockReason: `Doesn't support ${mb.form_factor} board` };
            }
          }
          if (!isLiquid && coolHeight > 0) {
            const cMaxCool = resolveCaseMaxCoolerHeightMm(p);
            if (cMaxCool > 0 && coolHeight > cMaxCool) {
              return { ...p, _locked: true, _lockReason: `Cooler clearance (${cMaxCool}mm) too small for cooler (${coolHeight}mm)` };
            }
          }
          return p;
        });
      } catch(e) {}
    }

    // 6b. Cooler -> Case Clearance Compatibility
    if (slotKey === 'Cooling' && build.Case) {
      try {
        const chasis = getProduct(build.Case);
        const cMaxCool = resolveCaseMaxCoolerHeightMm(chasis);
        if (cMaxCool > 0) {
          products = products.map(p => {
            if (p._locked) return p;
            const isLiquid = (((p.specs || '') + (p.name || '')).toLowerCase().includes('aio') || ((p.specs || '') + (p.name || '')).toLowerCase().includes('liquid'));
            if (!isLiquid) {
              const coolHeight = resolveCoolerHeightMm(p);
              if (coolHeight > cMaxCool) {
                return { ...p, _locked: true, _lockReason: `Cooler height (${coolHeight}mm) exceeds case clearance (${cMaxCool}mm max)` };
              }
            }
            return p;
          });
        }
      } catch(e) {}
    }

    // 7. Power Compatibility (PSU Capacity vs Total Draw)
    try {
      const psuId = build.PSU;
      const currentPSU = psuId ? getProduct(psuId) : null;
      const psuCap = tryParseWattage(currentPSU);

      const tempBuild = { ...build };
      delete tempBuild[slotKey];
      const { total: baseDraw } = typeof calculateTotalDraw === 'function' ? calculateTotalDraw(tempBuild) : { total: 0 };

      if (slotKey === 'PSU') {
        products = products.map(p => {
          if (p._locked) return p;
          const cap = tryParseWattage(p);
          if (cap > 0 && baseDraw > cap) {
            return { ...p, _locked: true, _lockReason: `Insufficient Capacity (${baseDraw}W draw > ${cap}W)` };
          }
          return p;
        });
      } else if (psuCap > 0 && slotKey !== 'Case') {
        products = products.map(p => {
          if (p._locked) return p;
          const testBuild = { ...tempBuild, [slotKey]: p.id };
          const { total: newTotal } = calculateTotalDraw(testBuild);
          if (newTotal > psuCap) {
            return { ...p, _locked: true, _lockReason: `Exceeds PSU Capacity (${newTotal}W > ${psuCap}W)` };
          }
          return p;
        });
      }
    } catch(e) {}

    // 8. GPU Slot: Integrated Graphics vs Dedicated Card notice
    if (slotKey === 'GPU' && build.CPU) {
      const cpuProd = getProduct(build.CPU);
      if (cpuProd) {
        const cpuHasIgpu = typeof hasIntegratedGraphics === 'function' ? hasIntegratedGraphics(cpuProd) : false;
        if (cpuHasIgpu) {
          const igpuName = typeof getCpuIgpuName === 'function' ? getCpuIgpuName(cpuProd) : 'Integrated Graphics';
          notice = `<div class="igpu-skip-notice" style="background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.25);border-radius:8px;padding:0.75rem 1rem;margin-bottom:1.25rem;display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap">
            <div>
              <div style="font-weight:700;color:#10b981;font-size:0.85rem;display:flex;align-items:center;gap:6px">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                Integrated Graphics Active (${igpuName})
              </div>
              <div style="font-size:0.76rem;color:var(--text2);margin-top:2px">
                Your selected processor (${cpuProd.name}) includes integrated graphics. You can build this PC without a dedicated GPU!
              </div>
            </div>
            <button type="button" class="btn-secondary btn-sm" onclick="removeSlot('GPU'); closeModal('selectModal');" style="border-color:#10b981;color:#10b981;font-weight:600;white-space:nowrap">
              Build Without GPU (Use iGPU)
            </button>
          </div>`;
        } else {
          notice = `<div style="background:rgba(239,68,68,0.08);border:1px solid rgba(239,68,68,0.25);border-radius:8px;padding:0.75rem 1rem;margin-bottom:1.25rem;font-size:0.8rem;color:#ef4444">
            <strong>Dedicated GPU Required:</strong> ${cpuProd.name} does not have integrated graphics. A dedicated Graphics Card is required to output video.
          </div>`;
        }
      }
    }

    if (!notice && platform && slotKey !== 'CPU') {
      notice = `<div style="background:rgba(34,197,94,0.05);border:1px solid rgba(34,197,94,0.15);border-radius:8px;padding:0.65rem 1rem;margin-bottom:1.25rem;font-size:0.8rem;color:var(--green)">
        Platform: <strong>${platform.socket || 'Universal'}</strong>${platform.memType ? ' / ' + platform.memType : ''}
      </div>`;
    }

    // Save state for filtering & search
    window._slotModalState = {
      slotKey,
      slot,
      notice,
      searchQuery: '',
      products
    };

    const titleEl = document.getElementById('modalTitle');
    if (titleEl) titleEl.textContent = 'Select ' + slot.label;
    renderSlotModalUI();
    const selModal = document.getElementById('selectModal');
    if (selModal) {
      selModal.classList.add('open');
      selModal.scrollTop = 0;
    }
  } catch(err) {
    console.error('[PCBuilder] Error in openSlotModal, opening safe unfiltered fallback:', err);
    buildOpenUnfiltered(slotKey);
  }
}
window.openSlotModal = openSlotModal;

/**
 * Renders the Slot Modal product grid according to search input
 */
function renderSlotModalUI() {
  const state = window._slotModalState;
  if (!state) return;
  const { slotKey, slot, notice, searchQuery, products } = state;

  const validProducts = (products || []).filter(p => p && p.id != null);

  // Filter by search query
  const q = (searchQuery || '').toLowerCase().trim();
  let filtered = validProducts;
  if (q) {
    filtered = filtered.filter(p => {
      return (p.name && p.name.toLowerCase().includes(q)) ||
             (p.specs && p.specs.toLowerCase().includes(q)) ||
             (p.manufacturer && p.manufacturer.toLowerCase().includes(q)) ||
             (p.series && p.series.toLowerCase().includes(q)) ||
             (p.socket && p.socket.toLowerCase().includes(q)) ||
             (p.memType && p.memType.toLowerCase().includes(q));
    });
  }

  // Smart Contextual Recommendations
  let recommendationHtml = '';
  try {
    if (filtered.length && slotKey !== 'CPU' && !q) {
      const validItems = filtered.filter(p => !p._locked && (typeof isProductAvailable === 'function' ? isProductAvailable(p.id) : true));
      if (validItems.length > 0) {
        const topPicks = [...validItems].sort((a, b) => {
          try {
            const scoreA = typeof scoreComponent === 'function' ? scoreComponent(a) : (a.benchScore || 0);
            const scoreB = typeof scoreComponent === 'function' ? scoreComponent(b) : (b.benchScore || 0);
            if (scoreA !== scoreB) return scoreB - scoreA;
            return getEffectivePrice(a.id) - getEffectivePrice(b.id);
          } catch(e) { return 0; }
        }).slice(0, 2);

        const chips = topPicks.map(p => {
          const sKey = String(slotKey || '').replace(/'/g, "\\'");
          const pId = String(p.id || '').replace(/'/g, "\\'");
          const pPrice = typeof getEffectivePrice === 'function' ? getEffectivePrice(p.id) : 0;
          return `<div class="slot-rec-chip" onclick="selectComponent('${sKey}','${pId}')">
                    ${p.name} <span style="opacity:0.6;font-size:0.65rem;margin-left:4px">&#8369;${pPrice.toLocaleString()}</span>
                  </div>`;
        }).join('');

        recommendationHtml = `
          <div class="slot-rec-banner" style="grid-column:1/-1">
            <div class="slot-rec-content">
              <div class="slot-rec-title">Smart Picks for ${slot.label}</div>
              <div class="slot-rec-desc">Top compatible picks available from Digispex store inventory.</div>
              <div class="slot-rec-chips">${chips}</div>
            </div>
          </div>`;
      }
    }
  } catch(e) {
    console.warn('[PCBuilder] Smart picks error:', e);
  }

  // Top Toolbar (Search)
  const toolbarHtml = `
    <div class="slot-modal-toolbar" style="grid-column:1/-1">
      <div class="slot-modal-search-wrap" style="width:100%">
        <svg class="slot-search-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <input type="text" id="slotModalSearchInput" class="slot-search-input" placeholder="Search ${slot.label} by name, brand, specs, chipset..." value="${state.searchQuery || ''}" oninput="handleSlotModalSearch(this.value)">
        ${q ? `<button class="slot-search-clear" onclick="clearSlotModalSearch()">&times;</button>` : ''}
      </div>
    </div>`;

  const _slotImgs = (function () { try { return JSON.parse(localStorage.getItem('ds_custom_images') || '{}'); } catch (e) { return {}; } })();

  function _renderCard(p) {
    if (!p || p.id == null) return '';
    try {
      const locked = !!p._locked;
      const stockInfo = typeof getProductStockInfo === 'function' ? getProductStockInfo(p.id) : { isAvailable: true };
      const isAvail = stockInfo.isAvailable;
      const isLow = stockInfo.isLowStock;
      const imgSrc = _slotImgs[p.id] || null;
      const catLabel = (p.cat || 'PC').substring(0, 3).toUpperCase();
      const safeName = String(p.name || 'Component').replace(/"/g, '&quot;').replace(/'/g, "\\'");
      const imgHtml = imgSrc
        ? `<div style="width:100%;aspect-ratio:16/9;border-radius:8px;overflow:hidden;margin-bottom:0.6rem;background:#0a0a0f;display:flex;align-items:center;justify-content:center"><img src="${imgSrc}" alt="${safeName}" style="width:100%;height:100%;object-fit:contain;display:block;padding:4px" onerror="this.onerror=null;if(this.parentElement)this.parentElement.innerHTML='<span style=\\'font-size:0.6rem;color:var(--accent);font-family:JetBrains Mono,monospace;letter-spacing:2px\\'>${catLabel}</span>'"></div>`
        : `<div style="width:100%;aspect-ratio:16/9;border-radius:8px;margin-bottom:0.6rem;background:var(--surface2);display:flex;align-items:center;justify-content:center;font-family:'JetBrains Mono',monospace;font-size:0.65rem;font-weight:700;letter-spacing:2px;color:var(--accent);opacity:0.8">${catLabel}</div>`;

      const sKey = String(slotKey || '').replace(/'/g, "\\'");
      const pId = String(p.id || '').replace(/'/g, "\\'");
      const eff = typeof getEffectivePrice === 'function' ? getEffectivePrice(p.id) : (p.price || 0);

      const scoreTag = p.benchScore ? `<span class="slot-card-score" title="Hardware Performance Score">Score: ${p.benchScore}</span>` : '';

      const stockQty = stockInfo.qty !== null ? stockInfo.qty : (isAvail ? 50 : 0);
      const isOutOfStock = !isAvail || stockQty <= 0;

      let statusBadge = '';
      if (locked) {
        statusBadge = `<span class="slot-stock-badge locked"><span class="stock-dot red"></span> INCOMPATIBLE</span>`;
      } else if (isOutOfStock) {
        statusBadge = `<span class="slot-stock-badge oos"><span class="stock-dot red"></span> Out of Stock (0)</span>`;
      } else if (isLow) {
        statusBadge = `<span class="slot-stock-badge low"><span class="stock-dot yellow"></span> Low Stock (${stockQty} left)</span>`;
      } else {
        statusBadge = `<span class="slot-stock-badge in-stock"><span class="stock-dot green"></span> In Stock (${stockQty} available)</span>`;
      }

      const cardBanner = isOutOfStock
        ? `<div class="card-oos-banner"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg> OUT OF STOCK</div>`
        : '';

      const variants = (typeof getComponentVariants === 'function') ? getComponentVariants(p) : [];
      let variantsSelectorHtml = '';
      let displayPriceHtml = `<div class="price">&#8369;${eff.toLocaleString()}</div>`;
      if (slotKey === 'RAM' && variants && variants.length > 1) {
        displayPriceHtml = `<div class="price" style="font-size:0.88rem"><span style="font-size:0.7rem;font-weight:400;color:var(--text3)">From </span>&#8369;${(variants[0].price_php || eff).toLocaleString()}</div>`;
        variantsSelectorHtml = `
          <div class="slot-card-variants" onclick="event.stopPropagation()">
            <span class="slot-card-var-title">Select RAM Kit:</span>
            <div class="slot-card-var-chips">
              ${variants.map((v, vi) => {
                const isVOOS = (v.stock !== undefined && v.stock !== null && !isNaN(Number(v.stock)))
                  ? Number(v.stock) <= 0
                  : isOutOfStock;
                const vName = (v.name || v.label || (v.capacity ? v.capacity + ' GB' : `Option ${vi + 1}`)).toString().replace(/^undefined$/i, '').trim() || `Option ${vi + 1}`;
                const chipAction = locked
                  ? `showToast('${(p._lockReason || 'Incompatible').replace(/'/g, "\\'")}','error')`
                  : (isVOOS
                      ? `showToast('Cannot select ${safeName} (${vName}) — Out of stock.','error')`
                      : `selectComponent('${sKey}','${pId}',${vi})`);
                return `<button type="button" class="slot-card-var-chip ${vi === 0 ? 'default' : ''} ${isVOOS ? 'variant-chip-oos' : ''}" style="${isVOOS ? 'opacity:0.5;text-decoration:line-through;' : ''}" onclick="${chipAction}">
                  <span>${vName}</span>
                  <span class="slot-card-var-chip-price">${isVOOS ? 'OOS' : '&#8369;' + (v.price_php || 0).toLocaleString()}</span>
                </button>`;
              }).join('')}
            </div>
          </div>`;
      }

      const clickAction = locked
        ? `showToast('${(p._lockReason || 'Incompatible').replace(/'/g, "\\'")}','error')`
        : (isOutOfStock
            ? `showToast('Cannot select ${safeName} — Currently out of stock. Please pick an in-stock component.','error')`
            : `selectComponent('${sKey}','${pId}',0)`);

      return `<div class="select-product-card ${locked ? 'locked' : ''} ${isOutOfStock ? 'is-unavailable' : ''} is-shop-card"
           onclick="${clickAction}">
        ${cardBanner}
        ${imgHtml}
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.5rem;margin-bottom:0.25rem">
          <div class="name">${p.name}</div>
          ${scoreTag}
        </div>
        <div class="spec">${p.specs || ''}</div>
        ${variantsSelectorHtml}
        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:auto;padding-top:0.5rem">
          ${displayPriceHtml}
          ${statusBadge}
        </div>
        ${locked ? `<div style="font-size:0.68rem;color:var(--red);margin-top:0.3rem">${p._lockReason}</div>` : ''}
      </div>`;
    } catch(err) {
      console.error('[PCBuilder] Error in _renderCard:', err);
      return '';
    }
  }

  const cardsHtml = filtered.length
    ? filtered.map(_renderCard).join('')
    : `<div style="grid-column:1/-1;padding:3rem 1.5rem;text-align:center;color:var(--text3);background:rgba(0,0,0,0.15);border-radius:12px;border:1px dashed var(--border)">
        <div style="font-weight:600;color:var(--text2);margin-bottom:0.4rem">No Products Found</div>
        <p style="font-size:0.85rem">No items match your search for this component slot.</p>
      </div>`;

  const container = document.getElementById('modalProducts');
  if (container) {
    container.innerHTML = toolbarHtml + (notice || '') + recommendationHtml + cardsHtml;
  }
}

function handleSlotModalSearch(query) {
  if (!window._slotModalState) return;
  window._slotModalState.searchQuery = query;
  renderSlotModalUI();
  const inp = document.getElementById('slotModalSearchInput');
  if (inp) {
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
  }
}

function clearSlotModalSearch() {
  if (!window._slotModalState) return;
  window._slotModalState.searchQuery = '';
  renderSlotModalUI();
}

/** Open modal bypassing compatibility filters if user is stuck */
function buildOpenUnfiltered(slotKey) {
  try {
    currentSlotKey = slotKey;
    const slot = BUILDER_SLOTS.find(s => s.key === slotKey);
    if (!slot) return;

    // Dismiss any other open modals
    document.querySelectorAll('.modal-overlay.open').forEach(m => {
      if (m.id !== 'selectModal') m.classList.remove('open');
    });

    const raw = (typeof getProductsByCategory === 'function' ? getProductsByCategory(slot.cat) : []) || [];
    const products = raw.filter(p => p && p.id != null).map(p => ({ ...p, _locked: false, _lockReason: null }));

    const notice = typeof _compat === 'function' ? _compat(`Showing all <strong>${slot.cat}</strong> products (Compatibility filters cleared).`) : '';
    const titleEl = document.getElementById('modalTitle');
    if (titleEl) titleEl.textContent = 'Select ' + slot.label;

    window._slotModalState = {
      slotKey,
      slot,
      notice,
      searchQuery: '',
      products
    };

    renderSlotModalUI();
    const selModal = document.getElementById('selectModal');
    if (selModal) {
      selModal.classList.add('open');
      selModal.scrollTop = 0;
    }
  } catch(e) {
    console.error('[PCBuilder] buildOpenUnfiltered error:', e);
  }
}
window.buildOpenUnfiltered = buildOpenUnfiltered;

function _compat(html) {
  return `<div style="background:rgba(37,99,235,0.07);border:1px solid rgba(37,99,235,0.18);border-radius:8px;padding:0.65rem 1rem;margin-bottom:1.25rem;font-size:0.8rem;color:var(--accent)">${html}</div>`;
}

function selectComponent(slotKey, productId, variantIdx = null) {
  console.log('[PCBuilder] Selecting part:', slotKey, productId, variantIdx);
  const build = DB.getBuild();
  const oldId = build[slotKey];
  build[slotKey] = productId;
  if (variantIdx !== null && variantIdx !== undefined) {
    build[slotKey + '_variantIdx'] = Number(variantIdx);
  } else if (slotKey === 'RAM') {
    build[slotKey + '_variantIdx'] = 0;
  }
  const part = getProduct(productId);

  if (slotKey === 'CPU') {
    const platform = getPlatformInfo({ CPU: productId });
    // Check Motherboard
    if (build.Motherboard) {
      const mb = getProduct(build.Motherboard);
      if (mb && !isSocketCompatible(mb.socket, part.socket)) {
        delete build.Motherboard;
        showToast('Motherboard removed — socket mismatch', 'error');
        // If board is removed, RAM must also be re-checked against new potential boards
      }
    }
    // Check RAM against new CPU/Platform
    if (platform?.memType && build.RAM) {
      const ram = getProduct(build.RAM);
      if (ram && !isMemCompatible(ram.memType, platform.memType)) {
        delete build.RAM;
        delete build.RAM_variantIdx;
        showToast('RAM removed — requires ' + platform.memType, 'error');
      }
    }
  }

  if (slotKey === 'Motherboard') {
    // Check CPU
    if (build.CPU) {
      const cpu = getProduct(build.CPU);
      if (cpu && !isSocketCompatible(part.socket, cpu.socket)) {
        delete build.CPU;
        showToast('CPU removed — socket mismatch', 'error');
      }
    }
    // Check RAM against Board's specific requirement (crucial for LGA1700)
    if (part.memType && build.RAM) {
      const ram = getProduct(build.RAM);
      if (ram && !isMemCompatible(ram.memType, part.memType)) {
        delete build.RAM;
        delete build.RAM_variantIdx;
        showToast('RAM removed — board needs ' + part.memType, 'error');
      }
    }
  }

  if (slotKey === 'RAM') {
    const platform = getPlatformInfo(build, 'RAM');
    if (platform.memType && !isMemCompatible(part.memType, platform.memType)) {
      showToast(`Cannot select ${part.name} — Incompatible memory (Requires ${platform.memType})`, 'error');
      return;
    }
  }

  DB.buildSave(build);
  closeModal();
  renderBuilder();
}

function selectSlotVariant(slotKey, variantIdx, event) {
  if (event) {
    event.stopPropagation();
  }
  const build = DB.getBuild();
  if (!build[slotKey]) return;
  build[slotKey + '_variantIdx'] = Number(variantIdx);
  DB.buildSave(build);
  renderBuilder();
}
window.selectSlotVariant = selectSlotVariant;

function removeSlot(slotKey) {
  const build = DB.getBuild();
  delete build[slotKey];
  delete build[slotKey + '_variantIdx'];
  DB.buildSave(build);
  renderBuilder();
}

function clearBuild() {
  DB.buildClear();
  renderBuilder();
  showToast('Build cleared', 'success');
}

function addBuilderToCart(event) {
  if (typeof getCurrentUser === 'function' && !getCurrentUser()) {
    openLoginModal();
    showToast('Please sign in to add items to your cart', 'error');
    return;
  }
  const build = DB.getBuild();
  const entries = Object.entries(build).filter(([k, v]) => Boolean(v) && !k.endsWith('_variantIdx'));
  if (!entries.length) { showToast('No parts selected in PC Builder', 'error'); return; }

  // Prevent adding to cart if any selected part is unavailable / out of stock
  const unavailableParts = [];
  entries.forEach(([slotKey, pid]) => {
    const prod = getProduct(pid);
    if (prod && typeof isProductAvailable === 'function' && !isProductAvailable(pid)) {
      unavailableParts.push(prod.name);
    }
  });
  if (unavailableParts.length > 0) {
    showToast(`Cannot add to cart: ${unavailableParts.join(', ')} is currently not available.`, 'error');
    return;
  }

  // If no GPU is selected, verify that the CPU has integrated graphics
  if (!build.GPU) {
    const cpu = build.CPU ? getProduct(build.CPU) : null;
    if (cpu && typeof hasIntegratedGraphics === 'function' && !hasIntegratedGraphics(cpu)) {
      showToast(`Cannot add to cart: ${cpu.name} has no integrated graphics. A dedicated Graphics Card is required.`, 'error');
      return;
    }
  }

  const slotVariants = {};
  if (build.RAM_variantIdx !== undefined && build.RAM_variantIdx !== null) {
    slotVariants.RAM = Number(build.RAM_variantIdx);
  }

  // Check if we are currently editing an existing bundle in the cart
  if (window._editingCartBundleId) {
    const updated = DB.cartUpdateBundle(window._editingCartBundleId, build, null, slotVariants);
    const bundleName = updated ? updated.name : 'Custom PC Build';
    window._editingCartBundleId = null;
    renderNav();
    showToast(bundleName + ' updated in cart!', 'success');
    showPage('cart');
    renderCart();
    return;
  }

  // Otherwise add as a new bundle
  DB.cartAddBundle(build, 'Custom PC Build', 1, slotVariants);
  renderNav();
  if (typeof _flyToCartAnim === 'function' && event) {
    _flyToCartAnim(event);
  }
  showToast('Custom PC Build added to cart as a bundle!', 'success');
}

// ── Share Build Feature ────────────────────────────────────────────

/**
 * Encodes the current build into a compact base64 string for URL sharing.
 * Format: { slots: { CPU: productId, GPU: productId, ... } }
 */
function encodeBuildForShare(build) {
  const filtered = {};
  for (const [k, v] of Object.entries(build)) {
    if (v) filtered[k] = v;
  }
  try {
    return btoa(unescape(encodeURIComponent(JSON.stringify(filtered))));
  } catch (e) {
    console.error('[ShareBuild] Encode error:', e);
    return '';
  }
}

/**
 * Decodes a shared build string back into a build object.
 */
function decodeBuildFromShare(encoded) {
  try {
    return JSON.parse(decodeURIComponent(escape(atob(encoded))));
  } catch (e) {
    console.error('[ShareBuild] Decode error:', e);
    return null;
  }
}

/**
 * Generates the shareable URL for the current build.
 */
function getShareBuildURL() {
  const build = DB.getBuild();
  const encoded = encodeBuildForShare(build);
  if (!encoded) return '';
  const baseUrl = window.location.origin + window.location.pathname;
  return baseUrl + '?build=' + encodeURIComponent(encoded);
}

/**
 * Generates a text summary of the build for pasting into messages.
 */
function getBuildSummaryText() {
  const build = DB.getBuild();
  const PHP = 57;
  let total = 0;
  const lines = ['🖥️ My Digispex PC Build', '━━━━━━━━━━━━━━━━━━━━━'];

  BUILDER_SLOTS.forEach(slot => {
    const pid = build[slot.key];
    const p = pid ? getProduct(pid) : null;
    if (p) {
      const eff = getEffectivePrice(p.id);
      total += eff;
      lines.push(`${slot.label}: ${p.name} — &#8369;${eff.toLocaleString()}`);
    } else if (slot.key === 'GPU' && build.CPU) {
      const cpu = getProduct(build.CPU);
      if (cpu && typeof hasIntegratedGraphics === 'function' && hasIntegratedGraphics(cpu)) {
        const igpuName = typeof getCpuIgpuName === 'function' ? getCpuIgpuName(cpu) : 'Integrated Graphics';
        lines.push(`${slot.label}: Integrated Graphics (${igpuName}) — Included`);
      } else {
        lines.push(`${slot.label}: —`);
      }
    } else {
      lines.push(`${slot.label}: —`);
    }
  });

  lines.push('━━━━━━━━━━━━━━━━━━━━━');
  lines.push(`💰 Total: &#8369;${total.toLocaleString()}`);
  lines.push('');
  lines.push('🔗 ' + getShareBuildURL());

  return lines.join('\n');
}

/**
 * Opens the share build modal with a preview of the build + shareable link.
 */
function openShareBuildModal() {
  const build = DB.getBuild();
  const ids = Object.values(build).filter(Boolean);

  if (!ids.length) {
    // Show toast-style inline feedback since toasts are disabled
    const banner = document.getElementById('sharedBuildBanner');
    if (banner) {
      banner.style.display = 'block';
      banner.innerHTML = `
        <div class="shared-banner-content" style="background:rgba(239,68,68,0.08);border-color:rgba(239,68,68,0.2);color:var(--red)">
          <span>Add at least one component before sharing your build.</span>
          <button class="shared-banner-dismiss" onclick="this.closest('.shared-build-banner').style.display='none'">&times;</button>
        </div>`;
      setTimeout(() => { banner.style.display = 'none'; }, 3000);
    }
    return;
  }

  const shareUrl = getShareBuildURL();
  const PHP = 57;

  // Render preview
  let previewHtml = '<div class="share-preview-title">Build Components</div><div class="share-preview-parts">';
  let total = 0;
  let count = 0;

  BUILDER_SLOTS.forEach(slot => {
    const pid = build[slot.key];
    const p = pid ? getProduct(pid) : null;
    if (p) {
      const eff = getEffectivePrice(p.id);
      total += eff;
      count++;
      previewHtml += `
        <div class="share-part-row">
          <span class="share-part-label">${slot.label}</span>
          <span class="share-part-name">${p.name}</span>
          <span class="share-part-price">&#8369;${eff.toLocaleString()}</span>
        </div>`;
    } else if (slot.key === 'GPU' && build.CPU) {
      const cpu = getProduct(build.CPU);
      if (cpu && typeof hasIntegratedGraphics === 'function' && hasIntegratedGraphics(cpu)) {
        const igpuName = typeof getCpuIgpuName === 'function' ? getCpuIgpuName(cpu) : 'Integrated Graphics';
        previewHtml += `
          <div class="share-part-row" style="background:rgba(16,185,129,0.05);border-radius:6px;padding:3px 8px">
            <span class="share-part-label" style="color:#10b981">${slot.label}</span>
            <span class="share-part-name" style="color:#10b981;font-weight:600">Integrated Graphics (${igpuName})</span>
            <span class="share-part-price" style="color:#10b981;font-weight:700">Included</span>
          </div>`;
      }
    }
  });

  previewHtml += '</div>';
  previewHtml += `<div class="share-preview-total">
    <span>${count} component${count !== 1 ? 's' : ''}</span>
    <span>Total: &#8369;${total.toLocaleString()}</span>
  </div>`;

  document.getElementById('shareBuildPreview').innerHTML = previewHtml;
  document.getElementById('shareBuildLinkInput').value = shareUrl;

  // Show native share button if supported
  if (navigator.share) {
    document.getElementById('shareNativeBtn').style.display = 'inline-flex';
  }

  // Reset copy button
  const copyBtn = document.getElementById('shareBuildCopyBtn');
  copyBtn.classList.remove('copied');
  copyBtn.querySelector('svg + *')?.remove();

  document.getElementById('shareBuildModal').classList.add('open');
}

/**
 * Copies the share link to clipboard.
 */
function copyShareBuildLink() {
  const input = document.getElementById('shareBuildLinkInput');
  const btn = document.getElementById('shareBuildCopyBtn');

  navigator.clipboard.writeText(input.value).then(() => {
    btn.classList.add('copied');
    const origHTML = btn.innerHTML;
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="20 6 9 17 4 12"/>
      </svg>
      Copied!`;
    setTimeout(() => {
      btn.innerHTML = origHTML;
      btn.classList.remove('copied');
    }, 2000);
  }).catch(() => {
    // Fallback for older browsers
    input.select();
    document.execCommand('copy');
    btn.textContent = 'Copied!';
    setTimeout(() => { btn.textContent = 'Copy Link'; }, 2000);
  });
}

/**
 * Uses the native Web Share API (mobile/desktop).
 */
function nativeShareBuild() {
  const shareUrl = getShareBuildURL();
  const summary = getBuildSummaryText();

  navigator.share({
    title: 'My Digispex PC Build',
    text: summary,
    url: shareUrl
  }).catch(err => {
    if (err.name !== 'AbortError') {
      console.warn('[ShareBuild] Native share error:', err);
    }
  });
}

/**
 * Copies a formatted text summary of the build to clipboard.
 */
function copyBuildSummaryText() {
  const text = getBuildSummaryText();

  navigator.clipboard.writeText(text).then(() => {
    const btns = document.querySelectorAll('.share-action-text');
    btns.forEach(btn => {
      const origHTML = btn.innerHTML;
      btn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
        Copied!`;
      btn.classList.add('copied');
      setTimeout(() => {
        btn.innerHTML = origHTML;
        btn.classList.remove('copied');
      }, 2000);
    });
  });
}

/**
 * Opens the Official PC Build Quotation Modal and formats all component data.
 */
function openBuildQuotationModal() {
  const build = DB.getBuild();
  const selectedSlots = BUILDER_SLOTS.filter(s => build[s.key]);

  if (!selectedSlots.length) {
    if (typeof showNotification === 'function') {
      showNotification('Please select at least one component in the PC Builder before generating a quotation.', 'info');
    } else {
      alert('Please select at least one component in the PC Builder before generating a quotation.');
    }
    return;
  }

  // Reference number & Date
  const refEl = document.getElementById('quoteRefNumber');
  if (refEl) {
    const year = new Date().getFullYear();
    const hash = Math.random().toString(36).substring(2, 6).toUpperCase();
    refEl.textContent = `DSPX-QT-${year}-${hash}`;
  }

  const dateEl = document.getElementById('quoteDate');
  if (dateEl) {
    dateEl.textContent = formatMMDDYYYY(new Date());
  }

  // Customer Name
  const custEl = document.getElementById('quoteCustomerName');
  if (custEl) {
    const u = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
    custEl.textContent = u ? (u.name || u.email || 'Registered Client') : 'Valued Client / Walk-in Customer';
  }

  // Calculate Telemetry & Total
  let totalCost = 0;
  let totalWatts = 0;
  const tbody = document.getElementById('quotePartsTbody');
  if (tbody) tbody.innerHTML = '';

  selectedSlots.forEach((slot, index) => {
    const p = getProduct(build[slot.key]);
    if (!p) return;

    const partPrice = typeof getEffectivePrice === 'function'
      ? getEffectivePrice(p.id)
      : (p.price_php ? Math.round(p.price_php) : Math.round((p.price || 0) * 57));
    totalCost += partPrice;

    // Wattage tally
    if (slot.key === 'CPU') totalWatts += (p.tdp || 105);
    else if (slot.key === 'GPU') totalWatts += (p.power || 200);
    else if (slot.key === 'Motherboard') totalWatts += 45;
    else if (slot.key === 'RAM') totalWatts += 15;
    else if (slot.key === 'Storage') totalWatts += 10;
    else if (slot.key === 'Cooling') totalWatts += 20;

    if (tbody) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="color:var(--text3);font-family:'JetBrains Mono',monospace;font-size:0.8rem">${index + 1}</td>
        <td><span class="slot-badge">${slot.label}</span></td>
        <td>
          <div style="font-weight:600;font-size:0.85rem;color:var(--text)">${p.name}</div>
          <div style="font-size:0.73rem;color:var(--text3);margin-top:2px">${p.specs || p.description || ''}</div>
        </td>
        <td style="text-align:center;font-weight:600;font-size:0.85rem">1</td>
        <td style="text-align:right;font-weight:700;font-family:'JetBrains Mono',monospace;font-size:0.9rem">&#8369;${partPrice.toLocaleString()}</td>
      `;
      tbody.appendChild(tr);
    }
  });

  const cpuForQuote = build.CPU ? getProduct(build.CPU) : null;
  const cpuHasIgpuForQuote = cpuForQuote && (typeof hasIntegratedGraphics === 'function' ? hasIntegratedGraphics(cpuForQuote) : false);
  if (!build.GPU && cpuHasIgpuForQuote && tbody) {
    const igpuName = typeof getCpuIgpuName === 'function' ? getCpuIgpuName(cpuForQuote) : 'Integrated Graphics';
    const tr = document.createElement('tr');
    tr.style.background = 'rgba(16,185,129,0.04)';
    tr.innerHTML = `
      <td style="color:var(--text3);font-family:'JetBrains Mono',monospace;font-size:0.8rem">—</td>
      <td><span class="slot-badge" style="border-color:rgba(16,185,129,0.3);color:#10b981">Graphics</span></td>
      <td>
        <div style="font-weight:600;font-size:0.85rem;color:#10b981">Integrated Graphics: ${igpuName}</div>
        <div style="font-size:0.73rem;color:var(--text3);margin-top:2px">Built into ${cpuForQuote.name} — No discrete GPU required</div>
      </td>
      <td style="text-align:center;font-weight:600;font-size:0.85rem">1</td>
      <td style="text-align:right;font-weight:700;font-family:'JetBrains Mono',monospace;font-size:0.9rem;color:#10b981">Included</td>
    `;
    tbody.appendChild(tr);
  }

  // Power draw
  const pwrEl = document.getElementById('quotePowerDraw');
  if (pwrEl) {
    pwrEl.textContent = totalWatts > 0 ? `~${totalWatts} W Est.` : 'N/A';
  }

  // Smoothness score
  const smoothScoreEl = document.getElementById('smoothScore');
  const quoteSmoothEl = document.getElementById('quoteSmoothness');
  if (quoteSmoothEl) {
    quoteSmoothEl.textContent = smoothScoreEl ? smoothScoreEl.textContent : 'Calculated';
  }

  // Workload / Tier
  const tierBadgeEl = document.querySelector('.tier-badge');
  const quoteTierEl = document.getElementById('quoteGamingTier');
  if (quoteTierEl) {
    quoteTierEl.textContent = tierBadgeEl ? tierBadgeEl.textContent.trim() : 'Custom Spec';
  }

  // Compatibility Status
  const quoteCompatEl = document.getElementById('quoteCompatStatus');
  if (quoteCompatEl) {
    const overall = document.getElementById('overallCompat');
    if (overall && overall.classList.contains('error')) {
      quoteCompatEl.textContent = 'Check Conflicts';
      quoteCompatEl.style.color = '#ef4444';
    } else if (overall && overall.classList.contains('warn')) {
      quoteCompatEl.textContent = 'Advisory Notice';
      quoteCompatEl.style.color = '#f59e0b';
    } else {
      quoteCompatEl.textContent = 'Verified 100% Match';
      quoteCompatEl.style.color = '#10b981';
    }
  }

  // Total
  const totalEl = document.getElementById('quoteTotalVal');
  if (totalEl) {
    totalEl.textContent = '\u20b1' + Math.round(totalCost).toLocaleString();
  }

  const modal = document.getElementById('buildQuotationModal');
  if (modal) modal.classList.add('open');
  document.body.classList.add('quotation-open');
}

function closeBuildQuotationModal() {
  const modal = document.getElementById('buildQuotationModal');
  if (modal) modal.classList.remove('open');
  document.body.classList.remove('quotation-open');
  document.body.classList.remove('printing-quotation');
}

function printBuildQuotation() {
  document.body.classList.add('printing-quotation');
  setTimeout(() => {
    window.print();
  }, 40);
}

window.addEventListener('afterprint', () => {
  document.body.classList.remove('printing-quotation');
});

window.openBuildQuotationModal = openBuildQuotationModal;
window.closeBuildQuotationModal = closeBuildQuotationModal;
window.printBuildQuotation = printBuildQuotation;

/**
 * Checks URL for a shared build parameter and shows the import banner.
 */
function checkForSharedBuild() {
  const params = new URLSearchParams(window.location.search);
  const buildParam = params.get('build');
  if (!buildParam) return;

  const decoded = decodeBuildFromShare(decodeURIComponent(buildParam));
  if (!decoded || typeof decoded !== 'object') return;

  // Validate that at least one slot has a valid product
  const validSlots = Object.entries(decoded).filter(([k, v]) => {
    return BUILDER_SLOTS.some(s => s.key === k) && v;
  });

  if (!validSlots.length) return;

  // Count how many products are actually available in our catalog
  let validCount = 0;
  let totalParts = 0;
  const partLines = [];

  validSlots.forEach(([slotKey, pid]) => {
    totalParts++;
    const slot = BUILDER_SLOTS.find(s => s.key === slotKey);
    const p = getProduct(pid);
    if (p) {
      validCount++;
      partLines.push(`<span class="shared-part-chip">${slot.label}: ${p.name}</span>`);
    } else {
      partLines.push(`<span class="shared-part-chip unavailable">${slot.label}: unavailable</span>`);
    }
  });

  const banner = document.getElementById('sharedBuildBanner');
  if (!banner) return;

  banner.style.display = 'block';
  banner.innerHTML = `
    <div class="shared-banner-content">
      <div class="shared-banner-icon">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
        </svg>
      </div>
      <div class="shared-banner-text">
        <div class="shared-banner-title">Someone shared a PC build with you!</div>
        <div class="shared-banner-parts">${partLines.join('')}</div>
        <div class="shared-banner-note">${validCount}/${totalParts} parts available in our catalog</div>
      </div>
      <div class="shared-banner-actions">
        <button class="btn-primary btn-sm" onclick="loadSharedBuild()">Load Build</button>
        <button class="btn-secondary btn-sm" onclick="dismissSharedBuild()">Dismiss</button>
      </div>
      <button class="shared-banner-dismiss" onclick="dismissSharedBuild()">&times;</button>
    </div>`;

  // Navigate to builder page
  showPage('builder');

  // Store the decoded build temporarily
  window._pendingSharedBuild = decoded;
}

/**
 * Loads a shared build into the PC Builder.
 */
function loadSharedBuild() {
  const decoded = window._pendingSharedBuild;
  if (!decoded) return;

  // Only load slots with valid products
  const cleanBuild = {};
  Object.entries(decoded).forEach(([slotKey, pid]) => {
    if (BUILDER_SLOTS.some(s => s.key === slotKey) && getProduct(pid)) {
      cleanBuild[slotKey] = pid;
    }
  });

  DB.buildSave(cleanBuild);
  renderBuilder();
  dismissSharedBuild();

  // Show success feedback inline
  const banner = document.getElementById('sharedBuildBanner');
  if (banner) {
    banner.style.display = 'block';
    banner.innerHTML = `
      <div class="shared-banner-content" style="background:rgba(34,197,94,0.08);border-color:rgba(34,197,94,0.2)">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--green)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
        <span style="color:var(--green);font-weight:600">Shared build loaded successfully!</span>
        <button class="shared-banner-dismiss" onclick="this.closest('.shared-build-banner').style.display='none'">&times;</button>
      </div>`;
    setTimeout(() => { banner.style.display = 'none'; }, 3500);
  }

  // Clean URL without reload (only when served over http/https)
  try {
    if (window.location.protocol !== 'file:') {
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  } catch(e) {}
}

/**
 * Dismisses the shared build import banner.
 */
function dismissSharedBuild() {
  const banner = document.getElementById('sharedBuildBanner');
  if (banner) banner.style.display = 'none';
  window._pendingSharedBuild = null;

  // Clean URL without reload (only when served over http/https)
  try {
    if (window.location.protocol !== 'file:') {
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  } catch(e) {}
}

// Check for shared build on page load
document.addEventListener('DOMContentLoaded', () => {
  // Delay slightly to allow products to load from localStorage
  setTimeout(checkForSharedBuild, 600);
});

// Close share modal on backdrop click
(function () {
  const modal = document.getElementById('shareBuildModal');
  if (modal) modal.addEventListener('click', e => {
    if (e.target === modal) modal.classList.remove('open');
  });
})();

// ── End Share Build Feature ────────────────────────────────────────

function closeModal() {
  const selModal = document.getElementById('selectModal');
  if (selModal) selModal.classList.remove('open');
}
window.closeModal = closeModal;

// ── Physical Clearance & Dimension Resolvers ───────────────────────────

function resolveGpuLengthMm(gpu) {
  if (!gpu) return 0;
  if (gpu.length_mm && Number(gpu.length_mm) > 0) return Number(gpu.length_mm);
  const text = `${gpu.name || ''} ${gpu.specs || ''} ${gpu.description || ''}`;
  const m = text.match(/(\d{3})\s*mm/i);
  if (m && Number(m[1]) >= 140 && Number(m[1]) <= 420) {
    return Number(m[1]);
  }
  const lower = (gpu.name || '').toLowerCase();
  if (lower.includes('4090') || lower.includes('7900 xtx') || lower.includes('4080')) return 336;
  if (lower.includes('4070 ti') || lower.includes('7900 xt') || lower.includes('7800 xt') || lower.includes('3080')) return 295;
  if (lower.includes('4070') || lower.includes('7700 xt') || lower.includes('4060 ti') || lower.includes('3070')) return 265;
  if (lower.includes('4060') || lower.includes('7600') || lower.includes('3060') || lower.includes('6600')) return 242;
  if (lower.includes('itx') || lower.includes('compact') || lower.includes('mini') || lower.includes('single fan')) return 175;
  return 270;
}

function resolveCaseMaxGpuLengthMm(chasis) {
  if (!chasis) return 0;
  if (chasis.max_gpu_length && Number(chasis.max_gpu_length) > 0) return Number(chasis.max_gpu_length);
  const text = `${chasis.name || ''} ${chasis.specs || ''} ${chasis.description || ''}`;
  const m = text.match(/(?:gpu|clearance|card)[^\d]{1,15}(\d{3})\s*mm/i) || text.match(/(\d{3})\s*mm\s*gpu/i);
  if (m && Number(m[1]) >= 200 && Number(m[1]) <= 500) {
    return Number(m[1]);
  }
  const ff = `${chasis.name || ''} ${chasis.form_factor || ''} ${chasis.supported_form_factors || ''}`.toUpperCase();
  if (ff.includes('ITX') || ff.includes('SFF') || ff.includes('MINI-ITX')) return 305;
  if (ff.includes('MICRO') || ff.includes('MATX')) return 340;
  if (ff.includes('FULL TOWER') || ff.includes('E-ATX')) return 420;
  return 375;
}

function resolveCoolerHeightMm(cooler) {
  if (!cooler) return 0;
  if (cooler.height_mm && Number(cooler.height_mm) > 0) return Number(cooler.height_mm);
  const text = `${cooler.name || ''} ${cooler.specs || ''} ${cooler.description || ''}`.toLowerCase();
  if (text.includes('aio') || text.includes('liquid') || text.includes('water') || text.includes('240') || text.includes('360') || text.includes('280') || text.includes('120')) {
    return 55;
  }
  const m = text.match(/(\d{2,3})\s*mm\s*(?:height|tall|cooler)/i) || text.match(/(?:height)[^\d]{1,10}(\d{2,3})\s*mm/i);
  if (m && Number(m[1]) >= 40 && Number(m[1]) <= 200) {
    return Number(m[1]);
  }
  if (text.includes('low profile') || text.includes('l9i') || text.includes('l9a') || text.includes('is-55') || text.includes('is-47')) return 50;
  if (text.includes('assassin') || text.includes('nh-d15') || text.includes('peerless') || text.includes('phantom spirit') || text.includes('dual tower') || text.includes('dark rock pro')) return 160;
  if (text.includes('ak400') || text.includes('ak620') || text.includes('hyper 212') || text.includes('se-214') || text.includes('ag400') || text.includes('single tower')) return 155;
  return 155;
}

function resolveCaseMaxCoolerHeightMm(chasis) {
  if (!chasis) return 0;
  if (chasis.max_cooler_height && Number(chasis.max_cooler_height) > 0) return Number(chasis.max_cooler_height);
  const text = `${chasis.name || ''} ${chasis.specs || ''} ${chasis.description || ''}`.toLowerCase();
  const m = text.match(/(?:cooler|cpu\s*clearance|height)[^\d]{1,15}(\d{2,3})\s*mm/i);
  if (m && Number(m[1]) >= 50 && Number(m[1]) <= 220) {
    return Number(m[1]);
  }
  const ff = `${chasis.name || ''} ${chasis.form_factor || ''} ${chasis.supported_form_factors || ''}`.toUpperCase();
  if (ff.includes('ITX') || ff.includes('SFF') || ff.includes('MINI-ITX')) return 75;
  if (ff.includes('MICRO') || ff.includes('MATX')) return 160;
  if (ff.includes('FULL TOWER') || ff.includes('E-ATX')) return 185;
  return 165;
}

function getSocketMemType(socket) {
  if (!socket) return null;
  const s = socket.toUpperCase();
  if (s.includes('AM5') || s === 'A5') return 'DDR5';
  if (s.includes('AM4') || s === 'A4') return 'DDR4';
  if (s.includes('LGA1851')) return 'DDR5';
  if (s.includes('LGA1700')) return null; // Flexible
  return null;
}

function isSocketCompatible(s1, s2) {
  if (!s1 || !s2) return true;
  // Normalize by removing "SOCKET", trimming, and removing ALL whitespace
  let n1 = s1.toUpperCase().replace(/SOCKET\s+/i, '').replace(/\s+/g, '').trim();
  let n2 = s2.toUpperCase().replace(/SOCKET\s+/i, '').replace(/\s+/g, '').trim();

  // Normalization for common typos/shorthands
  if (n1 === 'A4') n1 = 'AM4';
  if (n1 === 'A5') n1 = 'AM5';
  if (n2 === 'A4') n2 = 'AM4';
  if (n2 === 'A5') n2 = 'AM5';

  // Fuzzy match (handles AM4 vs Socket AM4 vs AM4+)
  if (n1 === n2 || n1.includes(n2) || n2.includes(n1)) return true;

  // Specific catch for AM4/AM5/LGA common naming variations
  if ((n1.includes('AM4') && n2.includes('AM4'))) return true;
  if ((n1.includes('AM5') && n2.includes('AM5'))) return true;
  if ((n1.includes('1700') && n2.includes('1700'))) return true;
  if ((n1.includes('1851') && n2.includes('1851'))) return true;

  return false;
}

function isMemCompatible(m1, m2) {
  if (!m1 || !m2) return true;
  const n1 = m1.toUpperCase().trim();
  const n2 = m2.toUpperCase().trim();

  // Strictly prevent DDR4 vs DDR5 mismatch
  if (n1.includes('DDR4') && n2.includes('DDR5')) return false;
  if (n1.includes('DDR5') && n2.includes('DDR4')) return false;

  if (n1 === n2 || n1.includes(n2) || n2.includes(n1)) return true;

  // Generic "DDR" match if one side is just "DDR" (unlikely but safe)
  if (n1 === 'DDR' || n2 === 'DDR') return true;

  return false;
}

// Compatibility Logic 

function runCompatCheck(build) {
  const cpu = build.CPU ? getProduct(build.CPU) : null;
  const mb = build.Motherboard ? getProduct(build.Motherboard) : null;
  const ram = build.RAM ? getProduct(build.RAM) : null;
  const gpu = build.GPU ? getProduct(build.GPU) : null;
  const psu = build.PSU ? getProduct(build.PSU) : null;
  const cooler = build.Cooling ? getProduct(build.Cooling) : null;
  const chasis = build.Case ? getProduct(build.Case) : null;
  const res = [];

  if (cpu && mb) {
    isSocketCompatible(cpu.socket, mb.socket)
      ? res.push({ status: 'ok', msg: `<strong>Socket:</strong> ${cpu.socket} Match ` })
      : res.push({ status: 'error', msg: `<strong>Socket:</strong> Mismatch (${cpu.socket} CPU in ${mb.socket} Board)` });
  } else if (cpu || mb) {
    res.push({ status: 'neutral', msg: `<strong>Socket:</strong> Needs both CPU + Board` });
  }

  if (cpu) {
    const cpuPlat = inferProductPlatform(cpu);
    const pm = cpuPlat.memType || getSocketMemType(cpuPlat.socket);

    if (pm && ram) {
      const ramPlat = inferProductPlatform(ram);
      isMemCompatible(ramPlat.memType, pm)
        ? res.push({ status: 'ok', msg: `<strong>RAM type:</strong> ${pm} Match` })
        : res.push({ status: 'error', msg: `<strong>RAM type:</strong> Platform needs ${pm}, got ${ramPlat.memType || 'Unknown'}` });
    }

    if (pm && mb) {
      const mbPlat = inferProductPlatform(mb);
      isMemCompatible(mbPlat.memType, pm)
        ? res.push({ status: 'ok', msg: `<strong>Board type:</strong> ${pm} Match` })
        : res.push({ status: 'error', msg: `<strong>Board type:</strong> Platform needs ${pm} board` });
    }
  }

  if (mb && ram) {
    const mbPlat = inferProductPlatform(mb);
    const ramPlat = inferProductPlatform(ram);
    if (mbPlat.memType && ramPlat.memType) {
      isMemCompatible(mbPlat.memType, ramPlat.memType)
        ? res.push({ status: 'ok', msg: `<strong>Memory:</strong> ${ramPlat.memType} Match` })
        : res.push({ status: 'error', msg: `<strong>Memory:</strong> Board needs ${mbPlat.memType}, RAM is ${ramPlat.memType}` });
    }
  }

  if (gpu && psu) {
    const est = (gpu.power || 200) + (cpu ? cpu.tdp : 125) + 75;
    const rec = Math.round(est * 1.3);
    const cap = tryParseWattage(psu);
    if (cap > 0) {
      if (cap >= est) {
        const status = cap >= rec ? 'ok' : 'warn';
        const msg = cap >= rec
          ? `<strong>Power:</strong> ${cap}W >= ~${est}W (Recommended: ${rec}W) `
          : `<strong>Power:</strong> ${cap}W is enough but below recommended ${rec}W`;
        res.push({ status, msg });
      } else {
        res.push({ status: 'error', msg: `<strong>Power:</strong> PSU ${cap}W — need ~${est}W` });
      }
    } else {
      res.push({ status: 'warn', msg: `<strong>Power:</strong> PSU Unknown Capacity — need ~${est}W` });
    }
  } else if (gpu || psu) {
    res.push({ status: 'warn', msg: '<strong>Power:</strong> Add both GPU + PSU to check' });
  }

  // Physical Clearance: GPU Length -> Case
  if (gpu && chasis) {
    const gLen = resolveGpuLengthMm(gpu);
    const cMax = resolveCaseMaxGpuLengthMm(chasis);
    if (gLen > 0 && cMax > 0) {
      if (gLen <= cMax) {
        const margin = cMax - gLen;
        res.push({
          status: 'ok',
          msg: `<strong>GPU Clearance:</strong> ${gLen}mm GPU fits in ${cMax}mm Case (${margin}mm clearance)`
        });
      } else {
        const excess = gLen - cMax;
        res.push({
          status: 'error',
          msg: `<strong>GPU Clearance Conflict:</strong> GPU (${gLen}mm) exceeds case max limit (${cMax}mm) by ${excess}mm!`
        });
      }
    }
  } else if (gpu && !chasis) {
    res.push({ status: 'neutral', msg: `<strong>Physical Clearance:</strong> Select a Case to check GPU length fit` });
  }

  // Physical Clearance: CPU Cooler Height -> Case
  if (cooler && chasis) {
    const isLiquid = (((cooler.specs || '') + (cooler.name || '')).toLowerCase().includes('aio') || ((cooler.specs || '') + (cooler.name || '')).toLowerCase().includes('liquid'));
    if (isLiquid) {
      res.push({
        status: 'ok',
        msg: `<strong>Cooler Clearance:</strong> Liquid AIO radiator mount supported in chassis`
      });
    } else {
      const cHeight = resolveCoolerHeightMm(cooler);
      const cMaxCool = resolveCaseMaxCoolerHeightMm(chasis);
      if (cHeight > 0 && cMaxCool > 0) {
        if (cHeight <= cMaxCool) {
          const margin = cMaxCool - cHeight;
          res.push({
            status: 'ok',
            msg: `<strong>Cooler Clearance:</strong> ${cHeight}mm Cooler fits in ${cMaxCool}mm Case (${margin}mm clearance)`
          });
        } else {
          const excess = cHeight - cMaxCool;
          res.push({
            status: 'error',
            msg: `<strong>Cooler Clearance Conflict:</strong> Air Cooler (${cHeight}mm) exceeds Case side panel (${cMaxCool}mm) by ${excess}mm!`
          });
        }
      }
    }
  }

  // MB Form Factor -> Case
  if (mb && chasis) {
    const mFf = mb.form_factor || '';
    const cSupp = (chasis.supported_form_factors || '').toUpperCase();
    if (mFf && cSupp) {
      cSupp.includes(mFf.toUpperCase())
        ? res.push({ status: 'ok', msg: `<strong>Form Factor:</strong> ${mFf} supported ` })
        : res.push({ status: 'error', msg: `<strong>Form Factor:</strong> Case doesn't support ${mFf} boards` });
    }
  }

  // GPU Form Factor -> Motherboard
  if (gpu && mb && gpu.supported_form_factors && mb.form_factor) {
    const mFf = mb.form_factor.toUpperCase();
    const gSupp = gpu.supported_form_factors.toUpperCase();
    if (gSupp.includes(mFf)) {
      res.push({ status: 'ok', msg: `<strong>GPU & Motherboard:</strong> Fits ${mb.form_factor} board.` });
    } else {
      res.push({ status: 'error', msg: `<strong>GPU & Motherboard:</strong> GPU does not fit ${mb.form_factor} motherboards (${gpu.supported_form_factors} supported).` });
    }
  }

  if (cpu && cooler) {
    const specs = (cooler.specs || '').toUpperCase();
    const ok = cpu.tdp <= 150 || specs.includes('360') || specs.includes('280') || specs.includes('AIO') || specs.includes('250W');
    ok
      ? res.push({ status: 'ok', msg: `<strong>Thermal:</strong> Cooler handles ${cpu.tdp}W ` })
      : res.push({ status: 'warn', msg: `<strong>Thermal:</strong> ${cpu.tdp}W TDP — consider a 360mm AIO` });
  }

  // Integrated Graphics / Dedicated GPU Check
  if (cpu) {
    const cpuHasIgpu = typeof hasIntegratedGraphics === 'function' ? hasIntegratedGraphics(cpu) : false;
    const igpuName = typeof getCpuIgpuName === 'function' ? getCpuIgpuName(cpu) : 'iGPU';
    if (!gpu) {
      if (cpuHasIgpu) {
        res.push({
          status: 'ok',
          msg: `<strong>Graphics:</strong> Using Integrated Graphics (${igpuName}) — No dedicated graphics card required.`
        });
      } else {
        res.push({
          status: 'error',
          msg: `<strong>Graphics Required:</strong> ${cpu.name} has no integrated graphics. A dedicated Graphics Card is required to output video.`
        });
      }
    } else {
      if (cpuHasIgpu) {
        res.push({
          status: 'ok',
          msg: `<strong>Graphics:</strong> Dedicated GPU selected (${gpu.name}). CPU iGPU (${igpuName}) available as backup/multi-monitor.`
        });
      } else {
        res.push({
          status: 'ok',
          msg: `<strong>Graphics:</strong> Dedicated GPU selected (${gpu.name}) for display output.`
        });
      }
    }
  }

  const missing = BUILDER_SLOTS.filter(s => (typeof isSlotRequired === 'function' ? isSlotRequired(s, build) : s.required) && !build[s.key]).map(s => s.label);
  if (!missing.length && res.length) {
    res.push({ status: 'ok', msg: '<strong>Complete:</strong> All required parts selected ' });
  } else if (missing.length) {
    res.push({ status: 'warn', msg: `<strong>Missing:</strong> ${missing.join(', ')}` });
  }

  const box = document.getElementById('compatResults');
  const overall = document.getElementById('overallCompat');

  if (!res.length) {
    box.innerHTML = `<div style="color:var(--text3);font-size:0.8rem;text-align:center;padding:1rem">Add parts to check compatibility</div>`;
    overall.className = 'overall-compat neutral';
    overall.textContent = 'Select components to check';
    return;
  }

  box.innerHTML = res.map(r =>
    `<div class="compat-item"><div class="compat-dot ${r.status}"></div><div class="compat-text">${r.msg}</div></div>`
  ).join('');

  const hasErr = res.some(r => r.status === 'error');
  const hasWarn = res.some(r => r.status === 'warn');
  overall.className = 'overall-compat ' + (hasErr ? 'error' : hasWarn ? 'warn' : 'ok');
  overall.textContent = hasErr ? 'Issues found' : hasWarn ? 'OK — check warnings' : 'Fully compatible!';
}


// UI Toasts 

function showToast(msg, type = 'success') {
  /* Toasts disabled for customer interface as per user request
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast ' + type + ' show';
  setTimeout(() => el.classList.remove('show'), 2800);
  */
  console.log('[Toast Silenced]:', msg, '(' + type + ')');
}

// Product Modal 

function openProductModal(pid) {
  const p = (typeof _getAllProducts === 'function' ? _getAllProducts() : []).find(x => x.id === pid);
  if (!p) return;

  // Laptop redirect
  if (p.cat === 'Laptop') {
    if (typeof openLaptopDetail === 'function') { openLaptopDetail(pid); return; }
  }

  const status = getStockStatus(pid);
  const isOOS = status === 'outofstock';
  const isSale = (typeof isProductOnSale === 'function') ? isProductOnSale(pid) : (status === 'sale');
  const isLow = status === 'lowstock';

  // ── Images ──
  const images = (typeof getAdminImages === 'function') ? getAdminImages() : {};
  const mainSrc = images[pid] || makePlaceholder(p.cat);
  const hasImg = !!images[pid];

  // ── Reviews & Sales ──
  const reviews = (typeof getProductReviews === 'function') ? getProductReviews(pid) : [];
  const avg = reviews.length ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) : 0;
  const reviewCount = reviews.length;
  // Use persistent sold count from mapping
  const soldCount = p.soldCount || 0;

  // ── Stock ──
  const qty = typeof INVENTORY !== 'undefined' ? INVENTORY.getQty(pid) : null;
  const qtyDisplay = typeof INVENTORY !== 'undefined' ? INVENTORY.getDisplayQty(pid) : '';
  const maxQty = typeof INVENTORY !== 'undefined' ? Math.max(INVENTORY.getLowStockThreshold() * 2 + 1, (qty || 0) + 1) : 10;
  const meterPct = qty !== null ? Math.min(100, Math.round((qty / maxQty) * 100)) : 100;
  const meterClass = (qty === null || qty > (typeof INVENTORY !== 'undefined' ? INVENTORY.getLowStockThreshold() : 5))
    ? 'inv-meter-fill-ok' : qty === 0 ? 'inv-meter-fill-oos' : 'inv-meter-fill-low';
  const qtyClass = (qty === null || qty > (typeof INVENTORY !== 'undefined' ? INVENTORY.getLowStockThreshold() : 5))
    ? 'qty-ok' : qty === 0 ? 'qty-oos' : 'qty-low';

  // ── Prices ──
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
  let effPrice = getEffectivePrice(pid);
  if (variants.length > 0 && variants[0].price_php) effPrice = variants[0].price_php;

  const basePHP = Math.round(p.price * 57);

  // ── Description ──
  const descs = (function () { try { return JSON.parse(localStorage.getItem('ds_custom_descs') || '{}'); } catch (e) { return {}; } })();
  const descTxt = descs[pid] || p.description || 'The ' + p.name + ' is a ' + p.cat + ' component featuring ' + p.specs + '.';

  // ── Benchmark ──
  const bench = p.benchScore || null;
  let benchHtml = '';
  if (bench && bench > 0) {
    const bScore = Math.min(100, bench);
    let bColor = '#6b7280', bLabel = 'Entry-Level';
    if (bScore >= 95) { bColor = '#ef4444'; bLabel = 'Flagship'; }
    else if (bScore >= 80) { bColor = '#f97316'; bLabel = 'High-End'; }
    else if (bScore >= 55) { bColor = '#2563eb'; bLabel = 'Mid-Range'; }
    else if (bScore >= 30) { bColor = '#22c55e'; bLabel = 'Budget'; }
    benchHtml = `
      <div class="pdm-bench-wrap">
        <div class="pdm-section-label">Performance Rating</div>
        <div class="pdm-bench-row">
          <div class="pdm-bench-track"><div class="pdm-bench-fill" style="width:${bScore}%;background:${bColor}"></div></div>
          <div class="pdm-bench-score" style="color:${bColor}">${bScore}/100</div>
          <div class="pdm-bench-badge" style="color:${bColor};background:${bColor}18;border:1px solid ${bColor}40">${bLabel}</div>
        </div>
      </div>`;
  }

  // ── Stock badge ──
  const stockBadge = isOOS ? '<span class="inv-modal-pill inv-pill-oos" data-stock-badge>Out of Stock</span>'
    : isLow ? '<span class="inv-modal-pill inv-pill-low" data-stock-badge>Low Stock</span>'
      : isSale ? '<span class="inv-modal-pill inv-pill-sale" data-stock-badge>On Sale</span>'
        : '<span class="inv-modal-pill inv-pill-ok" data-stock-badge>In Stock</span>';

  // ── Stock meter ──
  const meterHtml = qty !== null ? `
    <div class="inv-meter-wrap">
      <div class="inv-meter-header">
        <span class="inv-meter-label">Stock Availability</span>
        <span class="inv-meter-qty ${qtyClass}" data-stock-qty>${qtyDisplay}</span>
      </div>
      <div class="inv-meter-track">
        <div class="inv-meter-fill ${meterClass}" style="width:${meterPct}%"></div>
      </div>
    </div>` : '';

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

  // ── Shipping estimate ──
  const today = new Date();
  const shipStart = new Date(today); shipStart.setDate(today.getDate() + 3);
  const shipEnd = new Date(today); shipEnd.setDate(today.getDate() + 7);
  const shipOpts = { month: 'short', day: 'numeric' };
  const shipStr = `${formatMMDDYYYY(shipStart)} - ${formatMMDDYYYY(shipEnd)}`;

  // ── Spec chips ──
  let specChips = '';
  if (p.wattage) specChips += `<span class="pdm-spec-chip">${p.wattage}W</span>`;
  if (p.length_mm) specChips += `<span class="pdm-spec-chip">${p.length_mm}mm</span>`;
  if (p.form_factor) specChips += `<span class="pdm-spec-chip">${p.form_factor}</span>`;

  // ── Variant buttons (RAM/Storage) ──
  // Use variants defined above
  let variantRowHtml = '';
  if (variants.length > 0) {
    const pCat = (p.cat || '').toUpperCase();
    const qty = typeof INVENTORY !== 'undefined' ? INVENTORY.getQty(pid) : null;
    const curStock = qty !== null ? qty : (p.stockQty !== undefined ? p.stockQty : 1);
    const varBtns = variants.map((v, i) => {
      const capLabel = v.label || (v.ram && v.storage ? `${v.ram >= 1000 ? (v.ram / 1000) + ' TB' : v.ram + ' GB'} RAM / ${v.storage >= 1000 ? (v.storage / 1000) + ' TB' : v.storage + ' GB'} SSD` : (v.capacity >= 1000 ? (v.capacity / 1000) + ' TB' : v.capacity + ' GB'));
      const vHasStock = (v.stock !== undefined && v.stock !== null && !isNaN(Number(v.stock)));
      const vHasQty = (v.qty !== undefined && v.qty !== null && !isNaN(Number(v.qty)));
      const vStock = vHasStock
        ? Number(v.stock)
        : (vHasQty
          ? Number(v.qty)
          : (curStock !== null ? curStock : 0));
      const isVOOS = vStock <= 0;
      return `<button class="pdm-variant-btn ${i === 0 ? 'active' : ''} ${isVOOS ? 'variant-oos' : ''}" data-variant-idx="${i}" data-variant-price="${v.price_php}" data-variant-stock="${vStock}" onclick="_pdmSelectVariant(this, '${pid}')">
        <span class="pdm-var-title">${capLabel}</span>
        <span class="pdm-var-stock-badge" style="font-size:0.68rem;display:block;margin-top:2px;font-weight:700;color:${isVOOS ? 'var(--red)' : vStock <= 10 ? 'var(--yellow)' : 'var(--text3)'}">${isVOOS ? 'Out of stock' : `${vStock} left`}</span>
      </button>`;
    }).join('');

    variantRowHtml = `
      <div class="pdm-info-row" style="grid-template-columns: 100px 1fr">
        <span class="pdm-info-label">Options</span>
        <span class="pdm-info-value">
          <div class="pdm-variant-row">${varBtns}</div>
        </span>
      </div>`;
  }

  // ── Stars HTML ──
  const starsHtml = typeof _starsHtml === 'function' ? _starsHtml(Math.round(avg), 14) : '';

  // ── Rating row ──
  const ratingRow = reviewCount > 0
    ? `<div class="pdm-rating-row">
        <span class="pdm-rating-score">${avg.toFixed(1)}</span>
        ${starsHtml}
        <span class="pdm-rating-sep"></span>
        <span class="pdm-rating-count">${reviewCount} Rating${reviewCount !== 1 ? 's' : ''}</span>
        <span class="pdm-rating-sep"></span>
        <span class="pdm-sold-count">${soldCount}+ Sold</span>
      </div>`
    : `<div class="pdm-rating-row"><span style="color:var(--text3)">No ratings yet</span><span class="pdm-rating-sep"></span><span class="pdm-sold-count">${soldCount}+ Sold</span></div>`;

  // ── Build HTML ──
  document.getElementById('productDetailBody').innerHTML = `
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
        <div class="pdm-cat">${p.cat}</div>
        <div class="pdm-name">${p.name}</div>
        ${ratingRow}

        <!-- Price Block -->
        <div class="pdm-price-block" id="pdmPriceBlock">
          ${priceInner}
        </div>

        <!-- Info Rows -->
        <div class="pdm-info-rows">
          ${variantRowHtml}
          <div class="pdm-info-row">
            <span class="pdm-info-label">Availability</span>
            <span class="pdm-info-value">
              <div class="pdm-stock-row">${stockBadge}</div>
              ${meterHtml}
            </span>
          </div>
        </div>

        <!-- Quantity Picker -->
        <div class="pdm-info-row" style="border-bottom:none;padding-bottom:0">
          <span class="pdm-info-label">Quantity</span>
          <span class="pdm-info-value">
            <div style="display:flex;align-items:center;gap:0">
              <div class="pdm-qty-wrap">
                <button class="pdm-qty-btn" onclick="_pdmQty(-1,'${pid}', this)" ${isOOS ? 'disabled' : ''}>−</button>
                <input class="pdm-qty-input" id="pdmQtyInput" type="text" value="1" readonly>
                <button class="pdm-qty-btn" onclick="_pdmQty(1,'${pid}', this)" ${isOOS ? 'disabled' : ''}>+</button>
              </div>
              <span class="pdm-qty-avail">${qty !== null ? qtyDisplay + ' available' : ''}</span>
            </div>
          </span>
        </div>

        <!-- Action Buttons -->
        <div class="pdm-actions">
          ${isOOS
      ? '<button class="pdm-add-btn" disabled>Sold Out</button><button class="pdm-buy-btn" disabled>Sold Out</button>'
      : `<button class="pdm-add-btn" onclick="_pdmAddToCart('${pid}', this)" data-add-cart-btn>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
              Add To Cart
            </button>
            <button class="pdm-buy-btn" onclick="_pdmBuyNow('${pid}', this)" data-buy-btn>Buy Now</button>`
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
        <div class="pdm-section-label">Specifications</div>
        <div style="margin-bottom:0.5rem">${specChips}</div>
        <div class="pdm-specs-text">${p.specs}</div>

        ${benchHtml}

        <!-- Description -->
        <div class="pdm-section-label">About this product</div>
        <div class="pdm-desc-text">${descTxt}</div>
      </div>
    </div>

    <!-- Reviews (full width below) -->
    <div class="pdm-reviews">
      <div class="review-section" id="reviewSection-${pid}">
        <div class="review-section-title">Customer Reviews</div>
      </div>
    </div>`;

  document.getElementById('productDetailModal').classList.add('open');

  if (variants && variants.length > 0) {
    const firstActiveBtn = document.querySelector('#productDetailModal .pdm-variant-btn.active') ||
                           document.querySelector('#productDetailModal .pdm-variant-btn');
    if (firstActiveBtn && typeof _pdmSelectVariant === 'function') {
      _pdmSelectVariant(firstActiveBtn, pid);
    }
  }

  if (typeof renderReviewSection === 'function') {
    setTimeout(() => renderReviewSection(pid), 80);
  }
}

// ═══ Global Modal Helpers ═══

function _pdmSelectVariant(btn, pid) {
  const container = btn.closest('.pdm-variant-row');
  const modal = btn.closest('.modal');
  if (!container || !modal) return;

  // Update active state
  container.querySelectorAll('.pdm-variant-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');

  // Update Price Display inside THIS modal
  const price = parseInt(btn.getAttribute('data-variant-price'));
  const priceBlock = modal.querySelector('.pdm-price-block');
  if (priceBlock && price > 0) {
    priceBlock.innerHTML = `<span class="pdm-price">&#8369;${price.toLocaleString()}</span>`;
  }

  // Update Stock & Availability Display for Selected Variant
  const vStock = btn.hasAttribute('data-variant-stock') ? parseInt(btn.getAttribute('data-variant-stock')) : null;
  if (vStock !== null) {
    const qtyAvailEl = modal.querySelector('.pdm-qty-avail');
    if (qtyAvailEl) {
      qtyAvailEl.textContent = `${vStock} available`;
    }

    const stockRow = modal.querySelector('.pdm-stock-row');
    const meterWrap = modal.querySelector('.inv-meter-wrap');
    const qtyInput = modal.querySelector('.pdm-qty-input');
    const minusBtn = modal.querySelector('.pdm-qty-btn:first-child');
    const plusBtn = modal.querySelector('.pdm-qty-btn:last-child');
    const actionsBlock = modal.querySelector('.pdm-actions');

    if (vStock <= 0) {
      if (stockRow) stockRow.innerHTML = '<span class="inv-modal-pill inv-pill-oos">Out of Stock</span>';
      if (meterWrap) {
        const fill = meterWrap.querySelector('.inv-meter-fill');
        if (fill) { fill.style.width = '0%'; fill.className = 'inv-meter-fill inv-meter-fill-oos'; }
      }
      if (qtyInput) qtyInput.value = '0';
      if (minusBtn) minusBtn.disabled = true;
      if (plusBtn) plusBtn.disabled = true;
      if (actionsBlock) {
        actionsBlock.innerHTML = '<button class="pdm-add-btn" disabled>Sold Out</button><button class="pdm-buy-btn" disabled>Sold Out</button>';
      }
    } else {
      const isLow = vStock <= 10;
      if (stockRow) {
        stockRow.innerHTML = isLow
          ? `<span class="inv-modal-pill inv-pill-low">Low Stock (${vStock} left)</span>`
          : `<span class="inv-modal-pill inv-pill-ok">In Stock (${vStock} units)</span>`;
      }
      if (meterWrap) {
        const fill = meterWrap.querySelector('.inv-meter-fill');
        if (fill) {
          fill.style.width = `${Math.min(100, Math.round((vStock / 20) * 100))}%`;
          fill.className = `inv-meter-fill ${isLow ? 'inv-meter-fill-low' : 'inv-meter-fill-ok'}`;
        }
      }
      if (qtyInput && (qtyInput.value === '0' || !qtyInput.value)) qtyInput.value = '1';
      if (minusBtn) minusBtn.disabled = false;
      if (plusBtn) plusBtn.disabled = false;
      if (actionsBlock) {
        actionsBlock.innerHTML = `
          <button class="pdm-add-btn" onclick="_pdmAddToCart('${pid}', this)" data-add-cart-btn>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
            Add To Cart
          </button>
          <button class="pdm-buy-btn" onclick="_pdmBuyNow('${pid}', this)" data-buy-btn>Buy Now</button>`;
      }
    }
  }
}

function _pdmQty(delta, pid, btn) {
  const modal = btn?.closest('.modal') || document.body;
  const inp = modal.querySelector('.pdm-qty-input');
  if (!inp) return;
  let val = parseInt(inp.value) || 1;
  const activeVarBtn = modal.querySelector('.pdm-variant-btn.active');
  let maxStock = 99;
  if (activeVarBtn && activeVarBtn.hasAttribute('data-variant-stock')) {
    maxStock = parseInt(activeVarBtn.getAttribute('data-variant-stock')) || 0;
  } else if (typeof INVENTORY !== 'undefined') {
    maxStock = INVENTORY.getQty(pid) || 99;
  }
  if (maxStock <= 0) {
    inp.value = 0;
    return;
  }
  val = Math.max(1, Math.min(maxStock, val + delta));
  inp.value = val;
}

function _pdmAddToCart(id, btn) {
  const modal = btn?.closest('.modal-overlay') || btn?.closest('.modal') || 
    document.querySelector('#laptopDetailModal.open') || 
    document.querySelector('#productDetailModal.open') || 
    document.body;
  const input = modal?.querySelector('.pdm-qty-input');
  const qty = parseInt(input?.value, 10) || 1;
  const activeVarBtn = modal?.querySelector('.pdm-variant-btn.active');
  let vIdx = null;
  if (activeVarBtn && activeVarBtn.hasAttribute('data-variant-idx')) {
    const parsed = parseInt(activeVarBtn.getAttribute('data-variant-idx'), 10);
    if (!isNaN(parsed)) vIdx = parsed;
  }

  if (typeof addToCart === 'function') {
    const success = addToCart(id, qty, vIdx);
    if (success !== false && modal && modal.classList) {
      modal.classList.remove('open');
    }
  }
}
window._pdmAddToCart = _pdmAddToCart;

function _pdmBuyNow(id, btn) {
  const modal = btn?.closest('.modal-overlay') || btn?.closest('.modal') || 
    document.querySelector('#laptopDetailModal.open') || 
    document.querySelector('#productDetailModal.open') || 
    document.getElementById('productDetailModal');
  const input = modal?.querySelector('.pdm-qty-input');
  const qty = parseInt(input?.value, 10) || 1;
  const activeVarBtn = modal?.querySelector('.pdm-variant-btn.active');
  let vIdx = null;
  if (activeVarBtn && activeVarBtn.hasAttribute('data-variant-idx')) {
    const parsed = parseInt(activeVarBtn.getAttribute('data-variant-idx'), 10);
    if (!isNaN(parsed)) vIdx = parsed;
  }

  if (typeof addToCart === 'function') {
    const success = addToCart(id, qty, vIdx);
    if (success !== false) {
      if (modal && modal.classList) modal.classList.remove('open');
      setTimeout(() => {
        if (typeof openCheckout === 'function') openCheckout();
      }, 100);
    }
  }
}
window._pdmBuyNow = _pdmBuyNow;
// Payment Review
var _prSelectedMethod = null;

function _renderPaymentReviewTotals(method) {
  var cart = DB.getCart();
  if (!cart.length) return;
  var subPHP = cart.reduce(function (acc, i) {
    return acc + (_getItemPricePHP(i) * (i.qty || 1));
  }, 0);

  var discountPHP = 0;
  if (window._appliedPromo) {
    if (window._appliedPromo.type === 'percent') {
      discountPHP = subPHP * (window._appliedPromo.value / 100);
    } else {
      discountPHP = Number(window._appliedPromo.value) || 0;
    }
  }

  var hasBundle = cart.some(function (item) { return item.type === 'bundle' || item.isBundle; });
  var discountedSub = Math.max(0, subPHP - discountPHP);
  var isPickup = (method === 'pickup');
  var shippingPHP = 0;
  var totalPHP = discountedSub + shippingPHP;

  var discountRow = '';
  if (window._appliedPromo) {
    discountRow = '<div class="pr-total-row"><span style="color:var(--accent)">Promo Discount (' + window._appliedPromo.code + ')</span><span style="color:var(--accent)">-&#8369;' + Math.round(discountPHP).toLocaleString() + '</span></div>';
  }

  var shippingLabel = (shippingPHP === 0 ? '<span class="pr-free">FREE</span>' : '&#8369;' + Math.round(shippingPHP).toLocaleString());

  var totalsEl = document.getElementById('prTotals');
  if (totalsEl) {
    totalsEl.innerHTML =
      '<div class="pr-total-row"><span>Subtotal</span><span>&#8369;' + Math.round(subPHP).toLocaleString() + '</span></div>' +
      discountRow +
      '<div class="pr-total-row"><span>Shipping' + (isPickup ? ' (Store Pickup)' : '') + '</span><span>' + shippingLabel + '</span></div>' +
      '<div class="pr-total-row pr-grand-total"><span>Total</span><span>&#8369;' + Math.round(totalPHP).toLocaleString() + '</span></div>';
  }
}

function openPaymentReview() {
  var cart = DB.getCart();
  if (!cart.length) { showToast('Your cart is empty', 'error'); return; }
  
  var existingMethod = document.getElementById('selectedPaymentMethod')?.value || null;
  _prSelectedMethod = existingMethod;

  document.getElementById('prItemsList').innerHTML = cart.map(function (item) {
    if (item.type === 'bundle') {
      var eff = _getItemPricePHP(item);
      var partCount = Object.values(item.slots || {}).filter(Boolean).length;
      return '<div class="pr-item"><span class="pr-item-name">' + (item.name || 'Custom PC Build') + ' <span style="font-size:0.65rem;padding:1px 5px;border-radius:4px;background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;font-weight:700">BUNDLE (' + partCount + ' parts)</span>' + (item.qty > 1 ? ' <span class="pr-item-qty">x' + item.qty + '</span>' : '') + '</span>'
        + '<span class="pr-item-price">&#8369;' + (eff * item.qty).toLocaleString() + '</span></div>';
    }
    var p = getProduct(item.productId); if (!p) return '';
    var eff = _getItemPricePHP(item);
    return '<div class="pr-item"><span class="pr-item-name">' + p.name + (item.qty > 1 ? ' <span class="pr-item-qty">x' + item.qty + '</span>' : '') + '</span>'
      + '<span class="pr-item-price">&#8369;' + (eff * item.qty).toLocaleString() + '</span></div>';
  }).join('');

  _renderPaymentReviewTotals(_prSelectedMethod);

  var map = { gcash: 'Gcash', paymaya: 'Maya', cod: 'Cod', pickup: 'Pickup' };
  ['Gcash', 'Maya', 'Cod', 'Pickup'].forEach(function (id) {
    var b = document.getElementById('prBtn' + id); var c = document.getElementById('prCheck' + id);
    var isSelected = existingMethod && (map[existingMethod] === id);
    if (b) b.classList.toggle('selected', !!isSelected);
    if (c) c.innerHTML = isSelected ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle"><polyline points="20 6 9 17 4 12"></polyline></svg>' : '';
  });

  var prInstr = document.getElementById('prInstructions');
  if (prInstr) {
    prInstr.innerHTML = '';
    prInstr.style.display = 'none';
  }

  var termsBox = document.getElementById('termsBox');
  if (termsBox) termsBox.style.display = existingMethod ? 'block' : 'none';
  if (typeof resetTerms === 'function') resetTerms();

  var confirmBtn = document.getElementById('prConfirmBtn');
  if (confirmBtn) {
    confirmBtn.style.display = existingMethod ? '' : 'none';
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Confirm Payment Method';
  }

  document.getElementById('paymentReviewModal').classList.add('open');
}

function closePaymentReview() {
  document.getElementById('paymentReviewModal').classList.remove('open');
}

function selectPaymentReview(method) {
  _prSelectedMethod = method;
  var map = { gcash: 'Gcash', paymaya: 'Maya', cod: 'Cod', pickup: 'Pickup' };
  Object.keys(map).forEach(function (k) {
    var b = document.getElementById('prBtn' + map[k]); var c = document.getElementById('prCheck' + map[k]); var on = (k === method);
    if (b) b.classList.toggle('selected', on); if (c) c.innerHTML = on ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle"><polyline points="20 6 9 17 4 12"></polyline></svg>' : '';
  });

  _renderPaymentReviewTotals(method);

  var prInstr = document.getElementById('prInstructions');
  if (prInstr) {
    prInstr.innerHTML = '';
    prInstr.style.display = 'none';
  }

  // Terms toggle
  var termsBox = document.getElementById('termsBox');
  if (termsBox) termsBox.style.display = 'block';
  if (typeof resetTerms === 'function') resetTerms();

  // Confirm button state
  var confirmBtn = document.getElementById('prConfirmBtn');
  if (confirmBtn) {
    confirmBtn.style.display = '';
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Confirm Payment Method';
  }
}

function confirmPaymentReview() {
  if (!_prSelectedMethod) return;
  if (typeof validateTerms === 'function' && !validateTerms()) return;

  var f = document.getElementById('selectedPaymentMethod'); if (f) f.value = _prSelectedMethod;
  closePaymentReview();
  if (typeof _populateOrderSummary === 'function') {
    _populateOrderSummary();
  }
  var labels = { gcash: 'GCash', paymaya: 'Maya', cod: 'Cash on Delivery', pickup: 'Pay-on-pickup' };
  showToast('Payment: ' + (labels[_prSelectedMethod] || _prSelectedMethod), 'success');
}

/* Invoice Generator */
function downloadReceipt(orderId) {
  const orders = DB.getOrders();
  const order = orders.find(o => o.id === orderId);
  if (!order) { showToast('Order not found', 'error'); return; }

  const paymentLabels = {
    gcash: 'GCash',
    paymaya: 'Maya',
    maya: 'Maya',
    cod: 'Cash on Delivery (COD)',
    pickup: 'Store Pickup',
    bank: 'Bank Transfer'
  };

  // Clean date formatter
    function formatInvoiceDate(val) {
    if (!val) return formatMMDDYYYY(new Date());
    return formatMMDDYYYY(val, true);
  }

  function formatPhp(num) {
    const n = Number(num || 0);
    return '\u20b1' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  let items = order.items;
  if (typeof items === 'string') {
    try { items = JSON.parse(items); } catch(e) { items = []; }
  }
  if (!Array.isArray(items)) items = [];

  const payKey = (order.payment || order.payment_method || 'cod').toLowerCase();
  const paymentMethodName = paymentLabels[payKey] || (order.payment || 'Cash on Delivery');
  const isPaid = ['paid', 'completed'].includes(String(order.payment_status || '').toLowerCase()) ||
                 (['gcash', 'paymaya', 'maya'].includes(payKey) && order.status !== 'cancelled') ||
                 (payKey === 'cod' && String(order.status || '').toLowerCase() === 'received');

  const grandTotal = Number(order.total || 0);
  const shippingFee = Number(order.shipping_fee || 0);
  const discountAmount = Number(order.discount_amount || 0);
  const subtotal = Number(order.subtotal || (grandTotal - shippingFee + discountAmount));
  const vatableSales = grandTotal > 0 ? (grandTotal / 1.12) : 0;
  const vatAmount = grandTotal > 0 ? (grandTotal - vatableSales) : 0;

  const formattedDate = formatInvoiceDate(order.date || order.created_at);
  const customerName = order.customer || 'Customer';
  const customerAddress = order.address || order.delivery_address || 'Store Pickup (Walk-in)';
  const customerPhone = order.phone || '';
  const customerEmail = order.email || '';
  const orderStatus = (order.status || 'Received').toUpperCase();

  const itemRows = items.map((item, idx) => {
    const product = typeof getProduct === 'function' ? getProduct(item.productId) : null;
    const category = product ? product.cat : ((item.isBundle || item.type === 'bundle') ? 'Custom PC Build' : (item.cat || 'Hardware'));
    const unitPhp = typeof _resolveItemPricePhp === 'function' ? _resolveItemPricePhp(item, order) : Number(item.price_php || item.price || 0);
    const qty = Number(item.qty || 1);
    const lineTotal = Math.round(unitPhp * qty);

    let variantDetails = '';
    if (item.variantLabel) {
      variantDetails = `<span class="inv-variant-tag">${item.variantLabel}</span>`;
    } else if (item.variantIdx !== undefined && item.variantIdx !== null && product && product.variants) {
      try {
        const vList = typeof product.variants === 'string' ? JSON.parse(product.variants) : product.variants;
        if (vList && vList[item.variantIdx]) {
          const v = vList[item.variantIdx];
          const capText = typeof _fmtCap === 'function' ? _fmtCap(v) : (v.capacity ? v.capacity + ' GB' : (v.label || ''));
          if (capText) variantDetails = `<span class="inv-variant-tag">${capText}</span>`;
        }
      } catch(e){}
    }

    let bundleHtml = '';
    if ((item.isBundle || item.type === 'bundle') && item.bundleItems && item.bundleItems.length) {
      bundleHtml = `<div class="inv-bundle-list">
        ${item.bundleItems.map(b => `<div class="inv-bundle-item"><strong>${b.slot}:</strong> ${b.name}</div>`).join('')}
      </div>`;
    }

    const itemNum = String(idx + 1).padStart(2, '0');

    return `
      <tr>
        <td style="text-align:center;color:#64748b;font-size:11px">${itemNum}</td>
        <td>
          <div style="font-weight:600;color:#0f172a;font-size:12.5px">${item.name || item.productId || 'Hardware Product'}</div>
          ${variantDetails ? `<div style="margin-top:3px">${variantDetails}</div>` : ''}
          ${bundleHtml}
        </td>
        <td><span class="inv-cat-badge">${category}</span></td>
        <td style="text-align:center;font-weight:600">${qty}</td>
        <td style="text-align:right">${formatPhp(unitPhp)}</td>
        <td style="text-align:right;font-weight:700;color:#0f172a">${formatPhp(lineTotal)}</td>
      </tr>`;
  }).join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Digispex Invoice — ${order.id}</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    @page {
      size: A4 portrait;
      margin: 14mm 15mm;
    }
    body {
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Arial, sans-serif;
      font-size: 12px;
      color: #0f172a;
      background: #f8fafc;
      line-height: 1.5;
    }

    .invoice-wrapper {
      max-width: 820px;
      margin: 20px auto;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
      overflow: hidden;
    }

    /* Screen Action Bar (Hidden in print) */
    .screen-action-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #0f172a;
      color: #ffffff;
      padding: 10px 20px;
    }
    .screen-btn-primary {
      padding: 6px 14px;
      background: #2563eb;
      color: #ffffff;
      border: none;
      border-radius: 4px;
      font-weight: 600;
      font-size: 12px;
      cursor: pointer;
    }
    .screen-btn-primary:hover { background: #1d4ed8; }
    .screen-btn-secondary {
      background: transparent;
      border: 1px solid #475569;
      color: #cbd5e1;
      padding: 5px 12px;
      border-radius: 4px;
      font-size: 11px;
      cursor: pointer;
    }
    .screen-btn-secondary:hover { background: #334155; color: #ffffff; }

    .invoice-content {
      padding: 32px 36px;
      background: #ffffff;
    }

    /* Header */
    .inv-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding-bottom: 20px;
      border-bottom: 1px solid #e2e8f0;
      margin-bottom: 22px;
      gap: 20px;
    }
    .brand-box {
      display: flex;
      gap: 12px;
      align-items: flex-start;
    }
    .brand-logo {
      width: 48px;
      height: 48px;
      object-fit: contain;
    }
    .brand-name {
      font-size: 22px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.3px;
      line-height: 1.1;
    }
    .brand-sub {
      font-size: 11px;
      color: #2563eb;
      font-weight: 600;
      margin-top: 2px;
    }
    .brand-meta {
      font-size: 11px;
      color: #64748b;
      margin-top: 4px;
      line-height: 1.4;
    }

    .doc-meta {
      text-align: right;
    }
    .doc-meta h1 {
      font-size: 24px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: 0.5px;
      line-height: 1;
    }
    .doc-meta-row {
      margin-top: 5px;
      font-size: 11.5px;
      color: #64748b;
    }
    .doc-meta-row strong {
      color: #0f172a;
    }
    .badges-row {
      margin-top: 8px;
      display: flex;
      justify-content: flex-end;
      gap: 6px;
    }
    .status-tag {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.3px;
      text-transform: uppercase;
      border: 1px solid transparent;
    }
    .tag-paid {
      background: #ecfdf5;
      color: #047857;
      border-color: #a7f3d0;
    }
    .tag-pending {
      background: #fffbeb;
      color: #b45309;
      border-color: #fde68a;
    }
    .tag-status {
      background: #f1f5f9;
      color: #334155;
      border-color: #cbd5e1;
    }

    /* 2-Column Info Grid */
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 18px;
      margin-bottom: 22px;
    }
    .info-panel {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 12px 14px;
    }
    .info-panel-title {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #64748b;
      margin-bottom: 6px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
    }
    .info-panel-name {
      font-size: 13.5px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 3px;
    }
    .info-panel-text {
      font-size: 11.5px;
      color: #475569;
      line-height: 1.45;
    }
    .info-panel-text strong {
      color: #0f172a;
    }

    /* Table */
    .table-container {
      margin-bottom: 20px;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      overflow: hidden;
    }
    table.inv-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11.5px;
    }
    table.inv-table thead tr {
      background: #f1f5f9;
      border-bottom: 1px solid #cbd5e1;
    }
    table.inv-table thead th {
      padding: 8px 12px;
      font-size: 10px;
      font-weight: 700;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      text-align: left;
    }
    table.inv-table tbody tr {
      border-bottom: 1px solid #f1f5f9;
    }
    table.inv-table tbody tr:last-child {
      border-bottom: none;
    }
    table.inv-table tbody td {
      padding: 9px 12px;
      vertical-align: middle;
    }

    .inv-cat-badge {
      display: inline-block;
      font-size: 9.5px;
      font-weight: 600;
      color: #2563eb;
      background: #eff6ff;
      padding: 1px 6px;
      border-radius: 3px;
      border: 1px solid #bfdbfe;
    }
    .inv-variant-tag {
      display: inline-block;
      font-size: 9.5px;
      font-weight: 600;
      color: #059669;
      background: #ecfdf5;
      padding: 1px 5px;
      border-radius: 3px;
      border: 1px solid #a7f3d0;
    }
    .inv-bundle-list {
      margin-top: 4px;
      padding: 4px 6px;
      background: #f8fafc;
      border-radius: 4px;
      border: 1px solid #e2e8f0;
      font-size: 10px;
      color: #475569;
    }

    /* Bottom: Notes & Totals */
    .bottom-grid {
      display: grid;
      grid-template-columns: 1.1fr 1fr;
      gap: 18px;
      margin-bottom: 22px;
    }

    .notes-panel {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .notes-title {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #64748b;
      margin-bottom: 4px;
    }
    .notes-text {
      font-size: 11px;
      color: #475569;
      line-height: 1.45;
      margin-bottom: 10px;
    }
    .barcode-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 6px 10px;
      background: #ffffff;
      border: 1px dashed #cbd5e1;
      border-radius: 4px;
    }
    .barcode-code {
      font-size: 9.5px;
      color: #334155;
      letter-spacing: 1px;
      margin-top: 3px;
      font-weight: 600;
    }

    .totals-panel {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 12px 14px;
    }
    .totals-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11.5px;
      color: #475569;
      margin-bottom: 5px;
    }
    .totals-item strong {
      color: #0f172a;
    }
    .totals-item.discount strong {
      color: #dc2626;
    }
    .totals-item.vat-line {
      font-size: 10.5px;
      color: #64748b;
      border-top: 1px dashed #e2e8f0;
      padding-top: 5px;
      margin-top: 5px;
    }
    .total-banner {
      margin-top: 8px;
      padding: 9px 12px;
      background: #0f172a;
      color: #ffffff;
      border-radius: 5px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .total-banner-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #e2e8f0;
    }
    .total-banner-amount {
      font-size: 16px;
      font-weight: 800;
      color: #ffffff;
    }

    /* Footer */
    .inv-footer {
      text-align: center;
      margin-top: 20px;
      padding-top: 12px;
      border-top: 1px solid #f1f5f9;
      font-size: 10px;
      color: #94a3b8;
      line-height: 1.5;
    }

    /* Print */
    @media print {
      body {
        background: #ffffff !important;
        padding: 0 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .no-print {
        display: none !important;
      }
      .invoice-wrapper {
        max-width: 100% !important;
        margin: 0 !important;
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
      }
      .invoice-content {
        padding: 6px 12px !important;
      }
      .total-banner {
        background: #0f172a !important;
        color: #ffffff !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
    }
  </style>
</head>
<body>

  <div class="invoice-wrapper">
    <!-- Screen Action Bar (Hidden during printing) -->
    <div class="screen-action-bar no-print">
      <div style="font-size:12px;font-weight:600">Digispex Sales Invoice #${order.id}</div>
      <div style="display:flex;gap:6px">
        <button type="button" class="screen-btn-primary" onclick="window.print()">Print Invoice</button>
        <button type="button" class="screen-btn-secondary" onclick="window.close()">Close</button>
      </div>
    </div>

    <!-- Main Invoice Content -->
    <div class="invoice-content">
      <!-- Header -->
      <div class="inv-header">
        <div class="brand-box">
          <img src="assets/logo.png" alt="Digispex" class="brand-logo" onerror="this.style.display='none'">
          <div>
            <div class="brand-name">DIGISPEX</div>
            <div class="brand-sub">Computer Hardware &amp; Custom Systems</div>
            <div class="brand-meta">
              J. Catolico Ave., Lagao, General Santos City, 9500<br>
              Phone: (083) 552-8890 • Mobile: +63 912 345 6789<br>
              TIN: 492-817-305-000 • support@digispex.ph
            </div>
          </div>
        </div>

        <div class="doc-meta">
          <h1>SALES INVOICE</h1>
          <div class="doc-meta-row">Invoice #: <strong>${order.id}</strong></div>
          <div class="doc-meta-row">Date: <strong>${formattedDate}</strong></div>
          <div class="badges-row">
            <span class="status-tag ${isPaid ? 'tag-paid' : 'tag-pending'}">
              ${isPaid ? 'PAID' : 'CASH ON DELIVERY'}
            </span>
            <span class="status-tag tag-status">
              ${orderStatus}
            </span>
          </div>
        </div>
      </div>

      <!-- Customer & Order Details Grid -->
      <div class="info-grid">
        <div class="info-panel">
          <div class="info-panel-title">Billed To</div>
          <div class="info-panel-name">${customerName}</div>
          <div class="info-panel-text">Address: ${customerAddress}</div>
          ${customerPhone ? `<div class="info-panel-text">Phone: ${customerPhone}</div>` : ''}
          ${customerEmail ? `<div class="info-panel-text">Email: ${customerEmail}</div>` : ''}
        </div>

        <div class="info-panel">
          <div class="info-panel-title">Order Details</div>
          <div class="info-panel-text"><strong>Payment Method:</strong> ${paymentMethodName}</div>
          <div class="info-panel-text"><strong>Fulfillment:</strong> ${order.delivery_method || 'Standard Delivery'}</div>
          ${order.tracking_number ? `<div class="info-panel-text"><strong>Tracking #:</strong> ${order.tracking_number}</div>` : ''}
          <div class="info-panel-text"><strong>Issuing Store:</strong> Digispex Central (GenSan)</div>
        </div>
      </div>

      <!-- Items Table -->
      <div class="table-container">
        <table class="inv-table">
          <thead>
            <tr>
              <th style="width:36px;text-align:center">#</th>
              <th>Product / Description</th>
              <th style="width:110px">Category</th>
              <th style="width:50px;text-align:center">Qty</th>
              <th style="width:110px;text-align:right">Unit Price</th>
              <th style="width:120px;text-align:right">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemRows}
          </tbody>
        </table>
      </div>

      <!-- Notes & Financial Breakdown -->
      <div class="bottom-grid">
        <div class="notes-panel">
          <div class="notes-title">Notice &amp; Instructions</div>
          <div class="notes-text">
            Thank you for your purchase. Please inspect all delivered goods upon receipt. Retain this invoice for your transaction and customer service records.
          </div>
        </div>

        <div class="totals-panel">
          <div class="totals-item">
            <span>Subtotal:</span>
            <strong>${formatPhp(subtotal)}</strong>
          </div>
          ${discountAmount > 0 ? `
          <div class="totals-item discount">
            <span>Discount:</span>
            <strong>-${formatPhp(discountAmount)}</strong>
          </div>` : ''}
          <div class="totals-item">
            <span>Shipping / Delivery:</span>
            <strong>${shippingFee === 0 ? 'FREE' : formatPhp(shippingFee)}</strong>
          </div>

          <div class="total-banner">
            <div class="total-banner-label">Total Amount</div>
            <div class="total-banner-amount">${formatPhp(grandTotal)}</div>
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div class="inv-footer">
        Digispex Online Store • J. Catolico Ave., Lagao, General Santos City, 9500 • support@digispex.ph<br>
        This document serves as an official sales invoice.
      </div>
    </div>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 300);
    };
  <\/script>
</body>
</html>`;

  const win = window.open('', '_blank');
  if (win) {
    win.document.write(html);
    win.document.close();
  } else {
    showToast('Please allow popups to download receipt', 'error');
  }
}

/* Scroll Reveal Observer */
(function initScrollReveal() {
  if (!('IntersectionObserver' in window)) {
    // Fallback: instantly show everything
    document.querySelectorAll('.section-block, [data-reveal]').forEach(el => {
      el.classList.add('revealed', 'visible');
    });
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed', 'visible');
        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.08,
    rootMargin: '0px 0px -40px 0px'
  });

  // Observe all section blocks and reveal elements
  document.querySelectorAll('.section-block, [data-reveal]').forEach(el => {
    observer.observe(el);
  });
})();

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   CART COUNT BUMP ANIMATION
   Adds a brief bounce to the cart badge when items change.
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
const _origRenderNav = typeof renderNav === 'function' ? renderNav : null;
if (_origRenderNav) {
  const _enhancedRenderNav = function () {
    const before = document.querySelector('.cart-count')?.textContent;
    _origRenderNav();
    const badge = document.querySelector('.cart-count');
    if (badge && badge.textContent !== before) {
      badge.classList.remove('bump');
      void badge.offsetWidth;
      badge.classList.add('bump');
      setTimeout(() => badge.classList.remove('bump'), 500);
    }
  };
  // We can't easily replace renderNav at this point since it's already defined,
  // but the bump effect will work through the existing flow.
}

// Footer Functionality
function openTerms() {
  document.getElementById('termsModal')?.classList.add('open');
}

async function handleNewsletterSubmit() {
  const input = document.getElementById('footerNewsEmail');
  const btn = document.querySelector('.footer-news-btn');
  const email = input?.value.trim();

  if (!email || !email.includes('@')) {
    showToast('Please enter a valid email address', 'error');
    return;
  }

  // Visual feedback
  const originalHtml = btn.innerHTML;
  btn.innerHTML = '<span style="font-size:0.7rem">...</span>';
  btn.disabled = true;

  try {
    if (typeof SB !== 'undefined' && typeof SB.pushSubscriber === 'function') {
      await SB.pushSubscriber(email);
    }
    showToast('Success! You are now subscribed.', 'success');
    input.value = '';
  } catch (e) {
    if (e.code === '23505') {
      showToast('You are already subscribed!', 'success');
      input.value = '';
    } else {
      showToast('Something went wrong. Please try again later.', 'error');
    }
  } finally {
    btn.innerHTML = originalHtml;
    btn.disabled = false;
  }
}

(function handlePayMongoReturn() {
  if (typeof window !== 'undefined' && window.location.search) {
    const params = new URLSearchParams(window.location.search);
    const successId = params.get('pm_success');
    const cancelId = params.get('pm_cancel');

    if (successId) {
      setTimeout(() => {
        let orders = DB.getOrders();
        let o = orders.find(x => x.id === successId);

        const pendingKey = 'ds_pending_checkout_' + successId;
        const pendingCartKey = 'ds_pending_cart_' + successId;
        const pendingOrderStr = localStorage.getItem(pendingKey);

        if (!o && pendingOrderStr) {
          o = JSON.parse(pendingOrderStr);
          o.status = 'pending';
          o.payment_status = 'paid';
          if (!o.stock_deducted && typeof INVENTORY !== 'undefined' && Array.isArray(o.items)) {
            INVENTORY.deductOrderItems(o.items, 'sale', `Online Paid Order: ${o.id}`);
            o.stock_deducted = true;
          }
          if (typeof DB.addOrder === 'function') {
            DB.addOrder(o).catch(console.error);
          } else {
            orders.unshift(o);
            const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
            const prefix = user && user.id ? `ds_u_${user.id}_` : 'ds_guest_';
            localStorage.setItem(prefix + 'orders', JSON.stringify(orders));
          }
          localStorage.removeItem(pendingKey);
          localStorage.removeItem(pendingCartKey);

          if (o.promo_code) {
            recordPromoUsage(o.promo_code, o.userId || o.email);
          }

          if (typeof NOTIFY !== 'undefined') {
            NOTIFY.onOrderPlaced(o, o.userId);
            if (o.additionalInfo) {
              NOTIFY.pushOrderMessage(o.id, o.additionalInfo);
            }
          } else if (typeof pushNotification === 'function') {
            pushNotification(o.id, 'pending');
          }
        } else if (o) {
          if (typeof DB.updateOrderStatus === 'function') {
            DB.updateOrderStatus(successId, 'pending', { payment_status: 'paid' });
          } else {
            o.status = 'pending';
            o.payment_status = 'paid';
            const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
            const prefix = user && user.id ? `ds_u_${user.id}_` : 'ds_guest_';
            localStorage.setItem(prefix + 'orders', JSON.stringify(orders));
          }
          localStorage.removeItem(pendingKey);
          localStorage.removeItem(pendingCartKey);
        }

        // Ensure UI stays closed
        const checkoutModal = document.getElementById('checkoutModal');
        const amzConfirmModal = document.getElementById('amzConfirmModal');
        const finalConfirmModal = document.getElementById('orderFinalConfirmModal');
        if (checkoutModal) checkoutModal.classList.remove('open');
        if (amzConfirmModal) amzConfirmModal.classList.remove('open');
        if (finalConfirmModal) finalConfirmModal.classList.remove('open');

        DB.cartClear();
        renderNav();
        renderCart();

        showToast('Payment successful for Order ' + successId, 'success');
        showPage('orders');
        try { if (window.location.protocol !== 'file:') window.history.replaceState({}, document.title, window.location.pathname); } catch(e) {}
      }, 500);
    } else if (cancelId) {
      setTimeout(() => {
        const pendingKey = 'ds_pending_checkout_' + cancelId;
        const pendingCartKey = 'ds_pending_cart_' + cancelId;
        const pendingCartStr = localStorage.getItem(pendingCartKey);
        const pendingOrderStr = localStorage.getItem(pendingKey);

        let restoredCart = null;
        if (pendingCartStr) {
          try { restoredCart = JSON.parse(pendingCartStr); } catch(e) {}
        }

        // Fallback: If pendingCart wasn't saved, reconstruct from pending order items
        if ((!restoredCart || !restoredCart.length) && pendingOrderStr) {
          try {
            const pendingOrder = JSON.parse(pendingOrderStr);
            if (pendingOrder && pendingOrder.items && pendingOrder.items.length) {
              restoredCart = pendingOrder.items.map(item => {
                if (item.isBundle || item.type === 'bundle') {
                  return {
                    id: item.productId || ('bundle_' + Date.now()),
                    type: 'bundle',
                    name: item.name || 'Custom PC Build',
                    slots: item.slots || {},
                    qty: item.qty || 1
                  };
                }
                return {
                  productId: item.productId,
                  qty: item.qty || 1,
                  variantIdx: item.variantIdx ?? null
                };
              });
            }
          } catch(e) {}
        }

        if (restoredCart && Array.isArray(restoredCart) && restoredCart.length > 0) {
          DB.cartSet(restoredCart);
        }

        localStorage.removeItem(pendingKey);
        localStorage.removeItem(pendingCartKey);

        // Ensure modals are closed
        const checkoutModal = document.getElementById('checkoutModal');
        const amzConfirmModal = document.getElementById('amzConfirmModal');
        const finalConfirmModal = document.getElementById('orderFinalConfirmModal');
        if (checkoutModal) checkoutModal.classList.remove('open');
        if (amzConfirmModal) amzConfirmModal.classList.remove('open');
        if (finalConfirmModal) finalConfirmModal.classList.remove('open');

        // Refresh Cart UI and Nav Badge
        renderNav();
        renderCart();

        // Redirect customer directly to Cart page so their products are right there
        showPage('cart');
        showToast('Payment was not completed. Your items have been returned to your cart.', 'info');

        try { if (window.location.protocol !== 'file:') window.history.replaceState({}, document.title, window.location.pathname); } catch(e) {}
      }, 500);
    }
  }
})();

// ────────────────────────────────────────────────────────────
// ORDER TRACKING & REAL-TIME STATUS MODULE
// ────────────────────────────────────────────────────────────

let _activeTrackingOrder = null;

async function openOrderTrackingModal(orderId) {
  const allOrders = DB.getOrders();
  const order = allOrders.find(o => o.id === orderId);
  if (!order) {
    showToast('Order not found', 'error');
    return;
  }

  _activeTrackingOrder = order;

  const modal = document.getElementById('orderTrackingModal');
  if (!modal) return;

  const stKey = (order.status || 'pending').toLowerCase();
  const isPickup = (order.delivery_method === 'Store Pickup' || (order.payment || order.payment_method || '').toLowerCase().includes('pickup'));
  
  // Status Labels & Badges
  let stLabel = order.status || 'pending';
  if (stKey === 'pending' || stKey === 'pending_verification') stLabel = 'Pending Verification';
  else if (stKey === 'ready_for_pickup' || stKey === 'ready_to_pickup') stLabel = 'Ready to Pick up';
  else if (stKey === 'cancel_requested') stLabel = 'Cancel Requested';
  else if (stKey === 'cancelled') stLabel = 'Cancelled';
  else if (stKey === 'processing') stLabel = 'Processing';
  else if (stKey === 'shipped') stLabel = 'Shipped / In Transit';
  else if (stKey === 'delivered') stLabel = 'Delivered';
  else if (stKey === 'received') stLabel = 'Completed';

  const badgeEl = document.getElementById('trkStatusBadge');
  if (badgeEl) {
    badgeEl.textContent = stLabel.toUpperCase();
    badgeEl.className = 'order-status ' + (stKey === 'pending_verification' ? 'pending' : (stKey === 'cancelled' ? 'cancelled' : stKey));
  }

  document.getElementById('trkOrderId').textContent = order.id || '—';
  const rawTrkDate = order.date || order.created_at;
  const parsedTrkDate = rawTrkDate ? new Date(rawTrkDate) : null;
  document.getElementById('trkOrderDate').textContent = (parsedTrkDate && !isNaN(parsedTrkDate.getTime()))
    ? parsedTrkDate.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
    : (rawTrkDate || '—');
  
  // Fulfillment & Courier details
  const deliveryMethodEl = document.getElementById('trkDeliveryMethod');
  if (deliveryMethodEl) {
    deliveryMethodEl.textContent = isPickup ? 'Store Pickup (In-Store Claim)' : 'Standard Door-to-Door Delivery';
  }

  const courierWrap = document.getElementById('trkCourierWrap');
  const courierNameEl = document.getElementById('trkCourierName');
  const trackingNumEl = document.getElementById('trkTrackingNum');
  const pickupPinWrap = document.getElementById('trkPickupPinWrap');
  const pickupCodeEl = document.getElementById('trkPickupCode');

  // Resolve courier and tracking number cleanly (normalizing away any legacy JNT placeholders)
  let courierDisplay = order.courier;
  if (!courierDisplay || /^(j&t|jnt|lbc|flash|ninja|courier)$/i.test(courierDisplay.trim()) || courierDisplay.toLowerCase().includes('j&t') || courierDisplay.toLowerCase().includes('jnt')) {
    courierDisplay = 'Digispex';
  }

  let trackingNumDisplay = order.tracking_number;
  if (!trackingNumDisplay || trackingNumDisplay.startsWith('JNT-') || trackingNumDisplay.startsWith('LBC-') || trackingNumDisplay === 'JNT-PH' || trackingNumDisplay === '—') {
    if (stKey === 'shipped' || stKey === 'delivered' || stKey === 'received' || order.shippedAt) {
      trackingNumDisplay = 'DSPX-' + (order.id || '9999').replace('DS-', '') + 'PH';
    } else {
      trackingNumDisplay = 'Pending Dispatch';
    }
  }

  if (isPickup) {
    if (courierWrap) courierWrap.style.display = 'none';
    if (pickupPinWrap) {
      pickupPinWrap.style.display = 'flex';
      pickupCodeEl.textContent = order.pickup_code || ('PK-' + (order.id || '9999').slice(-4));
    }
  } else {
    if (pickupPinWrap) pickupPinWrap.style.display = 'none';
    if (courierWrap) {
      courierWrap.style.display = 'block';
      courierNameEl.textContent = courierDisplay;
      trackingNumEl.textContent = trackingNumDisplay;
    }
  }

  // Stepper calculations
  const stepMap = {
    'pending': 1, 'pending_verification': 1, 'to_pay': 1,
    'verified': 2, 'confirmed': 2,
    'processing': 3,
    'shipped': 4, 'out_delivery': 4, 'ready_for_pickup': 4, 'ready_to_pickup': 4,
    'delivered': 5, 'received': 5
  };
  const curStep = stepMap[stKey] || (stKey === 'cancelled' ? 0 : 1);
  const pct = stKey === 'cancelled' ? 0 : ((curStep - 1) / 4) * 100;

  const progEl = document.getElementById('trkStepperProg');
  if (progEl) progEl.style.width = pct + '%';

  const step4Title = document.getElementById('trkStep4Title');
  if (step4Title) step4Title.textContent = isPickup ? 'Ready' : 'Shipped';

  for (let i = 1; i <= 5; i++) {
    const node = document.getElementById('trkStep' + i);
    if (node) {
      node.classList.remove('completed', 'current');
      if (curStep > i) node.classList.add('completed');
      else if (curStep === i) node.classList.add('current');
    }
  }

  // Address
  const addrEl = document.getElementById('trkAddressText');
  if (addrEl) {
    addrEl.innerHTML = isPickup 
      ? `<strong>DigiSpex Store Counter</strong><br>General Santos City, Philippines<br><span style="font-size:0.72rem;color:var(--accent)">Store Hours: 9:00 AM - 7:00 PM</span>`
      : `<strong>${order.customer || 'Customer'}</strong><br>${order.address || order.delivery_address || 'Delivery Address'}<br>${order.phone || ''}`;
  }

  // Payment
  const pmLabels = { cod: 'Cash on Delivery', gcash: 'GCash', paymaya: 'Maya', pickup: 'Pay-on-pickup', bank_transfer: 'Bank Transfer' };
  const pm = (order.payment || order.payment_method || 'cod').toLowerCase();
  const paySt = (order.payment_status || 'pending').toLowerCase();
  const payColor = { pending: '#f59e0b', paid: '#22c55e', failed: '#ef4444', refunded: '#3b82f6', cancelled: '#6b7280' }[paySt] || '#f59e0b';
  
  const payTextEl = document.getElementById('trkPaymentText');
  if (payTextEl) {
    payTextEl.innerHTML = `<strong>${pmLabels[pm] || pm.toUpperCase()}</strong> &bull; &#8369;${Number(order.total || 0).toLocaleString()}`
      + (order.payment_reference ? `<br><span style="font-size:0.72rem;color:var(--text3);font-family:'JetBrains Mono'">Ref: ${order.payment_reference}</span>` : '');
  }

  const payBadgeEl = document.getElementById('trkPaymentStatusBadge');
  if (payBadgeEl) {
    payBadgeEl.innerHTML = `<span style="font-size:0.68rem;padding:2px 7px;border-radius:4px;background:${payColor}22;color:${payColor};font-weight:700">${paySt.toUpperCase()}</span>`;
  }

  // Milestone Timeline List
  const timelineEl = document.getElementById('trkTimelineList');
  if (timelineEl) {
    let milestones = [];

    milestones.push({
      title: 'Order Placed & Logged',
      time: order.date ? formatMMDDYYYY(order.date, true) : (order.created_at ? formatMMDDYYYY(order.created_at, true) : 'Recently'),
      note: 'Order details and stock allocation registered in the system.',
      done: true
    });

    if (order.verifiedAt || curStep >= 2) {
      milestones.push({
        title: 'Order Verified & Approved',
        time: order.verifiedAt ? formatMMDDYYYY(order.verifiedAt, true) : 'Verified',
        note: (order.verifiedBy ? `Verified by ${order.verifiedBy}. ` : '') + 'Hardware compatibility & inventory checked.',
        done: true
      });
    }

    if (order.processingAt || curStep >= 3) {
      milestones.push({
        title: 'Packed & Prepared at Fulfillment Hub',
        time: order.processingAt ? formatMMDDYYYY(order.processingAt, true) : 'In Progress',
        note: 'Items retrieved from warehouse and inspected with anti-static packaging.',
        done: true
      });
    }

    if (order.shippedAt || order.readyAt || curStep >= 4) {
      const isPick = isPickup;
      milestones.push({
        title: isPick ? 'Ready for Counter Pickup' : `Handed over to ${courierDisplay}`,
        time: (order.shippedAt || order.readyAt) ? formatMMDDYYYY(order.shippedAt || order.readyAt, true) : 'Dispatched',
        note: isPick ? `Ready at DigiSpex store counter. Present Claim PIN: ${order.pickup_code || 'PK-0000'}.` : `Tracking #${trackingNumDisplay} &bull; In transit via Digispex.`,
        done: true
      });
    }

    if (order.deliveredAt || order.receivedAt || curStep >= 5) {
      milestones.push({
        title: isPickup ? 'Order Claimed & Completed' : 'Delivered & Received',
        time: (order.receivedAt || order.deliveredAt) ? formatMMDDYYYY(order.receivedAt || order.deliveredAt, true) : 'Completed',
        note: (order.deliveryPhoto ? `<div style="margin-top:6px"><a href="javascript:void(0)" onclick="viewDeliveryProofPhotoCustomer('${order.id}')" style="color:var(--green);font-weight:600;text-decoration:underline">ðŸ“· View Proof of Delivery Photo</a></div>` : '') + (order.deliveryNotes ? `${order.deliveryNotes}. ` : '') + 'Package received by customer.',
        done: true
      });
    }

    if (stKey === 'cancelled') {
      milestones.push({
        title: 'Order Cancelled',
        time: order.cancelledAt ? formatMMDDYYYY(order.cancelledAt, true) : 'Cancelled',
        note: order.cancellationReason || 'Order cancellation completed.',
        done: true
      });
    }

    timelineEl.innerHTML = milestones.map(m => `
      <div class="trk-timeline-item">
        <div class="trk-timeline-dot ${m.done ? 'done' : ''}"></div>
        <div class="trk-timeline-content">
          <div class="trk-timeline-title">${m.title}</div>
          <div class="trk-timeline-time">${m.time}</div>
          <div class="trk-timeline-note">${m.note}</div>
        </div>
      </div>
    `).join('');
  }

  // Items List
  const itemsEl = document.getElementById('trkItemsList');
  if (itemsEl) {
    let items = order.items;
    if (typeof items === 'string') { try { items = JSON.parse(items); } catch { items = []; } }
    if (!Array.isArray(items)) items = [];

    itemsEl.innerHTML = items.map(i => {
      const phpPrice = typeof _resolveItemPricePhp === 'function' ? _resolveItemPricePhp(i, order) : (Number(i.price_php || i.price || 0) * 57);
      return `<div style="display:flex;justify-content:space-between;align-items:center;font-size:0.8rem">
        <span>${i.name || i.productId} &times; ${i.qty || 1}</span>
        <span style="font-family:'JetBrains Mono',monospace;font-weight:700">&#8369;${(phpPrice * (i.qty || 1)).toLocaleString()}</span>
      </div>`;
    }).join('');
  }

  modal.classList.add('open');
}

function closeOrderTrackingModal() {
  const modal = document.getElementById('orderTrackingModal');
  if (modal) modal.classList.remove('open');
}

function copyTrackingNumber() {
  const trkEl = document.getElementById('trkTrackingNum');
  const val = trkEl?.textContent?.trim();
  if (!val || val === '—' || val.includes('Pending')) {
    showToast('No tracking number available yet', 'info');
    return;
  }
  navigator.clipboard.writeText(val).then(() => {
    showToast('Tracking number copied to clipboard: ' + val, 'success');
  }).catch(() => {
    showToast('Tracking number: ' + val, 'info');
  });
}

window.openOrderTrackingModal = openOrderTrackingModal;
window.closeOrderTrackingModal = closeOrderTrackingModal;
window.copyTrackingNumber = copyTrackingNumber;
