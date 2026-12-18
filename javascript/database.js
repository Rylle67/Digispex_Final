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
