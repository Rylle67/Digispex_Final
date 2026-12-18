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