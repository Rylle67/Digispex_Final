$invPath = "e:\Digispex Final Capstone\javascript\inventory.js"
$content = [System.IO.File]::ReadAllText($invPath, [System.Text.Encoding]::UTF8)

# 1. Update deduct and restore methods
$oldDeductBlock = @'
    // Deduct stock after purchase
    deduct(productId, qty, reason = 'sale', notes = '', variantIdx = null) {
      const isOrderDeduction = typeof reason === 'string' && (reason.startsWith('order_') || reason === 'sale' || reason === 'pos_sale');
      const check = this.canFulfill(productId, qty, variantIdx);
      if (!isOrderDeduction && !check.ok) return { ok: false, remaining: check.available, message: check.message };

      const safeVIdx = (variantIdx !== null && variantIdx !== undefined && !isNaN(Number(variantIdx))) ? Number(variantIdx) : null;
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

      const remaining = Math.max(0, current.qty - qty);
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

      _dispatch('ds:inventory:change', { productId, qty: remaining, oldQty: current.qty, variantIdx });
      if (remaining === 0) _dispatch('ds:inventory:oos', { productId });

      return { ok: true, remaining, message: '' };
    },

    // Restore stock (e.g. cancelled order)
    restore(productId, qty, reason = 'return', notes = '', variantIdx = null) {
      const safeVIdx = (variantIdx !== null && variantIdx !== undefined && !isNaN(Number(variantIdx))) ? Number(variantIdx) : null;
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
      const nextQty = current.qty + Math.max(0, qty);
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

      // Supabase Inventory Log
      if (typeof SB !== 'undefined' && typeof SB.pushInventoryLog === 'function') {
        SB.pushInventoryLog(productId, qty, reason, notes)
          .catch(e => console.warn('[Inventory] Log restore push failed:', e));
      }

      _logInventoryChange(productId, current.qty, nextQty, reason, notes);

      _dispatch('ds:inventory:change', { productId, qty: nextQty, oldQty: current.qty, variantIdx });

      return { ok: true, remaining: nextQty, message: '' };
    },
'@

$newDeductBlock = @'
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

      // Supabase Inventory Log
      if (typeof SB !== 'undefined' && typeof SB.pushInventoryLog === 'function') {
        SB.pushInventoryLog(productId, qty, reason, notes)
          .catch(e => console.warn('[Inventory] Log restore push failed:', e));
      }

      _logInventoryChange(productId, current.qty, nextQty, reason, notes);

      _dispatch('ds:inventory:change', { productId, qty: nextQty, oldQty: current.qty, variantIdx: safeVIdx });

      return { ok: true, remaining: nextQty, message: '' };
    },
'@

# 2. Update deductOrderItems
$oldDeductOrderItems = @'
    // Bulk deduct order items (including Custom PC builds & package bundles)
    deductOrderItems(items, reason = 'sale', notes = '') {
      if (!Array.isArray(items)) return;
      items.forEach(item => {
        const qty = Number(item.qty) || 1;
        const itemNote = notes ? `${notes} · ${item.name || 'Item'}` : (item.name || 'Item');

        if (item.type === 'bundle' || item.isBundle || item.slots || item.bundleItems) {
          if (item.slots && typeof item.slots === 'object') {
            Object.entries(item.slots).forEach(([slotKey, pid]) => {
              if (pid && typeof pid === 'string' && !slotKey.endsWith('_variantIdx')) {
                const vIdx = item.slotVariants?.[slotKey] ?? item.slots?.[slotKey + '_variantIdx'] ?? null;
                this.deduct(pid, qty, reason, itemNote, vIdx);
              }
            });
          } else if (Array.isArray(item.bundleItems)) {
            item.bundleItems.forEach(b => {
              const pid = b.productId || b.id;
              if (pid) this.deduct(pid, qty, reason, itemNote, b.variantIdx ?? null);
            });
          }
        } else {
          const pid = item.productId || item.id;
          if (pid && pid !== 'bundle_pc') {
            let vIdx = (item.variantIdx !== undefined && item.variantIdx !== null && !isNaN(Number(item.variantIdx))) ? Number(item.variantIdx) : null;
            if (vIdx === null && typeof getProduct === 'function') {
              const p = getProduct(pid);
              if (p && Array.isArray(p.variants) && p.variants.length > 0) {
                const varName = String(item.variant || item.selectedVariant || item.variantLabel || '').trim().toLowerCase();
                if (varName) {
                  const foundIdx = p.variants.findIndex(v => {
                    const l = (v.label || (v.capacity ? v.capacity + ' GB' : '')).toLowerCase();
                    return l === varName || varName.includes(l) || l.includes(varName);
                  });
                  if (foundIdx !== -1) vIdx = foundIdx;
                }
              }
            }
            this.deduct(pid, qty, reason, itemNote, vIdx);
          }
        }
      });
    },
