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