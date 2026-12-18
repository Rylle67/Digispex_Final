
// Console Silencer (Hides chatty logs, warnings, and info messages)
(function silenceLogs() {
  try {
    // Only capture original console methods once to prevent overwriting with noop
    if (!window._origConsole) {
      window._origConsole = {
        log: console.log.bind(console),
        info: console.info.bind(console),
        warn: console.warn.bind(console),
        debug: console.debug ? console.debug.bind(console) : () => {},
        error: console.error.bind(console),
        table: console.table ? console.table.bind(console) : () => {},
        group: console.group ? console.group.bind(console) : () => {},
        groupEnd: console.groupEnd ? console.groupEnd.bind(console) : () => {},
        groupCollapsed: console.groupCollapsed ? console.groupCollapsed.bind(console) : () => {},
        trace: console.trace ? console.trace.bind(console) : () => {},
        time: console.time ? console.time.bind(console) : () => {},
        timeEnd: console.timeEnd ? console.timeEnd.bind(console) : () => {}
      };
    }

    const isDebug = localStorage.getItem('ds_debug_mode') === 'true';
    if (!isDebug) {
      const noop = () => {};
      console.log = noop;
      console.info = noop;
      console.warn = noop;
      console.debug = noop;
      console.table = noop;
      console.group = noop;
      console.groupEnd = noop;
      console.groupCollapsed = noop;
      console.trace = noop;
      console.time = noop;
      console.timeEnd = noop;
      // Keep console.error active so real runtime exceptions are not hidden
    }

    // Toggle helpers for developers in DevTools
    window.enableLogs = function() {
      if (window._origConsole) {
        Object.assign(console, window._origConsole);
      }
      localStorage.setItem('ds_debug_mode', 'true');
      if (window._origConsole && window._origConsole.log) {
        window._origConsole.log('[Digispex] Console logs ENABLED.');
      }
    };

    window.disableLogs = function() {
      localStorage.removeItem('ds_debug_mode');
      silenceLogs();
    };
  } catch(e) {}
})();

// Unified Dark/Light Theme System

const THEME_KEY  = 'ds_theme';
const DARK_ATTR  = 'dark';
const LIGHT_ATTR = 'light';

// Apply Theme Utility
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);

  // Update ALL theme toggle buttons on the page
  document.querySelectorAll('.theme-toggle-btn, .admin-theme-btn').forEach(btn => {
    if (theme === LIGHT_ATTR) {
      // Moon icon → switch to dark
      btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
      btn.title = 'Switch to Dark Mode';
      btn.setAttribute('aria-label', 'Switch to Dark Mode');
    } else {
      // Sun icon → switch to light
      btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';
      btn.title = 'Switch to Light Mode';
      btn.setAttribute('aria-label', 'Switch to Light Mode');
    }
  });

  // Dispatch a custom event so other components (like charts) can re-render
  window.dispatchEvent(new CustomEvent('themeChanged', { detail: { theme } }));
}

// Toggle Theme Action
function toggleTheme() {
  const current = localStorage.getItem(THEME_KEY) || DARK_ATTR;
  const next    = current === DARK_ATTR ? LIGHT_ATTR : DARK_ATTR;
  localStorage.setItem(THEME_KEY, next);
  applyTheme(next);

  // Broadcast to other tabs on the same origin
  if (_themeBroadcast) {
    try { _themeBroadcast.postMessage({ theme: next }); } catch(e) {}
  }
}

// Cross-tab Sync (Storage Event)
window.addEventListener('storage', function(e) {
  if (e.key === THEME_KEY && e.newValue) {
    applyTheme(e.newValue);
  }
});

// Cross-tab Sync (BroadcastChannel)
let _themeBroadcast = null;
try {
  if (typeof window !== 'undefined' && window.location.protocol !== 'file:' && typeof BroadcastChannel !== 'undefined') {
    _themeBroadcast = new BroadcastChannel('ds_theme_channel');
    _themeBroadcast.onmessage = function(e) {
      if (e.data && e.data.theme) {
        localStorage.setItem(THEME_KEY, e.data.theme);
        applyTheme(e.data.theme);
      }
    };
  }
} catch(err) {
  // BroadcastChannel not supported or restricted under file:// — storage event is the fallback
}

// Legacy Key Migration
(function migrateOldKey() {
  const oldAdmin = localStorage.getItem('ds_admin_theme');
  if (oldAdmin && !localStorage.getItem(THEME_KEY)) {
    localStorage.setItem(THEME_KEY, oldAdmin);
  }
  // Clean up legacy key
  localStorage.removeItem('ds_admin_theme');
})();

// Initialize Theme
(function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || DARK_ATTR;
  applyTheme(saved);
})();

/* ── Alias for admin/owner pages backward compat ───────── */
function toggleAdminTheme() { toggleTheme(); }

;

// Supabase Client Initialization

const SUPABASE_URL = 'https://ztzxujgoxiumliuvlzpr.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp0enh1amdveGl1bWxpdXZsenByIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUxMjAzNjQsImV4cCI6MjA5MDY5NjM2NH0.On6hYrGF1rMZHjp4nIFZdLYBWTRsRML8EKAZ0TLI8mQ';

window.SBClient = null;
try {
  window.SBClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON);
} catch (err) {
  console.error("Supabase Init Error:", err);
}

/* Helper: get current authenticated user's ID (or null) */
async function getSupabaseUserId() {
  if (!window.SBClient) return null;
  const { data: { user } } = await window.SBClient.auth.getUser();
  return user ? user.id : null;
}

/* Helper: get current user's profile (with role) */
async function getSupabaseProfile() {
  if (!window.SBClient) return null;
  const { data: { user } } = await window.SBClient.auth.getUser();
  if (!user) return null;
  const { data } = await window.SBClient.from('profiles').select('*').eq('id', user.id).single();
  return data;
}


;

// Image Management: Handles product images and placeholders.

const CAT_COLOR = {
    CPU:         '#3b82f6',
    GPU:         '#10b981',
    Motherboard: '#8b5cf6',
    RAM:         '#f59e0b',
    Storage:     '#06b6d4',
    PSU:         '#ef4444',
    Cooling:     '#6366f1',
    Case:        '#64748b',
    Printer:     '#0284c7',
    Ink:         '#ec4899',
    Laptop:      '#e11d48',
};

function getAdminImages() {
    try {
        return JSON.parse(localStorage.getItem('ds_custom_images') || '{}');
    } catch (e) {
        return {};
    }
}

function makePlaceholder(cat) {
    const color = CAT_COLOR[cat] || '#334155';
    const abbr  = (cat || 'PC').substring(0, 3).toUpperCase();
    const svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">',
        '<defs><radialGradient id="g" cx="50%" cy="40%">',
        '<stop offset="0%" stop-color="' + color + '" stop-opacity="0.15"/>',
        '<stop offset="100%" stop-color="' + color + '" stop-opacity="0.03"/>',
        '</radialGradient></defs>',
        '<rect width="200" height="200" fill="url(#g)" rx="16"/>',
        '<rect x="8" y="8" width="184" height="184" fill="none"',
        ' stroke="' + color + '" stroke-opacity="0.15" stroke-width="1.5" rx="12"/>',
        '<text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle"',
        ' font-size="28" font-weight="700" font-family="JetBrains Mono, monospace"',
        ' letter-spacing="3" fill="' + color + '" fill-opacity="0.5">' + abbr + '</text>',
        '</svg>',
    ].join('');
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

// Render product image tag
function productImg(productId, size) {
    const p      = typeof getProduct === 'function' ? getProduct(productId) : null;
    const cat    = p ? p.cat  : '';
    const name   = p ? p.name : '';
    const images = getAdminImages();
    const src    = images[productId] || p?.image || p?.imageUrl || p?.image_url || makePlaceholder(cat);
    const loaded = !!images[productId];

    return '<img'
        + ' class="product-photo product-photo--' + size + (loaded ? ' product-photo--loaded' : ' product-photo--placeholder') + '"'
        + ' src="' + src + '"'
        + ' alt="' + name.replace(/"/g, '&quot;') + '"'
        + ' data-pid="' + productId + '"'
        + ' loading="lazy"'
        + ' decoding="async"'
        + ' width="200"'
        + ' height="200"'
        + (loaded ? '' : ' data-placeholder="' + makePlaceholder(cat).replace(/"/g, '&quot;') + '"')
        + (loaded ? '' : ' onerror="this.onerror=null;this.src=this.dataset.placeholder"')
        + '>';
}

;

// Database Layer (LocalStorage & Supabase)

const DB = (() => {

  const PREFIX = 'ds_';
  const USER_SCOPED = ['cart', 'orders', 'build'];

  // Internal Helpers

  function _userPrefix() {
    try {
      const u = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
      return u && u.id ? `u_${u.id}_` : 'guest_';
    } catch { return 'guest_'; }
  }

  function _key(key) {
    return PREFIX + (USER_SCOPED.includes(key) ? _userPrefix() : '') + key;
  }

  function _read(key) {
    try {
      const raw = localStorage.getItem(_key(key));
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.error(`[DB] Failed to read "${key}":`, e);
      return null;
    }
  }

  function _write(key, value) {
    try {
      localStorage.setItem(_key(key), JSON.stringify(value));
      return true;
    } catch (e) {
      console.error(`[DB] Failed to write "${key}":`, e);
      return false;
    }
  }

  function _delete(key) {
    try {
      localStorage.removeItem(_key(key));
      return true;
    } catch (e) {
      console.error(`[DB] Failed to delete "${key}":`, e);
      return false;
    }
  }

  // Supabase Sync
  function _syncCart() {
    const cart = _read('cart') || [];
    if (typeof SB !== 'undefined') SB.pushCart(cart);
  }

  function _syncBuild() {
    const build = _read('build') || {};
    if (typeof SB !== 'undefined') SB.pushBuild(build);
  }

  // Public API

  return {

    init() {
      if (!_read('cart')) _write('cart', []);
      if (!_read('orders')) _write('orders', []);
      if (!_read('build')) _write('build', {});
    },

    // Generic Storage
    get(key) { return _read(key); },
    set(key, value) { return _write(key, value); },
    remove(key) { return _delete(key); },

    // Cart Functions

    getCart() {
      const cart = _read('cart') || [];
      // Self-healing: Ensure all items have a valid numeric quantity
      let corrupted = false;
      cart.forEach(item => {
        if (typeof item.qty !== 'number' || isNaN(item.qty)) {
          item.qty = 1;
          corrupted = true;
        }
      });
      if (corrupted) _write('cart', cart);
      return cart;
    },

    getCartCount() {
      return this.getCart().reduce((sum, item) => {
        if (item.type === 'bundle') {
          const hasParts = Object.values(item.slots || {}).some(Boolean);
          return sum + (hasParts ? (item.qty || 1) : 0);
        }
        return sum + (item.qty || 1);
      }, 0);
    },

    cartAdd(productId, qty = 1, variantIdx = null) {
      const cart = this.getCart();

      // Validation: Ensure qty is a number (handles cases where 'event' is passed)
      let safeQty = parseInt(qty);
      if (isNaN(safeQty)) safeQty = 1;

      const existing = cart.find(i => i.productId === productId && (i.variantIdx ?? null) === (variantIdx ?? null));
      if (existing) {
        existing.qty += safeQty;
      } else {
        cart.push({ productId, qty: safeQty, variantIdx: variantIdx ?? null });
      }
      _write('cart', cart);
      _syncCart();
    },

    cartAddBundle(slots, name = 'Custom PC Build', qty = 1, slotVariants = null) {
      const cart = this.getCart();
      let safeQty = parseInt(qty);
      if (isNaN(safeQty) || safeQty < 1) safeQty = 1;

      const bundleId = 'bundle_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);
      const bundleItem = {
        id: bundleId,
        type: 'bundle',
        name: name || 'Custom PC Build',
        slots: { ...slots },
        slotVariants: slotVariants ? { ...slotVariants } : (slots && slots.slotVariants ? { ...slots.slotVariants } : {}),
        qty: safeQty,
        addedAt: Date.now()
      };

      cart.push(bundleItem);
      _write('cart', cart);
      _syncCart();
      return bundleItem;
    },

    cartUpdateBundle(bundleId, newSlots, newName = null, newSlotVariants = null) {
      const cart = this.getCart();
      const bundle = cart.find(i => (i.id && i.id === bundleId) || (i.type === 'bundle' && i.id === bundleId));
      if (!bundle) return null;

      bundle.slots = { ...newSlots };
      if (newSlotVariants) {
        bundle.slotVariants = { ...newSlotVariants };
      } else if (newSlots && newSlots.slotVariants) {
        bundle.slotVariants = { ...newSlots.slotVariants };
      }
      if (newName) bundle.name = newName;
      bundle.updatedAt = Date.now();

      _write('cart', cart);
      _syncCart();
      return bundle;
    },

    cartUpdateQty(idOrPid, delta, variantIdx = null) {
      let cart = this.getCart();
      const item = cart.find(i => (i.id && i.id === idOrPid) || (i.productId === idOrPid && (i.variantIdx ?? null) === (variantIdx ?? null)));
      if (!item) return;
      item.qty += delta;
      if (item.qty <= 0) {
        cart = cart.filter(i => !((i.id && i.id === idOrPid) || (i.productId === idOrPid && (i.variantIdx ?? null) === (variantIdx ?? null))));
      }
      _write('cart', cart);
      _syncCart();
    },

    cartRemove(idOrPid, variantIdx = null) {
      const cart = this.getCart().filter(i => !((i.id && i.id === idOrPid) || (i.productId === idOrPid && (i.variantIdx ?? null) === (variantIdx ?? null))));
      _write('cart', cart);
      _syncCart();
    },

    cartClear() {
      _write('cart', []);
      _syncCart();
    },

    cartSet(cartArr) {
      _write('cart', Array.isArray(cartArr) ? cartArr : []);
      _syncCart();
    },

    mergeGuestCart() {
      const guestCartRaw = localStorage.getItem(PREFIX + 'guest_cart');
      if (guestCartRaw) {
        try {
          const guestCart = JSON.parse(guestCartRaw);
          if (guestCart && guestCart.length > 0) {
            const userCart = this.getCart(); // gets current user's cart
            guestCart.forEach(gItem => {
              if (gItem.type === 'bundle') {
                userCart.push(gItem);
              } else {
                const existing = userCart.find(i => i.productId === gItem.productId && (i.variantIdx ?? null) === (gItem.variantIdx ?? null));
                if (existing) {
                  existing.qty += gItem.qty;
                } else {
                  userCart.push(gItem);
                }
              }
            });
            _write('cart', userCart);
            _syncCart();
            localStorage.removeItem(PREFIX + 'guest_cart'); // clear guest cart
          }
        } catch (e) {
          console.error('[DB] Failed to merge guest cart', e);
        }
      }
    },

    // Order Functions

    getOrders() {
      return _read('orders') || [];
    },

    async addOrder(order) {
      if (order && !order.stock_deducted && typeof INVENTORY !== 'undefined' && Array.isArray(order.items)) {
        INVENTORY.deductOrderItems(order.items, 'sale', `Order Placed: ${order.id}`);
        order.stock_deducted = true;
      }
      const orders = this.getOrders();
      orders.unshift(order);
      _write('orders', orders);
      /* Sync to Supabase */
      if (typeof SB !== 'undefined') {
        await SB.pushOrder(order);
      }
    },

    async updateOrderStatus(orderId, status, extra = {}) {
      const orders = this.getOrders();
      const order = orders.find(o => o.id === orderId);
      if (order) {
        order.status = status;
        const pm = (order.payment_method || order.payment || extra.paymentMethod || '').toLowerCase();
        const isPickup = ['pickup', 'pay_on_pickup', 'pay-on-pickup'].includes(pm) || pm.includes('pickup');
        const isCOD = pm === 'cod' || pm.includes('cod') || pm.includes('cash on delivery');
        const isEWallet = ['gcash', 'paymaya', 'maya'].includes(pm) || pm.includes('gcash') || pm.includes('maya');
        if (status === 'cancelled') {
          const wasDeducted = order.stock_deducted || !!order.verifiedAt || !!order.verified_at || ['processing', 'shipped', 'ready_for_pickup', 'ready_to_pickup', 'delivered', 'received', 'cancel_requested'].includes(order.status);
          if (wasDeducted && !order.stock_restored && typeof INVENTORY !== 'undefined' && Array.isArray(order.items)) {
            INVENTORY.restoreOrderItems(order.items, 'order_cancelled', `Order Cancelled: ${orderId}`);
            order.stock_deducted = false;
            order.stock_restored = true;
          }
          if (isPickup || isCOD) {
            order.payment_status = 'cancelled';
          } else if (isEWallet || order.payment_status === 'paid') {
            order.payment_status = 'refunded';
          } else {
            order.payment_status = 'cancelled';
          }
        }
        Object.assign(order, extra);
        _write('orders', orders);

        // Ensure paymentMethod is passed to SB
        if (!extra.paymentMethod) {
          extra.paymentMethod = order.payment_method || order.payment || 'cod';
        }

        /* Sync to Supabase */
        if (typeof SB !== 'undefined') await SB.updateOrderStatus(orderId, status, extra);
      }
    },

    // PC Build Functions

    getBuild() {
      return _read('build') || {};
    },

    buildSetSlot(slotKey, productId) {
      const build = this.getBuild();
      build[slotKey] = productId;
      _write('build', build);
      _syncBuild();
    },

    buildClearSlot(slotKey) {
      const build = this.getBuild();
      delete build[slotKey];
      _write('build', build);
      _syncBuild();
    },

    buildClear() {
      _write('build', {});
      _syncBuild();
    },

    buildSave(buildObj) {
      _write('build', buildObj);
      _syncBuild();
    },

    // Debug Helpers

    dump() {
      console.group('[DB] Current state');
      console.log('cart:', this.getCart());
      console.log('orders:', this.getOrders());
      console.log('build:', this.getBuild());
      console.groupEnd();
    },

    reset() {
      ['cart', 'orders', 'build'].forEach(k => _delete(k));
      this.init();
      console.log('[DB] Database reset to defaults.');
    }
  };

})();

function getPromoUsageFromOrders(code) {
  if (!code) return { count: 0, users: [] };
  const cleanCode = String(code).trim().toUpperCase();
  let rawOrders = [];
  try {
    if (typeof DB !== 'undefined' && DB.getOrders) {
      const dbO = DB.getOrders();
      if (Array.isArray(dbO)) rawOrders.push(...dbO);
    }
  } catch (e) { }

  try {
    if (typeof _getAllOrders === 'function') {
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

  if (Array.isArray(window._adminOrders)) {
    rawOrders.push(...window._adminOrders);
  }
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

;

// Catalog & Builder Definitions

const PRODUCTS = [];
/* All products are added via the Admin Panel → Add Product tab */

// Categories

/* Base category order — ensures consistent sort even if products are sparse */
const _BASE_CAT_ORDER = ['CPU', 'GPU', 'Motherboard', 'RAM', 'Storage', 'PSU', 'Cooling', 'Case', 'Printer', 'Ink', 'Laptop'];

/** Get dynamic category list */
function getCategories() {
  const products = _getAllProducts();
  const catSet = new Set(products.map(p => p.cat).filter(Boolean));
  const ordered = _BASE_CAT_ORDER.filter(c => catSet.has(c));
  /* Append any categories not in the base list (future-proofing) */
  catSet.forEach(c => { if (!ordered.includes(c)) ordered.push(c); });
  return ['All', ...ordered];
}

/** Get store-only categories */
function getStoreCategories() {
  const baseCats = _BASE_CAT_ORDER.filter(c => c !== 'Laptop');
  /* Also include any custom categories from products that aren't in the base list */
  const products = _getAllProducts().filter(p => p.cat !== 'Laptop');
  const extraCats = [...new Set(products.map(p => p.cat).filter(c => c && !baseCats.includes(c)))];
  return ['All', ...baseCats, ...extraCats];
}

/* Legacy reference — kept as a getter for backward compatibility with admin.js */
const CATEGORIES = new Proxy([], {
  get(target, prop) {
    const cats = getCategories();
    if (prop === 'length') return cats.length;
    if (prop === 'map' || prop === 'forEach' || prop === 'filter' ||
        prop === 'includes' || prop === 'indexOf' || prop === 'join' ||
        prop === 'slice' || prop === 'some' || prop === 'every' ||
        prop === Symbol.iterator) return cats[prop].bind(cats);
    const idx = Number(prop);
    if (!isNaN(idx)) return cats[idx];
    return cats[prop];
  }
});

// Builder Slots
const BUILDER_SLOTS = [
  { key: 'CPU',         label: 'Processor',     cat: 'CPU',         required: true  },
  { key: 'Motherboard', label: 'Motherboard',   cat: 'Motherboard', required: true  },
  { key: 'RAM',         label: 'Memory',        cat: 'RAM',         required: true  },
  { key: 'Storage',     label: 'Storage',       cat: 'Storage',     required: true  },
  { key: 'Cooling',     label: 'CPU Cooler',    cat: 'Cooling',     required: false },
  { key: 'Case',        label: 'Case',          cat: 'Case',        required: false },
  { key: 'PSU',         label: 'Power Supply',  cat: 'PSU',         required: true  },
  { key: 'GPU',         label: 'Graphics Card', cat: 'GPU',         required: false },
];

/**
 * Checks whether a CPU has integrated graphics (iGPU)
 */
function hasIntegratedGraphics(cpu) {
  if (!cpu) return false;
  if (cpu.has_igpu === true || cpu.has_igpu === 'yes' || cpu.has_igpu === 1 || cpu.has_igpu === 'true') return true;
  if (cpu.has_igpu === false || cpu.has_igpu === 'no' || cpu.has_igpu === 0 || cpu.has_igpu === 'false') return false;
  if (cpu.igpu && cpu.igpu !== 'None' && cpu.igpu !== 'none' && cpu.igpu.trim() !== '') return true;
  if (cpu.igpu_model && cpu.igpu_model !== 'None' && cpu.igpu_model !== 'none' && cpu.igpu_model.trim() !== '') return true;

  const name = (cpu.name || '').toLowerCase();
  const specs = (cpu.specs || '').toLowerCase();
  const desc = (cpu.description || '').toLowerCase();
  const combined = `${name} ${specs} ${desc}`;

  if (/integrated graphics|igpu|radeon graphics|intel uhd|intel iris|intel hd graphics|vega \d+/i.test(combined)) {
    return true;
  }
  if (/ryzen.*?\b\d{4,5}g\b/i.test(name)) {
    return true;
  }
  if (/ryzen.*?\b[79]\d00(x|x3d)?\b/i.test(name) && !/\b7500f\b/i.test(name)) {
    return true;
  }
  if (/core\s+i[3579]-/i.test(name)) {
    if (/\b\d{4,5}k?f\b/i.test(name)) {
      return false;
    }
    return true;
  }

  return false;
}

/**
 * Gets a display-friendly label for a CPU's integrated graphics
 */
function getCpuIgpuName(cpu) {
  if (!cpu) return '';
  if (cpu.igpu && cpu.igpu !== 'None' && cpu.igpu !== 'none' && cpu.igpu.trim() !== '') return cpu.igpu;
  if (cpu.igpu_model && cpu.igpu_model !== 'None' && cpu.igpu_model !== 'none' && cpu.igpu_model.trim() !== '') return cpu.igpu_model;
  const name = (cpu.name || '').toLowerCase();
  if (/intel/i.test(name)) return 'Intel UHD / Iris Graphics';
  if (/ryzen/i.test(name)) return 'AMD Radeon Graphics';
  return 'Integrated Graphics';
}

/**
 * Dynamically checks whether a slot is required for the current build.
 * If the CPU has an integrated GPU, the dedicated GPU slot becomes optional!
 */
function isSlotRequired(slot, build) {
  if (!slot) return false;
  if (slot.key === 'GPU') {
    // GPU is always optional per panel evaluation revisions
    return false;
  }
  return !!slot.required;
}

window.hasIntegratedGraphics = hasIntegratedGraphics;
window.getCpuIgpuName = getCpuIgpuName;
window.isSlotRequired = isSlotRequired;

// Catalog Helpers

function _getCustomProducts() {
  try {
    const list = JSON.parse(localStorage.getItem('ds_custom_products') || '[]');
    let modified = false;
    const cleaned = list.map(p => {
      if (p && typeof p.variants === 'string' && p.variants.trim()) {
        try {
          let parsed = JSON.parse(p.variants);
          if (typeof parsed === 'string') parsed = JSON.parse(parsed);
          p.variants = Array.isArray(parsed) ? parsed : [];
        } catch(e) {
          p.variants = [];
        }
      }
      if (p && Array.isArray(p.variants) && p.variants.length === 3 && p.variants[1]?.price_php === p.variants[0]?.price_php + 4500 && p.variants[2]?.price_php === p.variants[0]?.price_php + 9000) {
        p.variants = [p.variants[0]];
        modified = true;
      }
      return p;
    });
    if (modified) {
      try { localStorage.setItem('ds_custom_products', JSON.stringify(cleaned)); } catch(e) {}
    }
    return cleaned;
  } catch(e) { return []; }
}

function _getAllProducts() {
  const hidden = (function(){ try{ return JSON.parse(localStorage.getItem('ds_hidden_products')||'[]'); }catch(e){ return []; }})();
  const base = hidden.length ? PRODUCTS.filter(p => !hidden.includes(p.id)) : PRODUCTS;
  const custom = _getCustomProducts().filter(p => !hidden.includes(p.id));
  const customMap = new Map();
  custom.forEach(cp => { if (cp && cp.id) customMap.set(cp.id, cp); });

  const mergedBase = base.map(bp => {
    if (customMap.has(bp.id)) {
      const cp = customMap.get(bp.id);
      customMap.delete(bp.id);
      return { ...bp, ...cp };
    }
    return bp;
  });

  return [...mergedBase, ...Array.from(customMap.values())];
}

function getProduct(id) {
  if (!id) return null;
  return _getAllProducts().find(p => p.id === id) || null;
}

/** 
 * Get products by category with alias support (e.g., 'RAM' matches 'Memory')
 */
function getProductsByCategory(cat) {
  if (!cat) return [];
  const target = cat.toLowerCase();
  
  // Category Aliases for Builder Consistency (Fuzzy Match)
  const ALIASES = {
    'ram': ['memory', 'ram', 'memory kit', 'ddr4', 'ddr5', 'dimm'],
    'storage': ['ssd', 'hdd', 'storage', 'nvme', 'sata', 'drive', 'm.2', 'disk', 'rom', 'terabyte', 'gigabyte', 'ssd', 'hard drive'],
    'cooling': ['cooler', 'cooling', 'fan', 'aio', 'heatsink', 'liquid'],
    'motherboard': ['motherboard', 'board', 'mb', 'mboard', 'mobo'],
    'cpu': ['cpu', 'processor', 'core', 'ryzen', 'intel', 'amd'],
    'psu': ['psu', 'power', 'wattage', 'supply'],
    'printer': ['printer', 'inkjet', 'laserjet', 'all-in-one', 'ecotank', 'pixma'],
    'ink': ['ink', 'cartridge', 'bottle', 'toner', 'refill']
  };

  const targetKey = (target || '').toLowerCase();
  const targets = ALIASES[targetKey] || [targetKey];

  return _getAllProducts().filter(p => {
    const pCat = (p.cat || '').toLowerCase();
    const pName = (p.name || '').toLowerCase();
    
    // Safety: Never show Laptops, Printers, or Inks in builder slots unless explicitly requested
    const nonBuilderCats = ['laptop', 'printer', 'ink'];
    if (nonBuilderCats.includes(pCat) && !targets.includes(pCat)) return false;

    // Direct match or alias match in category field
    if (targets.some(t => pCat.includes(t))) return true;
    
    // Extra fuzzy fallback for Storage: check name/specs if category is vague
    if (target === 'storage') {
       const text = (pName + ' ' + (p.specs || '')).toLowerCase();
       if (text.includes('ssd') || text.includes('nvme') || text.includes('sata hdd') || (text.includes('gb') && (text.includes('internal') || text.includes('drive')))) return true;
    }
    
    return false;
  }).map(p => {
    const clean = { ...p };
    delete clean._locked;
    delete clean._lockReason;
    return clean;
  });
}

/** Is product on sale */
function isProductOnSale(productId) {
  try {
    if (typeof getStockStatus === 'function') {
      return getStockStatus(productId) === 'sale';
    }
    const stock = JSON.parse(localStorage.getItem('ds_stock') || '{}');
    let st = (stock[productId] || '').toLowerCase().trim();
    if (!st && typeof getProduct === 'function') {
      const p = getProduct(productId);
      if (p) st = (p.stockStatus || p.stock_status || '').toLowerCase().trim();
    }
    return st === 'sale' || st === 'on sale' || st === 'onsale';
  } catch { return false; }
}

/** Get memory type for socket */
function getSocketMemType(socket) {
  if (!socket) return null;
  const s = socket.toUpperCase();
  if (s.includes('AM5'))     return 'DDR5';
  if (s.includes('LGA1851')) return 'DDR5';
  if (s.includes('AM4'))     return 'DDR4';
  if (s.includes('LGA1700')) return null; // Flexible: Depends on the Motherboard
  if (s.includes('LGA1200')) return 'DDR4';
  if (s.includes('LGA1151')) return 'DDR4';
  if (s.includes('LGA1150')) return 'DDR3'; // Retro boards
  if (s.includes('AM3'))     return 'DDR3';
  return null;
}

/** Check if a socket supports multiple RAM types */
function isFlexiblePlatform(socket) {
  if (!socket) return false;
  return socket.toUpperCase().includes('LGA1700');
}

/**
 * Resolves performance metrics for a component dynamically based on its benchScore.
 * This replaces the old hardcoded database, allowing for infinite product flexibility.
 */
function resolveHardwareMetrics(p) {
  if (!p) return null;
  
  // Base score from the product (1-100)
  const score = parseInt(p.benchScore) || 0;
  const cat = (p.cat || '').toUpperCase();

  // Smart derivation based on category
  const res = {
    score,
    single: score,
    multi: score,
    gaming: score,
    rt: score * 0.65, // Generous RT fallback
    speed: score,
    tier: score >= 90 ? 'Enthusiast' : score >= 75 ? 'High-End' : score >= 50 ? 'Mid-Range' : 'Budget'
  };

  // Fine-tuning for specific categories
  if (cat === 'CPU') {
    res.single = score;
    res.multi = Math.max(0, score * 0.95);
  } else if (cat === 'GPU') {
    res.gaming = score;
    res.rt = score * (p.name?.toLowerCase().includes('rtx') ? 0.82 : 0.55);
  } else if (cat === 'RAM' || cat === 'STORAGE') {
    res.speed = score;
  }

  return res;
}

/**
 * Resolves configuration / capacity variants for a component.
 * Priority:
 * 1. Explicit variants from admin / Supabase (p.variants)
 * 2. Intelligent capacity options for RAM based on specs / name / base price
 */
function getComponentVariants(p) {
  if (!p) return [];
  let vars = [];
  try {
    let raw = p.variants;
    if (typeof raw === 'string' && raw.trim()) {
      try { raw = JSON.parse(raw); } catch (e) {}
    }
    if (typeof raw === 'string' && raw.trim()) {
      try { raw = JSON.parse(raw); } catch (e) {}
    }
    if (Array.isArray(raw)) vars = raw;
  } catch (e) { vars = []; }

  function _formatVariantName(v, i, defaultType = '') {
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (!v || typeof v !== 'object') return `Option ${i + 1}`;
    
    // Explicit string name/label/title/option
    const explicit = v.name || v.label || v.title || v.option || v.size || v.spec || v.val;
    if (explicit && typeof explicit === 'string' && explicit.trim() && explicit.trim().toLowerCase() !== 'undefined') {
      return explicit.trim();
    }

    // Dual RAM + Storage
    if (v.ram && v.storage) {
      const r = Number(v.ram);
      const s = Number(v.storage);
      const rStr = !isNaN(r) ? (r >= 1000 ? (r / 1000) + ' TB' : r + ' GB') : String(v.ram);
      const sStr = !isNaN(s) ? (s >= 1000 ? (s / 1000) + ' TB' : s + ' GB') : String(v.storage);
      return `${rStr} RAM / ${sStr} SSD`;
    }

    // RAM capacity
    if (v.ram !== undefined && v.ram !== null && v.ram !== '') {
      const r = Number(v.ram);
      return !isNaN(r) ? (r >= 1000 ? (r / 1000) + ' TB' : r + ' GB') : String(v.ram);
    }

    // Generic capacity
    if (v.capacity !== undefined && v.capacity !== null && v.capacity !== '') {
      const c = Number(v.capacity);
      const cStr = !isNaN(c) ? (c >= 1000 ? (c / 1000) + ' TB' : c + ' GB') : String(v.capacity);
      return defaultType ? `${cStr} ${defaultType}` : cStr;
    }

    // Storage capacity
    if (v.storage !== undefined && v.storage !== null && v.storage !== '') {
      const s = Number(v.storage);
      return !isNaN(s) ? (s >= 1000 ? (s / 1000) + ' TB SSD' : s + ' GB SSD') : String(v.storage);
    }

    return `Option ${i + 1}`;
  }

  const cat = (p.cat || '').toUpperCase();
  const isRam = (cat === 'RAM' || cat === 'MEMORY');

  if (vars.length > 0) {
    return vars.map((v, i) => {
      const vObj = (typeof v === 'object' && v !== null) ? v : { name: String(v) };
      const resolvedName = _formatVariantName(vObj, i, isRam ? 'RAM' : '');
      const vStock = (vObj.stock !== undefined && vObj.stock !== null && !isNaN(Number(vObj.stock)))
        ? Number(vObj.stock)
        : (vObj.qty !== undefined && vObj.qty !== null && !isNaN(Number(vObj.qty)) ? Number(vObj.qty) : undefined);
      const price = (vObj.price_php !== undefined && vObj.price_php !== null)
        ? Number(vObj.price_php)
        : ((vObj.price !== undefined && vObj.price !== null)
          ? Number(vObj.price)
          : (p.price_php || (p.price ? Math.round(p.price * 57) : 0)));
      return {
        ...vObj,
        name: resolvedName,
        label: resolvedName,
        price_php: price,
        stock: vStock
      };
    });
  }

  // If RAM component without explicit variants configured by admin
  if (isRam) {
    const text = (p.name + ' ' + (p.specs || '')).toUpperCase();
    const basePrice = (typeof getEffectivePrice === 'function' ? getEffectivePrice(p.id) : 0) || (p.price ? Math.round(p.price * 57) : 2200);

    let detected = 16;
    if (text.includes('8GB') || text.includes('8 GB') || text.includes('1X8GB')) detected = 8;
    else if (text.includes('32GB') || text.includes('32 GB') || text.includes('2X16GB')) detected = 32;
    else if (text.includes('64GB') || text.includes('64 GB') || text.includes('2X32GB')) detected = 64;

    if (detected === 8) {
      return [
        { capacity: 8, name: '8 GB (1x8GB)', label: '8 GB (1x8GB)', price_php: basePrice },
        { capacity: 16, name: '16 GB (2x8GB)', label: '16 GB (2x8GB)', price_php: Math.round(basePrice * 1.85) },
        { capacity: 32, name: '32 GB (2x16GB)', label: '32 GB (2x16GB)', price_php: Math.round(basePrice * 3.4) }
      ];
    } else if (detected === 32) {
      return [
        { capacity: 16, name: '16 GB (2x8GB)', label: '16 GB (2x8GB)', price_php: Math.round(basePrice * 0.58) },
        { capacity: 32, name: '32 GB (2x16GB)', label: '32 GB (2x16GB)', price_php: basePrice },
        { capacity: 64, name: '64 GB (2x32GB)', label: '64 GB (2x32GB)', price_php: Math.round(basePrice * 1.9) }
      ];
    } else if (detected === 64) {
      return [
        { capacity: 32, name: '32 GB (2x16GB)', label: '32 GB (2x16GB)', price_php: Math.round(basePrice * 0.55) },
        { capacity: 64, name: '64 GB (2x32GB)', label: '64 GB (2x32GB)', price_php: basePrice },
        { capacity: 128, name: '128 GB (4x32GB)', label: '128 GB (4x32GB)', price_php: Math.round(basePrice * 2.1) }
      ];
    } else {
      // Standard 16 GB base
      return [
        { capacity: 8, name: '8 GB (1x8GB)', label: '8 GB (1x8GB)', price_php: Math.max(1200, Math.round(basePrice * 0.55)) },
        { capacity: 16, name: '16 GB (2x8GB)', label: '16 GB (2x8GB)', price_php: basePrice },
        { capacity: 32, name: '32 GB (2x16GB)', label: '32 GB (2x16GB)', price_php: Math.round(basePrice * 1.85) },
        { capacity: 64, name: '64 GB (2x32GB)', label: '64 GB (2x32GB)', price_php: Math.round(basePrice * 3.5) }
      ];
    }
  }

  return [];
}
window.getComponentVariants = getComponentVariants;
;

// Market Price Engine: Updates products with live prices.

const MARKET = (() => {

  const VOLATILITY = {
    GPU:         0.12,
    CPU:         0.08,
    RAM:         0.10,
    Motherboard: 0.06,
    Storage:     0.07,
    PSU:         0.04,
    Cooling:     0.04,
    Case:        0.03,
    Printer:     0.03,
    Ink:         0.02,
  };

  const DEMAND = {
    GPU:         { days: [5, 6], hours: [20, 21, 22, 23] },
    CPU:         { days: [1, 2], hours: [9, 10, 11] },
    RAM:         { days: [3, 4], hours: [14, 15, 16] },
    Storage:     { days: [0, 1], hours: [10, 11, 12] },
    Motherboard: { days: [2, 3], hours: [13, 14, 15] },
    PSU:         { days: [4, 5], hours: [18, 19, 20] },
    Cooling:     { days: [6, 0], hours: [11, 12, 13] },
    Case:        { days: [5, 6], hours: [15, 16, 17] },
    Printer:     { days: [1, 3], hours: [10, 11, 14] },
    Ink:         { days: [1, 2, 4], hours: [9, 10, 15] },
  };

  function seededRand(seed) {
    const x = Math.sin(seed + 1) * 43758.5453123;
    return x - Math.floor(x);
  }

  const BASE = {};
  const PREV = {};

  function drift(p) {
    const now    = new Date();
    const minute = Math.floor(Date.now() / 60000);
    const vol    = VOLATILITY[p.cat] || 0.05;
    const demand = DEMAND[p.cat];
    const idHash = p.id.split('').reduce((n, c) => n + c.charCodeAt(0), 0);
    const seed   = minute * 10000 + idHash;

    let d = (Math.sin(minute / 30 + seed) * 0.4 + (seededRand(seed) - 0.5) * 0.6) * vol;

    if (demand) {
      const peakDay  = demand.days.includes(now.getDay());
      const peakHour = demand.hours.includes(now.getHours());
      if (peakDay && peakHour)      d += vol * 0.4;
      else if (peakDay || peakHour) d += vol * 0.15;
    }

    if (BASE[p.id] > 800) d *= 1.2;
    return d;
  }

  function updatePrices() {
    (typeof _getAllProducts === 'function' ? _getAllProducts() : []).forEach(p => {
      p.price = parseFloat((BASE[p.id] * (1 + drift(p))).toFixed(2));
    });
  }

  function snapshot() {
    (typeof _getAllProducts === 'function' ? _getAllProducts() : []).forEach(p => { PREV[p.id] = p.price; });
  }

  return {
    init() {
      (typeof _getAllProducts === 'function' ? _getAllProducts() : []).forEach(p => { BASE[p.id] = p.price; });
      updatePrices();
      snapshot();
      setInterval(() => {
        snapshot();
        updatePrices();
        _marketTick();
      }, 60000);
    },

    trend(id) {
      const cur  = (typeof _getAllProducts === 'function' ? _getAllProducts() : []).find(p => p.id === id)?.price;
      const prev = PREV[id];
      if (!prev || !cur) return 'stable';
      const pct = (cur - prev) / prev;
      return pct > 0.003 ? 'up' : pct < -0.003 ? 'down' : 'stable';
    },

    delta(id) {
      const cur = (typeof _getAllProducts === 'function' ? _getAllProducts() : []).find(p => p.id === id)?.price;
      if (!BASE[id] || !cur) return 0;
      return ((cur - BASE[id]) / BASE[id]) * 100;
    }
  };
})();

function _marketTick() {
  const active = document.querySelector('.page.active');
  if (!active) return;
  const id = active.id.replace('page-', '');
  if (id === 'store')   renderStore();
  if (id === 'builder') renderBuilder();
  if (id === 'home')    renderDeals();
  if (id === 'cart')    renderCart();
  if (document.getElementById('selectModal').classList.contains('open') && typeof currentSlotKey !== 'undefined' && currentSlotKey) {
    openSlotModal(currentSlotKey);
  }
  const dot = document.getElementById('marketPulse');
  if (dot) { dot.classList.add('active'); setTimeout(() => dot.classList.remove('active'), 2000); }
}

MARKET.init();

// Pricing Helpers (Shared Globally)

function getStockStatus(id) {
  try {
    const stock = JSON.parse(localStorage.getItem('ds_stock') || '{}');
    let st = stock[id];
    if (!st && typeof getProduct === 'function') {
      const p = getProduct(id);
      if (p) st = p.stockStatus || p.stock_status;
    }
    st = (st || 'normal').toLowerCase().trim();
    if (st === 'on sale' || st === 'onsale') st = 'sale';

    if (st === 'sale') {
      let saleCfg = {};
      try { saleCfg = JSON.parse(localStorage.getItem('ds_sale_config') || '{}'); } catch(e){}
      let cfg = saleCfg[id];
      if (!cfg && typeof getProduct === 'function') {
        const p = getProduct(id);
        if (p && p.saleConfig) cfg = p.saleConfig;
        else if (p && p.sale_config) {
          try { cfg = typeof p.sale_config === 'string' ? JSON.parse(p.sale_config) : p.sale_config; } catch(e){}
        }
      }
      if (cfg) {
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const startStr = cfg.startDate ? String(cfg.startDate).split('T')[0] : '';
        const endStr = cfg.endDate ? String(cfg.endDate).split('T')[0] : '';
        if (startStr && startStr > todayStr) return 'normal';
        if (endStr && endStr < todayStr) return 'normal';
      }
    }
    return st;
  }
  catch { return 'normal'; }
}

/**
 * Calculates current price in PHP based on active sales.
 */
function getEffectivePrice(productId) {
  const p = typeof getProduct === 'function' ? getProduct(productId) : null;
  if (!p) return 0;
  
  const basePHP = p.price_php ? Math.round(p.price_php) : Math.round((p.price || 0) * 57);
  const status = typeof getStockStatus === 'function' ? getStockStatus(productId) : 'normal';
  
  if (status === 'sale') {
    try {
      let saleCfg = {};
      try { saleCfg = JSON.parse(localStorage.getItem('ds_sale_config') || '{}'); } catch(e){}
      let cfg = saleCfg[productId];
      if (!cfg) {
        if (p.saleConfig) cfg = p.saleConfig;
        else if (p.sale_config) {
          try { cfg = typeof p.sale_config === 'string' ? JSON.parse(p.sale_config) : p.sale_config; } catch(e){}
        }
      }
      cfg = cfg || {};
      let discount = 0.15;
      if (cfg.discount !== undefined && cfg.discount !== null && cfg.discount !== '') {
        const parsed = parseFloat(cfg.discount);
        if (!isNaN(parsed) && parsed > 0) discount = parsed > 1 ? parsed / 100 : parsed;
      }
      return Math.round(basePHP * (1 - discount));
    } catch (e) { return basePHP; }
  }
  return basePHP;
}

/**
 * Checks whether a product is currently available in stock.
 */
function isProductAvailable(pOrId) {
  if (!pOrId) return false;
  const productId = (typeof pOrId === 'object' && pOrId !== null) ? pOrId.id : pOrId;
  if (!productId) return false;
  const status = typeof getStockStatus === 'function' ? getStockStatus(productId) : 'normal';
  if (status === 'outofstock') return false;
  if (typeof INVENTORY !== 'undefined') {
    if (typeof INVENTORY.getQty === 'function') {
      const q = INVENTORY.getQty(productId);
      if (q !== null && q <= 0) return false;
    }
    if (typeof INVENTORY.canFulfill === 'function') {
      const check = INVENTORY.canFulfill(productId, 1);
      if (!check.ok) return false;
    }
  }
  return true;
}

/**
 * Returns detailed stock info for a product (availability, low stock status, qty).
 */
function getProductStockInfo(pOrId) {
  const productId = (typeof pOrId === 'object' && pOrId !== null) ? pOrId.id : pOrId;
  const isAvail = isProductAvailable(productId);
  const status = typeof getStockStatus === 'function' ? getStockStatus(productId) : 'normal';
  const qty = (typeof INVENTORY !== 'undefined' && typeof INVENTORY.getQty === 'function') ? INVENTORY.getQty(productId) : null;
  const isLow = isAvail && (status === 'lowstock' || (qty !== null && qty > 0 && qty <= 10));
  return {
    isAvailable: isAvail,
    isLowStock: isLow,
    qty: qty,
    status: status
  };
}
;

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

;

const GAMES = [
  {
    id: 'cyberpunk',
    name: 'Cyberpunk 2077',
    genre: 'Open World RPG',
    logo: 'https://upload.wikimedia.org/wikipedia/en/9/9f/Cyberpunk_2077_box_art.jpg',
    gpuWeight: 0.82, cpuWeight: 0.12, ramWeight: 0.06,
    baseFPS: 58, maxFPS: 165,
    curve: 0.85, vram_req: 12, // 12GB for 4K Ultra
    rtMultiplier: 0.62,
    tags: ['Ray Tracing: ON', 'DLSS 3', 'Ultra Settings'],
    accent: '#ff6b35',
  },
  {
    id: 'rdr2',
    name: 'Red Dead Redemption 2',
    genre: 'Open World',
    logo: 'https://static.wikia.nocookie.net/reddeadredemption/images/0/0a/Reddeadcover.jpg/revision/latest?cb=20180503145113',
    gpuWeight: 0.70, cpuWeight: 0.22, ramWeight: 0.08,
    baseFPS: 68, maxFPS: 145,
    curve: 0.90, vram_req: 8,
    rtMultiplier: 1.0,
    tags: ['Ultra Settings', 'TAA', 'Advanced Graphics'],
    accent: '#cc8833',
  },
  {
    id: 'baldursgate',
    name: "Baldur's Gate 3",
    genre: 'RPG',
    logo: 'https://image.api.playstation.com/vulcan/ap/rnd/202302/2321/ba706e54d68d10a0eb6ab7c36cdad9178c58b7fb7bb03d28.png?w=440',
    gpuWeight: 0.58, cpuWeight: 0.32, ramWeight: 0.10,
    baseFPS: 78, maxFPS: 160,
    curve: 0.88, vram_req: 8,
    rtMultiplier: 1.0,
    tags: ['Ultra Settings', 'Vulkan API'],
    accent: '#9966ff',
  },
  {
    id: 'elden_ring',
    name: 'Elden Ring',
    genre: 'Action RPG',
    logo: 'https://static0.polygonimages.com/wordpress/wp-content/uploads/sharedimages/2024/12/mixcollage-08-dec-2024-02-50-pm-6945-1.jpg',
    gpuWeight: 0.65, cpuWeight: 0.28, ramWeight: 0.07,
    baseFPS: 85, maxFPS: 155,
    curve: 0.82, vram_req: 8,
    rtMultiplier: 1.0,
    tags: ['Max Settings', 'FSR 2'],
    accent: '#eab308',
  },
  {
    id: 'cs2',
    name: 'Counter-Strike 2',
    genre: 'FPS / Competitive',
    logo: 'https://media.printables.com/media/prints/993971/images/7567942_39fd2e55-5ff1-43ef-a3a2-532a95d43dd4_93a75339-5509-492d-bac0-9c0ca1ede73d/thumbs/cover/800x800/jpg/f75dd04fa12445a8ec43be65fa16ff1b8d2bf82e.jpg',
    gpuWeight: 0.40, cpuWeight: 0.52, ramWeight: 0.08,
    baseFPS: 210, maxFPS: 550,
    curve: 1.1, vram_req: 4, // High FPS scaling
    rtMultiplier: 1.0,
    tags: ['Low Settings', 'High FPS Mode', 'Source 2'],
    accent: '#2563eb',
  },
  {
    id: 'starfield',
    name: 'Starfield',
    genre: 'Sci-Fi RPG',
    logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRnqaTvMn-NTktBhWB8qcQ3Lv71C8lQjas_d9DoORP_xN5w0Hv-U3La1eSFuREmgzKeCA7t_g&s=10',
    gpuWeight: 0.60, cpuWeight: 0.32, ramWeight: 0.08,
    baseFPS: 62, maxFPS: 130,
    curve: 0.85, vram_req: 10,
    rtMultiplier: 1.0,
    tags: ['Ultra Settings', 'DirectX 12'],
    accent: '#4488ff',
  },
  {
    id: 'alan_wake2',
    name: 'Alan Wake 2',
    genre: 'Horror / Action',
    logo: 'https://upload.wikimedia.org/wikipedia/en/e/ed/Alan_Wake_2_box_art.jpg',
    gpuWeight: 0.88, cpuWeight: 0.08, ramWeight: 0.04,
    baseFPS: 45, maxFPS: 120,
    curve: 0.78, vram_req: 12,
    rtMultiplier: 0.55,
    tags: ['Path Tracing', 'DLSS 3.5', 'Ultra+'],
    accent: '#88aaff',
  },
  {
    id: 'fortnite',
    name: 'Fortnite',
    genre: 'Battle Royale',
    logo: 'https://upload.wikimedia.org/wikipedia/commons/7/7c/Fortnite_F_lettermark_logo.png',
    gpuWeight: 0.55, cpuWeight: 0.35, ramWeight: 0.10,
    baseFPS: 145, maxFPS: 360,
    curve: 1.0, vram_req: 6,
    rtMultiplier: 0.70,
    tags: ['Epic Settings', 'Nanite', 'DirectX 12'],
    accent: '#22c55e',
  },
];

/** 
 * Calculate FPS for a specific game and build.
 * Deterministic engine with resolution matrix and VRAM pressure modeling.
 */
function _calculateGameResult(game, subject) {
  const cpu = getProduct(subject.CPU);
  const gpu = getProduct(subject.GPU);
  const ram = subject.RAM ? getProduct(subject.RAM) : null;
  const stor = subject.Storage ? getProduct(subject.Storage) : null;

  // 1. Unified Component Scoring
  const cpuScore = scoreComponent(cpu);
  const cpuHasIgpu = cpu && (typeof hasIntegratedGraphics === 'function' ? hasIntegratedGraphics(cpu) : false);
  let gpuScore = scoreComponent(gpu);
  if (!gpu && cpuHasIgpu) {
    gpuScore = Math.max(18, Math.min(45, Math.round(cpuScore * 0.40)));
  }
  const ramScore = scoreComponent(ram);
  const storScore = scoreComponent(stor);

  // 2. Weighted Composite Calculation
  const composite = (
    gpuScore * game.gpuWeight +
    cpuScore * game.cpuWeight +
    ramScore * game.ramWeight +
    storScore * 0.02
  );

  // 3. Deterministic FPS mapping using per-game curve
  const t = Math.min(composite / 100, 1);
  const finalFPS = Math.round(game.baseFPS + (game.maxFPS - game.baseFPS) * (t ** (game.curve || 0.85)));

  // 4. Matrix Calculation (Resolution x Settings)
  const resolutions = {
    '1080p': { mult: 1.55, vram: 0.6 },
    '1440p': { mult: 1.00, vram: 0.8 },
    '4K':    { mult: 0.52, vram: 1.0 }
  };
  
  const settings = {
    'Low':   { mult: 1.85, vram: 0.7 },
    'Med':   { mult: 1.40, vram: 0.85 },
    'Ultra': { mult: 1.00, vram: 1.0 }
  };

  const gpuVram = gpu?.vram || (cpuHasIgpu ? 2 : 8);
  const matrix = {};

  for (const [res, rData] of Object.entries(resolutions)) {
    matrix[res] = {};
    for (const [set, sData] of Object.entries(settings)) {
      let mFps = Math.round(finalFPS * rData.mult * sData.mult);
      
      // VRAM Pressure Gradient
      // Calculate how much VRAM this combo needs vs what we have
      const vramReq = game.vram_req * rData.vram * sData.vram;
      const pressure = vramReq / gpuVram;
      
      if (pressure > 1.0) {
        // Apply a smooth exponential penalty based on pressure
        // A pressure of 1.2 (20% over) leads to significant frame drops
        const penalty = Math.pow(0.5, (pressure - 1) * 3);
        mFps = Math.round(mFps * Math.max(0.2, penalty));
      }
      
      matrix[res][set] = mFps;
    }
  }

  // Final stats for Ultra/1440p
  const rtPower = (gpu?.bench_rt || 50) / 100;
  const rtFPS = Math.round(finalFPS * game.rtMultiplier * (0.5 + 0.5 * rtPower));
  const grade = finalFPS >= 144 ? 'S' : finalFPS >= 100 ? 'A' : finalFPS >= 60 ? 'B' : finalFPS >= 45 ? 'C' : 'D';
  const bottleneck = (cpuScore * game.cpuWeight) > (gpuScore * game.gpuWeight * 1.4) ? 'CPU' 
                   : (gpuScore * game.gpuWeight) > (cpuScore * game.cpuWeight * 1.4) ? 'GPU' 
                   : 'Balanced';

  return { 
    fps: finalFPS, 
    rtFPS, 
    frametimeMs: (1000 / finalFPS).toFixed(1), 
    grade, 
    bottleneck, 
    composite, 
    matrix 
  };
}

/** Compute build score using the unified engine in features.js */
function calcBuildScore(build) {
  const cpu = build.CPU ? getProduct(build.CPU) : null;
  const cpuHasIgpu = cpu && (typeof hasIntegratedGraphics === 'function' ? hasIntegratedGraphics(cpu) : false);
  if (!build.CPU || (!build.GPU && !cpuHasIgpu)) return null;
  const { report, isEstimate } = calcRigRating(build);
  const tier = getRigLabel(report.final);
  
  return {
    score: report.final,
    tier: {
      label: tier.label.replace(' / FLAGSHIP', ''),
      color: tier.color,
      glow: tier.color + '44'
    },
    bottleneck: report.bottleneck === 'Balanced' 
      ? 'Balanced — great component synergy'
      : `${report.bottleneck} — system has potential performance limitations`,
    cpuScore: report.cpu,
    gpuScore: report.gpu,
    ramScore: report.ram,
    storScore: report.storage,
    gamingTier: report.gamingTier
  };
}

// Benchmark UI Logic

let benchmarkRunning = false;

/** Open benchmark results */
function openBenchmark() {
  const build = DB.getBuild();
  const cpu = build.CPU ? getProduct(build.CPU) : null;
  const cpuHasIgpu = cpu && (typeof hasIntegratedGraphics === 'function' ? hasIntegratedGraphics(cpu) : false);
  if (!build.CPU || (!build.GPU && !cpuHasIgpu)) {
    showToast('Need at least a CPU and Graphics (dedicated GPU or CPU with integrated graphics) to benchmark', 'error');
    return;
  }

  // Reset modal state
  document.getElementById('benchmarkModal').classList.add('open');
  document.getElementById('bmPreRun').style.display = 'block';
  document.getElementById('bmRunning').style.display = 'none';
  document.getElementById('bmResults').style.display = 'none';

  // Populate pre-run summary
  renderBenchmarkPreview(build);
}


function closeBenchmarkModal() {
  document.getElementById('benchmarkModal').classList.remove('open');
  benchmarkRunning = false;
}

/** Component preview helper */
function renderBenchmarkPreview(build) {
  const cpu = build.CPU ? getProduct(build.CPU) : null;
  const cpuHasIgpu = cpu && (typeof hasIntegratedGraphics === 'function' ? hasIntegratedGraphics(cpu) : false);
  const parts = [
    { label: 'CPU',     id: build.CPU },
    { label: 'GPU',     id: build.GPU, isIgpu: !build.GPU && cpuHasIgpu, customName: !build.GPU && cpuHasIgpu ? (typeof getCpuIgpuName === 'function' ? getCpuIgpuName(cpu) : 'Integrated Graphics') : null },
    { label: 'RAM',     id: build.RAM },
    { label: 'Storage', id: build.Storage },
  ].filter(p => p.id || p.isIgpu);

  document.getElementById('bmBuildPreview').innerHTML = parts.map(p => {
    if (p.isIgpu) {
      return `
        <div class="bm-part-chip" style="border-color:rgba(16,185,129,0.3);background:rgba(16,185,129,0.06)">
          <span style="opacity:0.7;font-size:0.7rem;margin-right:4px;color:#10b981">${p.label} (iGPU):</span>
          <span style="color:#10b981;font-weight:600">${p.customName}</span>
        </div>`;
    }
    const prod = getProduct(p.id);
    if (!prod) return '';
    const isAvail = typeof isProductAvailable === 'function' ? isProductAvailable(prod.id) : true;
    return `
      <div class="bm-part-chip" style="${!isAvail ? 'border-color:rgba(239,68,68,0.4);background:rgba(239,68,68,0.05)' : ''}">
        <span style="opacity:0.6;font-size:0.7rem;margin-right:4px">${p.label}:</span>
        <span>${prod.name}</span>
        ${!isAvail ? '<span class="slot-stock-badge oos" style="margin-left:6px;font-size:0.58rem;padding:0 5px">Not Available</span>' : ''}
      </div>`;
  }).join('');
}

/** Start benchmark sequence */
async function startBenchmark() {
  if (benchmarkRunning) return;
  benchmarkRunning = true;

  const build = DB.getBuild();

  document.getElementById('bmPreRun').style.display = 'none';
  document.getElementById('bmRunning').style.display = 'block';
  document.getElementById('bmResults').style.display = 'none';

  const progressBar = document.getElementById('bmProgressBar');
  const progressPct = document.getElementById('bmProgressPct');
  const bmCurrentGame = document.getElementById('bmCurrentGame');
  const bmCurrentFPS = document.getElementById('bmCurrentFPS');
  const bmLiveLog = document.getElementById('bmLiveLog');

  bmLiveLog.innerHTML = '';
  progressBar.style.width = '0%';

  const results = [];
  const total = GAMES.length;

  for (let i = 0; i < total; i++) {
    if (!benchmarkRunning) break;

    const game = GAMES[i];
    const pct = Math.round(((i) / total) * 100);

    // Update header
    bmCurrentGame.textContent = `Testing: ${game.name}`;
    progressBar.style.width = pct + '%';
    progressPct.textContent = pct + '%';
    bmCurrentFPS.textContent = '...';

    bmLiveLog.innerHTML += `<div class="bm-log-line loading"> Analyzing ${game.name}...</div>`;
    bmLiveLog.scrollTop = bmLiveLog.scrollHeight;
    await sleep(250 + Math.random() * 200);

    const result = _calculateGameResult(game, build);
    
    // Rapid FPS Counting Animation
    let displayFPS = Math.round(result.fps * 0.2);
    const step = Math.ceil(result.fps / 15);
    while (displayFPS < result.fps) {
      displayFPS = Math.min(displayFPS + step, result.fps);
      bmCurrentFPS.textContent = displayFPS + ' FPS';
      await sleep(25);
    }
    bmCurrentFPS.textContent = result.fps + ' FPS';

    // Log result
    const gradeClass = { S: 'grade-s', A: 'grade-a', B: 'grade-b', C: 'grade-c', D: 'grade-d' }[result.grade];
    bmLiveLog.innerHTML += `
      <div class="bm-log-line done">
        <img class="bm-log-logo" src="${game.logo}" alt="${game.name}"
             onerror="this.style.display='none'">
        ${game.name}
        <span class="bm-log-fps">${result.fps} avg FPS</span>
        <span class="bm-grade ${gradeClass}">${result.grade}</span>
      </div>`;
    bmLiveLog.scrollTop = bmLiveLog.scrollHeight;

    results.push({ game, result });
    await sleep(150);
  }

  // Final progress
  progressBar.style.width = '100%';
  progressPct.textContent = '100%';
  bmCurrentGame.textContent = 'Benchmark Complete!';
  bmCurrentFPS.textContent = '';

  await sleep(600);

  // Show full results
  benchmarkRunning = false;
  renderBenchmarkResults(build, results);
}

/** Render results report */
function renderBenchmarkResults(subject, results) {
  document.getElementById('bmRunning').style.display = 'none';
  document.getElementById('bmResults').style.display = 'block';

  const buildScore = calcBuildScore(subject);
  
  const cpu  = getProduct(subject.CPU);
  const gpu  = getProduct(subject.GPU);
  const ram  = subject.RAM     ? getProduct(subject.RAM)     : null;
  const stor = subject.Storage ? getProduct(subject.Storage) : null;

  //  Overall score banner 
  document.getElementById('bmScoreBanner').innerHTML = `
    <div class="bm-tier-badge" style="color:${buildScore.tier.color};box-shadow:0 0 30px ${buildScore.tier.glow}">
      ${buildScore.tier.label}
    </div>
    <div class="bm-overall-score" style="color:${buildScore.tier.color}">
      ${buildScore.score}<span>/100</span>
    </div>
    <div style="margin: 0.5rem 0 1rem; font-weight: 700; color: var(--text2); font-size: 0.9rem; text-transform: uppercase; letter-spacing: 1px;">
      Target: <span style="color:var(--accent)">${buildScore.gamingTier} Gaming</span>
    </div>
    <div class="bm-bottleneck-note">
      ${buildScore.bottleneck.includes('Balanced')
      ? `<span style="color:var(--green)"> ${buildScore.bottleneck}</span>`
      : `<span style="color:var(--yellow)"> ${buildScore.bottleneck}</span>`}
    </div>
    <div class="bm-component-scores">
      ${_scoreBar('CPU',     buildScore.cpuScore,  cpu?.name  || '—', '#2563eb')}
      ${_scoreBar('GPU',     buildScore.gpuScore,  gpu?.name  || '—', '#7c3aed')}
      ${_scoreBar('RAM',     buildScore.ramScore,  ram?.name  || '—', '#ff6b35')}
      ${_scoreBar('Storage', buildScore.storScore, stor?.name || '—', '#06b6d4')}
    </div>
    
    </div>`;

  //  Per-game results 
  document.getElementById('bmGameResults').innerHTML = results.map(({ game, result }) => {
    const fpsBarWidth = Math.min((result.fps / game.maxFPS) * 100, 100);
    const gradeClass = { S: 'grade-s', A: 'grade-a', B: 'grade-b', C: 'grade-c', D: 'grade-d' }[result.grade];

    // FPS target lines
    const targets = [
      { fps: 60, label: '60', pct: (60 / game.maxFPS) * 100 },
      { fps: 120, label: '120', pct: (120 / game.maxFPS) * 100 },
      { fps: 165, label: '165', pct: (165 / game.maxFPS) * 100 },
    ].filter(t => t.pct <= 105);

    return `
      <div class="bm-game-card">
        <div class="bm-game-header">
          <div class="bm-game-icon">
            <img class="bm-game-logo-img" src="${game.logo}" alt="${game.name}"
                 onerror="this.style.display='none';this.parentElement.innerHTML='<span class=bm-game-icon-fallback>${game.icon}</span>'">
          </div>
          <div class="bm-game-meta">
            <div class="bm-game-name">${game.name}</div>
            <div class="bm-game-genre">${game.genre}</div>
            <div class="bm-game-tags">
              ${game.tags.map(t => `<span class="bm-tag">${t}</span>`).join('')}
            </div>
          </div>
          <div class="bm-game-summary">
            <div class="bm-summary-main">
              <span class="bm-summary-fps" style="color:${game.accent}">${result.fps}</span>
              <span class="bm-summary-unit">AVG FPS</span>
            </div>
            <div class="bm-grade ${gradeClass}">${result.grade}</div>
          </div>
        </div>
        
        <div class="bm-matrix-container">
          <table class="bm-matrix-table">
            <thead>
              <tr>
                <th>PRESET</th>
                <th>1080P</th>
                <th>1440P</th>
                <th>4K</th>
              </tr>
            </thead>
            <tbody>
              ${['Low', 'Med', 'Ultra'].map(set => `
                <tr>
                  <td class="bm-matrix-set">${set}</td>
                  <td class="${result.matrix['1080p'][set] >= 60 ? 'fps-good' : 'fps-low'}">${result.matrix['1080p'][set]}</td>
                  <td class="${result.matrix['1440p'][set] >= 60 ? 'fps-good' : 'fps-low'}">${result.matrix['1440p'][set]}</td>
                  <td class="${result.matrix['4K'][set] >= 60 ? 'fps-good' : 'fps-low'}">${result.matrix['4K'][set]}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div class="bm-game-footer">
          ${game.rtMultiplier < 1 ? `
            <div class="bm-rt-info">
              <span class="rt-label">RT ON:</span>
              <span class="rt-val">${result.rtFPS} FPS</span>
            </div>` : '<div></div>'}
          <div class="bm-bottleneck-chip ${result.bottleneck === 'Balanced' ? 'bal' : result.bottleneck.toLowerCase()}">
            ${result.bottleneck === 'Balanced' ? 'Balanced' : `${result.bottleneck} Bound`}
          </div>
        </div>
      </div>`;
  }).join('');

  // Animate bars
  requestAnimationFrame(() => {
    document.querySelectorAll('.bm-fps-bar-fill').forEach((bar, i) => {
      setTimeout(() => {
        bar.style.transition = 'width 0.8s cubic-bezier(0.16, 1, 0.3, 1)';
        bar.style.width = bar.dataset.target + '%';
      }, i * 80);
    });
  });

  //  Avg FPS summary 
  const avgFPS = Math.round(results.reduce((s, r) => s + r.result.fps, 0) / results.length);
  document.getElementById('bmAvgFPS').innerHTML = `
    <span style="font-size:2rem;font-weight:700;color:var(--accent)">${avgFPS}</span>
    <span style="color:var(--text2);font-size:0.85rem">avg FPS across all games</span>`;
}

/*  helpers  */
function _scoreBar(label, score, name, color) {
  return `
    <div class="bm-comp-score-row">
      <span class="bm-comp-label">${label}</span>
      <div class="bm-comp-bar-bg">
        <div class="bm-comp-bar-fill" style="width:${score}%;background:${color}"></div>
      </div>
      <span class="bm-comp-val">${score}</span>
      <span class="bm-comp-name">${name}</span>
    </div>`;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
;

/*
   Digispex — supabase-sync.js
   Supabase Sync Layer (Syncs Supabase <-> localStorage)
*/
'use strict';

const SB = (() => {

  // Pull Data (Supabase -> LocalStorage)
  async function pull() {
    console.log('[SB] Pulling data from Supabase…');

    try {
      // 1. Fetch public data in parallel (3x faster than sequential fetches)
      const [pRes, pkgRes, promoRes] = await Promise.all([
        window.SBClient.from('products').select('*'),
        window.SBClient.from('packages').select('*'),
        window.SBClient.from('promo_codes').select('*')
      ]);

      const products = pRes.data || [];
      const pkgs = pkgRes.data || [];
      const promos = promoRes.data || [];

      if (promos.length > 0) {
        let localPromos = [];
        try { localPromos = JSON.parse(localStorage.getItem('ds_promo_codes') || '[]'); } catch (e) { }
        const mappedPromos = promos.map(p => {
          let meta = {};
          let baseType = p.type || 'percent';
          if (typeof p.type === 'string') {
            if (p.type.startsWith('json:')) {
              try { meta = JSON.parse(p.type.slice(5)); baseType = meta.baseType || 'percent'; } catch (e) { }
            } else if (p.type.startsWith('{')) {
              try { meta = JSON.parse(p.type); baseType = meta.baseType || 'percent'; } catch (e) { }
            }
          }

          const existingLocal = localPromos.find(lp => lp.code?.trim().toUpperCase() === p.code?.trim().toUpperCase());
          const localTimes = Number(existingLocal?.timesUsed || 0);
          const sbTimes = Number(p.times_used != null ? p.times_used : (p.timesUsed || 0));
          const localUsedBy = Array.isArray(existingLocal?.usedBy) ? existingLocal.usedBy : [];
          const sbUsedBy = Array.isArray(p.used_by) ? p.used_by : (Array.isArray(p.usedBy) ? p.usedBy : []);
          const mergedUsedBy = Array.from(new Set([...sbUsedBy, ...localUsedBy].filter(Boolean)));

          let finalTimesUsed = mergedUsedBy.length;
          if (typeof getPromoUsageFromOrders === 'function') {
            const stats = getPromoUsageFromOrders(p.code);
            finalTimesUsed = Math.max(stats.count, mergedUsedBy.length);
          } else if (mergedUsedBy.length > 0) {
            finalTimesUsed = Math.max(mergedUsedBy.length, Math.min(sbTimes, localTimes));
          } else {
            finalTimesUsed = Math.min(sbTimes, localTimes);
          }

          const rawLimit = p.usage_limit != null ? p.usage_limit :
            (p.usageLimit != null ? p.usageLimit :
              (meta.usageLimit != null ? meta.usageLimit :
                (existingLocal?.usageLimit != null ? existingLocal.usageLimit : null)));

          const startDate = p.start_date || p.startDate || meta.startDate || existingLocal?.startDate || null;
          const endDate = p.end_date || p.endDate || meta.endDate || existingLocal?.endDate || null;

          return {
            code: p.code,
            type: baseType,
            value: p.value,
            startDate: startDate,
            endDate: endDate,
            usageLimit: rawLimit != null && rawLimit !== '' ? Number(rawLimit) : null,
            timesUsed: finalTimesUsed,
            usedBy: mergedUsedBy
          };
        });
        localStorage.setItem('ds_promo_codes', JSON.stringify(mappedPromos));
      }

      if (pRes.error) console.error('[SB] products fetch error:', pRes.error);
      if (pkgRes.error) console.error('[SB] packages fetch error:', pkgRes.error);

      // --- Process Products ---
      const mapped = products.map(p => ({
        id: p.id,
        name: p.name,
        cat: p.category,
        price: p.price_php / 57,
        specs: p.specs || '',
        benchScore: p.bench_score || 0,
        socket: p.socket || '',
        memType: p.mem_type || '',
        tdp: p.tdp || 0,
        power: p.power || 0,
        wattage: p.wattage || 0,
        length_mm: p.length_mm || 0,
        max_gpu_length: p.max_gpu_length || 0,
        form_factor: p.form_factor || '',
        supported_form_factors: p.supported_form_factors || '',
        soldCount: p.sold_qty || 0,
        laptopType: p.laptop_type || p.use || '',
        use: p.use || p.laptop_type || '',
        variants: (function () { try { return typeof p.variants === 'string' ? JSON.parse(p.variants) : (p.variants || []); } catch (e) { return []; } })(),
      }));
      localStorage.setItem('ds_custom_products', JSON.stringify(mapped));

      const stock = {}, inv = {}, imgs = {}, descs = {}, saleConfigs = {};
      products.forEach(p => {
        const rawStatus = (p.stock_status || '').toLowerCase().trim();
        if (rawStatus && rawStatus !== 'normal') {
          stock[p.id] = (rawStatus === 'on sale' || rawStatus === 'onsale') ? 'sale' : rawStatus;
        }
        if (p.stock_qty !== undefined) {
          inv[p.id] = { qty: p.stock_qty };
        }
        if (p.image_url) imgs[p.id] = p.image_url;
        if (p.description) descs[p.id] = p.description;

        // Sync Sale Config
        if (p.sale_config) {
          try {
            saleConfigs[p.id] = typeof p.sale_config === 'string' ? JSON.parse(p.sale_config) : p.sale_config;
          } catch (e) {
            console.warn('[SB] Failed to parse sale_config for', p.id, e);
          }
        }
      });
      localStorage.setItem('ds_stock', JSON.stringify(stock));
      localStorage.setItem('ds_inv', JSON.stringify(inv));

      // Merge Images: Preserve local images if cloud is empty for a product
      const existingImgs = (function () { try { return JSON.parse(localStorage.getItem('ds_custom_images') || '{}'); } catch (e) { return {}; } })();
      const finalImgs = { ...existingImgs, ...imgs };
      localStorage.setItem('ds_custom_images', JSON.stringify(finalImgs));

      localStorage.setItem('ds_custom_descs', JSON.stringify(descs));
      localStorage.setItem('ds_sale_config', JSON.stringify(saleConfigs));
      localStorage.setItem('ds_hidden_products', JSON.stringify(products.filter(p => p.hidden).map(p => p.id)));

      localStorage.setItem('ds_custom_packages', JSON.stringify(pkgs.map(p => ({
        id: p.id, name: p.name, category: p.category,
        tagline: p.tagline || '', featured: !!p.featured,
        slots: p.slots || {}
      }))));


      // --- Process Audit Log (Fetch separately if admin or owner) ---
      const sess = JSON.parse(localStorage.getItem('ds_auth_session') || 'null');
      if (sess?.role === 'admin' || sess?.role === 'owner') {
        window.SBClient.from('audit_log').select('*')
          .order('created_at', { ascending: false }).limit(150)
          .then(({ data }) => {
            if (data && Array.isArray(data)) {
              let local = [];
              try { local = JSON.parse(localStorage.getItem('ds_audit_log') || '[]'); } catch (e) { }
              const remoteMapped = data.map(a => ({ ...a.data, _ts: a.created_at, _sbId: a.id }));
              const seen = new Set();
              const merged = [];
              [...local, ...remoteMapped].forEach(item => {
                const k = item.id || (item.ts + '_' + item.type);
                if (!seen.has(k)) {
                  seen.add(k);
                  merged.push(item);
                }
              });
              merged.sort((a, b) => new Date(b.ts || b._ts || 0) - new Date(a.ts || a._ts || 0));
              localStorage.setItem('ds_audit_log', JSON.stringify(merged.slice(0, 500)));
              if (typeof renderAudit === 'function') renderAudit();
              if (typeof renderOwnerAudit === 'function') renderOwnerAudit();
            }
          }).catch(err => console.warn('[SB] Audit log pull failed:', err));
      }

      // 2. Auth-dependent data (use fast local session first)
      let user = null;
      try {
        const { data: sessData } = await window.SBClient.auth.getSession();
        user = sessData?.session?.user || null;
      } catch (_) {}
      if (!user) {
        try {
          const { data: userData } = await window.SBClient.auth.getUser();
          user = userData?.user || null;
        } catch (_) {}
      }

      if (user) {
        const sess = JSON.parse(localStorage.getItem('ds_auth_session') || 'null');
        const uid = sess ? sess.id : user.id;
        const prefix = `u_${uid}_`;

        // Orders fetch: Admin/Owner sees all, Customer sees only their own
        const sessObj = JSON.parse(localStorage.getItem('ds_auth_session') || 'null');
        const userRole = sessObj ? sessObj.role : 'customer';
        let ordQuery = window.SBClient.from('orders').select('*').order('created_at', { ascending: false });
        if (userRole === 'customer') {
          ordQuery = ordQuery.eq('user_id', user.id);
        }

        const [cartRes, buildRes, ordersRes, wlRes, notifRes, profileRes] = await Promise.all([
          window.SBClient.from('cart_items').select('*').eq('user_id', user.id),
          window.SBClient.from('builds').select('slots').eq('user_id', user.id).maybeSingle(),
          ordQuery,
          window.SBClient.from('wishlist').select('product_id').eq('user_id', user.id),
          window.SBClient.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
          window.SBClient.from('profiles').select('avatar_url, addresses, address').eq('id', user.id).maybeSingle()
        ]);

        if (cartRes.data) {
          const remoteCart = cartRes.data.map(r => ({ productId: r.product_id, qty: r.qty }));
          const localCartKey = `ds_${prefix}cart`;
          const localCart = JSON.parse(localStorage.getItem(localCartKey) || '[]');

          // Merge logic: prefer remote but keep local items that haven't synced yet
          const merged = [...remoteCart];
          localCart.forEach(localItem => {
            const exists = remoteCart.find(r => r.productId === localItem.productId);
            if (!exists) merged.push(localItem);
          });

          localStorage.setItem(localCartKey, JSON.stringify(merged));

          // Re-sync the merged cart to cloud if it changed
          if (merged.length > remoteCart.length && typeof pushCart === 'function') {
            pushCart(merged);
          }
        }
        if (buildRes.data) {
          localStorage.setItem(`ds_${prefix}build`, JSON.stringify(buildRes.data.slots || {}));
        }
        if (ordersRes.data) {
          const remoteOrders = (ordersRes.data || []).map(o => {
            try {
              const isWalkIn = (o.customer_name || o.customer || '').toLowerCase().includes('walk-in') ||
                               String(o.id || '').toUpperCase().startsWith('POS-') ||
                               String(o.notes || '').toLowerCase().includes('pos') ||
                               String(o.delivery_address || '').toLowerCase().includes('walk-in');
              const resolvedPm = (isWalkIn && (!o.payment_method || String(o.payment_method).toLowerCase() === 'cod')) ? 'Cash' : (o.payment_method || o.payment || 'cod');
              const resolvedPaySt = (isWalkIn && (!o.payment_status || String(o.payment_status).toLowerCase() === 'pending')) ? 'paid' : (o.payment_status || 'pending');
              const resolvedOrdSt = (isWalkIn && (!o.status || String(o.status).toLowerCase() === 'pending')) ? 'completed' : (o.status || 'processing');
              return {
                ...o,
                status: resolvedOrdSt,
                customer: o.customer_name || o.customer || o.customer_email || '—',
                email: o.customer_email || o.email || '',
                phone: o.customer_phone || '',
                payment: resolvedPm,
                payment_method: resolvedPm,
                paymentMethod: resolvedPm,
                payment_status: resolvedPaySt,
                paymentStatus: resolvedPaySt,
                delivery_method: isWalkIn ? 'Walk-in Pickup' : (o.delivery_method || 'standard'),
                address: o.delivery_address || o.address || '',
                delivery_address: o.delivery_address || '',
                tracking_number: o.tracking_number || '',
                notes: o.notes || '',
                // Map timestamps from snake_case to camelCase
                shippedAt: o.shipped_at || null,
                deliveredAt: o.delivered_at || null,
                receivedAt: o.received_at || null,
                cancelledAt: o.cancelled_at || null,
                readyAt: o.ready_at || o.readyAt || null,
                verifiedAt: o.verified_at || o.verifiedAt || null,
                date: o.created_at || o.date || null,
                userId: o.user_id || null
              };
            } catch (e) {
              console.warn('[SB] Error mapping individual order row:', e);
              return o;
            }
          });

          // status regressions.
          const localKey = `ds_${prefix}orders`;
          let localOrders = [];
          try { localOrders = JSON.parse(localStorage.getItem(localKey) || '[]'); } catch (e) { }

          const statusRank = { 'processing': 1, 'shipped': 2, 'delivered': 3, 'received': 4, 'cancelled': 5 };

          // 1. Start with remote orders, but preserve newer local statuses
          const updatedRemote = remoteOrders.map(r => {
            const local = localOrders.find(l => l.id === r.id);
            if (local) {
              const localIdx = statusRank[local.status] || 0;
              const remoteIdx = statusRank[r.status] || 0;

              // If local status is "further" along or is a terminal status, keep local
              if (local.status === 'received' && r.status !== 'received') {
                console.log(`[SB] Pull: Preserving advanced local status (${local.status}) over cloud status (${r.status}) for order ${r.id}`);
                return {
                  ...r,
                  status: local.status,
                  receivedAt: local.receivedAt || r.receivedAt,
                  shippedAt: local.shippedAt || r.shippedAt,
                  deliveredAt: local.deliveredAt || r.deliveredAt
                };
              }
            }
            return r;
          });

          // 2. Add back local orders that are NOT in the remote set (Syncing in progress)
          const localOnly = localOrders.filter(l => !remoteOrders.some(r => r.id === l.id));
          if (localOnly.length) {
            console.log(`[SB] Pull: Preserving ${localOnly.length} local-only orders.`);
          }

          const mergedOrders = [...updatedRemote, ...localOnly];

          // Sort merged result by date DESC
          mergedOrders.sort((a, b) => {
            const dateA = a.date || a.created_at || '';
            const dateB = b.date || b.created_at || '';
            return dateB.localeCompare(dateA);
          });

          localStorage.setItem(localKey, JSON.stringify(mergedOrders));
        }
        if (wlRes.data) {
          const wlIds = wlRes.data.map(w => w.product_id);
          localStorage.setItem(`ds_wishlist_${uid}`, JSON.stringify(wlIds));
          localStorage.setItem(`ds_wishlist_u_${uid}`, JSON.stringify(wlIds));
        }

        if (notifRes.data) {
          const mappedNotifs = (notifRes.data || []).map(n => {
            const label = n.label || n.title || 'Notification';
            const msg = n.msg || n.body || '';
            let color = n.color || '#2563eb';
            let bg = n.bg || 'rgba(37,99,235,0.12)';

            // Reconstruct colors based on statusKey if they're missing from DB
            const sKey = n.statusKey || n.status_key || null;
            if (sKey && typeof NOTIFY !== 'undefined' && NOTIFY._getStatusMeta) {
              const meta = NOTIFY._getStatusMeta(sKey);
              if (meta) { color = meta.color; bg = meta.bg; }
            } else if (n.type === 'seller_reply') {
              color = '#7c3aed'; bg = 'rgba(124,58,237,0.12)';
            } else if (n.type === 'customer_msg') {
              color = '#f59e0b'; bg = 'rgba(245,158,11,0.12)';
            }

            const ts = n.created_at ? new Date(n.created_at).getTime() : Date.now();
            return { ...n, label, msg, color, bg, ts, statusKey: sKey, orderId: n.order_id || n.ref_id || n.orderId };
          });
          localStorage.setItem(`ds_notif_${uid}`, JSON.stringify(mappedNotifs));
          localStorage.setItem(`ds_notifications_${uid}`, JSON.stringify(mappedNotifs));

          if (typeof renderNotifications === 'function') renderNotifications();
          if (typeof updateNotifBadge === 'function') updateNotifBadge();
        }

        if (profileRes && profileRes.data) {
          const prof = profileRes.data;
          if (prof.avatar_url) {
            localStorage.setItem(`ds_avatar_${user.id}`, prof.avatar_url);
            const navAvatar = document.getElementById('navUserAvatar');
            const sideAvatar = document.getElementById('sidebarUserAvatar');
            if (navAvatar) navAvatar.src = prof.avatar_url;
            if (sideAvatar) sideAvatar.src = prof.avatar_url;
          }
          if (prof.addresses && Array.isArray(prof.addresses) && prof.addresses.length > 0) {
            localStorage.setItem(`ds_user_addresses_${user.id}`, JSON.stringify(prof.addresses));
          } else if (prof.address) {
            // Backward compatibility
            const localAddrs = JSON.parse(localStorage.getItem(`ds_user_addresses_${user.id}`) || '[]');
            if (localAddrs.length === 0) {
              const parts = prof.address.split(',').map(s => s.trim());
              const newAddr = {
                id: 'addr_' + Date.now(),
                address: parts[0] || '', city: parts[1] || '', zip: parts[2] || '', additionalInfo: parts.slice(3).join(', ') || '',
                isDefault: true
              };
              localStorage.setItem(`ds_user_addresses_${user.id}`, JSON.stringify([newAddr]));
            }
          }
        }
      }

      // --- Process Global Reviews ---
      await syncReviews();

      console.log('[SB] Pull complete ✓');
      if (typeof renderDeals === 'function') {
        try { renderDeals(); } catch (e) { }
      }
      window.dispatchEvent(new CustomEvent('ds_data_synced'));
    } catch (err) {
      console.error('[SB] Pull critical error:', err);
    }
  }

  // Push Helpers (LocalStorage -> Supabase)

  async function pushProduct(product) {
    const payload = {
      id: product.id,
      name: product.name,
      category: product.cat,
      price_php: Math.round(product.price * 57),
      specs: product.specs || '',
      description: product.description || '',
      image_url: product.imageUrl || '',
      bench_score: product.benchScore || 0,
      stock_status: product.stockStatus || 'normal',
      stock_qty: product.stockQty !== undefined ? product.stockQty : 50,
      socket: product.socket || null,
      mem_type: product.memType || null,
      tdp: product.tdp || 0,
      power: product.power || 0,
      wattage: product.wattage || 0,
      length_mm: product.length_mm || 0,
      max_gpu_length: product.max_gpu_length || 0,
      form_factor: product.form_factor || null,
      supported_form_factors: product.supported_form_factors || null,
      variants: product.variants ? (typeof product.variants === 'string' ? product.variants : JSON.stringify(product.variants)) : '[]',
      laptop_type: product.laptopType || product.laptop_type || product.use || null,
      use: product.use || product.laptopType || null,
      hidden: !!product.hidden,
      sale_config: product.saleConfig ? (typeof product.saleConfig === 'string' ? product.saleConfig : JSON.stringify(product.saleConfig)) : null,
      added_at: product.added_at || new Date().toISOString(),
      arrived_at: product.arrived_at || null,
    };

    console.log('[SB] pushProduct — Syncing payload:', payload);

    let { error } = await window.SBClient.from('products').upsert(payload);
    if (error && (error.code === 'PGRST204' || (error.message && error.message.includes('laptop_type')))) {
      console.warn('[SB] Schema cache missing laptop_type/use column, retrying upsert without them...');
      const cleanPayload = { ...payload };
      delete cleanPayload.laptop_type;
      delete cleanPayload.use;
      const retry = await window.SBClient.from('products').upsert(cleanPayload);
      error = retry.error;
    }
    if (error) {
      console.error('[SB] pushProduct FAILED:', error);
      // if (typeof showToast === 'function') showToast('Cloud sync failed. Check console for details.', 'error');
    } else {
      console.log('[SB] pushProduct SUCCESS ✓');
    }
  }

  async function deleteProduct(id) {
    const { error } = await window.SBClient.from('products').delete().eq('id', id);
    if (error) {
      console.error('[SB] deleteProduct error:', error);
      return;
    }

    // Cleanup Cascade: Remove deleted product from all local scopes
    const sess = JSON.parse(localStorage.getItem('ds_auth_session') || 'null');
    const prefix = sess ? `u_${sess.id}_` : 'guest_';

    // 1. Cleanup Cart
    const cartKey = `ds_${prefix}cart`;
    let cart = JSON.parse(localStorage.getItem(cartKey) || '[]');
    const newCart = cart.filter(item => item.productId !== id);
    if (newCart.length !== cart.length) localStorage.setItem(cartKey, JSON.stringify(newCart));

    // 2. Cleanup Build
    const buildKey = `ds_${prefix}build`;
    let build = JSON.parse(localStorage.getItem(buildKey) || '{}');
    let changed = false;
    for (const slot in build) {
      if (build[slot] === id) { delete build[slot]; changed = true; }
    }
    if (changed) {
      localStorage.setItem(buildKey, JSON.stringify(build));
      if (typeof renderBuilder === 'function') renderBuilder();
    }

    // 3. Clear from catalog immediately
    let customs = JSON.parse(localStorage.getItem('ds_custom_products') || '[]');
    localStorage.setItem('ds_custom_products', JSON.stringify(customs.filter(p => p.id !== id)));
  }

  async function updateProduct(id, updates, options = {}) {
    // If updates contains sale_config as an object, stringify it
    if (updates && updates.sale_config && typeof updates.sale_config === 'object') {
      updates.sale_config = JSON.stringify(updates.sale_config);
    }
    console.log('[SB] updateProduct — Syncing updates for ID', id, ':', updates);

    // If this is an inventory-only push, mark the tab as "pushing inventory"
    // so the global realtime listener knows NOT to pull and overwrite ds_inv.
    const isInvPush = !!(updates.stock_qty !== undefined || updates.stock_status !== undefined)
      && Object.keys(updates).every(k => ['stock_qty', 'stock_status'].includes(k));
    if (isInvPush) {
      window._dsInvPushInFlight = (window._dsInvPushInFlight || 0) + 1;
    }

    let { error } = await window.SBClient.from('products').update(updates).eq('id', id);

    if (error && (error.code === 'PGRST204' || (error.message && error.message.includes('laptop_type')))) {
      console.warn('[SB] Schema cache missing laptop_type/use column, retrying update without them...');
      const cleanUpdates = { ...updates };
      delete cleanUpdates.laptop_type;
      delete cleanUpdates.use;
      const retry = await window.SBClient.from('products').update(cleanUpdates).eq('id', id);
      error = retry.error;
    }

    if (isInvPush) {
      // Release the lock after a short grace period (lets the realtime echo pass)
      setTimeout(() => {
        window._dsInvPushInFlight = Math.max(0, (window._dsInvPushInFlight || 1) - 1);
      }, 3000);
    }

    if (error) {
      console.error('[SB] updateProduct FAILED:', error);
      // if (typeof showToast === 'function') showToast('Cloud update failed. Check console.', 'error');
    } else {
      console.log('[SB] updateProduct SUCCESS ✓');
      // Only broadcast for non-inventory updates (price, name, etc.) to avoid
      // triggering SB.pull() on every peer which would race against local deductions.
      if (!options.silent && !isInvPush) {
        broadcastRefresh();
      }
    }
  }

  function broadcastRefresh() {
    // Reuse the already-subscribed global channel — don't create a new one
    if (!window._dsGlobalChannel) {
      console.warn('[SB] broadcastRefresh: global channel not ready yet.');
      return Promise.resolve();
    }
    return window._dsGlobalChannel.send({
      type: 'broadcast',
      event: 'data-refresh',
      payload: { timestamp: new Date().toISOString() }
    }).then(() => {
      console.log('[SB] Broadcast: Data refresh signal sent.');
    }).catch(e => console.warn('[SB] Broadcast failed:', e));
  }

  async function pushCart(cartArray) {
    const { data: { user } } = await window.SBClient.auth.getUser();
    if (!user) return;
    await window.SBClient.from('cart_items').delete().eq('user_id', user.id);
    if (cartArray.length) {
      await window.SBClient.from('cart_items').insert(
        cartArray.map(i => ({ user_id: user.id, product_id: i.productId, qty: i.qty }))
      );
    }
  }

  async function pushBuild(buildObj) {
    const { data: { user } } = await window.SBClient.auth.getUser();
    if (!user) return;
    await window.SBClient.from('builds').upsert(
      { user_id: user.id, slots: buildObj },
      { onConflict: 'user_id' }
    );
  }

  async function pushOrder(order) {
    const { data: { user } } = await window.SBClient.auth.getUser();
    const custName = typeof order.customer === 'string' ? order.customer : (order.customer?.name || '');
    const custEmail = order.email || order.customer?.email || '';
    const custPhone = order.phone || order.customer_phone || '';
    const deliveryAddr = order.address || order.delivery_address || '';

    // Store original items to update after insert, bypassing checkout-time stock trigger
    const realItems = order.items || [];
    const promoCode = (order.promo_code || order.promoCode || '').trim().toUpperCase();
    let orderNotes = order.additionalInfo || order.notes || '';
    if (promoCode && !orderNotes.toUpperCase().includes('[PROMO:')) {
      orderNotes = orderNotes ? `${orderNotes} [PROMO:${promoCode}]` : `[PROMO:${promoCode}]`;
    }

    const isWalkIn = (order.channel === 'pos') ||
      String(order.id || '').toUpperCase().startsWith('POS-') ||
      (order.type && String(order.type).toLowerCase().includes('pos')) ||
      (custName && custName.toLowerCase().includes('walk-in')) ||
      (deliveryAddr && deliveryAddr.toLowerCase().includes('walk-in'));
    const rawPm = order.paymentMethod || order.payment || order.payment_method || (isWalkIn ? 'Cash' : 'cod');
    const safePm = (isWalkIn && (String(rawPm).toLowerCase() === 'cod' || String(rawPm).toLowerCase().includes('cash on delivery'))) ? 'Cash' : rawPm;
    const safePaySt = order.payment_status || order.paymentStatus || (isWalkIn ? 'paid' : 'pending');

    const { error } = await window.SBClient.from('orders').insert({
      id: order.id,
      user_id: user ? user.id : null,
      items: [], // empty items array to bypass the automatic stock deduction trigger
      total: order.total,
      status: order.status || (isWalkIn ? 'completed' : 'processing'),
      customer_name: custName,
      customer_email: custEmail,
      customer_phone: custPhone,
      payment_method: safePm,
      payment_status: safePaySt,
      delivery_method: isWalkIn ? 'Walk-in Pickup' : (order.delivery_method || 'standard'),
      delivery_address: deliveryAddr,
      tracking_number: order.tracking_number || '',
      notes: orderNotes,
      shipped_at: order.shippedAt || null,
      delivered_at: order.deliveredAt || null,
      received_at: order.receivedAt || null,
      cancelled_at: order.cancelledAt || null,
    });
    if (error) { console.error('[SB] pushOrder error:', error); return; }

    // Immediately update with the real items array (tagged with promoCode if present)
    const itemsToSave = (promoCode && Array.isArray(realItems))
      ? realItems.map(it => (typeof it === 'object' && it ? { ...it, promoCode } : it))
      : realItems;

    const { error: updateError } = await window.SBClient.from('orders').update({
      items: itemsToSave
    }).eq('id', order.id);
    if (updateError) { console.error('[SB] pushOrder items update error:', updateError); }

    // ── Increment Sold Count for each item ──
    if (realItems && Array.isArray(realItems)) {
      for (const item of realItems) {
        const pid = item.productId || item.id;
        const buyQty = item.qty || 1;
        if (pid) {
          // We use a simple update here. For atomic reliability in multi-user environments,
          // an RPC like 'increment_sold_qty' is recommended.
          const { data: pData } = await window.SBClient.from('products').select('sold_qty').eq('id', pid).single();
          const currentSold = (pData?.sold_qty || 0);
          await window.SBClient.from('products').update({ sold_qty: currentSold + buyQty }).eq('id', pid);
        }
      }
    }

    // Also insert a row in payments table
    await pushPayment(order.id, order.payment || order.payment_method || 'cod', order.total, order.payment_status || 'pending', '', '', user ? user.id : null);

    // Wait for DB to settle, then notify all open admin/owner tabs
    await new Promise(r => setTimeout(r, 500));
    await broadcastRefresh();
  }

  async function pushPayment(orderId, method, amount, status = 'pending', referenceNo = '', proofUrl = '', userId = null) {
    if (!window.SBClient) return;

    let resolvedUid = userId;
    if (!resolvedUid || resolvedUid === 'guest' || !isUUID(resolvedUid)) {
      try {
        const { data: { user } } = await window.SBClient.auth.getUser();
        resolvedUid = (user && isUUID(user.id)) ? user.id : null;
      } catch (_) {
        resolvedUid = null;
      }
    }

    let parsedAmount = typeof amount === 'string' ? parseFloat(amount.replace(/,/g, '')) : amount;
    if (isNaN(parsedAmount)) parsedAmount = 0;

    const { error } = await window.SBClient.from('payments').insert({
      order_id: orderId,
      user_id: resolvedUid || null,
      method: method || 'cod',
      status: status || 'pending',
      amount: parsedAmount,
      reference_no: referenceNo || null,
      proof_url: proofUrl || null,
    });
    if (error) console.error('[SB] pushPayment error:', error);
  }

  async function pushDeliveryEvent(orderId, status, location = '', notes = '') {
    if (!window.SBClient) return;
    try {
      const { error } = await window.SBClient.from('delivery_tracking').insert({
        order_id: orderId,
        status,
        location,
        notes,
      });
      if (error) {
        console.error('[SB] pushDeliveryEvent failure:', error.message, error.code);
      } else {
        console.log(`[SB] Tracking event pushed: ${status}`);
      }
    } catch (e) {
      console.warn('[SB] pushDeliveryEvent caught error:', e);
    }
  }

  async function pushInventoryLog(productId, changeQty, reason = 'manual', notes = '') {
    if (!window.SBClient) return;
    try {
      const { data: { user } } = await window.SBClient.auth.getUser();
      const { error } = await window.SBClient.from('inventory_log').insert({
        product_id: productId,
        change_qty: changeQty,
        reason: reason,
        notes: notes,
        performed_by: user ? user.id : null,
      });
      if (error) console.error('[SB] pushInventoryLog error:', error);
    } catch (e) { console.error('[SB] pushInventoryLog exception:', e); }
  }

  async function refreshDailySales(dateStr) {
    if (!window.SBClient) return;
    try {
      const { error } = await window.SBClient.rpc('refresh_daily_sales', {
        p_date: dateStr || new Date().toISOString().slice(0, 10)
      });
      if (error) console.error('[SB] refreshDailySales error:', error);
      else console.log('[SB] Daily sales snapshot refreshed ✓');
    } catch (e) { console.error('[SB] refreshDailySales exception:', e); }
  }

  async function pullDailySalesReport(days = 30) {
    if (!window.SBClient) return [];
    try {
      const since = new Date();
      since.setDate(since.getDate() - days);
      const { data, error } = await window.SBClient
        .from('report_daily_sales')
        .select('*')
        .gte('report_date', since.toISOString().slice(0, 10))
        .order('report_date', { ascending: false });
      if (error) { console.error('[SB] pullDailySalesReport error:', error); return []; }
      return data || [];
    } catch (e) { console.error('[SB] pullDailySalesReport exception:', e); return []; }
  }

  async function pullPayments(orderId) {
    if (!window.SBClient) return [];
    try {
      const { data, error } = await window.SBClient
        .from('payments').select('*').eq('order_id', orderId).order('created_at', { ascending: false });
      if (error) { console.error('[SB] pullPayments error:', error); return []; }
      return data || [];
    } catch (e) { return []; }
  }

  async function pullDeliveryTracking(orderId) {
    if (!window.SBClient) return [];
    try {
      const { data, error } = await window.SBClient
        .from('delivery_tracking')
        .select('*')
        .eq('order_id', orderId)
        .order('recorded_at', { ascending: true }); // Aligned with your SQL schema
      if (error) { console.warn('[SB] pullDeliveryTracking warning:', error.message); return []; }
      return data || [];
    } catch (e) {
      console.warn('[SB] pullDeliveryTracking caught error:', e);
      return [];
    }
  }

  async function updatePaymentStatus(orderId, status, referenceNo = '', proofUrl = '') {
    if (!window.SBClient) return;
    const updates = { status };
    if (referenceNo) updates.reference_no = referenceNo;
    if (proofUrl) updates.proof_url = proofUrl;
    if (status === 'paid') updates.paid_at = new Date().toISOString();
    const { error } = await window.SBClient.from('payments').update(updates).eq('order_id', orderId);
    if (error) console.error('[SB] updatePaymentStatus error:', error);
    // Mirror onto orders table
    await window.SBClient.from('orders').update({ payment_status: status }).eq('id', orderId);
  }

  async function updateOrderStatus(orderId, status, extra = {}) {
    const mappedUpdates = { status };
    if (extra.shippedAt) mappedUpdates.shipped_at = extra.shippedAt;
    if (extra.deliveredAt) mappedUpdates.delivered_at = extra.deliveredAt;
    if (extra.receivedAt) mappedUpdates.received_at = extra.receivedAt;
    if (extra.cancelledAt) mappedUpdates.cancelled_at = extra.cancelledAt;
    if (extra.trackingNumber) mappedUpdates.tracking_number = extra.trackingNumber;

    let pm = (extra.paymentMethod || '').toLowerCase();
    let currentPayStatus = extra.payment_status || '';

    if ((!pm || !currentPayStatus) && window.SBClient) {
      try {
        const { data: orderData } = await window.SBClient.from('orders').select('payment_method, payment_status').eq('id', orderId).single();
        if (orderData) {
          if (!pm && orderData.payment_method) {
            pm = orderData.payment_method.toLowerCase();
          }
          if (!currentPayStatus && orderData.payment_status) {
            currentPayStatus = orderData.payment_status;
          }
        }
      } catch (e) {
        console.warn('[SB] Failed to fetch payment info for fallback:', e);
      }
    }

    const isEWallet = ['gcash', 'paymaya', 'maya'].includes(pm) || pm.includes('gcash') || pm.includes('maya');
    const isCOD = pm === 'cod' || pm.includes('cod') || pm.includes('cash on delivery');
    const isPickup = ['pickup', 'pay_on_pickup', 'pay-on-pickup'].includes(pm) || pm.includes('pickup');

    if (isEWallet) {
      // E-wallets: Paid at confirmed or shipped (upfront)
      if (['confirmed', 'shipped', 'delivered', 'received'].includes(status)) {
        mappedUpdates.payment_status = 'paid';
      }
    } else if (isCOD || isPickup) {
      // COD & Pickup: Only mark paid when physically received / delivered
      if (status === 'received' || status === 'delivered') {
        mappedUpdates.payment_status = 'paid';
      }
    } else {
      // Fallback for missing/unknown method: default to confirmed/shipped
      if (['shipped', 'confirmed', 'delivered', 'received'].includes(status)) {
        mappedUpdates.payment_status = 'paid';
      }
    }

    if (status === 'cancelled') {
      if (isPickup || isCOD) {
        mappedUpdates.payment_status = 'cancelled';
      } else if (isEWallet || currentPayStatus === 'paid' || extra.payment_status === 'paid') {
        mappedUpdates.payment_status = 'refunded';
      } else {
        mappedUpdates.payment_status = 'cancelled';
      }
      mappedUpdates.cancelled_at = extra.cancelledAt || new Date().toISOString();
    }

    const { error } = await window.SBClient.from('orders').update(mappedUpdates).eq('id', orderId);
    if (error) {
      console.error(`[SB] updateOrderStatus error for ${orderId}:`, error);
      throw error;
    }
    console.log(`[SB] updateOrderStatus success for ${orderId}: ${status}`);

    // Broadcast instant order update to all connected tabs/devices via global broadcast channel
    if (window._dsGlobalChannel) {
      try {
        window._dsGlobalChannel.send({
          type: 'broadcast',
          event: 'order-status-updated',
          payload: {
            id: orderId,
            orderId: orderId,
            status: status,
            ...mappedUpdates,
            shippedAt: mappedUpdates.shipped_at || extra.shippedAt || null,
            deliveredAt: mappedUpdates.delivered_at || extra.deliveredAt || null,
            receivedAt: mappedUpdates.received_at || extra.receivedAt || null,
            cancelledAt: mappedUpdates.cancelled_at || extra.cancelledAt || null,
            readyAt: extra.readyAt || null,
            verifiedAt: extra.verifiedAt || null,
            tracking_number: mappedUpdates.tracking_number || extra.trackingNumber || '',
            payment_status: mappedUpdates.payment_status || extra.paymentStatus || 'pending'
          }
        });
        console.log(`[SB] Broadcast: order-status-updated sent for ${orderId}: ${status}`);
      } catch (bcErr) {
        console.warn('[SB] Broadcast order update failed:', bcErr);
      }
    }

    // Small delay so DB write is fully committed before clients pull fresh data
    await new Promise(r => setTimeout(r, 400));
    await broadcastRefresh();

    // Log delivery tracking event for shipment milestones
    const deliveryEvents = {
      processing: 'processing',
      confirmed: 'confirmed',
      shipped: 'in_transit',
      delivered: 'delivered',
      received: 'delivered',
      cancelled: 'cancelled',
    };
    const deliveryStatus = deliveryEvents[status];
    if (status === 'received') {
      await deleteDeliveryTracking(orderId);
    } else if (deliveryStatus) {
      await pushDeliveryEvent(orderId, deliveryStatus, extra.location || '', `Order status changed to ${status}`);
    }

    // Mirror payment status update
    if (mappedUpdates.payment_status) {
      await window.SBClient.from('payments').update({ status: mappedUpdates.payment_status }).eq('order_id', orderId);
    }
  }

  async function updateOrderRating(orderId, rating, feedback) {
    await window.SBClient.from('orders').update({ rating, feedback }).eq('id', orderId);
  }

  async function pushReview(review) {
    if (!window.SBClient) return;
    const { error } = await window.SBClient.from('reviews').upsert({
      id: review.id.startsWith('r_') ? undefined : review.id, // Generate UUID on DB if it's a local 'r_' prefixed ID
      product_id: review.productId,
      order_id: review.orderId || null,
      user_id: review.userId,
      user_name: review.name,
      rating: parseInt(review.rating),
      text: review.text,
      created_at: review.ts ? new Date(review.ts).toISOString() : new Date().toISOString()
    });
    if (error) console.error('[SB] pushReview error:', error);
  }

  async function deleteOrder(orderId) {
    await window.SBClient.from('orders').delete().eq('id', orderId);
  }

  async function pushWishlist(wishlistIds) {
    const { data: { user } } = await window.SBClient.auth.getUser();
    if (!user) return;
    await window.SBClient.from('wishlist').delete().eq('user_id', user.id);
    if (wishlistIds.length) {
      await window.SBClient.from('wishlist').insert(
        wishlistIds.map(pid => ({ user_id: user.id, product_id: pid }))
      );
    }
  }

  async function pushAuditEntry(entry) {
    if (!window.SBClient) return;
    try {
      const { data: { user } } = await window.SBClient.auth.getUser();
      await window.SBClient.from('audit_log').insert({
        user_id: user ? user.id : null,
        type: entry.type || 'unknown',
        data: entry,
        created_at: entry.ts || new Date().toISOString()
      });
    } catch (e) {
      console.error('[SB] pushAuditEntry sync failed:', e);
    }
  }

  // Universal Global Audit Logger
  window.pushAudit = function (entry) {
    if (!entry || typeof entry !== 'object') return;
    try {
      const AUDIT_KEY = 'ds_audit_log';
      let log = [];
      try { log = JSON.parse(localStorage.getItem(AUDIT_KEY) || '[]'); } catch (e) { log = []; }
      if (!Array.isArray(log)) log = [];

      let session = null;
      try { session = JSON.parse(localStorage.getItem('ds_auth_session') || 'null'); } catch (e) { }

      const actorName = entry.actor || session?.name || session?.email || (session ? 'User' : 'System');
      const actorRole = entry.actorRole || session?.role || (session ? 'customer' : 'system');
      const actorEmail = entry.actorEmail || session?.email || '';

      let severity = entry.severity;
      if (!severity) {
        const t = (entry.type || '').toLowerCase();
        if (t.startsWith('security_') || t.includes('unauthorized') || t.includes('failed')) {
          severity = 'security';
        } else if (t.includes('delete') || t.includes('reject') || t.includes('cancel')) {
          severity = 'critical';
        } else if (t.includes('adjust') || t.includes('status') || t.includes('warn') || t.includes('admin_created')) {
          severity = 'warn';
        } else {
          severity = 'info';
        }
      }

      const fullEntry = {
        id: entry.id || ('audit_' + Date.now() + '_' + Math.floor(Math.random() * 1000)),
        ts: entry.ts || new Date().toISOString(),
        type: entry.type || 'system_event',
        severity: severity,
        actor: actorName,
        actorRole: actorRole,
        actorEmail: actorEmail,
        target: entry.target || entry.productName || entry.productId || entry.orderId || entry.targetEmail || '—',
        details: entry.details || entry.notes || entry.reason || '',
        ...entry
      };

      log.unshift(fullEntry);
      localStorage.setItem(AUDIT_KEY, JSON.stringify(log.slice(0, 500)));

      // Sync to Supabase
      if (typeof pushAuditEntry === 'function') {
        pushAuditEntry(fullEntry).catch(e => console.warn('[SB] pushAudit sync failed:', e));
      }

      // Live-update UI if open
      if (typeof renderAudit === 'function') {
        try { renderAudit(); } catch (e) { }
      }
      if (typeof renderOwnerAudit === 'function') {
        try { renderOwnerAudit(); } catch (e) { }
      }

      window.dispatchEvent(new CustomEvent('ds:audit:new', { detail: fullEntry }));
      return fullEntry;
    } catch (err) {
      console.error('[Audit] Failed to record audit log:', err);
    }
  };

  async function pushPackage(pkg) {
    const { error } = await window.SBClient.from('packages').upsert({
      id: pkg.id,
      name: pkg.name,
      category: pkg.category || pkg.cat || 'Gaming',
      tagline: pkg.tagline || '',
      featured: !!pkg.featured,
      slots: pkg.slots || {},
    });
    if (error) {
      console.error('[SB] pushPackage error:', error);
      showToast('Database Sync Error: ' + error.message, 'error');
    }
  }

  async function deletePackage(id) {
    await window.SBClient.from('packages').delete().eq('id', id);
  }

  async function pushPromoCode(promo) {
    if (!window.SBClient || !promo || !promo.code) return;
    try {
      const cleanCode = String(promo.code).trim().toUpperCase();
      const rawLimit = promo.usageLimit != null ? promo.usageLimit : (promo.usage_limit != null ? promo.usage_limit : null);
      const numLimit = (rawLimit != null && rawLimit !== '' && Number(rawLimit) > 0) ? Number(rawLimit) : null;
      const baseType = promo.type || 'percent';
      let startDate = promo.startDate || promo.start_date || null;
      let endDate = promo.endDate || promo.end_date || null;
      if (startDate) {
        const sd = new Date(startDate);
        if (!isNaN(sd.getTime())) startDate = sd.toISOString();
      }
      if (endDate) {
        const ed = new Date(endDate);
        if (!isNaN(ed.getTime())) endDate = ed.toISOString();
      }

      const meta = {
        baseType: baseType,
        usageLimit: numLimit,
        startDate: startDate,
        endDate: endDate
      };
      const encodedType = (numLimit != null || startDate || endDate)
        ? 'json:' + JSON.stringify(meta)
        : baseType;

      const fullPayload = {
        code: cleanCode,
        type: baseType,
        value: promo.value,
        start_date: startDate,
        end_date: endDate,
        usage_limit: numLimit,
        times_used: Number(promo.timesUsed || promo.times_used || 0),
        used_by: Array.isArray(promo.usedBy) ? promo.usedBy : []
      };
      console.log('[SB] pushPromoCode — Upserting:', fullPayload);
      const { error } = await window.SBClient.from('promo_codes').upsert(fullPayload, { onConflict: 'code' });
      if (error) {
        console.warn('[SB] pushPromoCode fullPayload failed, retrying basicPayload:', error.message);
        const basicPayload = {
          code: cleanCode,
          type: encodedType,
          value: promo.value
        };
        const { error: errBasic } = await window.SBClient.from('promo_codes').upsert(basicPayload, { onConflict: 'code' });
        if (errBasic) {
          console.error('[SB] pushPromoCode fallback error:', errBasic);
        } else {
          console.log('[SB] pushPromoCode fallback succeeded ✓');
        }
      } else {
        console.log('[SB] pushPromoCode succeeded ✓');
      }
    } catch (err) {
      console.error('[SB] pushPromoCode exception:', err);
    }
  }

  async function deletePromoCode(code) {
    if (!window.SBClient) return;
    await window.SBClient.from('promo_codes').delete().eq('code', code);
  }


  function isUUID(str) {
    return typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
  }

  async function resolveUserUUID(userId) {
    if (!userId || userId === 'guest') return null;
    if (isUUID(userId)) return userId;

    if (window.SBClient) {
      try {
        const { data } = await window.SBClient.auth.getSession();
        const authUid = data?.session?.user?.id;
        if (authUid && isUUID(authUid)) return authUid;
      } catch (e) { }

      if (userId === 'admin' || userId === 'owner') {
        try {
          const { data } = await window.SBClient
            .from('profiles')
            .select('id')
            .eq('role', userId)
            .limit(1);
          const row = Array.isArray(data) ? data[0] : data;
          if (row?.id && isUUID(row.id)) return row.id;
        } catch (e) { }
      }
    }

    try {
      const session = JSON.parse(localStorage.getItem('ds_auth_session') || '{}');
      if (session?.id && isUUID(session.id)) return session.id;
    } catch (e) { }

    return null;
  }

  async function pushNotification(userId, notif) {
    if (!window.SBClient || !userId || !notif) return;
    const targetUuid = await resolveUserUUID(userId);
    if (!targetUuid) return;

    const { error } = await window.SBClient.from('notifications').insert({
      id: isUUID(notif.id) ? notif.id : undefined,
      user_id: targetUuid,
      type: notif.type,
      ref_id: notif.orderId || null,
      title: notif.label,
      body: notif.msg,
      read: !!notif.read,
      created_at: notif.ts ? new Date(notif.ts).toISOString() : new Date().toISOString()
    });
    if (error) console.error('[SB] pushNotification error:', error);
  }

  async function markAllNotificationsAsRead(userId) {
    if (!window.SBClient || !userId) return;
    const targetUuid = await resolveUserUUID(userId);
    if (!targetUuid) return;

    const { error } = await window.SBClient
      .from('notifications')
      .update({ read: true })
      .eq('user_id', targetUuid);
    if (error) console.error('[SB] markAllNotificationsAsRead error:', error);
  }

  async function markNotificationAsRead(notifId) {
    if (!window.SBClient || !notifId) return;
    if (!isUUID(notifId)) return;
    const { error } = await window.SBClient
      .from('notifications')
      .update({ read: true })
      .eq('id', notifId);
    if (error) console.error('[SB] markNotificationAsRead error:', error);
  }

  async function pushMessage(orderId, sender, body) {
    if (!window.SBClient || !orderId) return;
    try {
      const { data, error } = await window.SBClient.from('messages').insert({
        order_id: orderId,
        sender,
        body
      }).select().maybeSingle();

      if (error) {
        console.error('[SB] pushMessage error:', error);
      }

      const msgPayload = data || {
        order_id: orderId,
        orderId: orderId,
        sender,
        body,
        created_at: new Date().toISOString()
      };

      // Broadcast message instantly to all connected tabs/devices
      if (window._dsGlobalChannel) {
        window._dsGlobalChannel.send({
          type: 'broadcast',
          event: 'chat-message',
          payload: msgPayload
        }).catch(e => console.warn('[SB] Broadcast chat-message failed:', e));
        console.log('[SB] Broadcast: chat-message sent for order:', orderId);
      }
    } catch (e) {
      console.warn('[SB] pushMessage caught error:', e);
    }
  }

  async function getMessages(orderId) {
    if (!window.SBClient || !orderId) return [];
    try {
      const { data, error } = await window.SBClient.from('messages').select('*')
        .eq('order_id', orderId).order('created_at', { ascending: true });

      if (error) {
        console.error('[SB] getMessages error:', error);
        return [];
      }
      return data || [];
    } catch (e) {
      console.warn('[SB] getMessages caught error:', e);
      return [];
    }
  }

  async function deleteUserNotifications(userId) {
    if (!window.SBClient || !userId) return;
    const targetUuid = await resolveUserUUID(userId);
    if (!targetUuid) return; // Safely skip invalid non-UUID strings to prevent 22P02 error

    const { error } = await window.SBClient.from('notifications')
      .delete().eq('user_id', targetUuid);
    if (error) console.error('[SB] deleteUserNotifications error:', error);
  }

  async function getCustomerCount() {
    if (!window.SBClient) return 0;
    try {
      const { count, error } = await window.SBClient
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'customer');
      if (error) { console.error('[SB] getCustomerCount error:', error); return 0; }
      return count || 0;
    } catch (e) {
      return 0;
    }
  }

  async function syncReviews(onComplete) {
    if (!window.SBClient) return;
    try {
      const { data, error } = await window.SBClient.from('reviews').select('*');
      if (error) { console.error('[SB] SyncReviews error:', error); return; }

      // Fetch reviewer profiles for avatars
      const userIds = [...new Set((data || []).map(r => r.user_id).filter(Boolean))];
      const avatarMap = {};
      if (userIds.length) {
        try {
          const { data: profs } = await window.SBClient.from('profiles').select('id, avatar_url').in('id', userIds);
          if (profs && profs.length) {
            profs.forEach(p => {
              if (p.avatar_url) {
                avatarMap[p.id] = p.avatar_url;
                localStorage.setItem('ds_avatar_' + p.id, p.avatar_url);
              }
            });
          }
        } catch (_) { }
      }

      const grouped = {};
      (data || []).forEach(r => {
        if (!grouped[r.product_id]) grouped[r.product_id] = [];
        const av = avatarMap[r.user_id] || (r.user_id ? localStorage.getItem('ds_avatar_' + r.user_id) : '') || '';
        grouped[r.product_id].push({
          id: r.id, productId: r.product_id, orderId: r.order_id,
          userId: r.user_id, name: r.user_name, rating: r.rating,
          text: r.text, ts: new Date(r.created_at).getTime(),
          avatar: av
        });
      });
      localStorage.setItem('ds_reviews', JSON.stringify(grouped));
      if (typeof onComplete === 'function') onComplete(data);
    } catch (e) {
      console.warn('[SB] syncReviews caught error:', e);
    }
  }


  async function pullAllOrders() {
    if (!window.SBClient) { console.warn('[SB] pullAllOrders: Client not initialized'); return []; }
    console.log('[SB] Pulling ALL orders for Owner…');
    try {
      const { data, error } = await window.SBClient
        .from('orders').select('*').order('created_at', { ascending: false });
      const mapped = (data || []).map(o => {
        try {
          const isWalkIn = (o.customer_name || o.customer || '').toLowerCase().includes('walk-in') ||
                           String(o.id || '').toUpperCase().startsWith('POS-') ||
                           String(o.notes || '').toLowerCase().includes('pos') ||
                           String(o.delivery_address || '').toLowerCase().includes('walk-in');
          const resolvedPm = (isWalkIn && (!o.payment_method || String(o.payment_method).toLowerCase() === 'cod')) ? 'Cash' : (o.payment_method || o.payment || 'cod');
          const resolvedPaySt = (isWalkIn && (!o.payment_status || String(o.payment_status).toLowerCase() === 'pending')) ? 'paid' : (o.payment_status || 'pending');
          const resolvedOrdSt = (isWalkIn && (!o.status || String(o.status).toLowerCase() === 'pending')) ? 'completed' : (o.status || 'processing');
          return {
            ...o,
            status: resolvedOrdSt,
            customer: o.customer_name || o.customer || '—',
            email: o.customer_email || o.email || '',
            phone: o.customer_phone || '',
            payment: resolvedPm,
            payment_method: resolvedPm,
            paymentMethod: resolvedPm,
            payment_status: resolvedPaySt,
            paymentStatus: resolvedPaySt,
            delivery_method: isWalkIn ? 'Walk-in Pickup' : (o.delivery_method || 'standard'),
            address: o.delivery_address || o.address || '',
            delivery_address: o.delivery_address || '',
            tracking_number: o.tracking_number || '',
            notes: o.notes || '',
            shippedAt: o.shipped_at || null,
            deliveredAt: o.delivered_at || null,
            receivedAt: o.received_at || null,
            cancelledAt: o.cancelled_at || null,
            date: o.created_at || o.date || null,
            userId: o.user_id || null
          };
        } catch (e) {
          return o;
        }
      });
      console.log(`[SB] Pulled ${mapped.length} orders.`);
      return mapped;
    } catch (e) {
      console.warn('[SB] pullAllOrders caught error:', e);
      return [];
    }
  }

  async function deleteDeliveryTracking(orderId) {
    if (!window.SBClient) return;
    console.log(`[SB] Clearing delivery tracking for order ${orderId}...`);
    await window.SBClient.from('delivery_tracking').delete().eq('order_id', orderId);
  }

  function initRealtime(uid, onNotif, onReviews, onOrderUpdate, onMessage) {
    if (!window.SBClient || !uid) return;
    const channelName = `db-changes-${uid}-${Math.random().toString(36).slice(2, 6)}`;
    console.log('[SB] Initializing Realtime channel:', channelName, 'for user:', uid);

    const channel = window.SBClient.channel(channelName)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` },
        payload => {
          console.log('[SB] Realtime: New notification!', payload.new.id);
          window.dispatchEvent(new CustomEvent('ds_notification_received', { detail: payload.new }));
          if (typeof onNotif === 'function') onNotif(payload.new);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reviews' },
        async payload => {
          console.log('[SB] Realtime: Review change!', payload.eventType);
          await syncReviews();
          if (typeof onReviews === 'function') onReviews(payload);
        }
      )
      .on(
        'postgres_changes',
        (() => {
          const sess = JSON.parse(localStorage.getItem('ds_auth_session') || '{}');
          const role = sess?.role || 'customer';
          const cfg = { event: '*', schema: 'public', table: 'orders' };
          if (role !== 'admin' && role !== 'owner') {
            cfg.filter = `user_id=eq.${uid}`;
          }
          return cfg;
        })(),
        payload => {
          console.log('[SB] Realtime: Order update!', payload.new.id, payload.new.status);
          if (typeof onOrderUpdate === 'function') onOrderUpdate(payload.new);
          window.dispatchEvent(new CustomEvent('ds_order_updated', { detail: payload.new }));
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        payload => {
          console.log('[SB] Realtime: New message!', payload.new.id);
          if (typeof onMessage === 'function') onMessage(payload.new);
          window.dispatchEvent(new CustomEvent('ds_message_received', { detail: payload.new }));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cart_items' },
        payload => {
          console.log('[SB] Realtime: Cart updated!');
          window.dispatchEvent(new CustomEvent('ds_cart_updated', { detail: payload }));
        }
      );

    channel.subscribe((status) => {
      console.log('[SB] Realtime channel:', channelName, 'status:', status);
      if (status === 'CHANNEL_ERROR') {
        console.error('[SB] Realtime subscription failed for channel:', channelName);
      }
    });

    return channel;
  }

  async function pushSubscriber(email) {
    if (!window.SBClient) return;
    console.log(`[SB] Adding subscriber: ${email}`);
    const { error } = await window.SBClient.from('subscribers').insert({ email });
    if (error && error.code !== '23505') { // 23505 is unique violation (already subbed)
      console.warn('[SB] pushSubscriber failed:', error.message);
      throw error;
    }
  }

  async function getCustomers() {
    if (!window.SBClient) return [];
    try {
      const { data, error } = await window.SBClient.from('profiles').select('*').order('created_at', { ascending: false });
      if (error) { console.error('[SB] getCustomers error:', error); return []; }

      const customers = (data || []).filter(u => {
        const r = (u.role || '').toLowerCase();
        return r === 'customer' || !r;
      });
      console.log(`[SB] getCustomers: found ${customers.length} customers.`);
      return customers;
    } catch (e) { return []; }
  }

  // Public API
  return {
    pull,
    pushProduct,
    deleteProduct,
    updateProduct,
    pushCart,
    pushBuild,
    pushOrder,
    updateOrderStatus,
    updateOrderRating,
    pushReview,
    deleteOrder,
    pushWishlist,
    pushAuditEntry,
    pushPackage,
    deletePackage,
    pushPromoCode,
    deletePromoCode,
    pushNotification,
    pushMessage,
    getMessages,
    pushPayment,
    pushDeliveryEvent,
    pushInventoryLog,
    refreshDailySales,
    pullDailySalesReport,
    pullPayments,
    pullDeliveryTracking,
    updatePaymentStatus,
    getCustomerCount,
    getCustomers,
    pullAllOrders,
    deleteDeliveryTracking,
    deleteUserNotifications,
    deleteNotification: async (id) => {
      if (window.SBClient) await window.SBClient.from('notifications').delete().eq('id', id);
    },
    broadcastRefresh,
    markAllNotificationsAsRead,
    markNotificationAsRead,
    initRealtime,
    syncReviews,
    pushSubscriber
  };
})();

// Auto-initialize Global Realtime Sync (The "Not Static" Engine)
if (window.SBClient) {
  // Delay slightly to ensure browser is ready for channel subscription
  setTimeout(() => {
    console.log('[SB] Initializing Global Realtime Listener…');
    const globalChannel = window.SBClient.channel('global-updates');
    window._dsGlobalChannel = globalChannel; // Store for broadcastRefresh reuse

    globalChannel
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, async (payload) => {
        console.log('[SB] Realtime: Product change detected!', payload.eventType);
        // Skip pull if THIS tab is mid-inventory-push — the local ds_inv is already
        // correct and pulling now would race against an in-flight _pushQty write.
        if (window._dsInvPushInFlight > 0) {
          console.log('[SB] Realtime: Skipping pull — inventory push in flight on this tab.');
          return;
        }
        await SB.pull();
        if (typeof renderDeals === 'function') {
          try { renderDeals(); } catch (e) { }
        }
        window.dispatchEvent(new CustomEvent('ds_data_synced'));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cart_items' }, async (payload) => {
        console.log('[SB] Realtime: Cart change detected!', payload.eventType);
        window.dispatchEvent(new CustomEvent('ds_data_synced'));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'packages' }, async (payload) => {
        console.log('[SB] Realtime: Package change detected!', payload.eventType);
        await SB.pull();
        window.dispatchEvent(new CustomEvent('ds_data_synced'));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, async (payload) => {
        console.log('[SB] Realtime: Review change detected!', payload.eventType);
        await SB.syncReviews();
        window.dispatchEvent(new CustomEvent('ds_data_synced'));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, async (payload) => {
        if (payload.eventType === 'INSERT') {
          console.log('[SB] Realtime: New order detected!', payload.new?.id);
          window.dispatchEvent(new CustomEvent('ds_new_order', { detail: payload.new }));
        } else if (payload.eventType === 'UPDATE') {
          console.log('[SB] Realtime: Order update detected!', payload.new?.id, payload.new?.status);
          window.dispatchEvent(new CustomEvent('ds_order_updated', { detail: payload.new }));
        }
      })
      .on('broadcast', { event: 'order-status-updated' }, (payload) => {
        console.log('[SB] Broadcast: Order status updated received!', payload);
        const data = payload?.payload || payload;
        window.dispatchEvent(new CustomEvent('ds_order_updated', { detail: data }));
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        console.log('[SB] Realtime: New message detected!', payload.new?.id);
        window.dispatchEvent(new CustomEvent('ds_message_received', { detail: payload.new }));
        if (typeof handleIncomingRealtimeMessage === 'function') {
          handleIncomingRealtimeMessage(payload.new);
        }
      })
      .on('broadcast', { event: 'chat-message' }, (payload) => {
        console.log('[SB] Broadcast: chat-message received!', payload);
        const data = payload?.payload || payload;
        window.dispatchEvent(new CustomEvent('ds_message_received', { detail: data }));
        if (typeof handleIncomingRealtimeMessage === 'function') {
          handleIncomingRealtimeMessage(data);
        }
      })
      .on('broadcast', { event: 'data-refresh' }, async (payload) => {
        console.log('[SB] Broadcast: Data refresh signal received!', payload);
        await SB.pull();
        window.dispatchEvent(new CustomEvent('ds_data_synced'));
      })
      .subscribe((status) => {
        console.log('[SB] Global Realtime Channel status:', status);
        if (status === 'SUBSCRIBED') console.log('[SB] Realtime: Successfully listening for global changes.');
      });
  }, 1000);
}
;

// Auth Modal & Supabase Logic

const AUTH_SESSION_KEY = 'ds_auth_session';

// Auth Session
let _cachedSession = null;

// Session Helpers
function _getSession() {
  if (_cachedSession) return _cachedSession;
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function _setSession(user) {
  _cachedSession = user;
  try { localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(user)); } catch { }
}
function _clearSession() {
  _cachedSession = null;
  try { localStorage.removeItem(AUTH_SESSION_KEY); } catch { }
}

// Public API
function getCurrentUser() { return _getSession(); }
function isLoggedIn() { return !!_getSession(); }

// Validators
function _validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim()); }

async function _isEmailTaken(email) {
  if (!window.SBClient) return false;
  try {
    const emailLower = email.toLowerCase().trim();

    // 1. Preferred Method: Call an RPC function that bypasses RLS
    // To make this work, the user needs to create the 'check_email_exists' function in Supabase.
    const { data: rpcData, error: rpcError } = await window.SBClient.rpc('check_email_exists', { lookup_email: emailLower });

    if (!rpcError && rpcData !== null) {
      if (rpcData === true) return true;
      return false; // If explicitly false, email is definitely free.
    }

    // 2. Fallback: Check profiles table if RPC doesn't exist
    const { data: prof, error: e1 } = await window.SBClient
      .from('profiles')
      .select('email')
      .eq('email', emailLower)
      .maybeSingle();

    if (prof && prof.email) {
      console.log('[Store] Match found in profiles');
      return true;
    }

    if (e1 && e1.code !== 'PGRST116' && e1.code !== 'PGRST204') {
      console.warn('[Store] Profiles check error or RLS blocked:', e1.message);
    }

    return false;
  } catch (err) {
    console.error('[Store] Unexpected error in duplicate check:', err);
    return false;
  }
}

// UI Helpers
function _setError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.style.display = msg ? 'block' : 'none';
}
function _clearErrors(prefix) {
  ['name', 'email', 'password', 'confirm', 'general']
    .forEach(f => _setError(prefix + '-err-' + f, ''));
}

const ICON_EYE = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0z"/><circle cx="12" cy="12" r="3"/></svg>`;
const ICON_EYE_OFF = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.52 13.52 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>`;

function togglePasswordVis(inputId, btn) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  btn.innerHTML = show ? ICON_EYE : ICON_EYE_OFF;
}
window.togglePasswordVis = togglePasswordVis;

// Modal Controls
function openLoginModal() {
  const modal = document.getElementById('loginModal');
  if (modal) {
    _clearErrors('login');
    modal.classList.add('open');
  } else {
    window.location.href = 'login.html';
  }
}
function closeLoginModal() {
  const modal = document.getElementById('loginModal');
  if (modal) modal.classList.remove('open');
}

function openRegisterModal() {
  const modal = document.getElementById('registerModal');
  if (modal) {
    _clearErrors('reg');
    const regUI = document.getElementById('registerScreen');
    const otpUI = document.getElementById('otpScreen');
    if (regUI) regUI.style.display = 'block';
    if (otpUI) otpUI.style.display = 'none';
    const sBtn = document.getElementById('registerSubmitBtn');
    if (sBtn) { sBtn.textContent = "Create Account"; sBtn.disabled = false; }
    const bar = document.getElementById('strengthBar');
    if (bar) bar.style.display = 'none';
    modal.classList.add('open');
  } else {
    window.location.href = 'register.html';
  }
}
function closeRegisterModal() {
  const modal = document.getElementById('registerModal');
  if (modal) {
    modal.classList.remove('open');
    const regUI = document.getElementById('registerScreen');
    const otpUI = document.getElementById('otpScreen');
    if (regUI) regUI.style.display = 'block';
    if (otpUI) otpUI.style.display = 'none';
    const sBtn = document.getElementById('registerSubmitBtn');
    if (sBtn) { sBtn.textContent = "Create Account"; sBtn.disabled = false; }
    const bar = document.getElementById('strengthBar');
    if (bar) bar.style.display = 'none';
  }
}

function switchToRegister() { closeLoginModal(); openRegisterModal(); }
function switchToLogin() { closeRegisterModal(); openLoginModal(); }

// UI Screen Switching (for login.html integrated screens)
function showAuthScreen(screenId) {
  const screens = document.querySelectorAll('.auth-screen');
  screens.forEach(s => s.classList.remove('active'));
  const target = document.getElementById(screenId);
  if (target) target.classList.add('active');

  // Clear any errors
  _setError('login-err-general', '');
  _setError('forgot-err-email', '');
  _setError('reset-err-otp', '');
  _setError('reset-err-password', '');
  _setError('reset-err-confirm', '');
}
window.showAuthScreen = showAuthScreen;

let currentOtp = null;
let currentRegData = null;

async function handleRegister(e) {
  e.preventDefault();
  _clearErrors('reg');

  const name = (document.getElementById('regName')?.value || '').trim();
  const email = (document.getElementById('regEmail')?.value || '').trim().toLowerCase();
  const password = (document.getElementById('regPassword')?.value || '').trim();
  const confirm = (document.getElementById('regConfirm')?.value || '').trim();

  let valid = true;
  if (!name) { _setError('reg-err-name', 'Name is required.'); valid = false; }

  if (!email) {
    _setError('reg-err-email', 'Email is required.');
    valid = false;
  } else if (!email.includes('@')) {
    _setError('reg-err-email', 'Email must contain "@" symbol.');
    valid = false;
  } else if (!_validEmail(email)) {
    _setError('reg-err-email', 'Enter a valid email address.');
    valid = false;
  } else {
    // If format is valid, check if taken
    const taken = await _isEmailTaken(email);
    if (taken) {
      _setError('reg-err-email', 'This email is already registered.');
      valid = false;
    }
  }

  if (!password) { _setError('reg-err-password', 'Password is required.'); valid = false; }
  else if (password.length < 6) { _setError('reg-err-password', 'Password must be at least 6 characters.'); valid = false; }
  if (!confirm) { _setError('reg-err-confirm', 'Please confirm your password.'); valid = false; }
  else if (password !== confirm) { _setError('reg-err-confirm', 'Passwords do not match.'); valid = false; }
  if (!valid) return;

  currentOtp = Math.floor(10000000 + Math.random() * 90000000).toString();
  currentRegData = { name, email, password };

  const submitBtn = document.getElementById('registerSubmitBtn');
  if (submitBtn) { submitBtn.textContent = "Sending Code..."; submitBtn.disabled = true; }

  try {
    if (typeof emailjs === 'undefined') throw new Error("EmailJS CDN is not loaded.");

    emailjs.init("z96xC0z0PS53uJLqG");

    await emailjs.send("service_cjgc94l", "template_qo3b0dd", {
      to_email: email,
      email: email,
      user_email: email,
      recipient: email,
      to_name: name,
      name: name,
      user_name: name,
      otp_code: currentOtp,
      code: currentOtp,
      otp: currentOtp
    });

    const regUI = document.getElementById('registerScreen');
    const otpUI = document.getElementById('otpScreen');
    if (regUI && otpUI) {
      regUI.style.display = 'none';
      otpUI.style.display = 'block';
      const dEmail = document.getElementById('displayOtpEmail');
      if (dEmail) dEmail.textContent = email;
      const otpInputs = document.querySelectorAll('.reg-otp');
      otpInputs.forEach(inp => { inp.value = ''; inp.classList.remove('otp-filled'); });
      if (otpInputs[0]) otpInputs[0].focus();
    } else {
      const code = prompt("An 8-digit code was sent to " + email + ". Enter it here:");
      if (code) {
        window._mockOtp = code;
        verifyOTP();
      } else {
        if (submitBtn) { submitBtn.textContent = "Create Account"; submitBtn.disabled = false; }
      }
    }
  } catch (err) {
    if (submitBtn) { submitBtn.textContent = "Create Account"; submitBtn.disabled = false; }
    alert("Failed to send OTP via EmailJS. Please ensure your Public Key is correct inside auth-modal.js. Error: " + (err.message || JSON.stringify(err)));
    console.error(err);
  }
}
window.handleRegister = handleRegister;

async function verifyOTP(e) {
  if (e && e.preventDefault) e.preventDefault();
  const inputs = document.querySelectorAll('.reg-otp');
  const token = Array.from(inputs).map(i => i.value).join('');
  _setError('reg-err-otp', '');

  if (token.length < 8) {
    _setError('reg-err-otp', 'Please enter the full 8-digit code.');
    return;
  }

  const code = token || (window._mockOtp || "");

  if (code !== currentOtp) {
    _setError('reg-err-otp', 'Invalid or incorrect code.');
    return;
  }

  if (!currentRegData || !currentRegData.email) {
    _setError('reg-err-otp', 'Registration details missing. Please refresh and try again.');
    return;
  }

  const vBtn = document.getElementById('verifyOtpBtn');
  if (vBtn) { vBtn.textContent = "Verifying..."; vBtn.disabled = true; }

  try {
    if (!window.SBClient) {
      throw new Error("Supabase client is not available. Please refresh.");
    }

    // Generate a highly randomized simulated hash
    const getSimulatedHash = () => {
      const salt = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 11);
      const hash = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 5);
      return `$2a$12$${salt.slice(0, 22)}${hash.slice(0, 31)}`;
    };
    const simulatedHash = getSimulatedHash();

    const { data, error } = await window.SBClient.auth.signUp({
      email: currentRegData.email,
      password: currentRegData.password,
      options: {
        data: {
          name: currentRegData.name,
          email: currentRegData.email,
          role: 'customer',
          password_hash: simulatedHash,
        }
      }
    });

    if (error) {
      if (vBtn) { vBtn.textContent = "Verify & Create Account"; vBtn.disabled = false; }
      _setError('reg-err-otp', error.message || "Registration failed.");
      alert("Registration Error: " + error.message);
      return;
    }

    let user = data?.user;
    if (!user) {
      if (vBtn) { vBtn.textContent = "Verify & Create Account"; vBtn.disabled = false; }
      _setError('reg-err-otp', "Registration failed: Unable to create user.");
      alert("Registration failed: Unable to create user.");
      return;
    }

    // Check if user already exists in auth (identities is empty array when email confirmations enabled)
    if (Array.isArray(user.identities) && user.identities.length === 0) {
      if (vBtn) { vBtn.textContent = "Verify & Create Account"; vBtn.disabled = false; }
      _setError('reg-err-otp', 'This email is already registered. Please sign in instead.');
      alert('This email is already registered. Please sign in instead.');
      return;
    }

    // If Supabase did not return an active session, sign in directly to establish active session
    if (!data.session) {
      try {
        const { data: signInData, error: signInErr } = await window.SBClient.auth.signInWithPassword({
          email: currentRegData.email,
          password: currentRegData.password
        });
        if (!signInErr && signInData?.user) {
          user = signInData.user;
        }
      } catch (signInErr) {
        console.warn("[verifyOTP] Auto sign-in notice:", signInErr);
      }
    }

    // Upsert or update profile record in database to ensure full profile is ready
    try {
      await window.SBClient.from('profiles').upsert({
        id: user.id,
        name: currentRegData.name,
        username: (currentRegData.name || currentRegData.email).split('@')[0],
        email: currentRegData.email,
        role: 'customer',
        password_hash: simulatedHash,
        updated_at: new Date().toISOString()
      });
    } catch (profErr) {
      console.warn("[verifyOTP] Profile upsert notice:", profErr);
    }

    const sessionUser = {
      id: user.id,
      name: currentRegData.name,
      username: (currentRegData.name || currentRegData.email).split('@')[0],
      email: currentRegData.email,
      role: 'customer'
    };

    _setSession(sessionUser);
    localStorage.setItem('user_id', sessionUser.id);
    localStorage.setItem('user_role', sessionUser.role || 'customer');

    if (typeof window.pushAudit === 'function') {
      window.pushAudit({
        type: 'security_account_registered',
        severity: 'info',
        actor: sessionUser.name,
        actorRole: 'customer',
        actorEmail: sessionUser.email,
        target: 'Customer Registration',
        details: `New customer account registered: ${sessionUser.email}`
      });
    }

    if (typeof DB !== 'undefined' && DB.mergeGuestCart) {
      try { DB.mergeGuestCart(); } catch (e) {}
    }

    closeRegisterModal();
    _onAuthChange(sessionUser, 'registered');

    // Check if we are on standalone register/login page or if in modal
    const isModal = !!document.getElementById('registerModal');
    const path = (window.location.pathname || '').toLowerCase();
    const href = (window.location.href || '').toLowerCase();
    const isStandaloneAuthPage = !isModal || path.includes('register') || path.includes('login') || href.includes('register') || href.includes('login');

    if (isStandaloneAuthPage) {
      if (vBtn) vBtn.textContent = "Redirecting...";
      setTimeout(() => {
        window.location.href = 'index.html';
      }, 300);
    } else {
      if (vBtn) { vBtn.textContent = "Verify & Create Account"; vBtn.disabled = false; }
      if (typeof showToast === 'function') showToast('Account created successfully!', 'success');
      if (typeof openCheckout === 'function' && typeof DB !== 'undefined' && DB.getCartCount && DB.getCartCount() > 0) {
        setTimeout(() => { openCheckout(); }, 300);
      }
    }
  } catch (err) {
    if (vBtn) { vBtn.textContent = "Verify & Create Account"; vBtn.disabled = false; }
    _setError('reg-err-otp', err.message || "An unexpected error occurred.");
    alert("An unexpected error occurred during Supabase registration: " + err.message);
    console.error(err);
  }
}
window.verifyOTP = verifyOTP;

function cancelOTP(e) {
  if (e) e.preventDefault();
  const regUI = document.getElementById('registerScreen');
  const otpUI = document.getElementById('otpScreen');
  if (regUI && otpUI) {
    regUI.style.display = 'block';
    otpUI.style.display = 'none';
    const sBtn = document.getElementById('registerSubmitBtn');
    if (sBtn) { sBtn.textContent = "Create Account"; sBtn.disabled = false; }
  }
}
window.cancelOTP = cancelOTP;

// Reset Password Logic
async function handleForgotPassword(e) {
  e.preventDefault();
  const email = (document.getElementById('forgotEmail')?.value || '').trim().toLowerCase();
  _setError('forgot-err-email', '');

  if (!email || !_validEmail(email)) {
    _setError('forgot-err-email', 'Please enter a valid email address.');
    return;
  }

  const btn = document.getElementById('forgotSubmitBtn');
  if (btn) { btn.textContent = 'Sending Code...'; btn.disabled = true; }

  try {
    const { error } = await window.SBClient.auth.resetPasswordForEmail(email);
    if (error) throw error;

    if (typeof window.pushAudit === 'function') {
      window.pushAudit({
        type: 'security_password_reset_request',
        severity: 'info',
        actor: email,
        actorRole: 'guest',
        actorEmail: email,
        target: 'Password Recovery',
        details: `Password reset verification code requested for ${email}`
      });
    }

    showToast('Verification code sent!', 'success');

    // Switch to OTP screen
    const dEmail = document.getElementById('resetOtpDisplayEmail');
    if (dEmail) dEmail.textContent = email;
    showAuthScreen('otpResetScreen');

    // Focus first OTP box
    setTimeout(() => {
      const first = document.querySelector('.reset-otp[data-index="0"]');
      if (first) first.focus();
    }, 100);
  } catch (err) {
    _setError('forgot-err-email', 'Reset failed: ' + (err.message || 'Check your internet connection.'));
  } finally {
    if (btn) { btn.textContent = 'Send Code'; btn.disabled = false; }
  }
}
window.handleForgotPassword = handleForgotPassword;

async function handleVerifyResetOtp() {
  const email = document.getElementById('forgotEmail')?.value.trim().toLowerCase();
  const inputs = document.querySelectorAll('.reset-otp');
  const token = Array.from(inputs).map(i => i.value).join('');
  _setError('reset-err-otp', '');

  if (token.length < 8) {
    _setError('reset-err-otp', 'Please enter the full 8-digit code.');
    return;
  }

  const btn = document.getElementById('verifyResetOtpBtn');
  if (btn) { btn.textContent = 'Verifying...'; btn.disabled = true; }

  try {
    const { error } = await window.SBClient.auth.verifyOtp({
      email,
      token,
      type: 'recovery'
    });

    if (error) throw error;

    showToast('Code verified!', 'success');
    if (typeof window.pushAudit === 'function') {
      window.pushAudit({
        type: 'security_otp_success',
        severity: 'info',
        actor: email,
        actorRole: 'guest',
        actorEmail: email,
        target: 'Password Recovery OTP',
        details: `Password reset OTP code verified successfully for ${email}`
      });
    }
    showAuthScreen('resetPasswordScreen');
  } catch (err) {
    if (typeof window.pushAudit === 'function') {
      window.pushAudit({
        type: 'security_otp_failed',
        severity: 'security',
        actor: email,
        actorRole: 'guest',
        actorEmail: email,
        target: 'Password Recovery OTP',
        details: `Failed OTP recovery attempt for ${email}`
      });
    }
    _setError('reset-err-otp', 'Invalid or expired code. Please try again.');
  } finally {
    if (btn) { btn.textContent = 'Verify & Continue'; btn.disabled = false; }
  }
}
window.handleVerifyResetOtp = handleVerifyResetOtp;

async function handleUpdatePassword(e) {
  e.preventDefault();
  const password = (document.getElementById('resetPassword')?.value || '').trim();
  const confirm = (document.getElementById('resetConfirm')?.value || '').trim();
  _setError('reset-err-password', '');
  _setError('reset-err-confirm', '');

  if (!password || password.length < 6) {
    _setError('reset-err-password', 'Password must be at least 6 characters.');
    return;
  }
  if (password !== confirm) {
    _setError('reset-err-confirm', 'Passwords do not match.');
    return;
  }

  const btn = document.getElementById('resetSubmitBtn');
  if (btn) { btn.textContent = 'Updating...'; btn.disabled = true; }

  try {
    const { error } = await window.SBClient.auth.updateUser({ password });
    if (error) throw error;

    showToast('Password updated successfully! Redirecting to login...', 'success');

    if (typeof window.pushAudit === 'function') {
      window.pushAudit({
        type: 'security_password_updated',
        severity: 'security',
        actor: 'User',
        actorRole: 'customer',
        target: 'Password Recovery',
        details: 'Password was updated successfully via password recovery'
      });
    }

    // Wait briefly and logout then redirect to login screen
    setTimeout(async () => {
      await handleLogout();
      showAuthScreen('loginScreen');
      if (btn) { btn.textContent = 'Update Password'; btn.disabled = false; }
    }, 2000);
  } catch (err) {
    _setError('reset-err-password', 'Failed to update password: ' + err.message);
    if (btn) { btn.textContent = 'Update Password'; btn.disabled = false; }
  }
}
window.handleUpdatePassword = handleUpdatePassword;

// Login Logic
async function handleLogin(e) {
  e.preventDefault();
  _clearErrors('login');

  const email = (document.getElementById('loginEmail')?.value || '').trim().toLowerCase();
  const password = (document.getElementById('loginPassword')?.value || '').trim();

  let valid = true;
  if (!email) {
    _setError('login-err-email', 'Email is required.');
    valid = false;
  } else if (!email.includes('@')) {
    _setError('login-err-email', 'Email must contain "@" symbol.');
    valid = false;
  } else if (!_validEmail(email)) {
    _setError('login-err-email', 'Enter a valid email address.');
    valid = false;
  }
  if (!password) { _setError('login-err-password', 'Password is required.'); valid = false; }
  if (!valid) return;

  try {
    const { data, error } = await window.SBClient.auth.signInWithPassword({ email, password });

    if (error) {
      if (typeof window.pushAudit === 'function') {
        window.pushAudit({
          type: 'security_login_failed',
          severity: 'security',
          actor: email,
          actorRole: 'guest',
          actorEmail: email,
          target: 'Authentication Portal',
          details: 'Failed sign-in attempt: ' + (error.message || 'Incorrect credentials')
        });
      }
      let errorMsg = error.message || 'Incorrect email or password.';
      if (errorMsg.toLowerCase().includes('invalid login credentials')) {
        errorMsg += ' If you recently updated your account email, please ensure you confirmed the verification link sent to your inbox.';
      }
      if (document.getElementById('login-err-general')) {
        _setError('login-err-general', errorMsg);
      } else {
        alert("Login Error: " + errorMsg);
      }
      return;
    }

    const user = data?.user;
    if (!user) {
      alert("Login failed: Unable to retrieve user info. Check your email verification.");
      return;
    }

    let role = 'customer';
    let name = user.user_metadata?.name || '';
    let username = '';
    if (typeof getSupabaseProfile === 'function') {
      let profile = null;
      try {
        profile = await getSupabaseProfile();
      } catch (profErr) {
        console.warn("[Login] Error retrieving profile:", profErr);
      }

      if (!profile) {
        try {
          await window.SBClient.from('profiles').upsert({
            id: user.id,
            name: name || user.email?.split('@')[0] || 'Customer',
            username: (name || user.email || 'user').split('@')[0],
            email: user.email,
            role: role,
            updated_at: new Date().toISOString()
          });
          profile = await getSupabaseProfile();
        } catch (upsertErr) {
          console.warn("[Login] Auto-create profile notice:", upsertErr);
        }
      }

      if (profile) {
        role = profile.role || role;
        name = profile.name || name;
        username = profile.username || '';
      }
    }

    if (!username) {
      username = (name || user.email || 'user').split('@')[0];
    }
    if (!name) {
      name = user.user_metadata?.name || username;
    }

    const sessionUser = {
      id: user.id,
      name: name,
      username: username,
      email: user.email,
      role: role
    };

    // Save to localStorage for external components (Realtime sync, etc.)
    localStorage.setItem('user_id', user.id);
    localStorage.setItem('user_role', role);
    _setSession(sessionUser); // Ensure session is persisted to localStorage

    if (typeof window.pushAudit === 'function') {
      window.pushAudit({
        type: 'security_login_success',
        severity: 'info',
        actor: sessionUser.name,
        actorRole: sessionUser.role,
        actorEmail: sessionUser.email,
        target: 'Authentication Portal',
        details: `Successful sign-in as [${sessionUser.role.toUpperCase()}]`
      });
    }

    if (typeof DB !== 'undefined' && DB.mergeGuestCart) DB.mergeGuestCart();

    _onAuthChange(sessionUser, 'loggedin');

    // Close modal immediately for instant feedback
    closeLoginModal();

    // Pull data in background so UI updates now
    if (typeof SB !== 'undefined') SB.pull().then(_fullReRender);

    // If on auth pages, redirect to home.
    const path = (window.location.pathname || '').toLowerCase();
    const href = (window.location.href || '').toLowerCase();
    const isAuthPage = path.includes('login') || path.includes('register') || href.includes('login') || href.includes('register');

    if (isAuthPage) {
      setTimeout(() => { window.location.href = 'index.html'; }, 300);
    }
  } catch (err) {
    alert("An unexpected error occurred during login: " + err.message);
    console.error(err);
  }
}
window.handleLogin = handleLogin;

// Logout Logic
async function handleLogout() {
  const currentSess = _getSession();
  if (typeof window.pushAudit === 'function') {
    window.pushAudit({
      type: 'security_logout',
      severity: 'info',
      actor: currentSess?.name || currentSess?.email || 'User',
      actorRole: currentSess?.role || 'customer',
      actorEmail: currentSess?.email || '',
      target: 'Authentication Portal',
      details: 'User signed out from application'
    });
  }

  if (window.SBClient) {
    await window.SBClient.auth.signOut();
  }
  _clearSession();

  // Always redirect to login page upon logout
  window.location.href = 'login.html';
}
window.handleLogout = handleLogout;

// Auth Change Handler
function _onAuthChange(user, action) {
  _updateAuthNav(user);
  if (action === 'loggedin' || action === 'registered') {
    const welcomeMsg = action === 'registered' ? ('Welcome to Digispex, ' + user.name + '!') : ('Welcome back, ' + user.name + '!');
    if (typeof showToast === 'function') showToast(welcomeMsg, 'success');
    if (typeof NOTIFY !== 'undefined' && NOTIFY.initRealtimeSync) {
      NOTIFY.initRealtimeSync(
        () => {
          if (typeof renderOrders === 'function') renderOrders();
          if (typeof renderNav === 'function') renderNav();
        },
        (order) => {
          if (typeof handleRealtimeOrderUpdate === 'function') {
            handleRealtimeOrderUpdate(order);
          } else {
            window.dispatchEvent(new CustomEvent('ds_order_updated', { detail: order }));
          }
        },
        (msg) => {
          if (typeof handleIncomingRealtimeMessage === 'function') {
            handleIncomingRealtimeMessage(msg);
          }
        }
      );
    }
  }
  if (action === 'loggedout') {
    if (typeof showToast === 'function') showToast('You have been logged out.', 'success');
  }
}

// UI Sync
function _updateAuthNav(user) {
  const guestArea = document.getElementById('navAuthGuest');
  const userArea = document.getElementById('navAuthUser');
  const userLabel = document.getElementById('navUserLabel');
  const bellWrap = document.getElementById('notifBellWrap');
  const msgBtn = document.getElementById('navMsgBtn');
  const ordersTab = document.getElementById('navOrdersTab');
  const wishlistTab = document.getElementById('navWishlistTab');

  if (!guestArea || !userArea) return;

  // Always clean up admin panel button
  const existingPanelBtn = document.getElementById('navPanelBtn');
  if (existingPanelBtn) existingPanelBtn.remove();

  if (user) {
    guestArea.style.display = 'none';
    userArea.style.display = 'flex';
    if (userLabel) userLabel.textContent = user.username || user.name;
    
    const sideLabel = document.getElementById('sidebarUserLabel');
    if (sideLabel) sideLabel.textContent = user.username || user.name;

    const navAvatar = document.getElementById('navUserAvatar');
    const sideAvatar = document.getElementById('sidebarUserAvatar');
    const localAvatar = localStorage.getItem('ds_avatar_' + user.id);
    if (navAvatar) navAvatar.src = localAvatar || 'assets/default-avatar.png';
    if (sideAvatar) sideAvatar.src = localAvatar || 'assets/default-avatar.png';

    if (user.role === 'admin' || user.role === 'owner') {
      const panelBtn = document.createElement('a');
      panelBtn.id = 'navPanelBtn';
      panelBtn.className = 'nav-auth-btn nav-login-btn';
      panelBtn.style.cssText = 'background:rgba(124,58,237,0.18);color:#a78bfa;border-color:rgba(124,58,237,0.4);';
      panelBtn.href = user.role === 'admin' ? 'admin.html' : 'owner.html';
      panelBtn.textContent = user.role === 'admin' ? 'Admin Panel' : 'Owner Panel';
      userArea.insertBefore(panelBtn, userArea.firstChild);
    }
    if (bellWrap) bellWrap.style.display = '';
    if (msgBtn) msgBtn.style.display = 'flex';
    if (ordersTab) ordersTab.style.display = '';
    if (wishlistTab) wishlistTab.style.display = '';
    const cartBtnIn = document.getElementById('navCartBtn');
    if (cartBtnIn) cartBtnIn.style.display = '';

    if (typeof DB !== 'undefined') DB.init();
    if (typeof _renderMsgBadge === 'function') _renderMsgBadge();
    if (typeof _refreshBell === 'function') _refreshBell();
    if (typeof _reloadWishlist === 'function') _reloadWishlist();
    if (typeof _updateWishlistBadge === 'function') _updateWishlistBadge();
  } else {
    guestArea.style.display = 'flex';
    userArea.style.display = 'none';
    if (bellWrap) bellWrap.style.display = 'none';
    if (msgBtn) msgBtn.style.display = 'none';
    if (ordersTab) ordersTab.style.display = 'none';
    if (wishlistTab) wishlistTab.style.display = '';
    const cartBtn = document.getElementById('navCartBtn');
    if (cartBtn) cartBtn.style.display = 'none';
    const wlOpt = document.getElementById('sortWishlistOption');
    if (wlOpt) wlOpt.style.display = 'none';
    if (typeof _reloadWishlist === 'function') _reloadWishlist();
    const cartCountEl = document.getElementById('cartCount');
    if (cartCountEl) cartCountEl.textContent = '0';

    const activePage = document.querySelector('.page.active');
    if (activePage && (activePage.id === 'page-orders' || activePage.id === 'page-wishlist' || activePage.id === 'page-cart') && typeof showPage === 'function') {
      showPage('home');
    }
  }

  // Ensure all UI components sync with the new state immediately
  if (typeof renderNav === 'function') renderNav();
  if (typeof renderCart === 'function') renderCart();
  if (typeof renderOrders === 'function') renderOrders();
  if (typeof renderStore === 'function') renderStore();
}


// Full UI Re-render (called after Supabase data pull completes)
function _fullReRender() {
  if (typeof renderDeals === 'function') {
    try { renderDeals(); } catch (e) { }
  }
  if (typeof renderStore === 'function') renderStore();
  if (typeof renderNav === 'function') renderNav();
  if (typeof renderCart === 'function') renderCart();
  if (typeof renderFeaturedPackages === 'function') renderFeaturedPackages();
  if (typeof renderAllPackages === 'function') {
    const pkgPage = document.getElementById('page-packages');
    if (pkgPage && pkgPage.classList.contains('active')) renderAllPackages();
  }
  if (typeof renderLaptops === 'function') {
    const laptopPage = document.getElementById('page-laptops');
    if (laptopPage && laptopPage.classList.contains('active')) renderLaptops();
  }
  if (typeof renderBuilder === 'function') {
    const builderPage = document.getElementById('page-builder');
    if (builderPage && builderPage.classList.contains('active')) renderBuilder();
  }
  if (typeof renderOrders === 'function') {
    const ordersPage = document.getElementById('page-orders');
    if (ordersPage && ordersPage.classList.contains('active')) renderOrders();
  }
  if (typeof renderWishlistPage === 'function') {
    const wlPage = document.getElementById('page-wishlist');
    if (wlPage && wlPage.classList.contains('active')) renderWishlistPage();
  }
}

// Initialize Auth (Runs on load)
async function initAuth() {
  try {
    /* Check Supabase session */
    if (!window.SBClient) throw new Error("Supabase is not initialized.");
    const { data: { session }, error } = await window.SBClient.auth.getSession();
    if (error) throw error;

    if (session && session.user) {
      const user = session.user;

      let role = 'customer';
      let name = user.user_metadata?.name || '';
      let username = '';
      if (typeof getSupabaseProfile === 'function') {
        let profile = null;
        try {
          profile = await getSupabaseProfile();
        } catch (profErr) {
          console.warn("[Auth] Profile fetch exception:", profErr);
        }

        if (profile) {
          role = profile.role || role;
          name = profile.name || name;
          username = profile.username || '';
        } else {
          // If profile row doesn't exist yet, auto-create it with metadata
          try {
            await window.SBClient.from('profiles').upsert({
              id: user.id,
              name: name || user.email?.split('@')[0] || 'Customer',
              username: (name || user.email || 'user').split('@')[0],
              email: user.email,
              role: role,
              updated_at: new Date().toISOString()
            });
          } catch (e) {
            console.warn('[Auth] Profile creation notice:', e);
          }
        }
      }

      if (!username) {
        username = (name || user.email || 'user').split('@')[0];
      }
      if (!name) {
        name = user.user_metadata?.name || username;
      }

      const sessionUser = {
        id: user.id,
        name: name,
        username: username,
        email: user.email,
        role: role
      };
      _setSession(sessionUser);

      // Sync data (Background pull if cache exists)
      const hasCache = !!localStorage.getItem('ds_custom_products');
      if (typeof SB !== 'undefined') {
        if (hasCache) {
          SB.pull().then(_fullReRender).catch(e => { console.warn('[Auth] Background pull failed:', e); _fullReRender(); });
        } else {
          try { await SB.pull(); } catch (e) { console.warn('[Auth] Blocking pull failed:', e); }
        }
      }

      _updateAuthNav(sessionUser);
    } else {
      const cached = _getSession();
      if (cached && cached.id) {
        _updateAuthNav(cached);
      } else {
        _clearSession();
        _updateAuthNav(null);
      }

      // Public data sync
      const hasCache = !!localStorage.getItem('ds_custom_products');
      if (typeof SB !== 'undefined') {
        if (hasCache) {
          SB.pull().then(_fullReRender).catch(e => { console.warn('[Auth] Background pull failed:', e); _fullReRender(); });
        } else {
          try { await SB.pull(); } catch (e) { console.warn('[Auth] Blocking pull failed:', e); }
        }
      }
    }
  } catch (err) {
    console.error("Auth Session Check Failed:", err);
    _clearSession();
    if (typeof window !== "undefined" && window.location.href.indexOf('file://') === 0 && !window.location.href.includes('index.html')) {
      console.warn("Local file test detected. Ignored auth fetch failure.");
    }
  }

  if (typeof renderNav === 'function') renderNav();

  // Full re-render after data is available
  _fullReRender();

  // REAL-TIME AUTH LISTENER (Fixes 'deployed' sync issues)
  if (window.SBClient) {
    window.SBClient.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        _clearSession();
        _updateAuthNav(null);
        _fullReRender();
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        if (session && session.user) {
          const prev = _getSession() || {};
          const user = session.user;
          // Preserve existing session profile details (username, name, role)
          const sessionUser = {
            id: user.id,
            name: prev.name || user.user_metadata?.name || '',
            username: prev.username || (prev.name || user.user_metadata?.name || user.email || 'user').split('@')[0],
            email: user.email || prev.email || '',
            role: prev.role || 'customer'
          };
          if (user.new_email) {
            sessionUser.pending_email = user.new_email;
          } else if (prev.pending_email && user.email === prev.pending_email) {
            delete sessionUser.pending_email;
          } else if (prev.pending_email) {
            sessionUser.pending_email = prev.pending_email;
          }
          _setSession(sessionUser);
          _updateAuthNav(sessionUser);
        }
      }
    });
  }

  // Redirect admin/owner away from store pages
  const user = getCurrentUser();
  if (user && (user.role === 'admin' || user.role === 'owner')) {
    const path = window.location.pathname;
    const page = path.split('/').pop() || 'index.html';
    const isStorePage = ['index.html', 'login.html', 'register.html'].includes(page) || path === '/';

    if (isStorePage) {
      if (user.role === 'admin') window.location.href = 'admin.html';
      else if (user.role === 'owner') window.location.href = 'owner.html';
    }
  }

  // Event Listeners
  ['loginModal', 'registerModal'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('click', ev => {
      if (ev.target === el) el.classList.remove('open');
    });
  });

  // Keyboard Shortcuts
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape') return;
    closeLoginModal();
    closeRegisterModal();
  });

  // Strict Numeric-Only OTP Input Handling (Reset & Registration)
  function setupOtpInputs(selector) {
    const inputs = document.querySelectorAll(selector);
    if (!inputs.length) return;

    inputs.forEach((input, idx) => {
      // 1. Block letters, symbols, spaces on keydown
      input.addEventListener('keydown', (e) => {
        // Allow navigation and modifier combinations (Ctrl/Cmd/Alt)
        const allowedKeys = [
          'Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
          'Home', 'End', 'Enter', 'Escape'
        ];
        if (allowedKeys.includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) {
          if (e.key === 'Backspace' && !e.target.value && idx > 0) {
            inputs[idx - 1].focus();
          }
          if (e.key === 'Enter') {
            e.preventDefault();
            if (selector.includes('reg-otp')) {
              verifyOTP();
            } else if (selector.includes('reset-otp')) {
              handleVerifyResetOtp();
            }
          }
          return;
        }

        // Only allow digits 0-9; completely block letters and special characters
        if (!/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          return;
        }
      });

      // 2. Prevent non-numeric beforeinput (for virtual keyboards & autofill)
      input.addEventListener('beforeinput', (e) => {
        if (e.data && !/^\d+$/.test(e.data)) {
          e.preventDefault();
        }
      });

      // 3. Clean up input and auto-advance
      input.addEventListener('input', (e) => {
        const cleaned = e.target.value.replace(/\D/g, '').slice(0, 1);
        if (e.target.value !== cleaned) {
          e.target.value = cleaned;
        }

        if (e.target.value) {
          e.target.classList.add('otp-filled');
          if (idx < inputs.length - 1) {
            inputs[idx + 1].focus();
          } else {
            const allFilled = Array.from(inputs).every(inp => (inp.value || '').trim().length === 1);
            if (allFilled) {
              if (selector.includes('reg-otp')) {
                verifyOTP();
              } else if (selector.includes('reset-otp')) {
                handleVerifyResetOtp();
              }
            }
          }
        } else {
          e.target.classList.remove('otp-filled');
        }
      });

      // 4. Handle paste with numeric-only filtering
      input.addEventListener('paste', (e) => {
        e.preventDefault();
        const clipboardData = e.clipboardData || window.clipboardData;
        const text = clipboardData ? clipboardData.getData('text') : '';
        const digits = text.replace(/\D/g, '').slice(0, inputs.length);
        if (!digits) return;

        [...digits].forEach((char, i) => {
          if (inputs[i]) {
            inputs[i].value = char;
            inputs[i].classList.add('otp-filled');
          }
        });

        const focusIndex = Math.min(digits.length, inputs.length - 1);
        if (inputs[focusIndex]) {
          inputs[focusIndex].focus();
        }

        if (digits.length === inputs.length) {
          if (selector.includes('reg-otp')) {
            verifyOTP();
          } else if (selector.includes('reset-otp')) {
            handleVerifyResetOtp();
          }
        }
      });
    });
  }

  setupOtpInputs('.reset-otp');
  setupOtpInputs('.reg-otp');
  setupOtpInputs('.otp-input');

  // Password Strength Meter Listener
  document.querySelectorAll('#regPassword').forEach(inp => {
    inp.addEventListener('input', function () {
      const val = this.value;
      const bar = document.getElementById('strengthBar');
      const fill = document.getElementById('strengthFill');
      const lbl = document.getElementById('strengthLabel');
      if (!bar || !fill || !lbl) return;
      if (!val) { bar.style.display = 'none'; return; }
      bar.style.display = 'block';

      let score = 0;
      if (val.length >= 6) score++;
      if (val.length >= 10) score++;
      if (/[A-Z]/.test(val)) score++;
      if (/[0-9]/.test(val)) score++;
      if (/[^A-Za-z0-9]/.test(val)) score++;

      const levels = [
        { w: '20%', color: '#ef4444', text: 'Very weak' },
        { w: '40%', color: '#f97316', text: 'Weak' },
        { w: '60%', color: '#eab308', text: 'Fair' },
        { w: '80%', color: '#22c55e', text: 'Strong' },
        { w: '100%', color: '#10b981', text: 'Very strong' },
      ];
      const lvl = levels[Math.min(score, 4)];
      fill.style.width = lvl.w;
      fill.style.background = lvl.color;
      lbl.textContent = lvl.text;
      lbl.style.color = lvl.color;
    });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => setTimeout(initAuth, 0));
} else {
  setTimeout(initAuth, 0);
}
;

// Unified Notification System (Handles order updates and alerts)

const UNSEEN_ORDERS_KEY = 'ds_admin_unseen_orders';

function playNotificationChime() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now); // D5
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.12); // A5

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.12); // A5
    osc2.frequency.exponentialRampToValueAtTime(1174.66, now + 0.3); // D6

    gainNode.gain.setValueAtTime(0.22, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.15);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.55);
  } catch (e) { }
}

function _getUnseenOrders() {
  try { return JSON.parse(localStorage.getItem(UNSEEN_ORDERS_KEY) || '[]'); } catch { return []; }
}

function _recordUnseenOrder(orderId) {
  if (!orderId) return;
  const list = _getUnseenOrders();
  if (!list.includes(orderId)) {
    list.push(orderId);
    try { localStorage.setItem(UNSEEN_ORDERS_KEY, JSON.stringify(list)); } catch { }
  }
  _refreshOrdersTabBadge();
}

function _markOrdersSeen() {
  try { localStorage.removeItem(UNSEEN_ORDERS_KEY); } catch { }
  _refreshOrdersTabBadge();
}

function _refreshOrdersTabBadge() {
  const unseen = _getUnseenOrders();
  let count = unseen.length;

  try {
    let pendingCount = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.includes('orders')) {
        const arr = JSON.parse(localStorage.getItem(key) || '[]');
        if (Array.isArray(arr)) {
          pendingCount += arr.filter(o => o && (o.status === 'pending' || o.status === 'pending_verification' || o.status === 'cancel_requested')).length;
        }
      }
    }
    count = Math.max(count, pendingCount);
  } catch (e) { }

  const adminBadge = document.getElementById('orderTabBadge');
  if (adminBadge) {
    adminBadge.textContent = count > 9 ? '9+' : String(count);
    adminBadge.style.display = count > 0 ? 'inline-flex' : 'none';
  }
}

const NOTIFY = (() => {
  const KEY_PREFIX = 'ds_notif_';

  function _read(uid) {
    try {
      let arr = JSON.parse(localStorage.getItem(KEY_PREFIX + uid) || '[]');
      if (uid === 'admin') {
        arr = arr.filter(n => !(n.type === 'order_status' && (n.label === 'Order Received' || n.extra?.statusKey === 'received')));
      }
      return arr;
    } catch { return []; }
  }
  function _write(uid, arr) {
    try { localStorage.setItem(KEY_PREFIX + uid, JSON.stringify(arr)); } catch { }
  }

  function _uid() {
    try {
      const u = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
      if (!u) return 'guest';
      if (u.role === 'admin') return 'admin';
      return u.id;
    } catch { return 'guest'; }
  }

  const ORDER_STATUS = {
    pending: { label: 'Order Placed (Pending Verification)', color: '#f97316', bg: 'rgba(249,115,22,0.12)', msg: 'Your order has been placed and is awaiting admin verification.' },
    verified: { label: 'Order Verified', color: '#10b981', bg: 'rgba(16,185,129,0.12)', msg: 'Your order has been verified by our team and is now being processed.' },
    rejected: { label: 'Order Not Verified', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', msg: 'Your order could not be verified by the admin.' },
    received: { label: 'Order Received', color: '#2563eb', bg: 'rgba(37,99,235,0.12)', msg: 'Your order has been received and is under review.' },
    confirmed: { label: 'Order Confirmed', color: '#22c55e', bg: 'rgba(34,197,94,0.12)', msg: 'Your order has been confirmed by our team.' },
    processing: { label: 'Order Processing', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', msg: 'Your order is being prepared for shipment.' },
    shipped: { label: 'Order Shipped', color: '#3b82f6', bg: 'rgba(59,130,246,0.12)', msg: 'Your order has been dispatched and is on its way.' },
    out_delivery: { label: 'Out for Delivery', color: '#8b5cf6', bg: 'rgba(139,92,246,0.12)', msg: 'Your order is out for delivery today.' },
    ready_for_pickup: { label: 'Ready to Pick up', color: '#06b6d4', bg: 'rgba(6,182,212,0.12)', msg: 'Your order is prepared and ready for store pickup.' },
    ready_to_pickup: { label: 'Ready to Pick up', color: '#06b6d4', bg: 'rgba(6,182,212,0.12)', msg: 'Your order is prepared and ready for store pickup.' },
    delivered: { label: 'Order Delivered', color: '#22c55e', bg: 'rgba(34,197,94,0.12)', msg: 'Your order has been delivered successfully.' },
    cancelled: { label: 'Order Cancelled', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', msg: 'Your order has been cancelled.' },
  };

  function _mkNotif(type, orderId, label, msg, color, bg, extra) {
    return {
      id: 'n_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      type, orderId, label, msg, color, bg,
      read: false, ts: Date.now(),
      ...(extra || {}),
    };
  }

  async function _push(uid, notif) {
    if (!uid || uid === 'owner' || uid === 'guest') return notif;
    if (uid === 'admin' && notif.type === 'order_status' && (notif.label === 'Order Received' || notif.extra?.statusKey === 'received')) {
      return notif; // Never push Order Received status to admin
    }

    const arr = _read(uid);
    const isDup = arr.some(n =>
      n.type === notif.type &&
      n.orderId === notif.orderId &&
      n.label === notif.label &&
      Math.abs(n.ts - notif.ts) < 2000
    );
    if (isDup) return notif;
    arr.unshift(notif);
    if (arr.length > 60) arr.splice(60);
    _write(uid, arr);
    _refreshBell();
    _refreshOrdersTabBadge();

    // Sync to Supabase if uid is a valid target
    const isCloudTarget = uid && uid !== 'guest' && uid !== 'owner';
    if (isCloudTarget && typeof SB !== 'undefined' && SB.pushNotification) {
      if (uid === 'admin') {
        if (window.SBClient) {
          window.SBClient
            .from('profiles')
            .select('id')
            .eq('role', 'admin')
            .limit(1)
            .then(({ data }) => {
              const adminRow = Array.isArray(data) ? data[0] : data;
              if (adminRow?.id) {
                SB.pushNotification(adminRow.id, notif)
                  .catch(e => console.warn('[NOTIFY] Admin Supabase sync failed:', e));
              }
            });
        }
      } else if (uid && uid.length > 10) {
        SB.pushNotification(uid, notif).catch(e => console.warn('[NOTIFY] Supabase sync failed:', e));
      }
    }

    // Trigger visual alert & audio if it's for the current user
    const currentUid = _uid();
    const isRecipient = (uid === currentUid) || (uid === 'admin' && currentUid === 'admin');
    if (isRecipient) {
      const isViewingChat = (typeof _chatCurrentOrder !== 'undefined' && _chatCurrentOrder === notif.orderId) ||
        (typeof _adminChatOrder !== 'undefined' && _adminChatOrder === notif.orderId);

      if (!isViewingChat && typeof showToast === 'function') {
        const toastMsg = (notif.type === 'seller_reply' || notif.type === 'customer_msg')
          ? `💬 New message: ${notif.msg}`
          : (notif.type === 'new_order'
            ? `🛒 New Order: ${notif.msg}`
            : `🔔 ${notif.label}: ${notif.msg}`);
        showToast(toastMsg, notif.type === 'new_order' ? 'warning' : 'info');
      }

      if (notif.type === 'new_order' || notif.type === 'customer_msg' || notif.type === 'cancel_request') {
        playNotificationChime();
      }
    }

    return notif;
  }

  return {
    _uid,
    pushOrderStatus(orderId, statusKey, userId) {
      const uid = userId || _uid();
      // Order status updates are for customers only (never admin or owner)
      if (!uid || uid === 'admin' || uid === 'owner' || uid === 'guest') return null;

      const meta = ORDER_STATUS[statusKey] || {
        label: statusKey.charAt(0).toUpperCase() + statusKey.slice(1),
        color: '#2563eb', bg: 'rgba(37,99,235,0.1)',
        msg: 'Order status updated to ' + statusKey + '.',
      };
      return _push(uid, _mkNotif('order_status', orderId, meta.label, meta.msg, meta.color, meta.bg, { statusKey }));
    },

    pushNewOrder(order) {
      if (!order) return;
      const orderId = order.id || 'DS-' + Date.now();
      const customer = order.customer || 'A customer';
      const total = typeof order.total === 'number' ? order.total.toLocaleString() : (order.total || '0');
      const msg = `${customer} placed order #${orderId} (₱${total}). Awaiting verification.`;

      _push('admin', _mkNotif('new_order', orderId, '🛒 New Order Placed', msg, '#f97316', 'rgba(249,115,22,0.14)', {
        total: order.total,
        customer: order.customer,
        orderId: orderId
      }));

      _recordUnseenOrder(orderId);
    },

    pushSellerReply(orderId, preview, userId) {
      const uid = userId || _uid();
      const msg = preview
        ? '"' + preview.slice(0, 80) + (preview.length > 80 ? '...' : '') + '"'
        : 'Digispex Support replied to your message.';
      return _push(uid, _mkNotif('seller_reply', orderId, 'New Reply from Support', msg, '#7c3aed', 'rgba(124,58,237,0.12)'));
    },

    pushCustomerMsg(orderId, preview) {
      const msg = preview ? '"' + preview.slice(0, 80) + '"' : 'A customer sent a new message.';
      return _push('admin', _mkNotif('customer_msg', orderId, 'New Customer Message', msg, '#f59e0b', 'rgba(245,158,11,0.12)'));
    },

    pushOrderMessage(orderId, preview) {
      const msg = preview ? '"' + preview.slice(0, 80) + '"' : 'A customer included a message with their order.';
      return _push('admin', _mkNotif('order_message', orderId, 'New Order Message', msg, '#3b82f6', 'rgba(59,130,246,0.12)'));
    },

    pushCancelRequest(orderId, reason, customerName) {
      const name = customerName || 'A customer';
      const preview = reason ? reason.slice(0, 80) + (reason.length > 80 ? '...' : '') : 'No reason given';
      const msg = `${name} wants to cancel — "${preview}"`;
      return _push('admin', _mkNotif('cancel_request', orderId, '⚠️ Cancellation Request', msg, '#f59e0b', 'rgba(245,158,11,0.12)', { reason }));
    },

    _push_cancel_outcome(orderId, userId, approved) {
      const uid = userId || _uid();
      if (approved) {
        return _push(uid, _mkNotif(
          'order_status', orderId,
          'Cancellation Approved',
          'Your cancellation request has been approved. Your order has been cancelled.',
          '#ef4444', 'rgba(239,68,68,0.12)', { statusKey: 'cancelled' }
        ));
      } else {
        return _push(uid, _mkNotif(
          'order_status', orderId,
          'Cancellation Rejected',
          'Your cancellation request was reviewed and rejected. Your order is back to processing.',
          '#f59e0b', 'rgba(245,158,11,0.12)', { statusKey: 'processing' }
        ));
      }
    },

    onOrderPlaced(order, userId) {
      // 1. Notify Customer that order is placed and awaiting verification
      this.pushOrderStatus(order.id, 'pending', userId);
      // 2. Notify Admin & Owner
      this.pushNewOrder(order);
    },

    getAll(userId) { return _read(userId || _uid()); },
    unreadCount(userId) { return _read(userId || _uid()).filter(n => !n.read).length; },

    markRead(notifId, userId) {
      const uid = userId || _uid();
      const arr = _read(uid);
      const n = arr.find(x => x.id === notifId);
      if (n) {
        n.read = true;
        _write(uid, arr);
        // Sync to cloud
        if (typeof SB !== 'undefined' && SB.markNotificationAsRead && !notifId.startsWith('n_')) {
          SB.markNotificationAsRead(notifId);
        }
      }
      _refreshBell();
    },

    markAllRead(userId) {
      const uid = userId || _uid();
      _write(uid, _read(uid).map(n => ({ ...n, read: true })));
      _refreshBell();

      // Sync to cloud
      if (typeof SB !== 'undefined' && SB.markAllNotificationsAsRead) {
        let targetUid = uid;
        if (uid === 'admin' || uid === 'owner') {
          const session = JSON.parse(localStorage.getItem('ds_auth_session') || '{}');
          if (session && session.id) targetUid = session.id;
        }
        if (targetUid && targetUid.length > 10) {
          SB.markAllNotificationsAsRead(targetUid).then(() => {
            console.log('[NOTIFY] Cloud sync complete for MarkAllRead');
          });
        }
      }
    },

    _getStatusMeta(statusKey) {
      return ORDER_STATUS[statusKey] || null;
    },

    _receiveFromCloud(notif) {
      const localNotif = {
        ...notif,
        id: notif.id || ('n_' + Date.now()),
        ts: notif.created_at ? new Date(notif.created_at).getTime() : Date.now(),
        orderId: notif.order_id || notif.ref_id || notif.orderId,
        label: notif.label || notif.title || 'Notification',
        msg: notif.msg || notif.body || '',
        statusKey: notif.statusKey || notif.status_key || null
      };

      if (!localNotif.color || !localNotif.bg) {
        if (localNotif.statusKey && ORDER_STATUS[localNotif.statusKey]) {
          const meta = ORDER_STATUS[localNotif.statusKey];
          localNotif.color = meta.color;
          localNotif.bg = meta.bg;
        } else if (localNotif.type === 'new_order') {
          localNotif.color = '#ef4444'; localNotif.bg = 'rgba(239,68,68,0.14)';
        } else if (localNotif.type === 'seller_reply') {
          localNotif.color = '#7c3aed'; localNotif.bg = 'rgba(124,58,237,0.12)';
        } else if (localNotif.type === 'customer_msg') {
          localNotif.color = '#f59e0b'; localNotif.bg = 'rgba(245,158,11,0.12)';
        }
      }

      const _currentUid = _uid();
      if (localNotif.type !== 'customer_msg' && localNotif.type !== 'order_message') {
        _push(_currentUid, localNotif);
      }

      window.dispatchEvent(new CustomEvent('ds_notification_received', { detail: localNotif }));
    },

    async initRealtimeSync(onReviews, onOrderUpdate, onMessage) {
      const { data } = await window.SBClient.auth.getSession();
      const uid = data.session?.user?.id;
      if (!uid) return;

      if (typeof SB !== 'undefined' && SB.initRealtime) {
        console.log('[NOTIFY] Starting cloud listener for:', uid);
        SB.initRealtime(uid,
          (notif) => this._receiveFromCloud(notif),
          (rev) => { if (typeof onReviews === 'function') onReviews(rev); },
          (order) => { if (typeof onOrderUpdate === 'function') onOrderUpdate(order); },
          (msg) => { if (typeof onMessage === 'function') onMessage(msg); }
        );
      }
    },

    clearAll(userId) {
      const uid = userId || _uid();
      _write(uid, []);
      if (typeof SB !== 'undefined' && SB.deleteUserNotifications) {
        let targetUid = uid;
        if (uid === 'admin' || uid === 'owner') {
          try {
            const session = JSON.parse(localStorage.getItem('ds_auth_session') || '{}');
            if (session && session.id) targetUid = session.id;
          } catch (e) {}
        }
        SB.deleteUserNotifications(targetUid);
      }
      _refreshBell();
    },

    remove(notifId, userId) {
      const uid = userId || _uid();
      const arr = _read(uid).filter(n => n.id !== notifId);
      _write(uid, arr);
      if (typeof SB !== 'undefined' && SB.deleteNotification) {
        SB.deleteNotification(notifId);
      }
      _renderNotifDropdown();
      _refreshBell();
    },
  };
})();

// Bell UI Functions

function _refreshBell() {
  const count = NOTIFY.unreadCount();
  const badge = document.getElementById('notifBadge');
  if (badge) {
    badge.textContent = count > 9 ? '9+' : String(count);
    badge.style.display = count > 0 ? 'flex' : 'none';
  }
}

function toggleNotifDropdown(e) {
  if (e) e.stopPropagation();
  const dd = document.getElementById('notifDropdown');
  if (!dd) return;
  const isOpen = dd.classList.contains('open');
  document.querySelectorAll('.notif-dropdown').forEach(d => d.classList.remove('open'));
  if (!isOpen) {
    NOTIFY.markAllRead();
    _renderNotifDropdown();
    dd.classList.add('open');
  }
}

function _relTime(ts) {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  const h = Math.floor(diff / 3600000);
  const d = Math.floor(diff / 86400000);
  if (m < 1) return 'Just now';
  if (m < 60) return m + 'm ago';
  if (h < 24) return h + 'h ago';
  if (d < 7) return d + 'd ago';
  return new Date(ts).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const _NOTIF_SVG = {
  new_order: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>',
  order_status: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-4 0v2M8 7V5a2 2 0 0 0-4 0v2"/></svg>',
  seller_reply: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  customer_msg: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  order_message: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-4 0v2M8 7V5a2 2 0 0 0-4 0v2"/><path d="M7 12h10"/></svg>',
  cancel_request: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
};

function _renderNotifDropdown() {
  const list = NOTIFY.getAll();
  const content = document.getElementById('notifList');
  if (!content) return;

  if (!list.length) {
    content.innerHTML = `
      <div class="notif-empty">
        <div class="notif-empty-icon">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="opacity:0.3"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
        </div>
        <div class="notif-empty-text">No notifications yet</div>
        <div class="notif-empty-sub">Order updates and messages will appear here</div>
      </div>`;
    return;
  }

  content.innerHTML = list.map(n => {
    const icon = _NOTIF_SVG[n.type] || _NOTIF_SVG.order_status;
    const unreadDot = !n.read ? `<span class="notif-unread-dot"></span>` : '';

    const action = n.type === 'seller_reply'
      ? `NOTIFY.markRead('${n.id}'); _renderNotifDropdown(); _refreshBell(); document.querySelectorAll('.notif-dropdown').forEach(d=>d.classList.remove('open')); openChat('${n.orderId}');`
      : n.type === 'order_status'
        ? `NOTIFY.markRead('${n.id}'); _renderNotifDropdown(); _refreshBell(); document.querySelectorAll('.notif-dropdown').forEach(d=>d.classList.remove('open')); if(typeof showPage==='function') showPage('orders');`
        : n.type === 'new_order'
          ? `NOTIFY.markRead('${n.id}'); _renderNotifDropdown(); _refreshBell(); document.querySelectorAll('.notif-dropdown').forEach(d=>d.classList.remove('open')); if(typeof switchTab==='function') switchTab('orders'); else if(typeof switchOwnerTab==='function') switchOwnerTab('orders'); else if(typeof showPage==='function') showPage('orders');`
          : (n.type === 'customer_msg' || n.type === 'order_message')
            ? `NOTIFY.markRead('${n.id}'); _renderNotifDropdown(); _refreshBell(); document.querySelectorAll('.notif-dropdown').forEach(d=>d.classList.remove('open')); if(typeof openAdminChat==='function') openAdminChat('${n.orderId}'); else openChat('${n.orderId}');`
            : n.type === 'cancel_request'
              ? `NOTIFY.markRead('${n.id}'); _renderNotifDropdown(); _refreshBell(); document.querySelectorAll('.notif-dropdown').forEach(d=>d.classList.remove('open')); if(typeof openOrderDetails==='function') openOrderDetails('${n.orderId}'); else if(typeof switchTab==='function') switchTab('orders');`
              : `NOTIFY.markRead('${n.id}'); _renderNotifDropdown(); _refreshBell();`;

    return `
      <div class="notif-item${n.read ? '' : ' notif-unread'}" onclick="${action}">
        <div class="notif-item-icon-wrap" style="background:${n.bg};color:${n.color}">
          ${icon}
        </div>
        <div class="notif-item-body">
          <div class="notif-item-header-row">
            <span class="notif-item-title">${n.label}</span>
            ${unreadDot}
          </div>
          <div class="notif-item-order">Order ${n.orderId}</div>
          <div class="notif-item-text">${n.msg}</div>
          <div class="notif-item-time">${_relTime(n.ts)}</div>
        </div>
        <button class="notif-item-delete" onclick="event.stopPropagation(); NOTIFY.remove('${n.id}')">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      </div>`;
  }).join('');
}

function markAllNotifRead() { NOTIFY.markAllRead(); _renderNotifDropdown(); }
function clearAllNotif() { NOTIFY.clearAll(); _renderNotifDropdown(); }

document.addEventListener('click', e => {
  const wrap = document.getElementById('notifBellWrap');
  if (wrap && !wrap.contains(e.target)) {
    const dd = document.getElementById('notifDropdown');
    if (dd) dd.classList.remove('open');
  }
});

document.addEventListener('DOMContentLoaded', () => {
  _refreshBell();
  _refreshOrdersTabBadge();
});

// Real-time synchronization across tabs
window.addEventListener('storage', (e) => {
  if (!e.key) return;
  const uid = NOTIFY._uid();
  if (e.key === `ds_notif_${uid}` || e.key === 'ds_notif_admin' || e.key === 'ds_notif_owner' || e.key === UNSEEN_ORDERS_KEY || e.key.includes('orders')) {
    _refreshBell();
    _refreshOrdersTabBadge();
    const dd = document.getElementById('notifDropdown');
    if (dd && dd.classList.contains('open')) {
      _renderNotifDropdown();
    }
  }
});

window.playNotificationChime = playNotificationChime;
window._recordUnseenOrder = _recordUnseenOrder;
window._markOrdersSeen = _markOrdersSeen;
window._refreshOrdersTabBadge = _refreshOrdersTabBadge;

;

// Messaging System (Customer-to-Seller)

function _resolveOrder(orderId) {
  if (!orderId) return null;
  if (typeof _getAllOrders === 'function') {
    try {
      const found = _getAllOrders().find(o => o && o.id === orderId);
      if (found) return found;
    } catch {}
  }
  
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.includes('orders')) continue;
    try {
      const arr = JSON.parse(localStorage.getItem(k) || '[]');
      if (Array.isArray(arr)) {
        const found = arr.find(o => o && o.id === orderId);
        if (found) return found;
      }
    } catch { }
  }
  return null;
}

function _getCustomerProfile(orderId, userId) {
  let name = '';
  let avatar = '';
  let email = '';
  let phone = '';
  let address = '';
  let resolvedUserId = userId || null;

  // 1. Resolve from order
  const order = orderId ? _resolveOrder(orderId) : null;
  if (order) {
    if (order.customer && order.customer !== '—' && order.customer !== 'Customer') {
      name = String(order.customer).trim();
    }
    if (order.customer_name && !name) {
      name = String(order.customer_name).trim();
    }
    if (order.customerName && !name) {
      name = String(order.customerName).trim();
    }
    if (order.email || order.customer_email) email = order.email || order.customer_email;
    if (order.phone || order.customer_phone) phone = order.phone || order.customer_phone;
    if (order.address) address = order.address;
    if (order.userId && order.userId !== 'guest') resolvedUserId = order.userId;
    if (order.user_id && order.user_id !== 'guest') resolvedUserId = order.user_id;
  }

  // 2. Resolve from currently logged-in user if available
  try {
    const cur = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
    if (cur) {
      if (!resolvedUserId && cur.id) resolvedUserId = cur.id;
      if (!name) name = cur.name || cur.username || (cur.email ? cur.email.split('@')[0] : '');
      if (!email && cur.email) email = cur.email;
      if (!phone && cur.phone) phone = cur.phone;
    }
  } catch {}

  // 3. Resolve customer avatar from localStorage or user
  if (resolvedUserId) {
    const av = localStorage.getItem('ds_avatar_' + resolvedUserId);
    if (av) avatar = av;
  }
  if (!avatar) {
    try {
      const cur = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
      if (cur && cur.id) {
        const av = localStorage.getItem('ds_avatar_' + cur.id);
        if (av) avatar = av;
      }
    } catch {}
  }

  // Fallbacks
  if (!name || name === 'Customer' || name === 'guest') {
    if (email) name = email.split('@')[0];
    else name = 'Customer';
  }

  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials = parts.length > 1
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : (parts[0] ? parts[0].slice(0, 2).toUpperCase() : 'CU');

  return {
    name,
    avatar,
    initials,
    email,
    phone,
    address,
    userId: resolvedUserId,
    order
  };
}

const CHAT = (() => {
  const KEY_PREFIX = 'ds_chat_';

  function _read(orderId) {
    try { return JSON.parse(localStorage.getItem(KEY_PREFIX + orderId) || '[]'); }
    catch { return []; }
  }
  function _write(orderId, arr) {
    try { localStorage.setItem(KEY_PREFIX + orderId, JSON.stringify(arr)); } catch { }
  }

  function _uid(orderId) {
    try {
      const prof = _getCustomerProfile(orderId);
      return { id: prof.userId || 'guest', name: prof.name, avatar: prof.avatar };
    } catch { return { id: 'guest', name: 'Customer', avatar: '' }; }
  }

  return {
    getMessages(orderId) { return _read(orderId); },

    sendMessage(orderId, text, sender, senderName, senderAvatar, image) {
      if ((!text || !text.trim()) && !image) return null;
      const cust = _getCustomerProfile(orderId);
      const resolvedName = senderName || (sender === 'admin' ? 'Digispex Support' : cust.name);
      const resolvedAvatar = senderAvatar || (sender === 'customer' ? cust.avatar : '');
      const msg = {
        id: 'm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        sender,
        senderName: resolvedName,
        senderAvatar: resolvedAvatar,
        text: (text || '').trim(),
        image: image || null,
        read: false,
        ts: Date.now(),
      };
      const arr = _read(orderId);
      arr.push(msg);
      _write(orderId, arr);
      return msg;
    },

    sendCustomer(orderId, text, image) {
      const user = _uid(orderId);
      const msg = this.sendMessage(orderId, text, 'customer', user.name, user.avatar, image);
      if (msg && typeof NOTIFY !== 'undefined') {
        NOTIFY.pushCustomerMsg(orderId, text || '[Photo]');
      }
      // Sync to Supabase
      if (typeof SB !== 'undefined' && typeof SB.pushMessage === 'function') {
        const cloudBody = image
          ? JSON.stringify({ text: text || 'Photo', image })
          : (text || '');
        SB.pushMessage(orderId, 'customer', cloudBody)
          .catch(e => console.warn('[CHAT] Supabase sync failed:', e));
      }
      return msg;
    },

    sendAdmin(orderId, text, targetUserId, image) {
      const msg = this.sendMessage(orderId, text, 'admin', 'Digispex Support', '', image);
      if (msg && typeof NOTIFY !== 'undefined') {
        // Ensure we have the customer's real Supabase UUID
        const resolveAndNotify = async () => {
          let uid = targetUserId;
          if (!uid && window.SBClient) {
            const { data } = await window.SBClient
              .from('orders')
              .select('user_id')
              .eq('id', orderId)
              .single();
            uid = data?.user_id;
          }
          const notifyText = image ? (text ? `[Photo] ${text}` : 'Sent a photo of your delivered product') : text;
          if (uid) NOTIFY.pushSellerReply(orderId, notifyText, uid);
        };
        resolveAndNotify();
      }
      // Sync to Supabase
      if (typeof SB !== 'undefined' && typeof SB.pushMessage === 'function') {
        const cloudBody = image
          ? JSON.stringify({ text: text || 'Delivery Photo', image, isDeliveryProof: true })
          : (text || '');
        SB.pushMessage(orderId, 'admin', cloudBody)
          .catch(e => console.warn('[CHAT] Supabase sync failed:', e));
      }
      return msg;
    },

    markAdminRead(orderId) {
      const arr = _read(orderId).map(m => m.sender === 'admin' ? { ...m, read: true } : m);
      _write(orderId, arr);
    },

    markCustomerRead(orderId) {
      const arr = _read(orderId).map(m => m.sender === 'customer' ? { ...m, read: true } : m);
      _write(orderId, arr);
    },

    unreadAdminCount(orderId) {
      return _read(orderId).filter(m => m.sender === 'admin' && !m.read).length;
    },

    totalUnread() {
      let count = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('ds_chat_')) {
          try {
            count += JSON.parse(localStorage.getItem(k) || '[]')
              .filter(m => m.sender === 'customer' && !m.read).length;
          } catch { }
        }
      }
      return count;
    },

    getAllConversations() {
      const convs = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('ds_chat_')) {
          try {
            const orderId = k.replace('ds_chat_', '');
            const arr = JSON.parse(localStorage.getItem(k) || '[]');
            if (arr.length) {
              const last = arr[arr.length - 1];
              const unread = arr.filter(m => m.sender === 'customer' && !m.read).length;
              convs.push({ orderId, lastMsg: last, unread, count: arr.length });
            }
          } catch { }
        }
      }
      return convs.sort((a, b) => (b.lastMsg?.ts || 0) - (a.lastMsg?.ts || 0));
    },

    async syncMessages(orderId) {
      if (typeof SB === 'undefined' || !SB.getMessages) return;
      console.log('[CHAT] Syncing messages for:', orderId);
      const cloudMsgs = await SB.getMessages(orderId);
      if (!cloudMsgs) return;

      const cust = _getCustomerProfile(orderId);
      const localMsgs = _read(orderId);
      const merged = [...localMsgs];

      cloudMsgs.forEach(cm => {
        let bodyText = cm.body || '';
        let bodyImg = null;
        if (typeof cm.body === 'string' && cm.body.startsWith('{"') && cm.body.includes('"image":')) {
          try {
            const parsed = JSON.parse(cm.body);
            bodyText = parsed.text || '';
            bodyImg = parsed.image || null;
          } catch(e) {}
        }

        // Deduplication by content and approximate timestamp
        const exists = merged.some(lm => {
          if (bodyImg && lm.image) {
            return Math.abs(lm.ts - new Date(cm.created_at).getTime()) < 10000;
          }
          return lm.text === bodyText && Math.abs(lm.ts - new Date(cm.created_at).getTime()) < 5000;
        });
        if (!exists) {
          merged.push({
            id: cm.id || ('m_cl_' + Date.now()),
            sender: cm.sender,
            senderName: cm.sender === 'admin' ? 'Digispex Support' : cust.name,
            senderAvatar: cm.sender === 'admin' ? '' : cust.avatar,
            text: bodyText,
            image: bodyImg,
            read: true, // If we pulled it, we mark it read locally
            ts: new Date(cm.created_at).getTime()
          });
        }
      });

      merged.sort((a, b) => a.ts - b.ts);
      _write(orderId, merged);
      return merged;
    }
  };
})();

// Shared Utilities

function _escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function _fmtTime(ts) {
  return new Date(ts).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' });
}

function _fmtDate(ts) {
  const d = new Date(ts);
  const today = new Date();
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
}

function _fmtOrderDate(val) {
  if (!val) return 'â€”';
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const yyyy = d.getFullYear();
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${mm}/${dd}/${yyyy}, ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
}

function _relMsgTime(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  const h = Math.floor(diff / 3600000);
  const d = Math.floor(diff / 86400000);
  if (m < 1) return 'Just now';
  if (m < 60) return m + 'm ago';
  if (h < 24) return h + 'h ago';
  return d + 'd ago';
}

// Customer Chat Modal Functionality

let _chatCurrentOrder = null;
let _chatPollTimer = null;
let _chatLastCount = 0;

function openChat(orderId) {
  _chatCurrentOrder = orderId;
  CHAT.markAdminRead(orderId);
  _chatLastCount = CHAT.getMessages(orderId).length;

  const cust = _getCustomerProfile(orderId);
  const modal = document.getElementById('chatModal');
  const title = document.getElementById('chatModalTitle');
  const tag = document.getElementById('chatOrderTag');
  const chip = document.getElementById('chatCustomerChip');

  if (title) title.textContent = 'Order #' + orderId;
  if (tag) tag.textContent = 'Order #' + orderId;
  if (chip) {
    chip.innerHTML = `
      <div class="chat-chip-avatar">
        ${cust.avatar ? `<img src="${cust.avatar}" class="chat-chip-img" onerror="this.parentElement.textContent='${cust.initials}'">` : cust.initials}
      </div>
      <span class="chat-chip-name" title="Chatting as ${cust.name}">${_escHtml(cust.name)}</span>
    `;
  }
  if (modal) modal.classList.add('open');

  _renderChat();
  
  // Pull fresh messages from cloud
  CHAT.syncMessages(orderId).then(() => {
    _renderChat();
    _chatLastCount = CHAT.getMessages(orderId).length;
  });

  clearInterval(_chatPollTimer);
  _chatPollTimer = setInterval(() => {
    if (!_chatCurrentOrder) return;
    CHAT.syncMessages(_chatCurrentOrder).then(() => {
      const msgs = CHAT.getMessages(_chatCurrentOrder);
      if (msgs.length !== _chatLastCount) {
        _chatLastCount = msgs.length;
        CHAT.markAdminRead(_chatCurrentOrder);
        _renderChat();
        _refreshBell();
      }
    });
  }, 2500);

  setTimeout(() => document.getElementById('chatInput')?.focus(), 100);
}

function closeChat() {
  clearInterval(_chatPollTimer);
  _chatCurrentOrder = null;
  const modal = document.getElementById('chatModal');
  if (modal) modal.classList.remove('open');
  _refreshBell();
}

function _buildChatBubbles(messages, perspective, orderId) {
  if (!messages.length) return '';

  let html = '';
  let lastDateLabel = '';
  const cust = _getCustomerProfile(orderId);

  messages.forEach((m, idx) => {
    const dateLabel = _fmtDate(m.ts);
    if (dateLabel !== lastDateLabel) {
      html += `<div class="chat-date-sep"><span>${dateLabel}</span></div>`;
      lastDateLabel = dateLabel;
    }

    const isSelf = perspective === 'customer'
      ? m.sender === 'customer'
      : m.sender === 'admin';

    const isFirst = idx === 0 || messages[idx - 1].sender !== m.sender;
    const isLast = idx === messages.length - 1 || messages[idx + 1].sender !== m.sender;

    const side = isSelf ? 'chat-self' : 'chat-other';
    const radius = isSelf ? 'bubble-self' : 'bubble-other';

    // Resolved customer name
    const custDisplayName = (cust.name && cust.name !== 'Customer')
      ? cust.name
      : (m.senderName && m.senderName !== 'Customer' ? m.senderName : 'Customer');

    let displayName = '';
    if (perspective === 'admin') {
      displayName = isSelf ? 'You (Support)' : custDisplayName;
    } else {
      displayName = isSelf ? `You (${custDisplayName})` : 'Digispex Support';
    }

    // Avatar rendering
    let avatarHtml = '';
    if (isFirst) {
      if (m.sender === 'customer') {
        const avatarUrl = cust.avatar || m.senderAvatar || '';
        if (avatarUrl) {
          avatarHtml = `<div class="chat-avatar chat-avatar-img-wrap" title="${_escHtml(custDisplayName)}">
            <img src="${avatarUrl}" alt="${cust.initials}" class="chat-avatar-img" onerror="this.parentElement.className='chat-avatar chat-avatar-customer';this.parentElement.textContent='${cust.initials}'">
          </div>`;
        } else {
          avatarHtml = `<div class="chat-avatar chat-avatar-customer" title="${_escHtml(custDisplayName)}">${cust.initials}</div>`;
        }
      } else {
        avatarHtml = `<div class="chat-avatar chat-avatar-admin" title="Digispex Support">DS</div>`;
      }
    } else {
      avatarHtml = `<div class="chat-avatar-spacer"></div>`;
    }

    const readMark = isSelf && isLast
      ? `<span class="chat-read-mark${m.read ? ' read' : ''}">
           <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
         </span>`
      : '';

    const imageHtml = m.image ? `
      <div class="chat-bubble-photo-wrap" onclick="openChatImageViewer(this.querySelector('img').src)">
        <div class="chat-delivery-proof-badge">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
          Proof of Delivery
        </div>
        <img src="${m.image}" alt="Delivered product photo" class="chat-bubble-photo" loading="lazy">
        <div class="chat-photo-expand-btn">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>
          Click to view photo
        </div>
      </div>` : '';

    html += `
      <div class="chat-row ${side}">
        ${avatarHtml}
        <div class="chat-msg-col">
          ${isFirst ? `<div class="chat-sender-name">${_escHtml(displayName)}</div>` : ''}
          <div class="chat-bubble ${radius}${m.image ? ' has-photo' : ''}" title="${_fmtTime(m.ts)}">
            ${imageHtml}
            ${m.text ? `<div class="chat-bubble-text">${_escHtml(m.text)}</div>` : ''}
          </div>
          ${isLast ? `<div class="chat-meta">${_fmtTime(m.ts)}${readMark}</div>` : ''}
        </div>
      </div>`;
  });

  return html;
}

function _renderChat() {
  const messages = CHAT.getMessages(_chatCurrentOrder);
  const container = document.getElementById('chatMessages');
  if (!container) return;

  if (!messages.length) {
    container.innerHTML = `
      <div class="chat-empty-state">
        <div class="chat-empty-icon-wrap">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        </div>
        <div class="chat-empty-title">No messages yet</div>
        <div class="chat-empty-sub">Send us a message and our team will get back to you</div>
      </div>`;
    return;
  }

  container.innerHTML = _buildChatBubbles(messages, 'customer', _chatCurrentOrder);
  container.scrollTop = container.scrollHeight;
}

function sendChatMessage() {
  const input = document.getElementById('chatInput');
  const text = input ? input.value.trim() : '';
  if (!text || !_chatCurrentOrder) return;

  CHAT.sendCustomer(_chatCurrentOrder, text);
  input.value = '';
  input.style.height = 'auto';
  _chatLastCount++;
  _renderChat();
  _renderMsgBadge();
}

function chatInputKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendChatMessage();
  }
}

function chatInputAutoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 110) + 'px';
}

function _renderMsgBadge() {
  const badge = document.getElementById('msgBadge');
  if (!badge) return;
  try {
    const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
    const prefix = user && user.id ? `ds_u_${user.id}_` : 'ds_guest_';
    const orders = JSON.parse(localStorage.getItem(prefix + 'orders') || '[]');
    let count = 0;
    orders.forEach(o => { count += CHAT.unreadAdminCount(o.id); });
    badge.textContent = count > 9 ? '9+' : String(count);
    badge.style.display = count > 0 ? 'flex' : 'none';
  } catch { }
}

// Admin Chat Modal Functionality

let _adminChatOrder = null;
let _adminChatUserId = null;
let _adminChatOrderData = null;
let _adminChatPollTimer = null;
let _adminChatLastCount = 0;

function openAdminChat(orderId, userId) {
  _adminChatOrder = orderId;
  _adminChatUserId = userId || null;
  CHAT.markCustomerRead(orderId);
  _adminChatLastCount = CHAT.getMessages(orderId).length;

  _adminChatOrderData = _resolveOrder(orderId);
  if (_adminChatOrderData && !_adminChatUserId) {
    _adminChatUserId = _adminChatOrderData.userId || _adminChatOrderData.user_id || null;
  }

  const cust = _getCustomerProfile(orderId, _adminChatUserId);

  const modal = document.getElementById('adminChatModal');
  const title = document.getElementById('adminChatTitle');
  const tag = document.getElementById('adminChatTag');
  const headerAvatar = document.getElementById('adminChatCustomerAvatar');
  const headerName = document.getElementById('adminChatCustomerName');
  const headerSub = document.getElementById('adminChatCustomerSub');

  if (headerAvatar) {
    headerAvatar.innerHTML = cust.avatar
      ? `<img src="${cust.avatar}" alt="${_escHtml(cust.name)}" class="admin-chat-cust-avatar-img" onerror="this.parentElement.textContent='${cust.initials}'">`
      : cust.initials;
  }
  if (headerName) headerName.textContent = cust.name;
  if (headerSub) headerSub.innerHTML = `<span>Order #${orderId}</span> &middot; <span class="admin-chat-badge-verified">&#9679; Active Customer</span>`;

  if (title) title.textContent = 'Order #' + orderId + '  ·  ' + cust.name;
  if (tag) tag.textContent = 'Order #' + orderId;
  if (modal) modal.classList.add('open');

  _renderAdminOrderContext(_adminChatOrderData, cust);
  _renderAdminChat();

  // Pull fresh messages from cloud
  CHAT.syncMessages(orderId).then(() => {
    _renderAdminChat();
    _adminChatLastCount = CHAT.getMessages(orderId).length;
  });

  clearInterval(_adminChatPollTimer);
  _adminChatPollTimer = setInterval(() => {
    if (!_adminChatOrder) return;
    CHAT.syncMessages(_adminChatOrder).then(() => {
      const msgs = CHAT.getMessages(_adminChatOrder);
      if (msgs.length !== _adminChatLastCount) {
        _adminChatLastCount = msgs.length;
        CHAT.markCustomerRead(_adminChatOrder);
        _renderAdminChat();
      }
    });
  }, 2500);

  setTimeout(() => document.getElementById('adminChatInput')?.focus(), 100);
}

function _renderAdminOrderContext(order, custProfile) {
  const metaEl = document.getElementById('adminChatMeta');
  const itemsEl = document.getElementById('adminChatItems');
  const chipsEl = document.getElementById('adminChatChips');

  const prof = custProfile || _getCustomerProfile(order?.id, order?.userId || order?.user_id);

  if (!order && !prof) {
    if (metaEl) metaEl.innerHTML = '<div class="acs-empty">Order details unavailable</div>';
    if (itemsEl) itemsEl.innerHTML = '';
    if (chipsEl) chipsEl.innerHTML = '';
    return;
  }

  const statusColor = {
    processing: '#f59e0b', shipped: '#3b82f6', delivered: '#22c55e',
    cancelled: '#ef4444', received: '#2563eb',
  }[order?.status || 'processing'] || '#2563eb';

  if (metaEl) {
    metaEl.innerHTML = `
      <div class="acs-profile-card">
        <div class="acs-profile-avatar-wrap">
          ${prof.avatar
            ? `<img src="${prof.avatar}" alt="${_escHtml(prof.name)}" class="acs-profile-avatar-img" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
               <div class="acs-profile-avatar-initials" style="display:none">${prof.initials}</div>`
            : `<div class="acs-profile-avatar-initials">${prof.initials}</div>`
          }
          <span class="acs-profile-status-dot" title="Active Customer"></span>
        </div>
        <div class="acs-profile-info">
          <div class="acs-profile-name" title="${_escHtml(prof.name)}">${_escHtml(prof.name)}</div>
          <div class="acs-profile-badge">Customer Profile</div>
        </div>
      </div>
      <div class="acs-meta-row">
        <span class="acs-meta-label">Customer</span>
        <span class="acs-meta-val" style="font-weight:700;color:var(--text)">${_escHtml(prof.name)}</span>
      </div>
      ${prof.email ? `
      <div class="acs-meta-row">
        <span class="acs-meta-label">Email</span>
        <span class="acs-meta-val acs-addr" style="font-size:0.75rem" title="${_escHtml(prof.email)}">${_escHtml(prof.email)}</span>
      </div>` : ''}
      ${prof.phone ? `
      <div class="acs-meta-row">
        <span class="acs-meta-label">Phone</span>
        <span class="acs-meta-val">${_escHtml(prof.phone)}</span>
      </div>` : ''}
      <div class="acs-meta-row">
        <span class="acs-meta-label">Date</span>
        <span class="acs-meta-val">${_escHtml(_fmtOrderDate(order?.date || order?.created_at))}</span>
      </div>
      <div class="acs-meta-row">
        <span class="acs-meta-label">Status</span>
        <span class="acs-status-chip" style="background:${statusColor}1a;color:${statusColor};border-color:${statusColor}44">
          ${order?.status || 'processing'}
        </span>
      </div>
      <div class="acs-meta-row">
        <span class="acs-meta-label">Total</span>
        <span class="acs-meta-val acs-total">&#8369;${_escHtml(String(order?.total || '0'))}</span>
      </div>
      ${order?.payment ? `
      <div class="acs-meta-row">
        <span class="acs-meta-label">Payment</span>
        <span class="acs-meta-val">${_escHtml(order.payment)}</span>
      </div>` : ''}
      ${(order?.address || prof.address) ? `
      <div class="acs-meta-row acs-addr-row">
        <span class="acs-meta-label">Ship to</span>
        <span class="acs-meta-val acs-addr">${_escHtml(order?.address || prof.address)}</span>
      </div>` : ''}
      ${order?.additionalInfo ? `
      <div class="acs-meta-row acs-addr-row">
        <span class="acs-meta-label">Add. Info</span>
        <span class="acs-meta-val acs-addr" style="color:var(--accent3)">${_escHtml(order.additionalInfo)}</span>
      </div>` : ''}`;
  }

  const items = order?.items || [];
  if (itemsEl) {
    if (!items.length) {
      itemsEl.innerHTML = '<div class="acs-empty">No items recorded</div>';
    } else {
      itemsEl.innerHTML = items.map(item => `
        <div class="acs-item">
          <div class="acs-item-name">${_escHtml(item.name || '—')}</div>
          <div class="acs-item-meta">
            <span class="acs-item-qty">x${item.qty || 1}</span>
            ${item.price ? `<span class="acs-item-price">&#8369;${(item.price * (item.qty || 1) * 57).toLocaleString()}</span>` : ''}
          </div>
        </div>`).join('');
    }
  }

  if (chipsEl) {
    const custFirstName = (prof.name || 'Customer').split(' ')[0];
    const orderNum = order?.id || '';

    const genericChips = [
      { label: '📸 Delivery Proof', text: `Hi ${custFirstName}, your order ${orderNum} has been delivered! Attached is the photo of your delivered package and product. Thank you for choosing Digispex!` },
      { label: 'Greeting', text: `Hi ${custFirstName}, thank you for reaching out. How can I assist you with your order?` },
      { label: 'Processing', text: `Hi ${custFirstName}, your order ${orderNum} is currently being processed by our assembly team. We will notify you when it ships.` },
      { label: 'Shipping update', text: `Hi ${custFirstName}, your order ${orderNum} has been shipped and is on its way. Delivery usually takes 2–5 business days.` },
      { label: 'Delivered', text: `Hi ${custFirstName}, your order ${orderNum} has been delivered! We hope you love your new setup. Let us know if you need any technical assistance.` },
      { label: 'Apology', text: `Hi ${custFirstName}, we apologize for any inconvenience caused. We are checking on this right away and will resolve it for you.` },
    ];

    const productChips = items.slice(0, 4).map(item => ({
      label: item.name.length > 22 ? item.name.slice(0, 22) + '...' : item.name,
      text: `Hi ${custFirstName}, regarding your ${item.name}${item.qty > 1 ? ' (x' + item.qty + ')' : ''}: `,
      isContinue: true,
    }));

    const allChips = [...productChips, ...genericChips];

    chipsEl.innerHTML = allChips.map((c, idx) => `
      <button class="acs-chip" onclick="adminChatQuickReply(${idx})" data-chip-idx="${idx}" title="${_escHtml(c.text)}">
        ${_escHtml(c.label)}
      </button>`).join('');

    chipsEl._chips = allChips;
  }
}

function closeAdminChat() {
  clearInterval(_adminChatPollTimer);
  _adminChatOrder = null;
  clearAdminChatPhoto();
  closeAdminCameraModal();
  const modal = document.getElementById('adminChatModal');
  if (modal) modal.classList.remove('open');
  if (typeof renderAdminMessages === 'function') renderAdminMessages();
}

function _renderAdminChat() {
  const messages = CHAT.getMessages(_adminChatOrder);
  const container = document.getElementById('adminChatMessages');
  if (!container) return;

  if (!messages.length) {
    container.innerHTML = `
      <div class="chat-empty-state">
        <div class="chat-empty-icon-wrap">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        </div>
        <div class="chat-empty-title">No messages yet</div>
        <div class="chat-empty-sub">No messages from customer for this order</div>
      </div>`;
    return;
  }

  container.innerHTML = _buildChatBubbles(messages, 'admin', _adminChatOrder);
  container.scrollTop = container.scrollHeight;
}

function sendAdminReply() {
  const input = document.getElementById('adminChatInput');
  const text = input ? input.value.trim() : '';
  const img = _adminChatPendingImage;
  if (!text && !img) return;
  if (!_adminChatOrder) return;

  CHAT.sendAdmin(_adminChatOrder, text, _adminChatUserId, img);
  if (input) {
    input.value = '';
    input.style.height = 'auto';
  }
  clearAdminChatPhoto();
  _adminChatLastCount++;
  _renderAdminChat();
}

function adminChatKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendAdminReply();
  }
}

function adminChatQuickReply(idx) {
  const chipsEl = document.getElementById('adminChatChips');
  const chips = chipsEl?._chips;
  if (!chips || !chips[idx]) return;

  const chip = chips[idx];
  const input = document.getElementById('adminChatInput');
  if (!input) return;

  input.value = chip.text;
  chatInputAutoResize(input);
  input.focus();

  const len = input.value.length;
  input.setSelectionRange(len, len);
}

// Admin Message List Logic

function renderAdminMessages() {
  const convs = CHAT.getAllConversations();
  const el = document.getElementById('adminMsgList');
  if (!el) return;

  if (!convs.length) {
    el.innerHTML = `
      <div class="chat-empty-state" style="padding:3rem 1rem">
        <div class="chat-empty-icon-wrap">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        </div>
        <div class="chat-empty-title">No customer messages</div>
        <div class="chat-empty-sub">Customer messages will appear here</div>
      </div>`;
    return;
  }

  el.innerHTML = convs.map(c => {
    const custProfile = _getCustomerProfile(c.orderId);
    const lastSender = c.lastMsg?.sender === 'admin' ? 'You' : (custProfile.name || c.lastMsg?.senderName || 'Customer');
    const preview = _escHtml((c.lastMsg?.text || '').slice(0, 55)) + ((c.lastMsg?.text || '').length > 55 ? '...' : '');
    const avatarHtml = custProfile.avatar
      ? `<img src="${custProfile.avatar}" alt="${custProfile.initials}" class="admin-msg-avatar-img" onerror="this.style.display='none';this.parentElement.textContent='${custProfile.initials}'">`
      : custProfile.initials;

    return `
      <div class="admin-msg-item${c.unread ? ' has-unread' : ''}" onclick="openAdminChat('${c.orderId}')">
        <div class="admin-msg-avatar">${avatarHtml}</div>
        <div class="admin-msg-content">
          <div class="admin-msg-top">
            <span class="admin-msg-customer-name">${_escHtml(custProfile.name)}</span>
            <span class="admin-msg-time">${_relMsgTime(c.lastMsg?.ts)}</span>
          </div>
          <div class="admin-msg-order-line">
            <span class="admin-msg-order-tag">Order #${c.orderId}</span>
          </div>
          <div class="admin-msg-preview">
            <span class="admin-msg-sender-prefix">${lastSender}:</span>
            ${preview}
          </div>
        </div>
        ${c.unread ? `<div class="admin-msg-unread-badge">${c.unread}</div>` : ''}
      </div>`;
  }).join('');
}

/**
 * Global Real-time Message Handler
 * Called by NOTIFY.initRealtimeSync via SB.initRealtime
 */
function handleIncomingRealtimeMessage(msg) {
  if (!msg) return;
  const orderId = msg.order_id || msg.orderId;
  if (!orderId) return;
  console.log('[CHAT] Real-time message received:', orderId, msg);

  // Directly parse and inject the message into local storage immediately
  if (msg.body && msg.sender) {
    let bodyText = msg.body;
    let bodyImg = null;
    if (typeof msg.body === 'string' && msg.body.startsWith('{"') && msg.body.includes('"image":')) {
      try {
        const parsed = JSON.parse(msg.body);
        bodyText = parsed.text || '';
        bodyImg = parsed.image || null;
      } catch (_) {}
    }

    const cust = _getCustomerProfile(orderId);
    const localMsgs = _read(orderId);
    const exists = localMsgs.some(lm => {
      if (msg.id && lm.id === msg.id) return true;
      if (bodyImg && lm.image) {
        return Math.abs((lm.ts || 0) - new Date(msg.created_at || Date.now()).getTime()) < 10000;
      }
      return lm.text === bodyText && Math.abs((lm.ts || 0) - new Date(msg.created_at || Date.now()).getTime()) < 5000;
    });

    if (!exists) {
      localMsgs.push({
        id: msg.id || ('m_rt_' + Date.now()),
        sender: msg.sender,
        senderName: msg.sender === 'admin' ? 'Digispex Support' : cust.name,
        senderAvatar: msg.sender === 'admin' ? '' : cust.avatar,
        text: bodyText,
        image: bodyImg,
        read: (_chatCurrentOrder === orderId && msg.sender === 'admin') || (_adminChatOrder === orderId && msg.sender === 'customer'),
        ts: msg.created_at ? new Date(msg.created_at).getTime() : Date.now()
      });
      localMsgs.sort((a, b) => a.ts - b.ts);
      _write(orderId, localMsgs);
    }

    // Refresh UI immediately
    if (_chatCurrentOrder === orderId) {
      _chatLastCount = localMsgs.length;
      CHAT.markAdminRead(orderId);
      _renderChat();
    }
    if (_adminChatOrder === orderId) {
      _adminChatLastCount = localMsgs.length;
      CHAT.markCustomerRead(orderId);
      _renderAdminChat();
    }
    _renderMsgBadge();
    if (typeof renderAdminMessages === 'function') renderAdminMessages();
  }

  // Also sync the specific conversation from DB for eventual consistency
  CHAT.syncMessages(orderId).then(() => {
    if (_chatCurrentOrder === orderId) {
      _chatLastCount = CHAT.getMessages(orderId).length;
      CHAT.markAdminRead(orderId);
      _renderChat();
    }
    if (_adminChatOrder === orderId) {
      _adminChatLastCount = CHAT.getMessages(orderId).length;
      CHAT.markCustomerRead(orderId);
      _renderAdminChat();
    }
    _renderMsgBadge();
    if (typeof renderAdminMessages === 'function') renderAdminMessages();
  });
}
window.handleIncomingRealtimeMessage = handleIncomingRealtimeMessage;

window.addEventListener('ds_message_received', (e) => {
  handleIncomingRealtimeMessage(e.detail);
});

// ══════════════════════════════════════════════════════
// ADMIN DELIVERY PHOTO & CAMERA CAPTURE FUNCTIONALITY
// ══════════════════════════════════════════════════════

let _adminChatPendingImage = null;
let _adminCameraStream = null;

/**
 * Compress image client-side to ensure fast uploads and low storage footprints
 */
function _compressChatImage(file, maxDimension = 1200, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      return reject(new Error('Invalid image file'));
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Triggers either device camera capture or file picker
 */
function triggerAdminDeliveryPhoto(mode) {
  if (mode === 'file') {
    const fileInp = document.getElementById('adminChatFileInput');
    if (fileInp) fileInp.click();
    return;
  }

  // Camera Mode: Check if touch/mobile or on desktop with getUserMedia
  const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  if (isTouchDevice || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    // Native mobile camera capture via <input capture="environment">
    const camInp = document.getElementById('adminChatCameraInput');
    if (camInp) camInp.click();
  } else {
    // On Desktop/Laptop: Open live viewfinder webcam modal
    openAdminCameraModal();
  }
}

/**
 * Handles file selected via file inputs
 */
async function handleAdminDeliveryPhotoSelected(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;

  try {
    if (typeof showToast === 'function') {
      showToast('Processing delivery photo...', 'info');
    }
    const dataUrl = await _compressChatImage(file);
    _adminChatPendingImage = dataUrl;

    const previewBar = document.getElementById('adminChatImgPreviewBar');
    const previewImg = document.getElementById('adminChatImgPreview');
    const previewSub = document.getElementById('adminChatImgPreviewSub');
    const chatInput = document.getElementById('adminChatInput');

    if (previewImg) previewImg.src = dataUrl;
    if (previewSub) {
      const sizeKb = Math.round((dataUrl.length * 3/4) / 1024);
      previewSub.textContent = `Attached (${sizeKb} KB) · Ready to send`;
    }
    if (previewBar) previewBar.style.display = 'flex';
    if (chatInput) {
      chatInput.placeholder = 'Add an optional note with this photo (e.g. Handed to customer)...';
      chatInput.focus();
    }
  } catch (err) {
    console.error('[CHAT] Photo processing failed:', err);
    if (typeof showToast === 'function') {
      showToast('Could not process photo. Please choose another image.', 'error');
    }
  } finally {
    if (input) input.value = '';
  }
}

/**
 * Supports Ctrl+V image pasting into chatbox
 */
async function handleAdminChatPaste(e) {
  const items = e.clipboardData && e.clipboardData.items;
  if (!items) return;

  for (let i = 0; i < items.length; i++) {
    if (items[i].type.indexOf('image') !== -1) {
      const file = items[i].getAsFile();
      if (file) {
        e.preventDefault();
        try {
          const dataUrl = await _compressChatImage(file);
          _adminChatPendingImage = dataUrl;
          const previewBar = document.getElementById('adminChatImgPreviewBar');
          const previewImg = document.getElementById('adminChatImgPreview');
          if (previewImg) previewImg.src = dataUrl;
          if (previewBar) previewBar.style.display = 'flex';
          if (typeof showToast === 'function') {
            showToast('Photo pasted from clipboard', 'success');
          }
        } catch(err) {
          console.error('[CHAT] Paste image error:', err);
        }
      }
      break;
    }
  }
}

/**
 * Removes currently pending delivery photo
 */
function clearAdminChatPhoto() {
  _adminChatPendingImage = null;
  const previewBar = document.getElementById('adminChatImgPreviewBar');
  const previewImg = document.getElementById('adminChatImgPreview');
  const chatInput = document.getElementById('adminChatInput');

  if (previewBar) previewBar.style.display = 'none';
  if (previewImg) previewImg.src = '';
  if (chatInput) chatInput.placeholder = 'Type reply or snap delivery photo...';
}

/**
 * Opens webcam live video feed for capturing delivery photos
 */
async function openAdminCameraModal() {
  const modal = document.getElementById('adminCameraModal');
  const video = document.getElementById('adminCameraVideo');
  if (!modal || !video) {
    document.getElementById('adminChatCameraInput')?.click();
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });
    _adminCameraStream = stream;
    video.srcObject = stream;
    modal.classList.add('open');
  } catch (err) {
    console.warn('[CHAT] getUserMedia not available or rejected, falling back to input:', err);
    if (typeof showToast === 'function') {
      showToast('Opening camera picker...', 'info');
    }
    const camInp = document.getElementById('adminChatCameraInput');
    if (camInp) camInp.click();
  }
}

/**
 * Stops camera stream and closes camera modal
 */
function closeAdminCameraModal() {
  if (_adminCameraStream) {
    try {
      _adminCameraStream.getTracks().forEach(t => t.stop());
    } catch(e) {}
    _adminCameraStream = null;
  }
  const modal = document.getElementById('adminCameraModal');
  if (modal) modal.classList.remove('open');
}

/**
 * Snaps still frame from camera video feed
 */
function snapAdminCameraPhoto() {
  const video = document.getElementById('adminCameraVideo');
  if (!video || !video.videoWidth) return;

  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  _adminChatPendingImage = dataUrl;

  const previewBar = document.getElementById('adminChatImgPreviewBar');
  const previewImg = document.getElementById('adminChatImgPreview');
  const previewSub = document.getElementById('adminChatImgPreviewSub');
  const chatInput = document.getElementById('adminChatInput');

  if (previewImg) previewImg.src = dataUrl;
  if (previewSub) previewSub.textContent = 'Photo captured · Ready to send';
  if (previewBar) previewBar.style.display = 'flex';
  if (chatInput) {
    chatInput.placeholder = 'Add an optional delivery note...';
    chatInput.focus();
  }

  closeAdminCameraModal();
  if (typeof showToast === 'function') {
    showToast('Delivery photo captured!', 'success');
  }
}

/**
 * Lightbox Viewer for Chat Photos
 */
function openChatImageViewer(src) {
  if (!src) return;
  const modal = document.getElementById('chatPhotoViewerModal');
  const img = document.getElementById('chatPhotoViewerImg');
  const dl = document.getElementById('chatPhotoDownloadBtn');

  if (img) img.src = src;
  if (dl) dl.href = src;
  if (modal) modal.classList.add('open');
}

function closeChatPhotoViewer() {
  const modal = document.getElementById('chatPhotoViewerModal');
  if (modal) modal.classList.remove('open');
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeChatPhotoViewer();
    closeAdminCameraModal();
  }
});

// Global Bindings
window.triggerAdminDeliveryPhoto = triggerAdminDeliveryPhoto;
window.handleAdminDeliveryPhotoSelected = handleAdminDeliveryPhotoSelected;
window.handleAdminChatPaste = handleAdminChatPaste;
window.clearAdminChatPhoto = clearAdminChatPhoto;
window.openAdminCameraModal = openAdminCameraModal;
window.closeAdminCameraModal = closeAdminCameraModal;
window.snapAdminCameraPhoto = snapAdminCameraPhoto;
window.openChatImageViewer = openChatImageViewer;
window.closeChatPhotoViewer = closeChatPhotoViewer;
;

// Product Reviews & Ratings (LocalStorage)

const REVIEWS_KEY = 'ds_reviews';

function _revRead()       { try { return JSON.parse(localStorage.getItem(REVIEWS_KEY)||'{}'); } catch { return {}; } }
function _revWrite(data)  { try { localStorage.setItem(REVIEWS_KEY, JSON.stringify(data)); } catch {} }

function getProductReviews(productId) { return (_revRead()[productId] || []); }

// Purchase Check
function _hasPurchased(productId) {
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.includes('orders')) continue;
    try {
      const orders = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(orders)) {
        for (const o of orders) {
          const pName = _getProductNameById(productId);
          if (o.items && pName && o.items.some(item => item.name === pName)) return o.id;
        }
      }
    } catch {}
  }
  return null;
}

function _getProductNameById(productId) {
  try { return (typeof getProduct === 'function') ? (getProduct(productId)||{}).name || null : null; } catch { return null; }
}

function _hasReviewed(productId) {
  const user = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
  if (!user) return false;
  return getProductReviews(productId).some(r => r.userId === user.id);
}

// Review Submission
function submitReview(productId) {
  const user = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
  if (!user)                    { _setRevErr(productId,'Please log in to leave a review.'); return; }
  const purchasedOrderId = _hasPurchased(productId);
  if (!purchasedOrderId)        { _setRevErr(productId,'You can only review products you have purchased.'); return; }
  if (_hasReviewed(productId))  { _setRevErr(productId,'You have already reviewed this product.'); return; }

  const form  = document.getElementById('reviewStarForm-'+productId);
  const textEl = document.getElementById('reviewText-'+productId);
  const sel   = form ? parseInt(form.dataset.selected||'0') : 0;
  const text  = textEl ? textEl.value.trim() : '';

  if (!sel || sel < 1) { _setRevErr(productId,'Please select a star rating.'); return; }
  if (!text || text.length < 5) { _setRevErr(productId,'Please write at least a few words.'); return; }

  const all   = _revRead();
  if (!all[productId]) all[productId] = [];

  const userAvatar = (user && (user.avatar || user.avatar_url)) || (user && user.id ? localStorage.getItem('ds_avatar_' + user.id) : '') || '';

  const review = {
    id: 'r_' + Date.now(),
    userId: user.id,
    name: user.name,
    avatar: userAvatar,
    rating: sel,
    text,
    ts: Date.now(),
    orderId: purchasedOrderId,
    productId: productId
  };
  all[productId].unshift(review);
  _revWrite(all);

  if (typeof SB !== 'undefined' && SB.pushReview) {
    SB.pushReview(review);
  }

  renderReviewSection(productId);
}

function _setRevErr(productId, msg) {
  const el = document.getElementById('reviewError-'+productId);
  if (!el) return;
  el.textContent = msg;
  el.style.display = msg ? 'block' : 'none';
}

// Star Input UI Logic
function setupStarInput(productId) {
  const form = document.getElementById('reviewStarForm-'+productId);
  if (!form) return;
  form.dataset.selected = '0';
  form.querySelectorAll('.star-input-btn').forEach(btn => {
    btn.addEventListener('mouseenter', () => {
      const n = parseInt(btn.dataset.star);
      form.querySelectorAll('.star-input-btn').forEach((s,i) => s.classList.toggle('star-hover', i < n));
    });
    btn.addEventListener('mouseleave', () => {
      const sel = parseInt(form.dataset.selected||'0');
      form.querySelectorAll('.star-input-btn').forEach((s,i) => { s.classList.remove('star-hover'); s.classList.toggle('star-active', i < sel); });
    });
    btn.addEventListener('click', () => {
      const n = parseInt(btn.dataset.star);
      form.dataset.selected = n;
      form.querySelectorAll('.star-input-btn').forEach((s,i) => s.classList.toggle('star-active', i < n));
    });
  });
}

function _starsHtml(rating, size) {
  const sz = size || 14;
  return '<span class="stars-display" style="font-size:'+sz+'px">'
    + [1,2,3,4,5].map(i => '<span class="star-d '+(i<=rating?'star-filled':'star-empty')+'"></span>').join('')
    + '</span>';
}

function _avgRating(reviews) {
  if (!reviews.length) return 0;
  return reviews.reduce((s,r)=>s+r.rating,0) / reviews.length;
}

function _escH(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// Sync Reviews from Order Rating
function addBatchReviewFromOrder(orderId, rating, feedback) {
  const user = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
  if (!user) return;

  // Find the order
  let order = null;
  const prefix = user && user.id ? `ds_u_${user.id}_` : 'ds_guest_';
  try {
    const orders = JSON.parse(localStorage.getItem(prefix + 'orders') || '[]');
    order = orders.find(o => o.id === orderId);
  } catch (e) {
    console.error('[Reviews] Failed to find order for batch review:', e);
    return;
  }

  if (!order || !order.items) return;

  const all = _revRead();
  let changed = false;

  order.items.forEach(item => {
    const pid = item.productId || item.id;
    if (!pid) return;

    // Skip if already reviewed by this user
    if (all[pid] && all[pid].some(r => r.userId === user.id)) return;

    if (!all[pid]) all[pid] = [];
    
    const userAvatar = (user && (user.avatar || user.avatar_url)) || (user && user.id ? localStorage.getItem('ds_avatar_' + user.id) : '') || '';
    const review = {
      id: 'r_batch_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      userId: user.id,
      name: user.name,
      avatar: userAvatar,
      rating: rating,
      text: feedback || 'Great product!',
      ts: Date.now(),
      orderId: orderId,
      productId: pid
    };
    all[pid].unshift(review);
    changed = true;

    // Sync individual review to database
    if (typeof SB !== 'undefined' && SB.pushReview) {
      SB.pushReview(review);
    }
  });

  if (changed) {
    _revWrite(all);
    console.log('[Reviews] Batch reviews added for order:', orderId);
  }
}

// Avatar Resolution & Fetching
function _resolveReviewAvatar(r) {
  if (!r) return '';
  // 1. Direct avatar property on review object
  if (r.avatar && typeof r.avatar === 'string' && r.avatar.trim()) return r.avatar.trim();
  if (r.avatar_url && typeof r.avatar_url === 'string' && r.avatar_url.trim()) return r.avatar_url.trim();

  // 2. Direct lookup by userId in localStorage
  if (r.userId) {
    const av = localStorage.getItem('ds_avatar_' + r.userId);
    if (av) return av;
  }

  // 3. Lookup against currently logged in user (by id or by name)
  try {
    const cur = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
    if (cur) {
      const matchId = r.userId && cur.id === r.userId;
      const matchName = r.name && cur.name && (cur.name.trim().toLowerCase() === r.name.trim().toLowerCase());
      if (matchId || matchName) {
        const curAv = cur.avatar || cur.avatar_url || (cur.id ? localStorage.getItem('ds_avatar_' + cur.id) : '');
        if (curAv) return curAv;
      }
    }
  } catch {}

  // 4. Try resolving through orders in localStorage
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.includes('orders')) continue;
      const orders = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(orders)) {
        for (const o of orders) {
          if (!o) continue;
          const matchOrder = r.orderId && o.id === r.orderId;
          const matchCustName = r.name && (
            (o.customer && o.customer.trim().toLowerCase() === r.name.trim().toLowerCase()) ||
            (o.customer_name && o.customer_name.trim().toLowerCase() === r.name.trim().toLowerCase()) ||
            (o.customerName && o.customerName.trim().toLowerCase() === r.name.trim().toLowerCase())
          );
          if (matchOrder || matchCustName) {
            const uid = o.userId || o.user_id;
            if (uid) {
              const av = localStorage.getItem('ds_avatar_' + uid);
              if (av) return av;
            }
            if (o.customerAvatar) return o.customerAvatar;
          }
        }
      }
    }
  } catch {}

  // 5. Check other reviews from the same author that may have cached avatar
  try {
    const allRevs = _revRead();
    for (const pid in allRevs) {
      const match = (allRevs[pid] || []).find(x => x && (x.avatar || x.avatar_url) && ((r.userId && x.userId === r.userId) || (r.name && x.name && x.name.trim().toLowerCase() === r.name.trim().toLowerCase())));
      if (match && (match.avatar || match.avatar_url)) {
        return match.avatar || match.avatar_url;
      }
    }
  } catch {}

  // 6. Look in ds_profiles or ds_users if present
  try {
    const profs = JSON.parse(localStorage.getItem('ds_profiles') || '[]');
    if (Array.isArray(profs)) {
      const p = profs.find(x => (r.userId && x.id === r.userId) || (r.name && x.name && x.name.trim().toLowerCase() === r.name.trim().toLowerCase()));
      if (p && (p.avatar_url || p.avatar)) return p.avatar_url || p.avatar;
    }
  } catch {}

  return '';
}

function _updateReviewAvatarElements(productId) {
  const container = document.getElementById('reviewSection-' + productId);
  if (!container) return;
  const reviews = getProductReviews(productId);
  reviews.forEach(r => {
    const item = container.querySelector('.rev-item[data-review-id="' + r.id + '"]');
    if (!item) return;
    const av = _resolveReviewAvatar(r);
    if (av) {
      const avWrap = item.querySelector('.rev-author-avatar');
      if (avWrap && !avWrap.querySelector('img')) {
        const initial = (r.name && r.name.trim()) ? r.name.trim().charAt(0).toUpperCase() : 'C';
        avWrap.className = 'rev-author-avatar rev-author-avatar-has-img';
        avWrap.innerHTML = '<img src="' + _escH(av) + '" alt="' + _escH(r.name) + '" class="rev-author-avatar-img" onerror="this.onerror=null;this.parentElement.className=\'rev-author-avatar\';this.parentElement.textContent=\'' + initial + '\';">';
      }
    }
  });
}

async function _fetchMissingReviewAvatars(reviews, productId) {
  if (!window.SBClient || !reviews || !reviews.length) return;
  const missing = reviews.filter(r => !_resolveReviewAvatar(r));
  if (!missing.length) return;

  const userIds = [...new Set(missing.map(r => r.userId).filter(Boolean))];
  const names = [...new Set(missing.map(r => r.name).filter(Boolean))];

  try {
    let fetched = [];
    if (userIds.length) {
      const { data } = await window.SBClient.from('profiles').select('id, name, avatar_url').in('id', userIds);
      if (data && data.length) fetched = fetched.concat(data);
    }
    if (names.length && (!fetched.length || fetched.length < missing.length)) {
      const { data: nameMatches } = await window.SBClient.from('profiles').select('id, name, avatar_url').in('name', names);
      if (nameMatches && nameMatches.length) {
        nameMatches.forEach(nm => {
          if (!fetched.some(f => f.id === nm.id)) fetched.push(nm);
        });
      }
    }

    if (fetched.length) {
      let updatedAny = false;
      fetched.forEach(prof => {
        if (prof.avatar_url) {
          if (prof.id) localStorage.setItem('ds_avatar_' + prof.id, prof.avatar_url);
          updatedAny = true;
        }
      });

      if (updatedAny) {
        const all = _revRead();
        let changed = false;
        (all[productId] || []).forEach(r => {
          if (!r.avatar) {
            const av = _resolveReviewAvatar(r);
            if (av) { r.avatar = av; changed = true; }
          }
        });
        if (changed) _revWrite(all);

        _updateReviewAvatarElements(productId);
      }
    }
  } catch (err) {
    console.warn('[Reviews] Profiles fetch error:', err);
  }
}

// Rendering Logic
function renderReviewSection(productId) {
  const container = document.getElementById('reviewSection-'+productId);
  if (!container) return;

  const reviews = getProductReviews(productId);
  const avg     = _avgRating(reviews);
  const count   = reviews.length;
  const user    = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
  const purchased   = _hasPurchased(productId);
  const reviewed    = _hasReviewed(productId);

  const breakdown = [5,4,3,2,1].map(star => {
    const n = reviews.filter(r=>r.rating===star).length;
    return { star, n, pct: count > 0 ? Math.round((n/count)*100) : 0 };
  });

  let html = '<div class="review-section-title">Customer Reviews</div>';

  // Summary
  html += '<div class="rev-summary">';
  if (count > 0) {
    html += '<div class="rev-avg-block"><div class="rev-avg-score">'+avg.toFixed(1)+'</div>'+_starsHtml(Math.round(avg),18)+'<div class="rev-avg-count">'+count+' review'+(count!==1?'s':'')+'</div></div>';
    html += '<div class="rev-breakdown">';
    breakdown.forEach(b => {
      html += '<div class="rev-bar-row"><span class="rev-bar-label">'+b.star+'</span><div class="rev-bar-track"><div class="rev-bar-fill" style="width:'+b.pct+'%"></div></div><span class="rev-bar-pct">'+b.pct+'%</span></div>';
    });
    html += '</div>';
  } else {
    html += '<div class="rev-no-reviews">No reviews yet. Be the first!</div>';
  }
  html += '</div>';

  // Write review
  html += '<div class="rev-write-section">';
  if (!user) {
    html += '<div class="rev-gate rev-gate-login"><span></span>&nbsp;<a onclick="openLoginModal()" class="rev-gate-link">Sign in</a>&nbsp;to leave a review</div>';
  } else if (reviewed) {
    html += '<div class="rev-gate rev-gate-done"><span></span>&nbsp;You have already reviewed this product</div>';
  } else if (!purchased) {
    html += '<div class="rev-gate rev-gate-purchase"><span></span>&nbsp;Purchase this product to leave a review</div>';
  } else {
    html += '<div class="rev-form" data-review-product="'+productId+'">'
      + '<div class="rev-form-title">Write a Review</div>'
      + '<div class="rev-form-stars">'
      +   '<div class="star-input-row" id="reviewStarForm-'+productId+'" data-selected="0">'
      +     [1,2,3,4,5].map(n=>'<button type="button" class="star-input-btn" data-star="'+n+'"></button>').join('')
      +   '</div>'
      +   '<span class="rev-star-hint">Tap to rate</span>'
      + '</div>'
      + '<textarea class="form-input rev-textarea" id="reviewText-'+productId+'" placeholder="Share your experience with this product..." rows="3"></textarea>'
      + '<span class="auth-error" id="reviewError-'+productId+'" style="display:none"></span>'
      + '<button class="btn-primary rev-submit-btn" onclick="submitReview(\''+productId+'\')">Submit Review</button>'
      + '</div>';
  }
  html += '</div>';

  // Review list
  if (reviews.length) {
    html += '<div class="rev-list">';
    reviews.forEach(r => {
      const d = new Date(r.ts); const date = isNaN(d.getTime()) ? '' : `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
      const av = _resolveReviewAvatar(r);
      const initial = (r.name && r.name.trim()) ? r.name.trim().charAt(0).toUpperCase() : 'C';
      const avatarHtml = av
        ? '<div class="rev-author-avatar rev-author-avatar-has-img">'
            + '<img src="'+_escH(av)+'" alt="'+_escH(r.name)+'" class="rev-author-avatar-img" onerror="this.onerror=null;this.parentElement.className=\'rev-author-avatar\';this.parentElement.textContent=\''+initial+'\';">'
          + '</div>'
        : '<div class="rev-author-avatar">'+initial+'</div>';

      html += '<div class="rev-item" data-review-id="'+_escH(r.id)+'">'
        + '<div class="rev-item-header">'
        +   avatarHtml
        +   '<div class="rev-author-info"><div class="rev-author-name">'+_escH(r.name)+'</div><div class="rev-author-date">'+date+'</div></div>'
        +   '<div style="margin-left:auto">'+_starsHtml(r.rating,13)+'</div>'
        + '</div>'
        + '<div class="rev-item-text">'+_escH(r.text)+'</div>'
        + '</div>';
    });
    html += '</div>';
  }

  container.innerHTML = html;
  setupStarInput(productId);
  _fetchMissingReviewAvatars(reviews, productId);
}

// Card Badge Helper
function getProductRatingBadge(productId) {
  const reviews = getProductReviews(productId);
  if (!reviews.length) return '';
  const avg = _avgRating(reviews);
  return '<span class="prod-rating-badge"> '+avg.toFixed(1)+' <span class="prod-rating-count">('+reviews.length+')</span></span>';
}

;

// User Profile Logic

let addressMap = null;
let addressMarker = null;
let pendingAddressData = null;

function openAddressMapModal() {
  document.getElementById('mapModal').classList.add('open');
  initAddressMap();
}

function closeAddressMapModal() {
  document.getElementById('mapModal').classList.remove('open');
}

function confirmAddressMap() {
  if (pendingAddressData) {
    const streetInput = document.getElementById('spStreetInput');
    const regionInput = document.getElementById('spRegionInput');
    const zipInput = document.getElementById('spZipInput');

    if (pendingAddressData.streetBrgy) streetInput.value = pendingAddressData.streetBrgy;
    if (pendingAddressData.fullRegion) regionInput.value = pendingAddressData.fullRegion;
    if (pendingAddressData.zip) zipInput.value = pendingAddressData.zip;
  }
  closeAddressMapModal();
}

function initAddressMap() {
  if (addressMap) {
    setTimeout(() => {
      addressMap.invalidateSize();
    }, 100);
    return;
  }

  // Whole Philippines bounds
  const philippinesBounds = [
    [4.5000, 116.0000], // SouthWest corner (Tawi-Tawi / Palawan southernmost)
    [21.2000, 127.0000]  // NorthEast corner (Batanes)
  ];

  // Initialize map showing the whole Philippines
  addressMap = L.map('spAddressMap', {
    maxBounds: philippinesBounds,
    maxBoundsViscosity: 0.9,
    minZoom: 5,
    maxZoom: 19
  }).setView([12.8797, 121.7740], 6);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(addressMap);

  addressMap.on('click', async function (e) {
    const lat = e.latlng.lat;
    const lng = e.latlng.lng;

    if (addressMarker) {
      addressMarker.setLatLng(e.latlng);
    } else {
      addressMarker = L.marker(e.latlng).addTo(addressMap);
    }
    addressMarker.bindPopup('<div style="font-size:0.8rem">Locating address...</div>').openPopup();

    try {
      // Reverse geocode using Nominatim
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`);
      const data = await response.json();

      if (data && data.address) {
        // Map OSM address fields to our form
        const addr = data.address;

        // Street Name, Building, House No.
        const street = addr.road || addr.street || addr.neighbourhood || addr.suburb || addr.village || addr.quarter || addr.hamlet || '';
        const brgy = addr.village || addr.suburb || addr.quarter || '';

        let streetBrgy = '';
        if (street && brgy && street !== brgy) streetBrgy = `${street}, ${brgy}`;
        else streetBrgy = street || brgy;

        // Region, Province, City, Barangay
        const city = addr.city || addr.town || addr.municipality || addr.county || addr.state_district || '';
        const province = addr.province || addr.state || addr.region || '';

        const fullRegion = [city, province].filter(Boolean).join(', ');

        // ZIP Code
        const zip = addr.postcode || '';

        pendingAddressData = {
          streetBrgy,
          fullRegion,
          zip
        };

        addressMarker.setPopupContent(`
          <div style="font-size:0.82rem;line-height:1.35">
            <strong style="color:var(--text, #111)">${streetBrgy || city || 'Pinned Location'}</strong><br>
            <span style="color:#555;font-size:0.75rem">${fullRegion} ${zip ? '(' + zip + ')' : ''}</span>
          </div>
        `).openPopup();
      }
    } catch (err) {
      console.error("Geocoding failed:", err);
      addressMarker.setPopupContent(`
        <div style="font-size:0.8rem">
          <strong>Pinned Location</strong><br>
          <span style="font-size:0.72rem;color:#777">Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}</span>
        </div>
      `).openPopup();
    }
  });
}

async function loadProfileData() {
  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user) return;

  // Clear any unsaved pending avatar in memory
  window._pendingAvatarDataUrl = null;
  const avatarInput = document.getElementById('spAvatarInput');
  if (avatarInput) avatarInput.value = '';
  const cancelBtn = document.getElementById('spAvatarCancelBtn');
  if (cancelBtn) cancelBtn.style.display = 'none';

  // Display basic info from session
  document.getElementById('spNameDisplay').textContent = user.name || '';
  document.getElementById('spEmailDisplay').innerHTML = `${user.email || ''} <a href="#" class="sp-change" onclick="toggleEmailEdit(event)">Change</a>`;
  const emailInputEl = document.getElementById('spEmailInput');
  if (emailInputEl && user.email) emailInputEl.value = user.email;

  // Set username based on email or name
  let defaultUsername = (user.name || user.email || 'user').split('@')[0];
  document.getElementById('spUsername').textContent = defaultUsername;
  document.getElementById('spUsernameInput').value = defaultUsername;

  // Fetch from Supabase
  if (window.SBClient) {
    try {
      const { data: profile, error } = await window.SBClient
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (error) throw error;

      if (profile) {
        if (profile.name) {
          document.getElementById('spNameDisplay').textContent = profile.name;
          user.name = profile.name;
        }
        if (profile.username) {
          document.getElementById('spUsername').textContent = profile.username;
          document.getElementById('spUsernameInput').value = profile.username;
          user.username = profile.username;
        }
        if (profile.phone) {
          const cleanedPhone = cleanPHPhoneInput(profile.phone);
          user.phone = cleanedPhone || profile.phone;
          document.getElementById('spPhoneInput').value = cleanedPhone || profile.phone;
          document.getElementById('spPhoneDisplay').innerHTML = `${maskPhone(profile.phone)} <a href="#" class="sp-change" onclick="togglePhoneEdit()">Change</a>`;
        } else {
          document.getElementById('spPhoneInput').value = '';
          document.getElementById('spPhoneDisplay').innerHTML = `<span style="color:var(--text3)">Not set</span> <a href="#" class="sp-change" onclick="togglePhoneEdit()">Add</a>`;
        }
        if (typeof _setSession === 'function') _setSession(user);


        if (profile.avatar_url) {
          localStorage.setItem(`ds_avatar_${user.id}`, profile.avatar_url);
          if (document.getElementById('spAvatar')) document.getElementById('spAvatar').src = profile.avatar_url;
          if (document.getElementById('spAvatarLarge')) document.getElementById('spAvatarLarge').src = profile.avatar_url;
          if (document.getElementById('navUserAvatar')) document.getElementById('navUserAvatar').src = profile.avatar_url;
          if (document.getElementById('sidebarUserAvatar')) document.getElementById('sidebarUserAvatar').src = profile.avatar_url;
        } else {
          const localAvatar = localStorage.getItem(`ds_avatar_${user.id}`);
          if (localAvatar) {
            if (document.getElementById('spAvatar')) document.getElementById('spAvatar').src = localAvatar;
            if (document.getElementById('spAvatarLarge')) document.getElementById('spAvatarLarge').src = localAvatar;
          } else {
            if (document.getElementById('spAvatar')) document.getElementById('spAvatar').src = 'assets/default-avatar.png';
            if (document.getElementById('spAvatarLarge')) document.getElementById('spAvatarLarge').src = 'assets/default-avatar.png';
          }
        }

        if (profile.addresses && Array.isArray(profile.addresses) && profile.addresses.length > 0) {
          localStorage.setItem(`ds_user_addresses_${user.id}`, JSON.stringify(profile.addresses));
        } else if (profile.address && getAddresses(true).length === 0) {
          const parts = profile.address.split(',').map(s => s.trim());
          const newAddr = {
            id: 'addr_' + Date.now(),
            address: parts[0] || '',
            city: parts[1] || '',
            zip: parts[2] || '',
            additionalInfo: parts.slice(3).join(', ') || '',
            isDefault: true
          };
          localStorage.setItem(`ds_user_addresses_${user.id}`, JSON.stringify([newAddr]));
        }
      }
    } catch (err) {
      console.warn("Could not load full profile data:", err);
    }
  }

  // Render addresses
  renderAddresses();
}

function cleanPHPhoneInput(val) {
  if (!val) return '';
  let digits = String(val).replace(/\D/g, '');
  if (digits.startsWith('63') && digits.length > 10) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

function isValidPHPhone(phone) {
  if (!phone) return false;
  const cleaned = cleanPHPhoneInput(phone);
  return /^9\d{9}$/.test(cleaned);
}

function formatPHPhone(phone) {
  if (!phone) return '';
  const cleaned = cleanPHPhoneInput(phone);
  if (cleaned.length === 10) {
    return `+63 ${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6)}`;
  }
  return phone.startsWith('+63') ? phone : `+63 ${phone}`;
}

function maskPhone(phone) {
  if (!phone) return '<span style="color:var(--text3)">Not set</span>';
  const cleaned = cleanPHPhoneInput(phone);
  if (cleaned.length === 10) {
    return `+63 ${cleaned.slice(0, 3)} *** **${cleaned.slice(-2)}`;
  }
  if (phone.length < 4) return phone;
  return '*'.repeat(phone.length - 2) + phone.slice(-2);
}

function toggleEmailEdit(e) {
  if (e) e.preventDefault();
  const display = document.getElementById('spEmailDisplay');
  const wrapper = document.getElementById('spEmailEditWrapper');
  const input = document.getElementById('spEmailInput');
  if (!wrapper || !display) return;
  if (wrapper.style.display === 'none' || wrapper.style.display === '') {
    display.style.display = 'none';
    wrapper.style.display = 'block';
    if (input) {
      const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
      if (user?.email && !input.value) input.value = user.email;
      input.focus();
    }
  } else {
    display.style.display = 'flex';
    wrapper.style.display = 'none';
  }
}
window.toggleEmailEdit = toggleEmailEdit;

function togglePhoneEdit() {
  const display = document.getElementById('spPhoneDisplay');
  const wrapper = document.getElementById('spPhoneEditWrapper') || document.getElementById('spPhoneInput');
  const input = document.getElementById('spPhoneInput');
  if (wrapper.style.display === 'none' || wrapper.style.display === '') {
    display.style.display = 'none';
    wrapper.style.display = 'block';
    input.focus();
  } else {
    display.style.display = 'flex';
    wrapper.style.display = 'none';
  }
}
window.togglePhoneEdit = togglePhoneEdit;

async function handleProfileUpdate(e) {
  e.preventDefault();
  const msgEl = document.getElementById('profileContactMsg');
  const btn = document.getElementById('spSaveBtn');
  msgEl.textContent = '';
  msgEl.className = 'profile-msg';

  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user || !window.SBClient) {
    msgEl.textContent = 'You must be logged in to update your profile.';
    msgEl.classList.add('error');
    return;
  }

  const username = document.getElementById('spUsernameInput').value.trim();
  const rawPhone = document.getElementById('spPhoneInput').value.trim();
  const emailInput = document.getElementById('spEmailInput');
  const rawEmail = emailInput ? emailInput.value.trim().toLowerCase() : '';
  const isEmailChanging = rawEmail && rawEmail !== (user.email || '').toLowerCase();
  let phone = '';

  if (rawPhone) {
    phone = cleanPHPhoneInput(rawPhone);
    if (!isValidPHPhone(phone)) {
      msgEl.textContent = 'Please enter a valid 10-digit Philippine phone number starting with 9 (e.g. 9123456789).';
      msgEl.className = 'profile-msg error';
      return;
    }
  }

  if (isEmailChanging) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(rawEmail)) {
      msgEl.textContent = 'Please enter a valid email address.';
      msgEl.className = 'profile-msg error';
      return;
    }
  }

  btn.textContent = 'Saving...';
  btn.disabled = true;

  try {
    let emailChangePending = false;
    if (isEmailChanging) {
      const { data: authData, error: authErr } = await window.SBClient.auth.updateUser({ email: rawEmail });
      if (authErr) throw new Error('Email update error: ' + authErr.message);

      if (authData?.user?.email?.toLowerCase() === rawEmail) {
        user.email = rawEmail;
        await window.SBClient.from('profiles').update({ email: rawEmail }).eq('id', user.id);
      } else {
        emailChangePending = true;
      }
    }

    const profilePayload = {
      username: username,
      phone: phone
    };

    let avatarUpdated = false;
    if (window._pendingAvatarDataUrl) {
      profilePayload.avatar_url = window._pendingAvatarDataUrl;
      avatarUpdated = true;
    }

    const { error } = await window.SBClient
      .from('profiles')
      .update(profilePayload)
      .eq('id', user.id);

    if (error) {
      if (error.code === 'PGRST204' && profilePayload.avatar_url) {
        delete profilePayload.avatar_url;
        const { error: errRetry } = await window.SBClient.from('profiles').update(profilePayload).eq('id', user.id);
        if (errRetry) throw errRetry;
      } else {
        throw error;
      }
    }

    if (avatarUpdated && window._pendingAvatarDataUrl) {
      const savedUrl = window._pendingAvatarDataUrl;
      localStorage.setItem(`ds_avatar_${user.id}`, savedUrl);
      if (document.getElementById('navUserAvatar')) document.getElementById('navUserAvatar').src = savedUrl;
      if (document.getElementById('sidebarUserAvatar')) document.getElementById('sidebarUserAvatar').src = savedUrl;
      if (document.getElementById('spAvatar')) document.getElementById('spAvatar').src = savedUrl;
      if (document.getElementById('spAvatarLarge')) document.getElementById('spAvatarLarge').src = savedUrl;
      window._pendingAvatarDataUrl = null;
      const fileInput = document.getElementById('spAvatarInput');
      if (fileInput) fileInput.value = '';
      const cancelBtn = document.getElementById('spAvatarCancelBtn');
      if (cancelBtn) cancelBtn.style.display = 'none';
    }

    if (username) {
      user.username = username;
      if (typeof _setSession === 'function') _setSession(user);
      if (typeof _updateAuthNav === 'function') _updateAuthNav(user);

      const spUserEl = document.getElementById('spUsername');
      if (spUserEl) spUserEl.textContent = username;
      const spInputEl = document.getElementById('spUsernameInput');
      if (spInputEl) spInputEl.value = username;
    }

    user.phone = phone;
    if (typeof _setSession === 'function') _setSession(user);

    // Update local email display
    const emailDisplay = document.getElementById('spEmailDisplay');
    const emailWrapper = document.getElementById('spEmailEditWrapper');
    if (emailDisplay) {
      emailDisplay.innerHTML = `${user.email || rawEmail || ''} <a href="#" class="sp-change" onclick="toggleEmailEdit(event)">Change</a>`;
      emailDisplay.style.display = 'flex';
    }
    if (emailWrapper) emailWrapper.style.display = 'none';

    // Update local phone display
    const phoneHtml = phone
      ? `${maskPhone(phone)} <a href="#" class="sp-change" onclick="togglePhoneEdit()">Change</a>`
      : `<span style="color:var(--text3)">Not set</span> <a href="#" class="sp-change" onclick="togglePhoneEdit()">Add</a>`;
    document.getElementById('spPhoneDisplay').innerHTML = phoneHtml;
    document.getElementById('spPhoneDisplay').style.display = 'flex';
    const phoneWrapper = document.getElementById('spPhoneEditWrapper') || document.getElementById('spPhoneInput');
    if (phoneWrapper) phoneWrapper.style.display = 'none';

    let successMsg = 'Profile updated successfully!';
    if (emailChangePending) {
      successMsg += ` A verification link was sent to ${rawEmail}. Please confirm it in your inbox.`;
    }
    msgEl.textContent = successMsg;
    msgEl.classList.add('success');
    if (typeof showToast === 'function') showToast(successMsg, 'success');
  } catch (err) {
    console.error("Profile update error:", err);
    msgEl.textContent = 'Failed to update profile: ' + (err.message || 'Unknown error');
    msgEl.classList.add('error');
  } finally {
    btn.textContent = 'Save Changes';
    btn.disabled = false;
  }
}

function handleAvatarUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    alert("Please upload a valid image file.");
    return;
  }
  if (file.size > 1024 * 1024) {
    alert("File size must be maximum 1 MB.");
    return;
  }

  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user || !window.SBClient) {
    alert("You must be logged in to update your avatar.");
    return;
  }

  const reader = new FileReader();
  reader.onload = function (event) {
    const img = new Image();
    img.onload = function () {
      const canvas = document.createElement('canvas');
      const MAX_WIDTH = 400;
      const MAX_HEIGHT = 400;
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > MAX_WIDTH) {
          height *= MAX_WIDTH / width;
          width = MAX_WIDTH;
        }
      } else {
        if (height > MAX_HEIGHT) {
          width *= MAX_HEIGHT / height;
          height = MAX_HEIGHT;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);

      // Only stage as a preview. Do NOT save to Supabase or localStorage until Save Changes is clicked!
      window._pendingAvatarDataUrl = dataUrl;
      const spAvatar = document.getElementById('spAvatar');
      const spAvatarLarge = document.getElementById('spAvatarLarge');
      if (spAvatar) spAvatar.src = dataUrl;
      if (spAvatarLarge) spAvatarLarge.src = dataUrl;

      const cancelBtn = document.getElementById('spAvatarCancelBtn');
      if (cancelBtn) cancelBtn.style.display = 'inline-flex';

      if (typeof showToast === 'function') {
        showToast('Photo selected! Click "Save Changes" to apply.', 'info');
      }
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
}

function revertPendingAvatar() {
  if (window._pendingAvatarDataUrl) {
    window._pendingAvatarDataUrl = null;
    const fileInput = document.getElementById('spAvatarInput');
    if (fileInput) fileInput.value = '';
    const cancelBtn = document.getElementById('spAvatarCancelBtn');
    if (cancelBtn) cancelBtn.style.display = 'none';

    const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
    const originalAvatar = (user && localStorage.getItem(`ds_avatar_${user.id}`)) || 'assets/default-avatar.png';
    const spAvatar = document.getElementById('spAvatar');
    const spAvatarLarge = document.getElementById('spAvatarLarge');
    if (spAvatar) spAvatar.src = originalAvatar;
    if (spAvatarLarge) spAvatarLarge.src = originalAvatar;
  }
}
window.revertPendingAvatar = revertPendingAvatar;

function switchProfileTab(tab, btn) {
  if (tab !== 'profile' && typeof revertPendingAvatar === 'function') {
    revertPendingAvatar();
  }

  // Update nav links
  document.querySelectorAll('.sp-subnav a').forEach(l => l.classList.remove('active'));
  if (btn) btn.classList.add('active');

  // Hide all sections
  const tabProfile = document.getElementById('spTabProfile');
  const tabAddresses = document.getElementById('spTabAddresses');
  const tabPassword = document.getElementById('spTabPassword');
  if (tabProfile) tabProfile.style.display = 'none';
  if (tabAddresses) tabAddresses.style.display = 'none';
  if (tabPassword) tabPassword.style.display = 'none';

  // Show selected section and update title
  if (tab === 'profile') {
    if (tabProfile) tabProfile.style.display = 'block';
    document.getElementById('spMainTitle').textContent = 'My Profile';
    document.getElementById('spMainDesc').textContent = 'Manage and protect your account';
  } else if (tab === 'addresses') {
    if (tabAddresses) tabAddresses.style.display = 'block';
    document.getElementById('spMainTitle').textContent = 'My Addresses';
    document.getElementById('spMainDesc').textContent = 'Manage your shipping addresses';
  } else if (tab === 'password') {
    if (tabPassword) tabPassword.style.display = 'block';
    document.getElementById('spMainTitle').textContent = 'Change Password';
    document.getElementById('spMainDesc').textContent = 'For your account\'s security, please choose a strong password';
  } else {
    // For other tabs not yet implemented, just show a blank space or placeholder
    document.getElementById('spMainTitle').textContent = btn ? btn.textContent : 'My Profile';
    document.getElementById('spMainDesc').textContent = 'This section is under construction.';
  }
}

function getAddresses(includeArchived = false) {
  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user) return [];

  // Try to load new array format
  let addresses = [];
  try {
    addresses = JSON.parse(localStorage.getItem(`ds_user_addresses_${user.id}`));
  } catch (e) { }

  if (Array.isArray(addresses)) {
    if (includeArchived) return addresses;
    return addresses.filter(a => !a.isArchived && !a.archived);
  }

  // Migrate old single address
  try {
    const savedAddress = JSON.parse(localStorage.getItem(`ds_user_address_${user.id}`));
    if (savedAddress && (savedAddress.address || savedAddress.city || savedAddress.zip)) {
      addresses = [{
        id: 'addr_' + Date.now(),
        address: savedAddress.address || '',
        city: savedAddress.city || '',
        zip: savedAddress.zip || '',
        isDefault: true,
        isArchived: false
      }];
      localStorage.setItem(`ds_user_addresses_${user.id}`, JSON.stringify(addresses));
      if (includeArchived) return addresses;
      return addresses.filter(a => !a.isArchived && !a.archived);
    }
  } catch (e) { }

  return [];
}

let isArchivedAddressesOpen = false;

function toggleArchivedAddresses() {
  isArchivedAddressesOpen = !isArchivedAddressesOpen;
  const list = document.getElementById('spArchivedListContainer');
  const chevron = document.getElementById('spArchivedChevron');
  if (list) list.style.display = isArchivedAddressesOpen ? 'flex' : 'none';
  if (chevron) chevron.style.transform = isArchivedAddressesOpen ? 'rotate(180deg)' : 'rotate(0deg)';
}
window.toggleArchivedAddresses = toggleArchivedAddresses;

function renderAddresses() {
  const container = document.getElementById('spAddressListContainer');
  if (!container) return;

  const allAddresses = getAddresses(true);
  const activeAddresses = allAddresses.filter(a => !a.isArchived && !a.archived);
  const archivedAddresses = allAddresses.filter(a => a.isArchived || a.archived);

  if (activeAddresses.length === 0) {
    container.innerHTML = `
      <div class="sp-empty-addresses">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
          <circle cx="12" cy="10" r="3"></circle>
        </svg>
        <p>No active delivery addresses saved yet.</p>
      </div>`;
  } else {
    container.innerHTML = activeAddresses.map(addr => `
      <div class="sp-address-card ${addr.isDefault ? 'is-default' : ''}">
        ${addr.isDefault ? '<span class="sp-default-badge"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg> Default</span>' : ''}
        <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.5rem; flex-wrap: wrap;">
          <span style="font-weight: 700; font-size: 1.05rem; color: var(--text);">${addr.fullName || 'No Name'}</span>
          ${addr.phone ? `<span style="color: var(--text2); padding-left: 0.75rem; border-left: 1px solid var(--border); font-size: 0.88rem; font-weight: 500;">${formatPHPhone(addr.phone)}</span>` : ''}
        </div>
        <div style="color: var(--text); margin-bottom: 0.35rem; font-size: 0.92rem; line-height: 1.4;">${addr.street || addr.address || ''}</div>
        ${addr.additionalInfo ? `<div style="color: var(--text3); margin-bottom: 0.35rem; font-size: 0.85rem; font-style: italic;">Note: ${addr.additionalInfo}</div>` : ''}
        <div style="color: var(--text2); margin-bottom: 0.75rem; font-size: 0.88rem;">${addr.region || addr.city || ''}, ${addr.zip || ''}</div>
        <div style="margin-top: 1rem; display: flex; gap: 0.6rem; align-items: center; flex-wrap: wrap;">
          <button type="button" class="btn-secondary sp-btn-action" onclick="editAddress('${addr.id}')">Edit</button>
          <button type="button" class="btn-secondary sp-btn-action sp-btn-archive" onclick="archiveAddress('${addr.id}')">Archive</button>
          ${!addr.isDefault ? `<button type="button" class="btn-secondary sp-btn-action" onclick="setDefaultAddress('${addr.id}')">Set as Default</button>` : ''}
        </div>
      </div>
    `).join('');
  }

  // Handle Archived Addresses Section
  const archivedSection = document.getElementById('spArchivedSection');
  const archivedToggleText = document.getElementById('spArchivedToggleText');
  const archivedContainer = document.getElementById('spArchivedListContainer');

  if (archivedSection) {
    if (archivedAddresses.length === 0) {
      archivedSection.style.display = 'none';
      isArchivedAddressesOpen = false;
    } else {
      archivedSection.style.display = 'block';
      if (archivedToggleText) {
        archivedToggleText.textContent = `Archived Addresses (${archivedAddresses.length})`;
      }
      if (archivedContainer) {
        archivedContainer.style.display = isArchivedAddressesOpen ? 'flex' : 'none';
        const chevron = document.getElementById('spArchivedChevron');
        if (chevron) chevron.style.transform = isArchivedAddressesOpen ? 'rotate(180deg)' : 'rotate(0deg)';

        archivedContainer.innerHTML = archivedAddresses.map(addr => `
          <div class="sp-address-card is-archived">
            <span class="sp-archived-badge">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 8v13H3V8"></path><path d="M1 3h22v5H1z"></path><path d="M10 12h4"></path></svg>
              Archived
            </span>
            <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.5rem; flex-wrap: wrap;">
              <span style="font-weight: 700; font-size: 1rem; color: var(--text);">${addr.fullName || 'No Name'}</span>
              ${addr.phone ? `<span style="color: var(--text3); padding-left: 0.75rem; border-left: 1px solid var(--border); font-size: 0.85rem;">${formatPHPhone(addr.phone)}</span>` : ''}
            </div>
            <div style="color: var(--text2); margin-bottom: 0.35rem; font-size: 0.88rem; line-height: 1.4;">${addr.street || addr.address || ''}</div>
            ${addr.additionalInfo ? `<div style="color: var(--text3); margin-bottom: 0.35rem; font-size: 0.82rem; font-style: italic;">Note: ${addr.additionalInfo}</div>` : ''}
            <div style="color: var(--text3); margin-bottom: 0.75rem; font-size: 0.85rem;">${addr.region || addr.city || ''}, ${addr.zip || ''}</div>
            <div style="margin-top: 0.75rem; display: flex; gap: 0.6rem; align-items: center; flex-wrap: wrap;">
              <button type="button" class="btn-secondary sp-btn-action sp-btn-restore" onclick="restoreAddress('${addr.id}')">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align: -1px; margin-right: 3px;"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>
                Restore
              </button>
              <button type="button" class="btn-secondary sp-btn-action sp-btn-delete-perm" onclick="permanentlyDeleteAddress('${addr.id}')">Delete Permanently</button>
            </div>
          </div>
        `).join('');
      }
    }
  }
}

function showAddressForm() {
  document.getElementById('spAddressListView').style.display = 'none';
  document.getElementById('spAddressForm').style.display = 'block';
  document.getElementById('spAddressIdInput').value = '';
  document.getElementById('spFullNameInput').value = '';
  document.getElementById('spPhoneInputAddr').value = '';
  document.getElementById('spRegionInput').value = '';
  document.getElementById('spZipInput').value = '';
  document.getElementById('spStreetInput').value = '';
  document.getElementById('spAdditionalInfoInput').value = '';
  document.getElementById('spAddressDefaultInput').checked = getAddresses(false).length === 0; // default to true if it's the first active
  document.getElementById('profileAddressMsg').textContent = '';
  pendingAddressData = null;

  if (addressMarker && addressMap) {
    addressMap.removeLayer(addressMarker);
    addressMarker = null;
  }
}

function hideAddressForm() {
  document.getElementById('spAddressListView').style.display = 'block';
  document.getElementById('spAddressForm').style.display = 'none';
}

function editAddress(id) {
  const addresses = getAddresses(true);
  const addr = addresses.find(a => a.id === id);
  if (!addr) return;

  showAddressForm();
  document.getElementById('spAddressIdInput').value = addr.id;
  document.getElementById('spFullNameInput').value = addr.fullName || '';
  document.getElementById('spPhoneInputAddr').value = cleanPHPhoneInput(addr.phone || '') || (addr.phone || '');
  document.getElementById('spRegionInput').value = addr.region || addr.city || '';
  document.getElementById('spZipInput').value = addr.zip || '';
  document.getElementById('spStreetInput').value = addr.street || addr.address || '';
  document.getElementById('spAdditionalInfoInput').value = addr.additionalInfo || '';

  document.getElementById('spAddressDefaultInput').checked = !!addr.isDefault;
}

function archiveAddress(id) {
  if (!confirm("Are you sure you want to archive this address? It will be moved to your Archived Addresses section.")) return;
  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user) return;

  let allAddresses = getAddresses(true);
  const target = allAddresses.find(a => a.id === id);
  if (!target) return;

  target.isArchived = true;
  target.archivedAt = new Date().toISOString();

  // If we archived the default address, make the first remaining active one default
  if (target.isDefault) {
    target.isDefault = false;
    const remainingActive = allAddresses.filter(a => !a.isArchived && !a.archived);
    if (remainingActive.length > 0) {
      remainingActive[0].isDefault = true;
    }
  }

  localStorage.setItem(`ds_user_addresses_${user.id}`, JSON.stringify(allAddresses));
  syncAddressesToSupabase(user.id, allAddresses);
  renderAddresses();
  if (typeof showToast === 'function') showToast('Address moved to archive', 'info');
}

function restoreAddress(id) {
  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user) return;

  let allAddresses = getAddresses(true);
  const target = allAddresses.find(a => a.id === id);
  if (!target) return;

  target.isArchived = false;
  delete target.archived;
  delete target.archivedAt;

  // If there are currently no active default addresses, make this restored address the default
  const activeAddresses = allAddresses.filter(a => !a.isArchived && !a.archived);
  if (!activeAddresses.some(a => a.isDefault)) {
    target.isDefault = true;
  }

  localStorage.setItem(`ds_user_addresses_${user.id}`, JSON.stringify(allAddresses));
  syncAddressesToSupabase(user.id, allAddresses);
  renderAddresses();
  if (typeof showToast === 'function') showToast('Address restored to active list', 'success');
}
window.restoreAddress = restoreAddress;

function permanentlyDeleteAddress(id) {
  if (!confirm("Are you sure you want to permanently delete this address? This cannot be undone.")) return;
  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user) return;

  let allAddresses = getAddresses(true);
  allAddresses = allAddresses.filter(a => a.id !== id);

  localStorage.setItem(`ds_user_addresses_${user.id}`, JSON.stringify(allAddresses));
  syncAddressesToSupabase(user.id, allAddresses);
  renderAddresses();
  if (typeof showToast === 'function') showToast('Address permanently deleted', 'info');
}
window.permanentlyDeleteAddress = permanentlyDeleteAddress;

// Retain alias for any existing callbacks or integrations
function deleteAddress(id) {
  archiveAddress(id);
}
window.archiveAddress = archiveAddress;
window.deleteAddress = archiveAddress;

function setDefaultAddress(id) {
  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user) return;

  let allAddresses = getAddresses(true);
  allAddresses.forEach(a => {
    if (a.id === id) {
      a.isDefault = true;
    } else {
      a.isDefault = false;
    }
  });

  localStorage.setItem(`ds_user_addresses_${user.id}`, JSON.stringify(allAddresses));
  syncAddressesToSupabase(user.id, allAddresses);
  renderAddresses();
  if (typeof showToast === 'function') showToast('Default address updated', 'success');
}

async function syncAddressesToSupabase(userId, addressesArray) {
  if (window.SBClient) {
    try {
      let updateData = { addresses: addressesArray };
      const activeAddresses = addressesArray.filter(a => !a.isArchived && !a.archived);
      const defaultAddr = activeAddresses.find(a => a.isDefault) || activeAddresses[0];
      if (defaultAddr) {
        updateData.address = [defaultAddr.street || defaultAddr.address, defaultAddr.region || defaultAddr.city, defaultAddr.zip, defaultAddr.additionalInfo]
          .filter(Boolean).join(', ');
      } else if (activeAddresses.length === 0) {
        updateData.address = null;
      }

      await window.SBClient.from('profiles').update(updateData).eq('id', userId);
    } catch (err) {
      console.warn("Could not sync addresses to Supabase:", err);
    }
  }
}

async function handleAddressUpdate(e) {
  e.preventDefault();
  const msgEl = document.getElementById('profileAddressMsg');
  const btn = document.getElementById('spSaveAddressBtn');
  msgEl.textContent = '';
  msgEl.className = 'profile-msg';

  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user) {
    msgEl.textContent = 'You must be logged in to save an address.';
    msgEl.classList.add('error');
    return;
  }

  const id = document.getElementById('spAddressIdInput').value;
  const fullName = document.getElementById('spFullNameInput').value.trim();
  const rawPhone = document.getElementById('spPhoneInputAddr').value.trim();
  const phone = cleanPHPhoneInput(rawPhone);
  const region = document.getElementById('spRegionInput').value.trim();
  const zip = document.getElementById('spZipInput').value.trim();
  const street = document.getElementById('spStreetInput').value.trim();
  const additionalInfo = document.getElementById('spAdditionalInfoInput').value.trim();
  const isDefault = document.getElementById('spAddressDefaultInput').checked;

  if (!phone || !isValidPHPhone(phone)) {
    msgEl.textContent = 'Please enter a valid 10-digit Philippine phone number starting with 9 (e.g. 9123456789).';
    msgEl.className = 'profile-msg error';
    return;
  }

  btn.textContent = 'Saving...';
  btn.disabled = true;

  let allAddresses = getAddresses(true);
  const activeAddresses = allAddresses.filter(a => !a.isArchived && !a.archived);

  if (isDefault) {
    allAddresses.forEach(a => {
      if (!a.isArchived && !a.archived) a.isDefault = false;
    });
  }

  let newOrUpdatedAddr = null;

  if (id) {
    // Edit existing
    const existingIndex = allAddresses.findIndex(a => a.id === id);
    if (existingIndex !== -1) {
      allAddresses[existingIndex] = {
        ...allAddresses[existingIndex],
        fullName,
        phone,
        region,
        zip,
        street,
        additionalInfo,
        isDefault,
        isArchived: false
      };
      newOrUpdatedAddr = allAddresses[existingIndex];
    }
  } else {
    // Add new
    newOrUpdatedAddr = {
      id: 'addr_' + Date.now(),
      fullName,
      phone,
      region,
      zip,
      street,
      additionalInfo,
      isDefault: isDefault || activeAddresses.length === 0,
      isArchived: false
    };
    if (newOrUpdatedAddr.isDefault) {
      allAddresses.forEach(a => {
        if (!a.isArchived && !a.archived) a.isDefault = false;
      });
    }
    allAddresses.push(newOrUpdatedAddr);
  }

  localStorage.setItem(`ds_user_addresses_${user.id}`, JSON.stringify(allAddresses));
  await syncAddressesToSupabase(user.id, allAddresses);

  if (typeof showToast === 'function') showToast('Address saved!', 'success');

  btn.textContent = 'Submit';
  btn.disabled = false;

  hideAddressForm();
  renderAddresses();
}

async function handleCustomerUpdatePassword(e) {
  e.preventDefault();
  const msgEl = document.getElementById('profilePasswordMsg');
  const btn = document.getElementById('spSavePasswordBtn');
  if (msgEl) {
    msgEl.textContent = '';
    msgEl.className = 'profile-msg';
  }

  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user) {
    if (msgEl) {
      msgEl.textContent = 'You must be logged in to change your password.';
      msgEl.classList.add('error');
    }
    return;
  }

  const currentPassword = (document.getElementById('spCurrentPassword')?.value || '').trim();
  const newPassword = (document.getElementById('spNewPassword')?.value || '').trim();
  const confirmNewPassword = (document.getElementById('spConfirmNewPassword')?.value || '').trim();

  if (!currentPassword) {
    if (msgEl) {
      msgEl.textContent = 'Please enter your current password.';
      msgEl.classList.add('error');
    }
    return;
  }

  if (!newPassword || newPassword.length < 6) {
    if (msgEl) {
      msgEl.textContent = 'New password must be at least 6 characters.';
      msgEl.classList.add('error');
    }
    return;
  }

  if (newPassword !== confirmNewPassword) {
    if (msgEl) {
      msgEl.textContent = 'New passwords do not match.';
      msgEl.classList.add('error');
    }
    return;
  }

  if (currentPassword === newPassword) {
    if (msgEl) {
      msgEl.textContent = 'New password must be different from current password.';
      msgEl.classList.add('error');
    }
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Updating...';
  }

  try {
    if (window.SBClient) {
      // 1. Verify current password
      const { error: signInError } = await window.SBClient.auth.signInWithPassword({
        email: user.email,
        password: currentPassword
      });

      if (signInError) {
        throw new Error('Verification failed: Incorrect current password.');
      }

      // 2. Update password in Supabase Auth
      const { error: updateError } = await window.SBClient.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;

      // 3. Update simulated hash in profiles table if applicable
      try {
        const salt = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 11);
        const hash = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
        const simulatedHash = `$2a$12$${salt.slice(0, 22)}${hash.slice(0, 31)}`;
        await window.SBClient.from('profiles').update({ password_hash: simulatedHash }).eq('id', user.id);
      } catch (_) { }

      // Keep user profile information intact in session
      if (typeof _setSession === 'function') _setSession(user);
      if (typeof _updateAuthNav === 'function') _updateAuthNav(user);
    }

    if (msgEl) {
      msgEl.textContent = 'Password updated successfully!';
      msgEl.classList.add('success');
    }
    if (typeof showToast === 'function') {
      showToast('Password updated successfully!', 'success');
    }

    document.getElementById('spPasswordForm')?.reset();
  } catch (err) {
    console.error('Change password error:', err);
    if (msgEl) {
      msgEl.textContent = err.message || 'Failed to update password. Please try again.';
      msgEl.classList.add('error');
    }
    if (typeof showToast === 'function') {
      showToast(err.message || 'Failed to update password.', 'error');
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Confirm';
    }
  }
}

window.switchProfileTab = switchProfileTab;
window.handleCustomerUpdatePassword = handleCustomerUpdatePassword;
window.cleanPHPhoneInput = cleanPHPhoneInput;
window.isValidPHPhone = isValidPHPhone;
window.formatPHPhone = formatPHPhone;
window.maskPhone = maskPhone;
window.togglePhoneEdit = togglePhoneEdit;
window.toggleEmailEdit = toggleEmailEdit;

function setupPHPhoneInputs() {
  const phoneInputs = ['spPhoneInput', 'spPhoneInputAddr'];
  phoneInputs.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', function () {
      const cleaned = cleanPHPhoneInput(this.value);
      if (this.value !== cleaned) {
        this.value = cleaned;
      }
    });
    el.addEventListener('paste', function () {
      setTimeout(() => {
        this.value = cleanPHPhoneInput(this.value);
      }, 0);
    });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupPHPhoneInputs);
} else {
  setupPHPhoneInputs();
}



;

// Terms and Agreement Logic

// Internal state
let _termsAgreed = false;

// Check for agreement
function termsAgreed() {
  return _termsAgreed;
}

// Reset agreement state
function resetTerms() {
  _termsAgreed = false;
  const cb  = document.getElementById('termsCheckbox');
  const err = document.getElementById('termsError');
  const btn = document.getElementById('prConfirmBtn');
  if (cb)  cb.checked = false;
  if (err) { err.textContent = ''; err.style.display = 'none'; }
  if (btn) btn.disabled = true;
}

// Handle checkbox change
function handleTermsChange(checkbox) {
  _termsAgreed = checkbox.checked;
  const btn = document.getElementById('prConfirmBtn');
  const err = document.getElementById('termsError');
  if (btn) btn.disabled = !_termsAgreed;
  if (err && _termsAgreed) { err.style.display = 'none'; }
}

// Validate agreement before proceeding
function validateTerms() {
  if (_termsAgreed) return true;
  const err = document.getElementById('termsError');
  if (err) {
    err.textContent = 'You must agree to the Terms and Conditions before confirming payment.';
    err.style.display = 'block';
    err.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  return false;
}

;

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

;

// Open Image Viewer
function openImageViewer(src, altText, caption) {
  if (!src || src.startsWith('data:image/svg')) {
    /* Don't open viewer for SVG placeholder images */
    return;
  }

  const overlay = document.getElementById('imageViewerOverlay');
  const img = document.getElementById('imageViewerImg');
  const cap = document.getElementById('imageViewerCaption');

  if (!overlay || !img) return;

  img.src = src;
  img.alt = altText || '';
  if (cap) cap.textContent = caption || altText || '';

  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

// Close Image Viewer
function closeImageViewer() {
  const overlay = document.getElementById('imageViewerOverlay');
  if (!overlay) return;
  overlay.classList.remove('open');
  document.body.style.overflow = '';

  /* Delay clearing src so fade-out completes */
  setTimeout(() => {
    const img = document.getElementById('imageViewerImg');
    if (img) img.src = '';
  }, 300);
}

// Support Escape to Close
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeImageViewer();
});

// Automatic Click-to-Zoom Attachment
function _attachImageViewerToContainer(container) {
  if (!container) return;
  container.querySelectorAll('.product-photo--loaded').forEach(img => {
    if (img.dataset.viewerAttached) return;
    img.dataset.viewerAttached = 'true';
    img.style.cursor = 'zoom-in';
    img.addEventListener('click', (e) => {
      e.stopPropagation();
      const p = typeof getProduct === 'function' ? getProduct(img.dataset.pid) : null;
      const caption = p ? `${p.cat}  —  ${p.name}` : (img.alt || '');
      openImageViewer(img.src, img.alt, caption);
    });
  });
}

/* Observe productDetailBody for DOM changes */
document.addEventListener('DOMContentLoaded', () => {
  const body = document.getElementById('productDetailBody');
  if (!body) return;

  const observer = new MutationObserver(() => {
    _attachImageViewerToContainer(body);
  });
  observer.observe(body, { childList: true, subtree: true });
});

;

// Inventory Management System (Real-time stock tracking)

const INVENTORY = (() => {

  // Constants
  const INV_KEY = 'ds_inv';
  const STOCK_KEY = 'ds_stock';
  const LOW_STOCK_THRESHOLD = 10;
  const DEFAULT_STOCK = 50;

  // Storage Helpers
  function _readInv() { try { return JSON.parse(localStorage.getItem(INV_KEY) || '{}'); } catch { return {}; } }
  function _writeInv(data) { try { localStorage.setItem(INV_KEY, JSON.stringify(data)); } catch { } }

  function _getInvItem(productId) {
    const inv = _readInv();
    const item = inv[productId];
    if (typeof item === 'number') return { qty: item };
    return item || null;
  }
  function _readStatus() { try { return JSON.parse(localStorage.getItem(STOCK_KEY) || '{}'); } catch { return {}; } }
  function _writeStatus(data) { try { localStorage.setItem(STOCK_KEY, JSON.stringify(data)); } catch { } }

  // Event Dispatcher
  function _dispatch(name, detail) {
    try { window.dispatchEvent(new CustomEvent(name, { detail })); } catch { }
  }

  // Status Sync
  function _syncStatus(productId, qty) {
    const statuses = _readStatus();
    const current = statuses[productId] || 'normal';
    let next = current;

    if (qty <= 0) {
      next = 'outofstock';
    } else if (qty <= LOW_STOCK_THRESHOLD) {
      if (['normal', 'lowstock', 'outofstock'].includes(current)) next = 'lowstock';
    } else {
      if (['lowstock', 'outofstock'].includes(current)) next = 'normal';
    }

    if (next !== current) {
      if (next === 'normal') delete statuses[productId];
      else statuses[productId] = next;
      _writeStatus(statuses);

      if (typeof pushAudit === 'function') {
        const name = typeof getProduct === 'function' ? (getProduct(productId) || {}).name || productId : productId;
        pushAudit({
          type: 'status_change',
          productId,
          productName: name,
          oldStatus: current,
          newStatus: next,
          source: 'inventory_auto_sync'
        });
      }

      // Notify UI of the change
      _dispatch('ds:inventory:change', { productId, qty });
    }
  }

  // Push to Supabase helper
  function _pushQty(productId, qty) {
    if (typeof SB !== 'undefined' && typeof SB.updateProduct === 'function') {
      const status = _readStatus()[productId] || 'normal';
      // Use async update but don't block UI
      SB.updateProduct(productId, { stock_qty: qty, stock_status: status })
        .catch(err => console.error('[Inventory] Push failed for', productId, err));
    }
  }

  // Log Inventory Change to Audit (Local + Supabase)
  function _logInventoryChange(productId, oldQty, newQty, reason, notes) {
    const variance = newQty - oldQty;
    if (variance === 0) return;

    let pName = productId;
    try {
      const pList = typeof allProducts === 'function' ? allProducts() : (typeof PRODUCTS !== 'undefined' ? PRODUCTS : []);
      const p = pList.find(x => x.id === productId);
      if (p) pName = p.name;
    } catch (e) { }

    const entry = {
      type: 'stock_adjustment',
      action: variance > 0 ? 'adjusted' : 'deducted',
      productId,
      productName: pName,
      oldQty,
      newQty,
      variance,
      reason,
      notes
    };

    if (typeof pushAudit === 'function') {
      pushAudit(entry);
    } else if (typeof SB !== 'undefined' && typeof SB.pushAuditEntry === 'function') {
      const fullEntry = {
        ...entry,
        ts: new Date().toISOString(),
        id: 'audit_' + Date.now() + '_' + Math.floor(Math.random() * 1000)
      };
      SB.pushAuditEntry(fullEntry).catch(e => console.warn('[Inventory] Audit push failed:', e));
    }
  }

  // Seed Defaults
  function _seedDefaults() {
    const inv = _readInv();
    const statuses = _readStatus();
    let changed = false;

    const products = [
      ...(typeof PRODUCTS !== 'undefined' ? PRODUCTS : []),
      ...(function () { try { return JSON.parse(localStorage.getItem('ds_custom_products') || '[]'); } catch { return []; } })()
    ];

    products.forEach(p => {
      const existing = _getInvItem(p.id);
      if (existing !== null) return;

      const status = statuses[p.id] || 'normal';
      let qty = DEFAULT_STOCK;

      if (status === 'outofstock') {
        qty = 0;
      } else if (status === 'lowstock') {
        qty = Math.floor(Math.random() * LOW_STOCK_THRESHOLD) + 1;
      }

      inv[p.id] = { qty };
      changed = true;
    });

    if (changed) _writeInv(inv);
  }

  // Public API
  return {

    async init() {
      // Wait for Supabase Pull if it is happening
      if (typeof SB !== 'undefined' && typeof SB.pull === 'function') {
        console.log('[Inventory] Waiting for cloud sync before init...');
        try {
          await SB.pull();
        } catch (e) {
          console.warn('[Inventory] Cloud pull failed, using local fallback.', e);
        }
      }
      _seedDefaults();
      // Sync all existing products to ensure statuses match quantities
      const inv = _readInv();
      Object.keys(inv).forEach(pid => this.syncStatus(pid));
    },

    getLowStockThreshold() {
      return LOW_STOCK_THRESHOLD;
    },

    getQty(productId) {
      const item = _getInvItem(productId);
      return item ? item.qty : null;
    },

    // Get quantity tracking status
    hasQtyTracking(productId) {
      return typeof _readInv()[productId] !== 'undefined';
    },

    // Set quantity manually
    setQty(productId, qty, reason = 'manual', notes = '') {
      const safeQty = Math.max(0, Math.floor(qty));
      const inv = _readInv();
      const current = _getInvItem(productId);
      const oldQty = current ? current.qty : null;
      const now = new Date().toISOString();

      const next = { qty: safeQty };

      inv[productId] = next;
      _writeInv(inv);
      _syncStatus(productId, safeQty);

      // Push to Supabase with metadata
      if (typeof SB !== 'undefined' && typeof SB.updateProduct === 'function') {
        const status = _readStatus()[productId] || 'normal';
        SB.updateProduct(productId, {
          stock_qty: safeQty,
          stock_status: status
        }).catch(err => console.error('[Inventory] Metadata push failed:', err));
      }

      // Log to Supabase inventory_log if available
      if (typeof SB !== 'undefined' && typeof SB.pushInventoryLog === 'function') {
        const changeQty = oldQty !== null ? safeQty - oldQty : safeQty;
        SB.pushInventoryLog(productId, changeQty, reason, notes)
          .catch(e => console.warn('[Inventory] Log push failed:', e));
      }

      _logInventoryChange(productId, oldQty !== null ? oldQty : safeQty, safeQty, reason, notes);

      _dispatch('ds:inventory:change', { productId, qty: safeQty, oldQty });
      if (safeQty === 0) _dispatch('ds:inventory:oos', { productId });
    },

    syncStatus(productId) {
      const qty = this.getQty(productId);
      if (qty !== null) _syncStatus(productId, qty);
    },

    // Fulfillment check
    canFulfill(productId, qty, variantIdx = null) {
      if (typeof getProduct === 'function') {
        const p = getProduct(productId);
        if (p && Array.isArray(p.variants) && p.variants.length > 0) {
          const vIdx = (variantIdx !== null && variantIdx !== undefined && !isNaN(Number(variantIdx))) ? Number(variantIdx) : 0;
          if (p.variants[vIdx]) {
            const v = p.variants[vIdx];
            const parentQty = this.getQty(productId);
            const vHasStock = (v.stock !== undefined && v.stock !== null && !isNaN(Number(v.stock)));
            const vHasQty = (v.qty !== undefined && v.qty !== null && !isNaN(Number(v.qty)));
            const vStock = vHasStock
              ? Number(v.stock)
              : (vHasQty
                ? Number(v.qty)
                : (parentQty !== null ? parentQty : null));

            if (vStock !== null) {
              if (vStock <= 0) {
                return { ok: false, available: 0, message: 'This variant is out of stock.' };
              }
              if (qty > vStock) {
                return {
                  ok: false,
                  available: vStock,
                  message: `Not enough stock for this variant. Only ${vStock} unit${vStock !== 1 ? 's' : ''} available.`
                };
              }
              return { ok: true, available: vStock, message: '' };
            }
          }
        }
      }

      const available = this.getQty(productId);
      const status = (() => {
        try { return (_readStatus()[productId] || 'normal'); } catch { return 'normal'; }
      })();

      if (status === 'outofstock' && (available === null || available <= 0)) {
        return { ok: false, available: 0, message: 'This product is out of stock.' };
      }

      if (available === null) {
        return { ok: true, available: Infinity, message: '' };
      }
      if (available <= 0) {
        return { ok: false, available: 0, message: 'This product is out of stock.' };
      }
      if (qty > available) {
        return {
          ok: false,
          available,
          message: `Not enough stock. Only ${available} unit${available !== 1 ? 's' : ''} available.`
        };
      }
      return { ok: true, available, message: '' };
    },

    // Deduct stock after purchase
    deduct(productId, qty, reason = 'sale', notes = '', variantIdx = null) {
      const isOrderDeduction = typeof reason === 'string' && (reason.startsWith('order_') || reason === 'sale' || reason === 'pos_sale');
      const check = this.canFulfill(productId, qty, variantIdx);
      if (!isOrderDeduction && !check.ok) return { ok: false, remaining: check.available, message: check.message };

      let safeVIdx = (variantIdx !== null && variantIdx !== undefined && !isNaN(Number(variantIdx))) ? Number(variantIdx) : null;
      let variantRemaining = null;

      // Check if product has variants and safeVIdx should default to 0 if not provided
      if (safeVIdx === null && typeof getProduct === 'function') {
        const checkP = getProduct(productId);
        if (checkP && Array.isArray(checkP.variants) && checkP.variants.length > 0) {
          safeVIdx = 0;
        }
      }

      if (safeVIdx !== null) {
        try {
          const customs = (function () { try { return JSON.parse(localStorage.getItem('ds_custom_products') || '[]'); } catch (e) { return []; } })();
          let cp = customs.find(x => x.id === productId);
          if (!cp && typeof getProduct === 'function') {
            const baseProd = getProduct(productId);
            if (baseProd && Array.isArray(baseProd.variants) && baseProd.variants.length > 0) {
              cp = JSON.parse(JSON.stringify(baseProd));
              customs.push(cp);
            }
          }
          if (cp) {
            let cpVars = cp.variants;
            if (typeof cpVars === 'string' && cpVars.trim()) {
              try {
                let parsed = JSON.parse(cpVars);
                if (typeof parsed === 'string') parsed = JSON.parse(parsed);
                if (Array.isArray(parsed)) { cpVars = parsed; cp.variants = parsed; }
              } catch (e) {}
            }
            if (Array.isArray(cpVars) && cpVars[safeVIdx]) {
              const current = _getInvItem(productId);
              const parentQty = current ? current.qty : (typeof getProduct === 'function' ? (getProduct(productId)?.stock || 10) : 10);
              const v = cpVars[safeVIdx];
              const vHasStock = (v.stock !== undefined && v.stock !== null && !isNaN(Number(v.stock)));
              const vHasQty = (v.qty !== undefined && v.qty !== null && !isNaN(Number(v.qty)));
              const currentStock = vHasStock ? Number(v.stock) : (vHasQty ? Number(v.qty) : parentQty);
              const newStock = Math.max(0, currentStock - qty);
              v.stock = newStock;
              v.qty = newStock;
              localStorage.setItem('ds_custom_products', JSON.stringify(customs));

              // Also update in-memory PRODUCTS array if present
              if (typeof PRODUCTS !== 'undefined' && Array.isArray(PRODUCTS)) {
                const memP = PRODUCTS.find(x => x.id === productId);
                if (memP) {
                  let memVars = memP.variants;
                  if (typeof memVars === 'string' && memVars.trim()) {
                    try { memVars = JSON.parse(memVars); memP.variants = memVars; } catch (e) {}
                  }
                  if (Array.isArray(memVars) && memVars[safeVIdx]) {
                    memVars[safeVIdx].stock = newStock;
                    memVars[safeVIdx].qty = newStock;
                  }
                }
              }

              // Recalculate parent total stock as sum of all variant stocks
              variantRemaining = cpVars.reduce((sum, item) => {
                const s = (item.stock !== undefined && item.stock !== null) ? Number(item.stock) : (item.qty !== undefined ? Number(item.qty) : 0);
                return sum + Math.max(0, s);
              }, 0);

              if (typeof SB !== 'undefined' && typeof SB.updateProduct === 'function') {
                SB.updateProduct(productId, { variants: JSON.stringify(cp.variants) }).catch(e => console.warn('[Inventory] Variant sync failed:', e));
              }
            }
          }
        } catch (e) { console.warn('[Inventory] Variant deduct error:', e); }
      }

      const inv = _readInv();
      let current = _getInvItem(productId);
      if (!current) {
        const prod = typeof getProduct === 'function' ? getProduct(productId) : null;
        const initialQty = prod ? (Number(prod.stock) || 10) : 10;
        current = { qty: initialQty, lowThreshold: 3 };
        inv[productId] = current;
      }

      const remaining = variantRemaining !== null ? variantRemaining : Math.max(0, current.qty - qty);
      inv[productId] = { ...current, qty: remaining };
      _writeInv(inv);
      _syncStatus(productId, remaining);
      _pushQty(productId, remaining);

      // Log to Supabase inventory_log
      if (typeof SB !== 'undefined' && typeof SB.pushInventoryLog === 'function') {
        SB.pushInventoryLog(productId, -qty, reason, notes)
          .catch(e => console.warn('[Inventory] Log push failed:', e));
      }

      _logInventoryChange(productId, current.qty, remaining, reason, notes);

      _dispatch('ds:inventory:change', { productId, qty: remaining, oldQty: current.qty, variantIdx: safeVIdx });
      if (remaining === 0) _dispatch('ds:inventory:oos', { productId });

      return { ok: true, remaining, message: '' };
    },

    // Restore stock (e.g. cancelled order)
    restore(productId, qty, reason = 'return', notes = '', variantIdx = null) {
      const safeVIdx = (variantIdx !== null && variantIdx !== undefined && !isNaN(Number(variantIdx))) ? Number(variantIdx) : null;
      let variantNext = null;

      if (safeVIdx !== null) {
        try {
          const customs = (function () { try { return JSON.parse(localStorage.getItem('ds_custom_products') || '[]'); } catch (e) { return []; } })();
          let cp = customs.find(x => x.id === productId);
          if (!cp && typeof getProduct === 'function') {
            const baseProd = getProduct(productId);
            if (baseProd && Array.isArray(baseProd.variants) && baseProd.variants.length > 0) {
              cp = JSON.parse(JSON.stringify(baseProd));
              customs.push(cp);
            }
          }
          if (cp) {
            let cpVars = cp.variants;
            if (typeof cpVars === 'string' && cpVars.trim()) {
              try {
                let parsed = JSON.parse(cpVars);
                if (typeof parsed === 'string') parsed = JSON.parse(parsed);
                if (Array.isArray(parsed)) { cpVars = parsed; cp.variants = parsed; }
              } catch (e) {}
            }
            if (Array.isArray(cpVars) && cpVars[safeVIdx]) {
              const current = _getInvItem(productId);
              const parentQty = current ? current.qty : (typeof getProduct === 'function' ? (getProduct(productId)?.stock || 10) : 10);
              const v = cpVars[safeVIdx];
              const vHasStock = (v.stock !== undefined && v.stock !== null && !isNaN(Number(v.stock)));
              const vHasQty = (v.qty !== undefined && v.qty !== null && !isNaN(Number(v.qty)));
              const currentStock = vHasStock ? Number(v.stock) : (vHasQty ? Number(v.qty) : parentQty);
              const nextStock = currentStock + Math.max(0, qty);
              v.stock = nextStock;
              v.qty = nextStock;
              localStorage.setItem('ds_custom_products', JSON.stringify(customs));

              // Also update in-memory PRODUCTS array if present
              if (typeof PRODUCTS !== 'undefined' && Array.isArray(PRODUCTS)) {
                const memP = PRODUCTS.find(x => x.id === productId);
                if (memP) {
                  let memVars = memP.variants;
                  if (typeof memVars === 'string' && memVars.trim()) {
                    try { memVars = JSON.parse(memVars); memP.variants = memVars; } catch (e) {}
                  }
                  if (Array.isArray(memVars) && memVars[safeVIdx]) {
                    memVars[safeVIdx].stock = nextStock;
                    memVars[safeVIdx].qty = nextStock;
                  }
                }
              }

              // Recalculate parent total stock as sum of all variant stocks
              variantNext = cpVars.reduce((sum, item) => {
                const s = (item.stock !== undefined && item.stock !== null) ? Number(item.stock) : (item.qty !== undefined ? Number(item.qty) : 0);
                return sum + Math.max(0, s);
              }, 0);

              if (typeof SB !== 'undefined' && typeof SB.updateProduct === 'function') {
                SB.updateProduct(productId, { variants: JSON.stringify(cp.variants) }).catch(e => console.warn('[Inventory] Variant restore sync failed:', e));
              }
            }
          }
        } catch (e) { console.warn('[Inventory] Variant restore error:', e); }
      }

      const inv = _readInv();
      let current = _getInvItem(productId);
      if (!current) {
        const prod = typeof getProduct === 'function' ? getProduct(productId) : null;
        const initialQty = prod ? (Number(prod.stock) || 10) : 10;
        current = { qty: initialQty, lowThreshold: 3 };
        inv[productId] = current;
      }
      const nextQty = variantNext !== null ? variantNext : current.qty + Math.max(0, qty);
      inv[productId] = { ...current, qty: nextQty };
      _writeInv(inv);
      _syncStatus(productId, nextQty);
      _pushQty(productId, nextQty);

      try {
        const customs = (function () { try { return JSON.parse(localStorage.getItem('ds_custom_products') || '[]'); } catch (e) { return []; } })();
        let cp = customs.find(x => x.id === productId);
        if (cp) {
          cp.stock = nextQty;
          cp.qty = nextQty;
          localStorage.setItem('ds_custom_products', JSON.stringify(customs));
        }
      } catch (e) {}

      // Log to Supabase inventory_log
      if (typeof SB !== 'undefined' && typeof SB.pushInventoryLog === 'function') {
        SB.pushInventoryLog(productId, qty, reason, notes)
          .catch(e => console.warn('[Inventory] Log push failed:', e));
      }

      _logInventoryChange(productId, current.qty, nextQty, reason, notes);

      _dispatch('ds:inventory:change', { productId, qty: nextQty, oldQty: current.qty, variantIdx: safeVIdx });
      return { ok: true, remaining: nextQty, message: '' };
    },

    // Validate cart stock
    validateCart(cartArr) {
      const problems = [];
      const demandMap = {};
      const productSourceMap = {};

      cartArr.forEach(item => {
        const qty = Number(item.qty) || 1;
        const vKey = item.variantIdx !== null && item.variantIdx !== undefined ? `${item.productId}__v${item.variantIdx}` : item.productId;

        if (item.type === 'bundle' && item.slots) {
          Object.entries(item.slots).forEach(([slotKey, pid]) => {
            if (!pid) return;
            demandMap[pid] = (demandMap[pid] || 0) + qty;
            if (!productSourceMap[pid]) productSourceMap[pid] = new Set();
            productSourceMap[pid].add(item.name || 'Custom PC Build');
          });
        } else if (item.productId) {
          demandMap[vKey] = { pid: item.productId, qty: ((demandMap[vKey]?.qty) || 0) + qty, variantIdx: item.variantIdx ?? null };
          if (!productSourceMap[vKey]) productSourceMap[vKey] = new Set();
          const pName = typeof getProduct === 'function' ? (getProduct(item.productId) || {}).name : item.productId;
          productSourceMap[vKey].add(pName || item.productId);
        }
      });

      Object.entries(demandMap).forEach(([key, demandInfo]) => {
        const pid = typeof demandInfo === 'object' ? demandInfo.pid : key;
        const reqQty = typeof demandInfo === 'object' ? demandInfo.qty : demandInfo;
        const vIdx = typeof demandInfo === 'object' ? demandInfo.variantIdx : null;

        const check = this.canFulfill(pid, reqQty, vIdx);
        if (!check.ok) {
          const p = typeof getProduct === 'function' ? getProduct(pid) : null;
          let name = p ? p.name : pid;
          if (vIdx !== null && p?.variants?.[vIdx]) {
            const v = p.variants[vIdx];
            const capStr = v.label || (v.ram && v.storage ? `${v.ram >= 1000 ? (v.ram/1000)+' TB' : v.ram+' GB'} RAM / ${v.storage >= 1000 ? (v.storage/1000)+' TB' : v.storage+' GB'} SSD` : (v.capacity >= 1000 ? (v.capacity/1000)+' TB' : v.capacity+' GB'));
            name += ` (${capStr})`;
          }
          const sources = Array.from(productSourceMap[key] || []);
          const sourceNote = sources.some(s => s.toLowerCase().includes('bundle') || s.toLowerCase().includes('build'))
            ? ` (in ${sources.join(', ')})`
            : '';
          problems.push({
            productId: pid,
            variantIdx: vIdx,
            key: key,
            name: name + sourceNote,
            requested: reqQty,
            available: check.available,
            message: check.message
          });
        }
      });

      return problems;
    },

    // Bulk deduct order items (including Custom PC builds & package bundles)
    deductOrderItems(items, reason = 'sale', notes = '') {
      if (!Array.isArray(items)) return;
      items.forEach(item => {
        if (!item) return;
        const qty = Number(item.qty) || 1;
        const itemNote = notes ? `${notes} · ${item.name || 'Item'}` : (item.name || 'Item');

        if (item.type === 'bundle' || item.isBundle || item.slots || item.bundleItems) {
          if (item.slots && typeof item.slots === 'object') {
            Object.entries(item.slots).forEach(([slotKey, pid]) => {
              if (pid && typeof pid === 'string' && !slotKey.endsWith('_variantIdx')) {
                let basePid = pid;
                let vIdx = item.slotVariants?.[slotKey] ?? item.slots?.[slotKey + '_variantIdx'] ?? null;
                if (basePid.includes('__v')) {
                  const parts = basePid.split('__v');
                  basePid = parts[0];
                  if (vIdx === null && !isNaN(Number(parts[1]))) vIdx = Number(parts[1]);
                }
                this.deduct(basePid, qty, reason, itemNote, vIdx);
              }
            });
          } else if (Array.isArray(item.bundleItems)) {
            item.bundleItems.forEach(b => {
              let pid = b.productId || b.id;
              let vIdx = b.variantIdx ?? null;
              if (pid && typeof pid === 'string') {
                if (pid.includes('__v')) {
                  const parts = pid.split('__v');
                  pid = parts[0];
                  if (vIdx === null && !isNaN(Number(parts[1]))) vIdx = Number(parts[1]);
                }
                this.deduct(pid, qty, reason, itemNote, vIdx);
              }
            });
          }
        } else {
          let pid = item.productId || item.id;
          if (pid && pid !== 'bundle_pc') {
            let vIdx = (item.variantIdx !== undefined && item.variantIdx !== null && !isNaN(Number(item.variantIdx))) ? Number(item.variantIdx) : null;
            if (typeof pid === 'string' && pid.includes('__v')) {
              const parts = pid.split('__v');
              pid = parts[0];
              if (vIdx === null && !isNaN(Number(parts[1]))) vIdx = Number(parts[1]);
            }
            if (vIdx === null && typeof getProduct === 'function') {
              const p = getProduct(pid);
              if (p && Array.isArray(p.variants) && p.variants.length > 0) {
                const varName = String(item.variant || item.selectedVariant || item.variantLabel || item.name || '').trim().toLowerCase();
                if (varName) {
                  const foundIdx = p.variants.findIndex(v => {
                    const l = (v.label || (v.capacity ? v.capacity + ' GB' : '')).toLowerCase();
                    return l === varName || varName.includes(l) || l.includes(varName);
                  });
                  if (foundIdx !== -1) vIdx = foundIdx;
                }
                if (vIdx === null) {
                  vIdx = 0;
                }
              }
            }
            this.deduct(pid, qty, reason, itemNote, vIdx);
          }
        }
      });
    },

    // Bulk restore order items (e.g. cancelled/returned orders)
    restoreOrderItems(items, reason = 'return', notes = '') {
      if (!Array.isArray(items)) return;
      items.forEach(item => {
        if (!item) return;
        const qty = Number(item.qty) || 1;
        const itemNote = notes ? `${notes} - ${item.name || 'Item'}` : (item.name || 'Item');

        if (item.type === 'bundle' || item.isBundle || item.slots || item.bundleItems) {
          if (item.slots && typeof item.slots === 'object') {
            Object.entries(item.slots).forEach(([slotKey, pid]) => {
              if (pid && typeof pid === 'string' && !slotKey.endsWith('_variantIdx')) {
                let basePid = pid;
                let vIdx = item.slotVariants?.[slotKey] ?? item.slots?.[slotKey + '_variantIdx'] ?? null;
                if (basePid.includes('__v')) {
                  const parts = basePid.split('__v');
                  basePid = parts[0];
                  if (vIdx === null && !isNaN(Number(parts[1]))) vIdx = Number(parts[1]);
                }
                this.restore(basePid, qty, reason, itemNote, vIdx);
              }
            });
          } else if (Array.isArray(item.bundleItems)) {
            item.bundleItems.forEach(b => {
              let pid = b.productId || b.id;
              let vIdx = b.variantIdx ?? null;
              if (pid && typeof pid === 'string') {
                if (pid.includes('__v')) {
                  const parts = pid.split('__v');
                  pid = parts[0];
                  if (vIdx === null && !isNaN(Number(parts[1]))) vIdx = Number(parts[1]);
                }
                this.restore(pid, qty, reason, itemNote, vIdx);
              }
            });
          }
        } else {
          let pid = item.productId || item.id;
          if (pid && pid !== 'bundle_pc') {
            let vIdx = (item.variantIdx !== undefined && item.variantIdx !== null && !isNaN(Number(item.variantIdx))) ? Number(item.variantIdx) : null;
            if (typeof pid === 'string' && pid.includes('__v')) {
              const parts = pid.split('__v');
              pid = parts[0];
              if (vIdx === null && !isNaN(Number(parts[1]))) vIdx = Number(parts[1]);
            }

            if (vIdx === null && typeof getProduct === 'function') {
              const p = getProduct(pid);
              let pVars = [];
              if (p) {
                if (Array.isArray(p.variants)) pVars = p.variants;
                else if (typeof p.variants === 'string' && p.variants.trim()) {
                  try {
                    let parsed = JSON.parse(p.variants);
                    if (typeof parsed === 'string') parsed = JSON.parse(parsed);
                    if (Array.isArray(parsed)) pVars = parsed;
                  } catch (e) {}
                }
              }
              if (Array.isArray(pVars) && pVars.length > 0) {
                const varName = String(item.variant || item.selectedVariant || item.variantLabel || item.name || '').trim().toLowerCase();
                if (varName) {
                  const foundIdx = pVars.findIndex(v => {
                    const l = String(v.label || v.name || v.title || (v.capacity ? v.capacity + ' GB' : (v.capacity || ''))).toLowerCase().trim();
                    const r = (v.ram && v.storage) ? `${v.ram} ram / ${v.storage} ssd`.toLowerCase() : '';
                    return l && (l === varName || varName.includes(l) || l.includes(varName) || (r && varName.includes(r)));
                  });
                  if (foundIdx !== -1) vIdx = foundIdx;
                }
              }
            }
            this.restore(pid, qty, reason, itemNote, vIdx);
          }
        }
      });
    },

    // Bulk deduct cart stock (alias to deductOrderItems)
    deductCart(cartArr, reason = 'sale', notes = '') {
      this.deductOrderItems(cartArr, reason, notes);
    },

    // Bulk restore cart stock (alias to restoreOrderItems)
    restoreCart(cartArr, reason = 'return', notes = '') {
      this.restoreOrderItems(cartArr, reason, notes);
    },

    // Get readable stock text
    getDisplayQty(productId) {
      const qty = this.getQty(productId);
      if (qty === null) return '';
      if (qty <= 0) return 'Out of Stock';
      if (qty <= LOW_STOCK_THRESHOLD) return qty + ' unit' + (qty !== 1 ? 's' : '') + ' left';
      return qty + ' in stock';
    }
  };

})();

// Auto-init on load
document.addEventListener('DOMContentLoaded', () => {
  INVENTORY.init();
});

// Live UI Refresh
(function () {
  let _debounceTimer = null;

  function _refreshUI(productId) {
    clearTimeout(_debounceTimer);
    _debounceTimer = setTimeout(() => {
      // Refresh visible page
      const active = document.querySelector('.page.active');
      if (!active) return;
      const pageId = active.id.replace('page-', '');

      if (pageId === 'store' && typeof renderStore === 'function') renderStore();
      if (pageId === 'cart' && typeof renderCart === 'function') renderCart();
      if (pageId === 'builder' && typeof renderBuilder === 'function') renderBuilder();
      if (pageId === 'wishlist' && typeof renderWishlistPage === 'function') renderWishlistPage();
      if (pageId === 'laptops' && typeof renderLaptops === 'function') renderLaptops();
      if (pageId === 'packages' && typeof renderAllPackages === 'function') renderAllPackages();

      const prodModal = document.getElementById('productDetailModal');
      if (prodModal && prodModal.classList.contains('open') && productId) {
        _refreshProductModalStock(productId);
      }
      const lapModal = document.getElementById('laptopDetailModal');
      if (lapModal && lapModal.classList.contains('open') && productId) {
        _refreshLaptopModalStock(productId);
      }

      // Refresh product cards
      _refreshProductCards(productId);
    }, 120);
  }

  // Generic Modal Refresh Logic
  function _refreshProductModalStock(productId) {
    const body = document.getElementById('productDetailBody');
    if (!body) return;
    const qty = INVENTORY.getQty(productId);
    const status = (() => {
      try { return JSON.parse(localStorage.getItem('ds_stock') || '{}')[productId] || 'normal'; } catch { return 'normal'; }
    })();
    const isOOS = status === 'outofstock' || qty === 0;
    const isLow = status === 'lowstock';

    // Update stock pill
    const pill = body.querySelector('[data-stock-badge]');
    if (pill) {
      if (isOOS) { pill.textContent = 'Out of Stock'; pill.className = 'inv-modal-pill inv-pill-oos'; }
      else if (isLow) { pill.textContent = 'Low Stock'; pill.className = 'inv-modal-pill inv-pill-low'; }
      else { pill.textContent = 'In Stock'; pill.className = 'inv-modal-pill inv-pill-ok'; }
    }

    /* Update qty counter */
    const qtyEl = body.querySelector('[data-stock-qty]');
    if (qtyEl) qtyEl.textContent = INVENTORY.getDisplayQty(productId);

    // Update cart button status
    const addBtn = body.querySelector('[data-add-cart-btn]');
    if (addBtn) {
      addBtn.disabled = isOOS;
      addBtn.style.opacity = isOOS ? '0.4' : '1';
      addBtn.style.cursor = isOOS ? 'not-allowed' : 'pointer';
      addBtn.textContent = isOOS ? 'Sold Out' : 'Add to Cart';
    }
    // Update variant buttons if modal has variants
    const varBtns = body.querySelectorAll('.pdm-variant-btn');
    if (varBtns.length > 0 && typeof getProduct === 'function') {
      const p = getProduct(productId);
      if (p && Array.isArray(p.variants)) {
        varBtns.forEach(btn => {
          const idx = parseInt(btn.getAttribute('data-variant-idx'), 10);
          const v = p.variants[idx];
          if (v) {
            const vHasStock = (v.stock !== undefined && v.stock !== null && !isNaN(Number(v.stock)));
            const vHasQty = (v.qty !== undefined && v.qty !== null && !isNaN(Number(v.qty)));
            const vStock = vHasStock ? Number(v.stock) : (vHasQty ? Number(v.qty) : (qty !== null ? qty : 0));
            btn.setAttribute('data-variant-stock', vStock);
            const badge = btn.querySelector('.pdm-var-stock-badge');
            const isVOOS = vStock <= 0;
            btn.classList.toggle('variant-oos', isVOOS);
            if (badge) {
              badge.textContent = isVOOS ? 'Out of stock' : `${vStock} left`;
              badge.style.color = isVOOS ? 'var(--red)' : vStock <= 10 ? 'var(--yellow)' : 'var(--text3)';
            }
          }
        });
        const activeBtn = body.querySelector('.pdm-variant-btn.active');
        if (activeBtn && typeof _pdmSelectVariant === 'function') {
          _pdmSelectVariant(activeBtn, productId);
        }
      }
    }
  }

  // Laptop Modal Refresh Logic
  function _refreshLaptopModalStock(productId) {
    const body = document.getElementById('laptopDetailBody');
    if (!body) return;
    const qty = INVENTORY.getQty(productId);
    const status = (() => {
      try { return JSON.parse(localStorage.getItem('ds_stock') || '{}')[productId] || 'normal'; } catch { return 'normal'; }
    })();
    const isOOS = status === 'outofstock' || qty === 0;

    // Update cart button status
    const addBtn = body.querySelector('[data-add-cart-btn]');
    if (addBtn) {
      addBtn.disabled = isOOS;
      addBtn.style.opacity = isOOS ? '0.4' : '1';
      addBtn.style.cursor = isOOS ? 'not-allowed' : 'pointer';
      if (isOOS) {
        addBtn.textContent = 'Out of Stock';
      }
    }
  }

  /* Refresh the stock pill and badges on visible product cards */
  function _refreshProductCards(productId) {
    if (!productId) return;
    const qty = INVENTORY.getQty(productId);
    const status = (() => {
      try { return JSON.parse(localStorage.getItem('ds_stock') || '{}')[productId] || 'normal'; } catch { return 'normal'; }
    })();
    const isOOS = status === 'outofstock' || qty === 0;
    const isLow = status === 'lowstock';

    document.querySelectorAll(`.product-card[data-pid="${productId}"]`).forEach(card => {
      card.classList.toggle('card-oos', isOOS);
      card.classList.toggle('card-lowstock', isLow && !isOOS);

      const pillEl = card.querySelector('.inv-card-qty');
      if (pillEl) {
        pillEl.textContent = INVENTORY.getDisplayQty(productId);
        pillEl.className = isOOS ? 'inv-card-qty inv-card-qty-oos'
          : isLow ? 'inv-card-qty inv-card-qty-low'
            : 'inv-card-qty inv-card-qty-ok';
      }

      const imgArea = card.querySelector('.product-image-area');
      if (imgArea) {
        let lowBadge = imgArea.querySelector('.low-badge');
        let oosBadge = imgArea.querySelector('.oos-badge');
        if (isOOS) {
          if (lowBadge) lowBadge.remove();
          if (!oosBadge) {
            const b = document.createElement('div');
            b.className = 'stock-badge oos-badge';
            b.textContent = 'OUT OF STOCK';
            imgArea.appendChild(b);
          }
        } else if (isLow) {
          if (oosBadge) oosBadge.remove();
          if (!lowBadge) {
            const b = document.createElement('div');
            b.className = 'stock-badge low-badge';
            b.textContent = 'LOW STOCK';
            imgArea.appendChild(b);
          }
        } else {
          if (oosBadge) oosBadge.remove();
          if (lowBadge) lowBadge.remove();
        }
      }

      const addBtn = card.querySelector('.add-cart-btn');
      if (addBtn) {
        if (isOOS) {
          addBtn.disabled = true;
          addBtn.textContent = 'Sold Out';
          addBtn.style.opacity = '0.5';
          addBtn.style.cursor = 'not-allowed';
        } else {
          addBtn.disabled = false;
          addBtn.textContent = '+ Add';
          addBtn.style.opacity = '1';
          addBtn.style.cursor = 'pointer';
        }
      }
    });
  }

  window.addEventListener('ds:inventory:change', e => _refreshUI(e.detail?.productId));
  window.addEventListener('storage', e => {
    if (e.key === 'ds_inventory' || e.key === 'ds_custom_products' || e.key === 'ds_stock') {
      _refreshUI();
    }
  });
})();
;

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

;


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

;