'@

$newDeductOrderItems = @'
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
'@

# 3. Update getDisplayQty and _refreshProductCards
$oldDisplayQty = @'
    // Get readable stock text
    getDisplayQty(productId) {
      const qty = this.getQty(productId);
      if (qty === null) return '';
      if (qty <= 0) return 'Out of Stock';
      if (qty <= LOW_STOCK_THRESHOLD) return qty + ' unit' + (qty !== 1 ? 's' : '') + ' left';
      return 'In Stock';
    }
'@

$newDisplayQty = @'
    // Get readable stock text
    getDisplayQty(productId) {
      const qty = this.getQty(productId);
      if (qty === null) return '';
      if (qty <= 0) return 'Out of Stock';
      if (qty <= LOW_STOCK_THRESHOLD) return qty + ' unit' + (qty !== 1 ? 's' : '') + ' left';
      return qty + ' in stock';
    }
'@

$oldRefreshCards = @'
  /* Refresh the stock pill on visible product cards */
  function _refreshProductCards(productId) {
    if (!productId) return;
    document.querySelectorAll(`.product-card[data-pid="${productId}"]`).forEach(card => {
      const pillEl = card.querySelector('.inv-card-qty');
      if (pillEl) pillEl.textContent = INVENTORY.getDisplayQty(productId);
    });
  }
'@

$newRefreshCards = @'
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
'@

$contentNorm = $content.Replace("`r`n", "`n")

$oldDeductBlockNorm = $oldDeductBlock.Replace("`r`n", "`n")
$newDeductBlockNorm = $newDeductBlock.Replace("`r`n", "`n")

$oldDeductOrderItemsNorm = $oldDeductOrderItems.Replace("`r`n", "`n")
$newDeductOrderItemsNorm = $newDeductOrderItems.Replace("`r`n", "`n")

$oldDisplayQtyNorm = $oldDisplayQty.Replace("`r`n", "`n")
$newDisplayQtyNorm = $newDisplayQty.Replace("`r`n", "`n")

$oldRefreshCardsNorm = $oldRefreshCards.Replace("`r`n", "`n")
$newRefreshCardsNorm = $newRefreshCards.Replace("`r`n", "`n")

if ($contentNorm.Contains($oldDeductBlockNorm)) {
    $contentNorm = $contentNorm.Replace($oldDeductBlockNorm, $newDeductBlockNorm)
    Write-Host "Replaced deduct/restore block."
} else {
    Write-Warning "oldDeductBlock not found"
}

if ($contentNorm.Contains($oldDeductOrderItemsNorm)) {
    $contentNorm = $contentNorm.Replace($oldDeductOrderItemsNorm, $newDeductOrderItemsNorm)
    Write-Host "Replaced deductOrderItems block."
} else {
    Write-Warning "oldDeductOrderItems not found"
}

if ($contentNorm.Contains($oldDisplayQtyNorm)) {
    $contentNorm = $contentNorm.Replace($oldDisplayQtyNorm, $newDisplayQtyNorm)
    Write-Host "Replaced getDisplayQty block."
} else {
    Write-Warning "oldDisplayQty not found"
}

if ($contentNorm.Contains($oldRefreshCardsNorm)) {
    $contentNorm = $contentNorm.Replace($oldRefreshCardsNorm, $newRefreshCardsNorm)
    Write-Host "Replaced _refreshProductCards block."
} else {
    Write-Warning "oldRefreshCards not found"
}

[System.IO.File]::WriteAllText($invPath, $contentNorm, [System.Text.Encoding]::UTF8)
Write-Host "Updated javascript/inventory.js successfully."
