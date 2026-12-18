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