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
// Admin Panel Logic (Inventory, Products, Orders, Audit)
'use strict';

const STOCK_KEY = 'ds_stock';
const CUSTOM_KEY = 'ds_custom_products';
const IMG_KEY = 'ds_custom_images';
const DESC_KEY = 'ds_custom_descs';
const AUDIT_KEY = 'ds_audit_log';
const ORDER_KEY = 'ds_orders'; // Fixed: Corrected from ds_audit_log to ds_orders

let selected = new Set();
let filtered = [];
let editingProductId = null; // Track if we are editing an existing product

/* Formatters */
function peso(php) {
  if (php === null || php === undefined) return '₱0';
  const val = typeof php === 'string' ? parseFloat(php.replace(/,/g, '')) : (php || 0);
  return '₱' + Math.round(val).toLocaleString('en-PH');
}



function rowActEdit(btn) {
  const { id } = _rowData(btn);
  openEditProduct(id);
}

function openEditProduct(id) {
  const products = allProducts();
  const p = products.find(prod => prod.id === id);
  if (!p) return;

  editingProductId = id;

  // switch to Add Product tab
  switchTab('addProduct');

  // Populate form
  document.getElementById('apName').value = p.name || '';
  document.getElementById('apCat').value = p.cat || '';
  document.getElementById('apPricePHP').value = Math.round(p.price * 57);
  document.getElementById('apSpecs').value = p.specs || '';

  // Description
  const descs = getCustomDescs();
  document.getElementById('apDesc').value = descs[id] || '';

  // Bench score
  const benchIn = document.getElementById('apBenchScore');
  if (benchIn) {
    benchIn.value = p.benchScore !== undefined ? p.benchScore : '';
    updateBenchPreview(p.benchScore !== undefined ? p.benchScore : '');
  }

  // Compatibility fields
  if (document.getElementById('apSocket')) document.getElementById('apSocket').value = p.socket || '';
  if (document.getElementById('apMemType')) document.getElementById('apMemType').value = p.memType || '';
  if (document.getElementById('apWattage')) document.getElementById('apWattage').value = p.wattage || '';
  if (document.getElementById('apGpuLength')) document.getElementById('apGpuLength').value = p.length_mm || '';
  if (document.getElementById('apMaxGpuLength')) document.getElementById('apMaxGpuLength').value = p.max_gpu_length || '';
  if (document.getElementById('apFormFactor')) document.getElementById('apFormFactor').value = p.form_factor || '';
  if (document.getElementById('apSupportedFf')) {
    const suppSel = document.getElementById('apSupportedFf');
    const rawVal = (p.supported_form_factors || '').trim();
    suppSel.value = rawVal;
    if (rawVal && !suppSel.value) {
      const norm = rawVal.split(',').map(s => s.trim()).join(', ');
      suppSel.value = norm;
      if (!suppSel.value) {
        // Fallback: Add option dynamically if product had custom text
        const opt = document.createElement('option');
        opt.value = rawVal;
        opt.textContent = rawVal;
        suppSel.appendChild(opt);
        suppSel.value = rawVal;
      }
    }
  }
  if (document.getElementById('apLaptopType')) {
    document.getElementById('apLaptopType').value = p.laptopType || p.use || 'Gaming';
  }

  // CPU Integrated Graphics (iGPU)
  if (p.cat === 'CPU') {
    const hasIgpu = (p.has_igpu === true || p.has_igpu === 'yes' || (p.igpu && p.igpu !== 'None' && p.igpu !== 'none') || (p.igpu_model && p.igpu_model !== 'None' && p.igpu_model !== 'none'));
    const igpuModel = (p.igpu && p.igpu !== 'None' && p.igpu !== 'none') ? p.igpu : (p.igpu_model && p.igpu_model !== 'None' && p.igpu_model !== 'none' ? p.igpu_model : '');
    const hasIgpuEl = document.getElementById('apHasIgpu');
    const igpuModelGrp = document.getElementById('apIgpuModelGroup');
    const igpuSel = document.getElementById('apIgpuSelect');
    const igpuInput = document.getElementById('apIgpuModel');
    if (hasIgpuEl) {
      hasIgpuEl.value = hasIgpu ? 'yes' : 'no';
      if (igpuModelGrp) igpuModelGrp.style.display = hasIgpu ? '' : 'none';
      if (hasIgpu) {
        if (igpuInput) {
          igpuInput.value = igpuModel;
          igpuInput.style.display = 'block';
        }
        if (igpuSel) {
          let matchFound = false;
          for (let opt of igpuSel.options) {
            if (opt.value && opt.value === igpuModel) {
              igpuSel.value = igpuModel;
              matchFound = true;
              break;
            }
          }
          if (!matchFound && igpuModel) {
            igpuSel.value = 'custom';
          }
        }
      } else {
        if (igpuSel) igpuSel.value = '';
        if (igpuInput) {
          igpuInput.value = '';
          igpuInput.style.display = 'none';
        }
      }
    }
  }

  // Capacity variants
  window._apVariants = (function () {
    try {
      if (Array.isArray(p.variants)) return [...p.variants];
      if (typeof p.variants === 'string' && p.variants.trim()) {
        let parsed = JSON.parse(p.variants);
        if (typeof parsed === 'string') parsed = JSON.parse(parsed);
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch (e) { }
    return [];
  })();
  _renderVariantsList();

  // Toggle relevant fields for the category
  _toggleCompatFields(p.cat);

  // Image handling
  newImgBase64 = null;
  const zone = document.getElementById('imgUploadZone');
  zone.classList.remove('has-img');
  zone.innerHTML = `<div class="upload-icon">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </svg>
  </div><div class="upload-label">Click or drag image here</div><div class="upload-hint">JPG, PNG, WebP — max 4 MB</div>`;
  document.getElementById('apImageUrl').value = '';
  document.getElementById('apImageUrlPreview').style.display = 'none';

  const images = getCustomImages();
  if (images[id]) {
    if (images[id].startsWith('data:image')) {
      newImgBase64 = images[id];
      zone.classList.add('has-img');
      zone.innerHTML = `<div class="upload-img-wrap"><img src="${newImgBase64}" alt="preview" style="max-width:100%;max-height:140px;object-fit:contain;border-radius:6px;display:block;margin:0 auto"></div><button class="btn-remove-img" onclick="removeNewImage(event)">Remove image</button>`;
    } else {
      document.getElementById('apImageUrl').value = images[id];
      // Trigger preview manually
      const preview = document.getElementById('apImageUrlPreview');
      const img = document.getElementById('apImageUrlImg');
      img.src = images[id];
      img.onload = () => preview.style.display = '';
      img.onerror = () => preview.style.display = 'none';
    }
  }

  // Status & Sale & Qty
  const st = getStatus(id);
  const qty = (typeof INVENTORY !== 'undefined') ? INVENTORY.getQty(id) : 0;
  const statusIn = document.getElementById('apStatus');
  if (statusIn) {
    statusIn.value = st;
    _handleStatusChange(st, true); // true to skip qty automation on load
  }
  // Stock Quantity - Locked in edit mode (Stock additions must go through Stock In Delivery)
  const qtyGroup = document.getElementById('apQtyGroup');
  if (qtyGroup) qtyGroup.style.display = 'none';

  const stockInfoGroup = document.getElementById('apStockInfoGroup');
  if (stockInfoGroup) stockInfoGroup.style.display = '';

  const stockInfoQty = document.getElementById('apStockInfoQty');
  if (stockInfoQty) stockInfoQty.textContent = (qty !== null && qty !== undefined) ? qty : 0;

  const qtyIn = document.getElementById('apQty');
  if (qtyIn) {
    qtyIn.value = (qty !== null) ? qty : 0;
    qtyIn.readOnly = true;
    qtyIn.disabled = true;
  }

  const saleCfg = readLS('ds_sale_config') || {};
  const cfg = saleCfg[id] || {};
  if (document.getElementById('apDiscount')) document.getElementById('apDiscount').value = (cfg.discount ? Math.round(cfg.discount * 100) : 15);
  if (document.getElementById('apSaleStart')) document.getElementById('apSaleStart').value = cfg.startDate || '';
  if (document.getElementById('apSaleEnd')) document.getElementById('apSaleEnd').value = cfg.endDate || '';

  // UI updates
  const panelTitle = document.querySelector('#panelAddProduct .panel-title');
  if (panelTitle) panelTitle.textContent = 'Edit Product: ' + p.name;

  const submitBtn = document.querySelector('#panelAddProduct .btn-add-product');
  if (submitBtn) submitBtn.textContent = 'Update Product Details';

  // Toggle fields based on restored category
  _toggleCompatFields(p.cat);
  updatePreview();

  // Show cancel button if it exists
  const cancelBtn = document.getElementById('apCancelEdit');
  if (cancelBtn) cancelBtn.style.display = 'inline-block';
}

function cancelEditProduct() {
  editingProductId = null;
  resetAddForm();
  switchTab('inventory');
  const cancelBtn = document.getElementById('apCancelEdit');
  if (cancelBtn) cancelBtn.style.display = 'none';
}

/* Categories that require a benchmark score */
const BENCH_CATEGORIES = ['CPU', 'GPU', 'RAM', 'Storage'];

function updateBenchPreview(val) {
  const fill = document.getElementById('benchScoreFill');
  const label = document.getElementById('benchScoreLabel');
  if (!fill || !label) return;
  const score = Math.min(100, Math.max(0, parseInt(val) || 0));
  const pct = val === '' || val === null ? 0 : score;
  fill.style.width = pct + '%';

  let color = '#6b7280';
  let text = 'Not set';
  if (pct >= 95) { color = '#ef4444'; text = 'Flagship'; }
  else if (pct >= 80) { color = '#f97316'; text = 'High-End'; }
  else if (pct >= 55) { color = '#2563eb'; text = 'Mid-Range'; }
  else if (pct >= 30) { color = '#22c55e'; text = 'Budget'; }
  else if (pct >= 1) { color = '#94a3b8'; text = 'Entry-Level'; }

  if (val === '' || val === undefined) {
    fill.style.background = '#6b7280';
    label.textContent = 'Not set';
    label.style.color = 'var(--text3)';
    return;
  }
  fill.style.background = color;
  label.textContent = score + ' — ' + text;
  label.style.color = color;
}

// CPU Integrated Graphics Handlers
function _onHasIgpuChange(val) {
  const modelGrp = document.getElementById('apIgpuModelGroup');
  const igpuSel = document.getElementById('apIgpuSelect');
  const igpuInput = document.getElementById('apIgpuModel');
  if (val === 'yes') {
    if (modelGrp) modelGrp.style.display = '';
    if (igpuSel && !igpuSel.value) {
      igpuSel.focus();
    }
  } else {
    if (modelGrp) modelGrp.style.display = 'none';
    if (igpuSel) igpuSel.value = '';
    if (igpuInput) {
      igpuInput.value = '';
      igpuInput.style.display = 'none';
    }
  }
}
window._onHasIgpuChange = _onHasIgpuChange;

function _onIgpuSelectChange(val) {
  const igpuInput = document.getElementById('apIgpuModel');
  if (!igpuInput) return;
  if (val === 'custom') {
    igpuInput.style.display = 'block';
    igpuInput.value = '';
    igpuInput.focus();
  } else if (val) {
    igpuInput.value = val;
    igpuInput.style.display = 'block';
  } else {
    igpuInput.value = '';
    igpuInput.style.display = 'none';
  }
}
window._onIgpuSelectChange = _onIgpuSelectChange;

function _onIgpuCustomInput(val) {
  // Synchronized directly via input value
}
window._onIgpuCustomInput = _onIgpuCustomInput;

// Toggle fields based on category
function _toggleCompatFields(cat) {
  const benchGroup = document.getElementById('apBenchGroup');
  const benchIn = document.getElementById('apBenchScore');
  const needsBench = ['CPU', 'GPU', 'RAM', 'Storage'].includes(cat);

  // Keep the Benchmark Group (Calculate Button + Result) visible for hardware, 
  // but the manual input is now type="hidden" in HTML.
  if (benchGroup) benchGroup.style.display = needsBench ? '' : 'none';
  if (!needsBench && benchIn) {
    benchIn.value = '';
    updateBenchPreview('');
  }

  // Visibility toggling for dynamic spec groups based on category
  const isCPU = cat === 'CPU';
  const needsSock = ['CPU', 'Motherboard'].includes(cat);
  const needsMem = ['CPU', 'Motherboard', 'RAM'].includes(cat);
  const isGPU = cat === 'GPU';
  const isMB = cat === 'Motherboard';
  const isCase = cat === 'Case';
  const needsWattage = ['CPU', 'GPU', 'Motherboard', 'RAM', 'Storage', 'PSU', 'Cooling'].includes(cat);

  // CPU Integrated Graphics Group
  const cpuIgpuGrp = document.getElementById('apCpuIgpuGroup');
  if (cpuIgpuGrp) cpuIgpuGrp.style.display = isCPU ? '' : 'none';
  if (!isCPU) {
    if (document.getElementById('apHasIgpu')) document.getElementById('apHasIgpu').value = 'no';
    if (document.getElementById('apIgpuSelect')) document.getElementById('apIgpuSelect').value = '';
    if (document.getElementById('apIgpuModel')) {
      document.getElementById('apIgpuModel').value = '';
      document.getElementById('apIgpuModel').style.display = 'none';
    }
    if (document.getElementById('apIgpuModelGroup')) document.getElementById('apIgpuModelGroup').style.display = 'none';
  }

  // Compatibility groups (Socket, Memory, Power, Physical)
  const compatGrp = document.getElementById('apCompatGroup');
  const powerGrp = document.getElementById('apPowerGroup');
  const physicalGrp = document.getElementById('apPhysicalGroup');

  if (compatGrp) compatGrp.style.display = (needsSock || needsMem) ? '' : 'none';
  if (powerGrp) powerGrp.style.display = needsWattage ? '' : 'none';

  // Update Wattage label based on category
  const wattLabel = document.getElementById('apWattageLabel');
  if (wattLabel) {
    wattLabel.textContent = (cat === 'PSU') ? 'PSU Capacity (Watts)' : 'Estimated Power Draw (Watts)';
  }
  if (physicalGrp) physicalGrp.style.display = (isGPU || isCase || isMB) ? '' : 'none';

  // Capacity group (RAM / Storage / Laptop)
  const isRAM = cat === 'RAM';
  const isStorage = cat === 'Storage';
  const isLaptop = cat === 'Laptop';
  const capacityGrp = document.getElementById('apCapacityGroup');
  if (capacityGrp) capacityGrp.style.display = (isRAM || isStorage || isLaptop) ? '' : 'none';

  const laptopTypeGrp = document.getElementById('apLaptopTypeGroup');
  if (laptopTypeGrp) laptopTypeGrp.style.display = isLaptop ? '' : 'none';

  const singleRow = document.getElementById('apSingleVariantRow');
  const laptopRow = document.getElementById('apLaptopVariantRow');
  if (isLaptop) {
    if (singleRow) singleRow.style.display = 'none';
    if (laptopRow) laptopRow.style.display = 'grid';
  } else {
    if (singleRow) singleRow.style.display = 'grid';
    if (laptopRow) laptopRow.style.display = 'none';
  }

  // Show relevant optgroups for single variant row
  const ramOpts = document.getElementById('apVariantRamOpts');
  const storageOpts = document.getElementById('apVariantStorageOpts');
  if (ramOpts) ramOpts.style.display = isRAM ? '' : 'none';
  if (storageOpts) storageOpts.style.display = isStorage ? '' : 'none';

  // Update label and hint
  const varLabel = document.getElementById('apVariantLabel');
  const varHint = document.getElementById('apVariantHint');
  if (varLabel) {
    if (isLaptop) {
      varLabel.textContent = 'Laptop Hardware Configurations (RAM & Storage)';
      if (varHint) varHint.textContent = 'Add laptop configurations specifying both RAM and Storage with their respective prices.';
    } else if (isRAM) {
      varLabel.textContent = 'RAM Capacity Variants';
      if (varHint) varHint.textContent = 'Add multiple RAM capacity options with different prices.';
    } else {
      varLabel.textContent = 'Storage Capacity Variants';
      if (varHint) varHint.textContent = 'Add multiple storage drive capacity options with different prices.';
    }
  }

  if (!isRAM && !isStorage && !isLaptop) {
    window._apVariants = [];
    _renderVariantsList();
  }

  // Specific sub-fields
  const sockGrp = document.getElementById('apSocketGroup');
  const memGrp = document.getElementById('apMemGroup');
  const gpuLenGrp = document.getElementById('apGpuLengthGroup');
  const maxGpuGrp = document.getElementById('apMaxGpuLengthGroup');
  const mbFfGrp = document.getElementById('apFormFactorGroup');
  const caseFfGrp = document.getElementById('apSupportedFfGroup');

  if (sockGrp) sockGrp.style.display = needsSock ? '' : 'none';
  if (memGrp) memGrp.style.display = needsMem ? '' : 'none';
  if (gpuLenGrp) gpuLenGrp.style.display = isGPU ? '' : 'none';
  if (maxGpuGrp) maxGpuGrp.style.display = isCase ? '' : 'none';
  if (mbFfGrp) mbFfGrp.style.display = isMB ? '' : 'none';
  if (caseFfGrp) {
    caseFfGrp.style.display = (isCase || isGPU) ? '' : 'none';
    const ffLabel = document.getElementById('apSupportedFfLabel');
    const ffHint = document.getElementById('apSupportedFfHint');
    if (isGPU) {
      if (ffLabel) ffLabel.textContent = 'Compatible Motherboard Form Factors';
      if (ffHint) ffHint.textContent = 'Select what motherboard form factor sizes this GPU fits (e.g. ATX, Micro-ATX, Mini-ITX)';
    } else {
      if (ffLabel) ffLabel.textContent = 'Supported Motherboard Form Factors';
      if (ffHint) ffHint.textContent = 'Select the motherboard form factors supported by this case';
    }
  }

  if (!needsSock) { document.getElementById('apSocket').value = ''; }
  if (!needsMem) { document.getElementById('apMemType').value = ''; }

  // Clear wattage for non-power tracking components (Printers, Inks, Cases, Laptops)
  if (!needsWattage) {
    document.getElementById('apWattage').value = '';
  }
  if (!isGPU) { document.getElementById('apGpuLength').value = ''; }
  if (!isCase) { document.getElementById('apMaxGpuLength').value = ''; }
  if (!isMB) { document.getElementById('apFormFactor').value = ''; }
  if (!isCase && !isGPU) { document.getElementById('apSupportedFf').value = ''; }

  updatePreview();
}

function _handleStatusChange(status, isLoad = false) {
  const saleFields = document.getElementById('apSaleFields');
  const saleDates = document.getElementById('apSaleDates');
  if (saleFields) saleFields.style.display = (status === 'sale') ? '' : 'none';
  if (saleDates) saleDates.style.display = (status === 'sale') ? 'flex' : 'none';
}

function readLS(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
function writeLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }

function getStock() { return readLS(STOCK_KEY) || {}; }
function getStatus(id) {
  const stock = getStock();
  const st = stock[id] || 'normal';

  // Sale status check
  if (st === 'sale') {
    const saleCfg = readLS('ds_sale_config') || {};
    const cfg = saleCfg[id];
    if (cfg) {
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      // Check for future start
      if (cfg.startDate && cfg.startDate > todayStr) {
        return 'normal';
      }
      // Check for expiration
      if (cfg.endDate && cfg.endDate < todayStr) {
        return 'normal';
      }
    }
    return 'sale';
  }

  if (typeof INVENTORY !== 'undefined') {
    const qty = INVENTORY.getQty(id);
    if (qty === 0) return 'outofstock';
    if (qty !== null && qty <= INVENTORY.getLowStockThreshold()) return 'lowstock';
  }

  return st;
}


function setStockVal(id, status, productName) {
  const s = getStock();
  const old = s[id] || 'normal';
  if (status === 'normal') delete s[id]; else s[id] = status;
  writeLS(STOCK_KEY, s);
  pushAudit({ type: 'status_change', productId: id, productName: productName || id, oldStatus: old, newStatus: status });

  // Keep ds_custom_products in sync
  try {
    const customs = getCustomProducts();
    const cp = customs.find(p => p.id === id);
    if (cp) {
      cp.stockStatus = status;
      writeLS(CUSTOM_KEY, customs);
    }
  } catch (e) { }

  let saleCfg = readLS('ds_sale_config') || {};
  if (status === 'sale') {
    if (!saleCfg[id]) {
      saleCfg[id] = { discount: 0.15, updatedAt: new Date().toISOString() };
      writeLS('ds_sale_config', saleCfg);
    }
  }

  if (typeof SB !== 'undefined') {
    const updates = { stock_status: status };
    if (status === 'sale') {
      updates.sale_config = saleCfg[id] || { discount: 0.15 };
    } else {
      updates.sale_config = null;
    }
    SB.updateProduct(id, updates).catch(e => console.warn('[Admin] Sync status failed:', e));
  }

  if (typeof renderDeals === 'function') {
    try { renderDeals(); } catch (e) { }
  }
}



function pushAudit(entry) {
  if (typeof window.pushAudit === 'function' && window.pushAudit !== pushAudit) {
    return window.pushAudit(entry);
  }
  const log = readLS(AUDIT_KEY) || [];
  let sess = null;
  try { sess = JSON.parse(localStorage.getItem('ds_auth_session') || '{}'); } catch (e) { }

  const fullEntry = {
    id: entry.id || ('audit_' + Date.now() + '_' + Math.floor(Math.random() * 1000)),
    ts: entry.ts || new Date().toISOString(),
    type: entry.type || 'system_event',
    severity: entry.severity || 'info',
    actor: entry.actor || sess?.name || sess?.email || 'Admin',
    actorRole: entry.actorRole || sess?.role || 'admin',
    actorEmail: entry.actorEmail || sess?.email || '',
    target: entry.target || entry.productName || entry.productId || entry.orderId || '—',
    details: entry.details || entry.notes || entry.reason || '',
    ...entry
  };
  log.unshift(fullEntry);
  writeLS(AUDIT_KEY, log.slice(0, 500)); // Keep up to 500 entries
  if (typeof renderAudit === 'function') renderAudit();

  // Sync to Supabase
  if (typeof SB !== 'undefined' && typeof SB.pushAuditEntry === 'function') {
    SB.pushAuditEntry(fullEntry).catch(e => console.error('[SB] pushAudit sync failed:', e));
  }
  return fullEntry;
}

function getCustomProducts() {
  try { return JSON.parse(localStorage.getItem(CUSTOM_KEY) || '[]'); } catch (e) { return []; }
}
function getCustomImages() {
  try { return JSON.parse(localStorage.getItem(IMG_KEY) || '{}'); } catch (e) { return {}; }
}
function getCustomDescs() {
  try { return JSON.parse(localStorage.getItem(DESC_KEY) || '{}'); } catch (e) { return {}; }
}
function allProducts() {
  const hidden = readLS('ds_hidden_products') || [];
  const base = hidden.length ? PRODUCTS.filter(p => !hidden.includes(p.id)) : PRODUCTS;
  return [...base, ...getCustomProducts()];
}

function toggleAdminSidebar(forceState) {
  const layout = document.getElementById('adminLayout');
  if (!layout) return;
  const isMobile = window.innerWidth <= 992;
  if (isMobile) {
    const shouldOpen = (typeof forceState === 'boolean') ? forceState : !layout.classList.contains('sidebar-mobile-open');
    layout.classList.toggle('sidebar-mobile-open', shouldOpen);
  } else {
    const shouldCollapse = (typeof forceState === 'boolean') ? !forceState : !layout.classList.contains('sidebar-collapsed');
    layout.classList.toggle('sidebar-collapsed', shouldCollapse);
    try {
      localStorage.setItem('ds_admin_sidebar_collapsed', shouldCollapse ? 'true' : 'false');
    } catch (e) {}
  }
}
window.toggleAdminSidebar = toggleAdminSidebar;

// Initialize sidebar collapsed preference
try {
  const savedSidebar = localStorage.getItem('ds_admin_sidebar_collapsed');
  const adminLayoutEl = document.getElementById('adminLayout');
  if (adminLayoutEl && savedSidebar === 'true' && window.innerWidth > 992) {
    adminLayoutEl.classList.add('sidebar-collapsed');
  }
} catch (e) {}

function switchTab(tab) {
  if (window.innerWidth <= 992 && typeof toggleAdminSidebar === 'function') {
    toggleAdminSidebar(false);
  }
  document.querySelectorAll('.admin-tab').forEach(t => {
    const isActive = t.dataset.tab === tab;
    t.classList.toggle('active', isActive);
    if (isActive && typeof t.scrollIntoView === 'function') {
      try {
        t.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      } catch (e) {}
    }
  });
  ['panelInventory', 'panelShipments', 'panelAddProduct', 'panelOrders', 'panelAudit', 'panelPackages', 'panelPromos', 'panelSettings', 'panelAnalytics', 'panelPos', 'panelPosTransactions'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });
  const panelEl = document.getElementById('panel' + tab.charAt(0).toUpperCase() + tab.slice(1));
  if (panelEl) panelEl.style.display = '';
  if (tab === 'shipments') renderShipments();
  if (tab === 'orders') {
    if (typeof _markOrdersSeen === 'function') _markOrdersSeen();
    renderOrders();
    if (typeof SB !== 'undefined' && SB.pullAllOrders) {
      SB.pullAllOrders().then(orders => {
        if (orders && orders.length) {
          window._adminOrders = orders;
          try { localStorage.setItem('ds_admin_synced_orders', JSON.stringify(orders)); } catch (e) { }
          renderOrders();
        }
      }).catch(err => console.warn('[Admin] Failed to pull orders from Supabase:', err));
    }
  }
  if (tab === 'audit') renderAudit();
  if (tab === 'packages') adminRenderPackages();
  if (tab === 'promos') {
    adminRenderPromos();
    if (typeof SB !== 'undefined' && SB.pullAllOrders) {
      SB.pullAllOrders().then(orders => {
        if (orders && orders.length) {
          window._adminOrders = orders;
          adminRenderPromos();
        }
      });
    }
  }
  if (tab === 'analytics') renderAnalytics();
  if (tab === 'pos') posInit();
  if (tab === 'posTransactions') {
    renderPosTransactions();
    if (typeof SB !== 'undefined' && SB.pullAllOrders) {
      SB.pullAllOrders().then(orders => {
        if (orders && orders.length) {
          window._adminOrders = orders;
          renderPosTransactions();
        }
      }).catch(err => console.warn('[Admin] Failed to pull orders for POS tx:', err));
    }
  }
}

// Inventory Management
function renderTable() {
  const q = document.getElementById('searchInput').value.toLowerCase();
  const cat = document.getElementById('catFilter').value;
  const status = document.getElementById('statusFilter').value;

  filtered = allProducts().filter(p => {
    const mQ = !q || p.name.toLowerCase().includes(q) || p.specs.toLowerCase().includes(q);
    const mC = cat === 'All' || p.cat === cat;
    const mS = status === 'All' || getStatus(p.id) === status;
    return mQ && mC && mS;
  });

  const imgs = getCustomImages();
  const tbody = document.getElementById('tableBody');

  if (!filtered.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="6">No products match your filters.</td></tr>';
    renderStats(); return;
  }

  tbody.innerHTML = filtered.map(p => {
    const st = getStatus(p.id);
    const php = Math.round(p.price * 57);

    // Get actual discount from sale config
    const saleCfg = (function () { try { return JSON.parse(localStorage.getItem('ds_sale_config') || '{}'); } catch (e) { return {}; } })();
    const cfg = saleCfg[p.id] || {};
    const discount = cfg.discount || 0.15;
    const salePHP = Math.round(php * (1 - discount));
    const isChecked = selected.has(p.id);

    const imgSrc = imgs[p.id] || p.image || p.imageUrl || p.image_url;

    const priceHtml = st === 'sale'
      ? `<span class="price-orig">&#8369;${php.toLocaleString()}</span><span class="price-sale">&#8369;${salePHP.toLocaleString()}</span>`
      : `&#8369;${php.toLocaleString()}`;

    const statusLabels = { normal: 'In Stock', sale: 'On Sale', lowstock: 'Low Stock', outofstock: 'Out of Stock' };
    const dotLabel = '&#9679; ' + (statusLabels[st] || 'In Stock');

    const thumb = imgSrc
      ? `<img src="${imgSrc}" style="width:36px;height:36px;object-fit:cover;border-radius:6px;display:block;" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
      : '';
    const placeholder = `<div style="width:36px;height:36px;display:flex;align-items:center;justify-content:center;font-family:'JetBrains Mono',monospace;font-size:0.48rem;font-weight:700;text-transform:uppercase;color:var(--accent);letter-spacing:0.5px;text-align:center;line-height:1.2;background:var(--s2);border-radius:6px">${p.cat.slice(0, 3).toUpperCase()}</div>`;

    const socketBadge = (p.socket && (p.cat === 'CPU' || p.cat === 'Motherboard'))
      ? `<span style="font-size:0.56rem;padding:1px 5px;border-radius:3px;background:rgba(255,107,53,0.1);color:#ff6b35;font-family:'JetBrains Mono',monospace;letter-spacing:0.5px;vertical-align:middle;margin-left:5px;border:1px solid rgba(255,107,53,0.2)">${p.socket}</span>`
      : '';
    const memBadge = (p.memType && (p.cat === 'CPU' || p.cat === 'Motherboard' || p.cat === 'RAM'))
      ? `<span style="font-size:0.56rem;padding:1px 5px;border-radius:3px;background:rgba(37,99,235,0.1);color:var(--accent);font-family:'JetBrains Mono',monospace;letter-spacing:0.5px;vertical-align:middle;margin-left:5px;border:1px solid rgba(37,99,235,0.2)">${p.memType}</span>`
      : '';
    const igpuBadge = (p.cat === 'CPU')
      ? (p.has_igpu === true || p.has_igpu === 'yes' || (p.igpu && p.igpu !== 'None' && p.igpu !== 'none') || (p.igpu_model && p.igpu_model !== 'None' && p.igpu_model !== 'none'))
        ? `<span style="font-size:0.56rem;padding:1px 5px;border-radius:3px;background:rgba(16,185,129,0.1);color:#10b981;font-family:'JetBrains Mono',monospace;letter-spacing:0.5px;vertical-align:middle;margin-left:5px;border:1px solid rgba(16,185,129,0.2)" title="Integrated Graphics: ${p.igpu || p.igpu_model || 'Yes'}">iGPU: ${p.igpu || p.igpu_model || 'Yes'}</span>`
        : `<span style="font-size:0.56rem;padding:1px 5px;border-radius:3px;background:rgba(148,163,184,0.1);color:var(--text3);font-family:'JetBrains Mono',monospace;letter-spacing:0.5px;vertical-align:middle;margin-left:5px;border:1px solid rgba(148,163,184,0.2)" title="No integrated graphics — Discrete GPU required">No iGPU</span>`
      : '';

    return `<tr id="row-${p.id}" class="${isChecked ? 'selected' : ''}">
      <td><input type="checkbox" data-id="${p.id}" ${isChecked ? 'checked' : ''} onchange="toggleRow('${p.id}',this)"></td>
      <td>
        <div style="display:flex;align-items:center;gap:0.65rem">
          ${thumb}${!imgSrc ? placeholder : `<div style="display:none">${placeholder}</div>`}
          <div>
            <div class="prod-name">${p.name}${socketBadge}${memBadge}${igpuBadge}</div>
            <div class="prod-specs">${p.specs.length > 65 ? p.specs.slice(0, 65) + '…' : p.specs}</div>
            ${(function () {
        const bs = p.benchScore || 0;
        if (!bs) return '';
        let bc = '#94a3b8', bl = 'Entry';
        if (bs >= 95) { bc = '#ef4444'; bl = 'Flagship'; }
        else if (bs >= 80) { bc = '#f97316'; bl = 'High-End'; }
        else if (bs >= 55) { bc = '#2563eb'; bl = 'Mid-Range'; }
        else if (bs >= 30) { bc = '#22c55e'; bl = 'Budget'; }
        return `<div style="display:flex;align-items:center;gap:0.35rem;margin-top:3px">
                <div style="width:50px;height:3px;border-radius:2px;background:var(--border);overflow:hidden">
                  <div style="height:100%;width:${bs}%;background:${bc}"></div>
                </div>
                <span style="font-size:0.62rem;font-weight:700;color:${bc}">Performance Score: ${bs}/100 · ${bl}</span>
              </div>`;
      })()}
          </div>
        </div>
      </td>
      <td>
        <span class="cat-tag">${p.cat}</span>
        ${(p.cat === 'Laptop' && (p.laptopType || p.use)) ? `<div style="font-size:0.67rem;color:var(--text3);margin-top:2px;font-weight:600">${p.laptopType || p.use}</div>` : ''}
      </td>
      <td class="price-col">${priceHtml}</td>
      <td>
        <div class="inv-qty-cell" id="qty-cell-${p.id}">
          ${_renderQtyCell(p.id)}
        </div>
      </td>
      <td><span class="status-badge ${st}"><span class="status-dot"></span>${dotLabel}</span></td>
      <td>
        <div class="row-actions" data-id="${p.id}" data-name="${p.name.replace(/"/g, '&quot;')}">
          <button class="btn-action btn-edit" onclick="rowActEdit(this)">Edit</button>
          <button class="btn-action btn-adjust" onclick="rowActAdjust(this)" title="Adjust Stock (Audit Discrepancy / Damaged)">Adj</button>
        </div>
      </td>
    </tr>`;
  }).join('');

  renderStats();
  updateSelCount();
}

function _rowData(btn) {
  const div = btn.closest('.row-actions');
  return { id: div.dataset.id, name: div.dataset.name };
}
function rowActDel(btn) {
  const { id } = _rowData(btn);
  deleteCustomProduct(id);
}

// Stock In / Restock Logic
function rowActStockIn(btn) {
  const { id, name } = _rowData(btn);
  const currentQty = (typeof INVENTORY !== 'undefined') ? INVENTORY.getQty(id) : 0;
  openStockInModal(id, currentQty, name);
}

function _getStockInProductImgUrl(p) {
  if (!p) return '';
  const images = typeof getAdminImages === 'function' ? getAdminImages() : {};
  if (images[p.id]) return images[p.id];
  if (p.image) return p.image;
  if (p.imageUrl) return p.imageUrl;
  if (p.image_url) return p.image_url;
  return typeof makePlaceholder === 'function' ? makePlaceholder(p.cat || 'PC') : '';
}

function _updateStockInSelectedDisplay(p, currentQty) {
  if (!p) return;
  const idInput = document.getElementById('stockInProductId');
  const nameEl = document.getElementById('stockInProductName');
  const imgEl = document.getElementById('stockInProductImg');
  const catEl = document.getElementById('stockInProductCat');
  const skuEl = document.getElementById('stockInProductSku');
  const priceEl = document.getElementById('stockInProductPrice');
  const curQtyEl = document.getElementById('stockInCurrentQty');

  const catColors = typeof CAT_COLOR !== 'undefined' ? CAT_COLOR : {
    CPU: '#3b82f6', GPU: '#10b981', Motherboard: '#8b5cf6', RAM: '#f59e0b',
    Storage: '#06b6d4', PSU: '#ef4444', Cooling: '#6366f1', Case: '#64748b',
    Printer: '#0284c7', Ink: '#ec4899', Laptop: '#e11d48'
  };
  const cat = p.cat || 'Component';
  const catColor = catColors[cat] || '#3b82f6';
  const pricePhp = p.price_php ? p.price_php : Math.round(Number(p.price || 0) * (typeof PHP !== 'undefined' ? PHP : 56));

  if (idInput) idInput.value = p.id;
  if (nameEl) nameEl.textContent = p.name || '';
  if (catEl) {
    catEl.textContent = cat;
    catEl.style.color = catColor;
    catEl.style.background = catColor + '22';
  }
  if (skuEl) skuEl.textContent = '#' + (p.id || 'SKU');
  if (priceEl) priceEl.textContent = '₱' + Number(pricePhp).toLocaleString();
  if (imgEl) {
    imgEl.src = _getStockInProductImgUrl(p);
    imgEl.onerror = function () {
      if (typeof makePlaceholder === 'function') this.src = makePlaceholder(cat);
    };
  }
  if (curQtyEl) curQtyEl.textContent = currentQty !== null && currentQty !== undefined ? currentQty : 0;
  _calcStockInProjected();
}

function _renderStockInTileGrid(selectedId) {
  const grid = document.getElementById('stockInTileGrid');
  if (!grid) return;

  const searchVal = (document.getElementById('stockInTileSearch')?.value || '').toLowerCase().trim();
  const catFilter = document.getElementById('stockInTileCatFilter')?.value || 'All';
  const products = typeof allProducts === 'function' ? allProducts() : [];

  const catColors = typeof CAT_COLOR !== 'undefined' ? CAT_COLOR : {
    CPU: '#3b82f6', GPU: '#10b981', Motherboard: '#8b5cf6', RAM: '#f59e0b',
    Storage: '#06b6d4', PSU: '#ef4444', Cooling: '#6366f1', Case: '#64748b',
    Printer: '#0284c7', Ink: '#ec4899', Laptop: '#e11d48'
  };

  const filtered = products.filter(p => {
    if (catFilter !== 'All' && (p.cat || '') !== catFilter) return false;
    if (searchVal) {
      const matchName = (p.name || '').toLowerCase().includes(searchVal);
      const matchCat = (p.cat || '').toLowerCase().includes(searchVal);
      const matchId = (p.id || '').toLowerCase().includes(searchVal);
      if (!matchName && !matchCat && !matchId) return false;
    }
    return true;
  });

  const countEl = document.getElementById('stockInTileCount');
  if (countEl) countEl.textContent = `${filtered.length} products`;

  if (!filtered.length) {
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:1.5rem;color:var(--text3);font-size:0.8rem">No matching products found.</div>';
    return;
  }

  grid.innerHTML = filtered.map(p => {
    const isSelected = p.id === selectedId;
    const stockQty = (typeof INVENTORY !== 'undefined') ? INVENTORY.getQty(p.id) : (p.stockQty || 0);
    const cat = p.cat || 'Item';
    const catColor = catColors[cat] || '#3b82f6';
    const pricePhp = p.price_php ? p.price_php : Math.round(Number(p.price || 0) * (typeof PHP !== 'undefined' ? PHP : 56));
    const imgSrc = _getStockInProductImgUrl(p);

    return `
      <div class="stockin-tile ${isSelected ? 'selected' : ''}" onclick="_onStockInProductSelect('${p.id}')"
        title="${p.name.replace(/"/g, '&quot;')}">
        ${isSelected ? '<span style="position:absolute;top:4px;right:4px;width:16px;height:16px;border-radius:50%;background:var(--accent);color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center;font-weight:900">✓</span>' : ''}
        <div style="width:58px;height:58px;display:flex;align-items:center;justify-content:center;margin-bottom:6px;background:var(--s2);border-radius:8px;overflow:hidden">
          <img src="${imgSrc}" alt="${p.name.replace(/"/g, '&quot;')}" style="max-width:100%;max-height:100%;object-fit:contain;padding:4px" onerror="if(typeof makePlaceholder==='function')this.src=makePlaceholder('${cat}')">
        </div>
        <div style="font-size:0.75rem;font-weight:700;color:var(--text);line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:28px">
          ${p.name}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;width:100%;margin-top:6px;font-size:0.68rem">
          <span style="color:${catColor};font-weight:700">${cat}</span>
          <span style="font-weight:700;color:var(--text2)">₱${pricePhp.toLocaleString()}</span>
        </div>
        <div style="margin-top:3px;font-size:0.65rem;font-weight:700;color:${stockQty <= 0 ? 'var(--red)' : stockQty <= 10 ? 'var(--yellow)' : 'var(--green)'}">
          ${stockQty <= 0 ? 'Out of stock' : `${stockQty} in stock`}
        </div>
      </div>
    `;
  }).join('');
}

function _filterStockInTiles() {
  const currentId = document.getElementById('stockInProductId')?.value;
  _renderStockInTileGrid(currentId);
}
window._filterStockInTiles = _filterStockInTiles;

function _toggleStockInCatalogPicker() {
  const wrap = document.getElementById('stockInSelectWrap');
  const label = document.getElementById('stockInToggleCatalogLabel');
  if (!wrap) return;
  const isHidden = wrap.style.display === 'none' || !wrap.style.display;
  wrap.style.display = isHidden ? 'block' : 'none';
  if (label) label.textContent = isHidden ? 'Hide Catalog' : 'Change Product';
  if (isHidden) {
    const currentId = document.getElementById('stockInProductId')?.value;
    _renderStockInTileGrid(currentId);
    const searchInput = document.getElementById('stockInTileSearch');
    if (searchInput) searchInput.focus();
  }
}
window._toggleStockInCatalogPicker = _toggleStockInCatalogPicker;

function openStockInModal(productId, currentQty, productName) {
  const modal = document.getElementById('stockInModal');
  if (!modal) return;

  const idInput = document.getElementById('stockInProductId');
  const curQtyEl = document.getElementById('stockInCurrentQty');
  const projQtyEl = document.getElementById('stockInProjectedQty');
  const qtyInput = document.getElementById('stockInQty');
  const dateInput = document.getElementById('stockInDate');
  const staffInput = document.getElementById('stockInReceivedBy');
  const notesInput = document.getElementById('stockInNotes');
  const selectWrap = document.getElementById('stockInSelectWrap');
  const selectEl = document.getElementById('stockInProductSelect');
  const toggleLabel = document.getElementById('stockInToggleCatalogLabel');
  const varWrap = document.getElementById('stockInVariantWrap');
  const varSelect = document.getElementById('stockInVariantSelect');

  const products = typeof allProducts === 'function' ? allProducts() : [];

  // If opening via quick stock in (toolbar) with no ID, show the tile grid by default
  const isQuickMode = !productId;
  if (!productId && products.length > 0) {
    productId = products[0].id;
    productName = products[0].name;
  }

  if (selectEl && products.length > 0) {
    selectEl.innerHTML = products.map(p => `<option value="${p.id}">${p.name} (${p.cat})</option>`).join('');
    if (productId) selectEl.value = productId;
  }

  if (selectWrap) {
    selectWrap.style.display = isQuickMode ? 'block' : 'none';
  }
  if (toggleLabel) {
    toggleLabel.textContent = isQuickMode ? 'Hide Catalog' : 'Change Product';
  }

  let p = null;
  if (productId) {
    p = products.find(x => x.id === productId);
    if (p) productName = p.name;
  }

  if (currentQty === undefined || currentQty === null) {
    currentQty = (typeof INVENTORY !== 'undefined' && productId) ? INVENTORY.getQty(productId) : 0;
  }

  // Update rich selected product card with image
  if (p) {
    _updateStockInSelectedDisplay(p, currentQty);
  } else {
    if (idInput) idInput.value = productId || '';
    const nameEl = document.getElementById('stockInProductName');
    if (nameEl) nameEl.textContent = productName || '';
    if (curQtyEl) curQtyEl.textContent = currentQty || 0;
  }

  // Render tile grid
  _renderStockInTileGrid(productId);

  // Variant checking
  let variants = [];
  if (p && p.variants) {
    try {
      variants = typeof p.variants === 'string' ? JSON.parse(p.variants) : (Array.isArray(p.variants) ? p.variants : []);
    } catch (e) { variants = []; }
  }

  if (variants && variants.length > 0) {
    if (varWrap && varSelect) {
      varWrap.style.display = 'block';
      let optionsHtml = '';
      variants.forEach((v, idx) => {
        const capLabel = typeof _fmtCap === 'function' ? _fmtCap(v) : (v.label || (v.capacity + ' GB'));
        const vPrice = v.price_php ? ` (₱${Number(v.price_php).toLocaleString()})` : '';
        const vStock = v.stock !== undefined ? Number(v.stock) : 20;
        optionsHtml += `<option value="${idx}">${capLabel}${vPrice} — Current Stock: ${vStock} units</option>`;
      });
      varSelect.innerHTML = optionsHtml;
      varSelect.value = '0';
      currentQty = variants[0].stock !== undefined ? Number(variants[0].stock) : 20;
      if (curQtyEl) curQtyEl.textContent = currentQty;
    }
  } else {
    if (varWrap) varWrap.style.display = 'none';
    if (varSelect) varSelect.innerHTML = '';
  }

  if (projQtyEl) projQtyEl.textContent = currentQty !== null ? currentQty : 0;
  if (qtyInput) qtyInput.value = '';
  if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
  if (staffInput) staffInput.value = 'Admin / Store Staff';
  if (notesInput) notesInput.value = '';

  modal.classList.add('open');
  setTimeout(() => { if (qtyInput) qtyInput.focus(); }, 120);
}

function openQuickStockIn() {
  const products = typeof allProducts === 'function' ? allProducts() : [];
  if (!products.length) {
    showToast('No products available to stock in.');
    return;
  }
  openStockInModal(null, null, null);
}

function _onStockInProductSelect(newId) {
  const products = typeof allProducts === 'function' ? allProducts() : [];
  const p = products.find(x => x.id === newId);
  if (!p) return;
  const currentQty = (typeof INVENTORY !== 'undefined') ? INVENTORY.getQty(newId) : 0;

  _updateStockInSelectedDisplay(p, currentQty);

  // Sync select element
  const selectEl = document.getElementById('stockInProductSelect');
  if (selectEl) selectEl.value = p.id;

  let variants = [];
  if (p.variants) {
    try {
      variants = typeof p.variants === 'string' ? JSON.parse(p.variants) : (Array.isArray(p.variants) ? p.variants : []);
    } catch (e) { variants = []; }
  }

  const varWrap = document.getElementById('stockInVariantWrap');
  const varSelect = document.getElementById('stockInVariantSelect');
  if (variants && variants.length > 0) {
    if (varWrap && varSelect) {
      varWrap.style.display = 'block';
      let optionsHtml = '';
      variants.forEach((v, idx) => {
        const capLabel = typeof _fmtCap === 'function' ? _fmtCap(v) : (v.label || (v.capacity + ' GB'));
        const vPrice = v.price_php ? ` (₱${Number(v.price_php).toLocaleString()})` : '';
        const vStock = v.stock !== undefined ? Number(v.stock) : 20;
        optionsHtml += `<option value="${idx}">${capLabel}${vPrice} — Current Stock: ${vStock} units</option>`;
      });
      varSelect.innerHTML = optionsHtml;
      varSelect.value = '0';
      document.getElementById('stockInCurrentQty').textContent = variants[0].stock !== undefined ? variants[0].stock : 20;
    }
  } else {
    if (varWrap) varWrap.style.display = 'none';
    if (varSelect) varSelect.innerHTML = '';
    document.getElementById('stockInCurrentQty').textContent = currentQty;
  }
  _calcStockInProjected();

  // Re-highlight active tile in grid
  _renderStockInTileGrid(p.id);
}

function _onStockInVariantChange(val) {
  const id = document.getElementById('stockInProductId')?.value;
  const products = typeof allProducts === 'function' ? allProducts() : [];
  const p = products.find(x => x.id === id);
  if (!p) return;

  let variants = [];
  if (p.variants) {
    try {
      variants = typeof p.variants === 'string' ? JSON.parse(p.variants) : (Array.isArray(p.variants) ? p.variants : []);
    } catch (e) { variants = []; }
  }

  const curQtyEl = document.getElementById('stockInCurrentQty');
  if (!curQtyEl) return;

  if (val === 'all') {
    const totalVStock = variants.reduce((sum, v) => sum + (v.stock !== undefined ? Number(v.stock) : 20), 0);
    curQtyEl.textContent = totalVStock;
  } else {
    const idx = parseInt(val);
    if (variants[idx]) {
      const vStock = variants[idx].stock !== undefined ? Number(variants[idx].stock) : 20;
      curQtyEl.textContent = vStock;
    }
  }
  _calcStockInProjected();
}

function closeStockInModal() {
  const modal = document.getElementById('stockInModal');
  if (modal) modal.classList.remove('open');
}

function _calcStockInProjected() {
  const curStr = document.getElementById('stockInCurrentQty')?.textContent || '0';
  const cur = parseInt(curStr.replace(/,/g, '')) || 0;
  const add = parseInt(document.getElementById('stockInQty')?.value) || 0;
  const proj = document.getElementById('stockInProjectedQty');
  if (proj) proj.textContent = (cur + (add > 0 ? add : 0)).toLocaleString();
}

let _pendingStockInData = null;

function submitStockIn(e) {
  e.preventDefault();
  const id = document.getElementById('stockInProductId').value;
  const name = document.getElementById('stockInProductName').textContent;
  const currentQty = parseInt(document.getElementById('stockInCurrentQty').textContent) || 0;
  const addQty = parseInt(document.getElementById('stockInQty').value) || 0;
  const date = document.getElementById('stockInDate')?.value || new Date().toISOString().split('T')[0];
  const staff = (document.getElementById('stockInReceivedBy')?.value || 'Admin').trim();
  const notes = (document.getElementById('stockInNotes')?.value || '').trim();

  if (!id) {
    showToast('Please select a product.');
    return;
  }
  if (!addQty || addQty <= 0) {
    showToast('Please enter a quantity greater than zero.');
    return;
  }

  // Check if variant restock applies
  const varWrap = document.getElementById('stockInVariantWrap');
  const hasVariants = varWrap && varWrap.style.display !== 'none';
  const varSelectVal = hasVariants ? document.getElementById('stockInVariantSelect')?.value : null;

  const products = typeof allProducts === 'function' ? allProducts() : [];
  let p = products.find(x => x.id === id);

  let variantTag = '';
  let updatedVariants = null;

  if (hasVariants && varSelectVal !== null && p) {
    let variants = [];
    try {
      variants = typeof p.variants === 'string' ? JSON.parse(p.variants) : (Array.isArray(p.variants) ? [...p.variants] : []);
    } catch (e) { variants = []; }

    if (variants.length > 0) {
      if (varSelectVal === 'all') {
        variants.forEach(v => {
          const oldV = v.stock !== undefined ? Number(v.stock) : 20;
          v.stock = oldV + addQty;
        });
        variantTag = 'All Variants';
      } else {
        const vIdx = parseInt(varSelectVal);
        if (variants[vIdx]) {
          const oldV = variants[vIdx].stock !== undefined ? Number(variants[vIdx].stock) : 20;
          variants[vIdx].stock = oldV + addQty;
          const capStr = typeof _fmtCap === 'function' ? _fmtCap(variants[vIdx]) : (variants[vIdx].label || variants[vIdx].capacity + ' GB');
          variantTag = capStr;
        }
      }
      updatedVariants = variants;
    }
  }

  // Calculate new total inventory quantity
  let newQty;
  if (updatedVariants && updatedVariants.length > 0) {
    newQty = updatedVariants.reduce((sum, v) => sum + Number(v.stock || 0), 0);
  } else {
    newQty = currentQty + addQty;
  }

  _pendingStockInData = {
    id,
    name,
    currentQty,
    addQty,
    newQty,
    date,
    staff,
    notes,
    variantTag,
    updatedVariants,
    product: p
  };

  openStockInConfirmModal(_pendingStockInData);
}

function openStockInConfirmModal(data) {
  const modal = document.getElementById('stockInConfirmModal');
  if (!modal) return;

  const summaryEl = document.getElementById('stockInConfirmSummary');
  if (summaryEl) {
    const prodImg = data.product ? _getStockInProductImgUrl(data.product) : '';
    const variantHtml = data.variantTag ? `<div style="font-size:0.75rem;color:var(--text3);margin-top:2px">Variant: <strong style="color:var(--accent)">${data.variantTag}</strong></div>` : '';

    summaryEl.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid var(--border)">
        ${prodImg ? `<img src="${prodImg}" alt="" style="width:48px;height:48px;object-fit:cover;border-radius:8px;border:1px solid var(--border);background:var(--s3)">` : ''}
        <div style="flex:1;min-width:0">
          <div style="font-weight:700;font-size:0.92rem;color:var(--text);line-height:1.3">${data.name}</div>
          ${variantHtml}
          <div style="font-size:0.72rem;color:var(--text3);font-family:'JetBrains Mono',monospace;margin-top:2px">ID: ${data.id}</div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span style="color:var(--text3);font-size:0.83rem">Current Stock:</span>
        <span style="font-weight:700;font-size:0.85rem">${data.currentQty} units</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span style="color:var(--text3);font-size:0.83rem">Stock to Add:</span>
        <span style="font-family:'JetBrains Mono',monospace;font-size:1.15rem;font-weight:800;color:#10b981">+${data.addQty} units</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;padding-top:6px;border-top:1px dashed var(--border)">
        <span style="color:var(--text3);font-size:0.83rem">Projected New Total:</span>
        <span style="font-family:'JetBrains Mono',monospace;font-size:1rem;font-weight:800;color:var(--text)">${data.newQty} units</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span style="color:var(--text3);font-size:0.83rem">Received By:</span>
        <span style="font-weight:600;font-size:0.83rem">${data.staff}</span>
      </div>
      ${data.notes ? `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
        <span style="color:var(--text3);font-size:0.83rem">Notes:</span>
        <span style="font-size:0.8rem;color:var(--text2);text-align:right;max-width:220px">${data.notes}</span>
      </div>` : ''}
    `;
  }

  modal.classList.add('open');
}
window.openStockInConfirmModal = openStockInConfirmModal;

function closeStockInConfirmModal() {
  const modal = document.getElementById('stockInConfirmModal');
  if (modal) modal.classList.remove('open');
}
window.closeStockInConfirmModal = closeStockInConfirmModal;

function confirmAndExecuteStockIn() {
  if (!_pendingStockInData) {
    closeStockInConfirmModal();
    return;
  }

  const { id, name, currentQty, addQty, newQty, date, staff, notes, variantTag, updatedVariants, product: p } = _pendingStockInData;

  if (updatedVariants && updatedVariants.length > 0 && p) {
    p.variants = updatedVariants;
    const customs = getCustomProducts();
    const cpIdx = customs.findIndex(x => x.id === id);
    if (cpIdx !== -1) {
      customs[cpIdx].variants = updatedVariants;
      writeLS(CUSTOM_KEY, customs);
    } else {
      customs.push({ ...p, variants: updatedVariants });
      writeLS(CUSTOM_KEY, customs);
    }

    if (typeof SB !== 'undefined' && typeof SB.updateProduct === 'function') {
      SB.updateProduct(id, { variants: JSON.stringify(updatedVariants) })
        .catch(err => console.warn('[Stock In] Variant SB sync error:', err));
    }
  }

  const variantNoteStr = variantTag ? `Variant: ${variantTag} (+${addQty} units) • ` : '';
  const fullNotes = `${variantNoteStr}Received by: ${staff}${notes ? ' • Notes: ' + notes : ''}`;

  // 1. Update Inventory store
  if (typeof INVENTORY !== 'undefined') {
    INVENTORY.setQty(id, newQty, 'Stock In / Delivery', fullNotes);
  }

  // 2. Audit Trail
  pushAudit({
    type: 'stock_in',
    action: 'stock_in',
    productId: id,
    productName: variantTag ? `${name} [${variantTag}]` : name,
    variantTag: variantTag || null,
    quantityAdded: addQty,
    oldQty: currentQty,
    newQty: newQty,
    receivedBy: staff,
    date: date,
    notes: fullNotes
  });

  // 3. Supabase Inventory Log if available
  if (typeof SB !== 'undefined' && typeof SB.pushInventoryLog === 'function') {
    SB.pushInventoryLog(id, addQty, 'Stock In', fullNotes)
      .catch(err => console.warn('[Stock In] SB log error:', err));
  }

  // 4. Update status if out of stock or low stock
  const currentStatus = getStatus(id);
  const threshold = (typeof INVENTORY !== 'undefined') ? INVENTORY.getLowStockThreshold() : 10;
  if (newQty > threshold && (currentStatus === 'outofstock' || currentStatus === 'lowstock')) {
    setStockVal(id, 'normal', name);
  }

  closeStockInConfirmModal();
  closeStockInModal();
  renderTable();
  if (typeof renderStats === 'function') renderStats();
  if (typeof renderInventoryLog === 'function') renderInventoryLog();
  if (typeof renderCharts === 'function') renderCharts();

  const successItemName = variantTag ? `${name} [${variantTag}]` : name;
  openStockInSuccessModal(successItemName, addQty, newQty);
}
window.confirmAndExecuteStockIn = confirmAndExecuteStockIn;

function openStockInSuccessModal(itemName, addQty, newQty) {
  const modal = document.getElementById('stockInSuccessModal');
  const title = document.getElementById('stockInSuccessTitle');
  const msg = document.getElementById('stockInSuccessMessage');

  if (title) title.textContent = 'Stock Added Successfully!';
  if (msg) {
    msg.innerHTML = `Successfully added <strong>+${addQty} units</strong> for <strong>${itemName}</strong>.<br><span style="font-size:0.8rem;color:var(--text3);margin-top:4px;display:inline-block">New Total Stock: <strong>${newQty} units</strong></span>`;
  }

  if (modal) modal.classList.add('open');
  _pendingStockInData = null;
}
window.openStockInSuccessModal = openStockInSuccessModal;

function closeStockInSuccessModal() {
  const modal = document.getElementById('stockInSuccessModal');
  if (modal) modal.classList.remove('open');
}
window.closeStockInSuccessModal = closeStockInSuccessModal;

// ══════════════════════════════════════════════════════════
// Stock Out / Dispatch Logic (Mirroring Stock In)
// ══════════════════════════════════════════════════════════
function rowActStockOut(btn) {
  const { id, name } = _rowData(btn);
  const currentQty = (typeof INVENTORY !== 'undefined') ? INVENTORY.getQty(id) : 0;
  openStockOutModal(id, currentQty, name);
}
window.rowActStockOut = rowActStockOut;

function _getStockOutProductImgUrl(p) {
  if (!p) return '';
  const images = typeof getAdminImages === 'function' ? getAdminImages() : {};
  if (images[p.id]) return images[p.id];
  if (p.image) return p.image;
  if (p.imageUrl) return p.imageUrl;
  if (p.image_url) return p.image_url;
  return typeof makePlaceholder === 'function' ? makePlaceholder(p.cat || 'PC') : '';
}

function _updateStockOutSelectedDisplay(p, currentQty) {
  if (!p) return;
  const idInput = document.getElementById('stockOutProductId');
  const nameEl = document.getElementById('stockOutProductName');
  const imgEl = document.getElementById('stockOutProductImg');
  const catEl = document.getElementById('stockOutProductCat');
  const skuEl = document.getElementById('stockOutProductSku');
  const priceEl = document.getElementById('stockOutProductPrice');
  const curQtyEl = document.getElementById('stockOutCurrentQty');

  const catColors = typeof CAT_COLOR !== 'undefined' ? CAT_COLOR : {
    CPU: '#3b82f6', GPU: '#10b981', Motherboard: '#8b5cf6', RAM: '#f59e0b',
    Storage: '#06b6d4', PSU: '#ef4444', Cooling: '#6366f1', Case: '#64748b',
    Printer: '#0284c7', Ink: '#ec4899', Laptop: '#e11d48'
  };
  const cat = p.cat || 'Component';
  const catColor = catColors[cat] || '#3b82f6';
  const pricePhp = p.price_php ? p.price_php : Math.round(Number(p.price || 0) * (typeof PHP !== 'undefined' ? PHP : 56));

  if (idInput) idInput.value = p.id;
  if (nameEl) nameEl.textContent = p.name || '';
  if (catEl) {
    catEl.textContent = cat;
    catEl.style.color = catColor;
    catEl.style.background = catColor + '22';
  }
  if (skuEl) skuEl.textContent = '#' + (p.id || 'SKU');
  if (priceEl) priceEl.textContent = '₱' + Number(pricePhp).toLocaleString();
  if (imgEl) {
    imgEl.src = _getStockOutProductImgUrl(p);
    imgEl.onerror = function () {
      if (typeof makePlaceholder === 'function') this.src = makePlaceholder(cat);
    };
  }
  if (curQtyEl) curQtyEl.textContent = currentQty !== null && currentQty !== undefined ? currentQty : 0;
  _calcStockOutProjected();
}

function _renderStockOutTileGrid(selectedId) {
  const grid = document.getElementById('stockOutTileGrid');
  if (!grid) return;

  const searchVal = (document.getElementById('stockOutTileSearch')?.value || '').toLowerCase().trim();
  const catFilter = document.getElementById('stockOutTileCatFilter')?.value || 'All';
  const products = typeof allProducts === 'function' ? allProducts() : [];

  const catColors = typeof CAT_COLOR !== 'undefined' ? CAT_COLOR : {
    CPU: '#3b82f6', GPU: '#10b981', Motherboard: '#8b5cf6', RAM: '#f59e0b',
    Storage: '#06b6d4', PSU: '#ef4444', Cooling: '#6366f1', Case: '#64748b',
    Printer: '#0284c7', Ink: '#ec4899', Laptop: '#e11d48'
  };

  const filtered = products.filter(p => {
    if (catFilter !== 'All' && (p.cat || '') !== catFilter) return false;
    if (searchVal) {
      const matchName = (p.name || '').toLowerCase().includes(searchVal);
      const matchCat = (p.cat || '').toLowerCase().includes(searchVal);
      const matchId = (p.id || '').toLowerCase().includes(searchVal);
      if (!matchName && !matchCat && !matchId) return false;
    }
    return true;
  });

  const countEl = document.getElementById('stockOutTileCount');
  if (countEl) countEl.textContent = `${filtered.length} products`;

  if (!filtered.length) {
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:1.5rem;color:var(--text3);font-size:0.8rem">No matching products found.</div>';
    return;
  }

  grid.innerHTML = filtered.map(p => {
    const isSelected = p.id === selectedId;
    const stockQty = (typeof INVENTORY !== 'undefined') ? INVENTORY.getQty(p.id) : (p.stockQty || 0);
    const cat = p.cat || 'Item';
    const catColor = catColors[cat] || '#3b82f6';
    const pricePhp = p.price_php ? p.price_php : Math.round(Number(p.price || 0) * (typeof PHP !== 'undefined' ? PHP : 56));
    const imgSrc = _getStockOutProductImgUrl(p);

    return `
      <div class="stockout-tile ${isSelected ? 'selected' : ''}" onclick="_onStockOutProductSelect('${p.id}')"
        title="${p.name.replace(/"/g, '&quot;')}">
        ${isSelected ? '<span style="position:absolute;top:4px;right:4px;width:16px;height:16px;border-radius:50%;background:#ef4444;color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center;font-weight:900">✓</span>' : ''}
        <div style="width:58px;height:58px;display:flex;align-items:center;justify-content:center;margin-bottom:6px;background:var(--s2);border-radius:8px;overflow:hidden">
          <img src="${imgSrc}" alt="${p.name.replace(/"/g, '&quot;')}" style="max-width:100%;max-height:100%;object-fit:contain;padding:4px" onerror="if(typeof makePlaceholder==='function')this.src=makePlaceholder('${cat}')">
        </div>
        <div style="font-size:0.75rem;font-weight:700;color:var(--text);line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:28px">
          ${p.name}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;width:100%;margin-top:6px;font-size:0.68rem">
          <span style="color:${catColor};font-weight:700">${cat}</span>
          <span style="font-weight:700;color:var(--text2)">₱${pricePhp.toLocaleString()}</span>
        </div>
        <div style="margin-top:3px;font-size:0.65rem;font-weight:700;color:${stockQty <= 0 ? 'var(--red)' : stockQty <= 10 ? 'var(--yellow)' : 'var(--green)'}">
          ${stockQty <= 0 ? 'Out of stock' : `${stockQty} in stock`}
        </div>
      </div>
    `;
  }).join('');
}

function _filterStockOutTiles() {
  const currentId = document.getElementById('stockOutProductId')?.value;
  _renderStockOutTileGrid(currentId);
}
window._filterStockOutTiles = _filterStockOutTiles;

function _toggleStockOutCatalogPicker() {
  const wrap = document.getElementById('stockOutSelectWrap');
  const label = document.getElementById('stockOutToggleCatalogLabel');
  if (!wrap) return;
  const isHidden = wrap.style.display === 'none' || !wrap.style.display;
  wrap.style.display = isHidden ? 'block' : 'none';
  if (label) label.textContent = isHidden ? 'Hide Catalog' : 'Change Product';
  if (isHidden) {
    const currentId = document.getElementById('stockOutProductId')?.value;
    _renderStockOutTileGrid(currentId);
    const searchInput = document.getElementById('stockOutTileSearch');
    if (searchInput) searchInput.focus();
  }
}
window._toggleStockOutCatalogPicker = _toggleStockOutCatalogPicker;

function openStockOutModal(productId, currentQty, productName) {
  const modal = document.getElementById('stockOutModal');
  if (!modal) return;

  const idInput = document.getElementById('stockOutProductId');
  const curQtyEl = document.getElementById('stockOutCurrentQty');
  const projQtyEl = document.getElementById('stockOutProjectedQty');
  const qtyInput = document.getElementById('stockOutQty');
  const dateInput = document.getElementById('stockOutDate');
  const staffInput = document.getElementById('stockOutProcessedBy');
  const reasonSelect = document.getElementById('stockOutReason');
  const notesInput = document.getElementById('stockOutNotes');
  const selectWrap = document.getElementById('stockOutSelectWrap');
  const selectEl = document.getElementById('stockOutProductSelect');
  const toggleLabel = document.getElementById('stockOutToggleCatalogLabel');
  const varWrap = document.getElementById('stockOutVariantWrap');
  const varSelect = document.getElementById('stockOutVariantSelect');

  const products = typeof allProducts === 'function' ? allProducts() : [];

  const isQuickMode = !productId;
  if (!productId && products.length > 0) {
    productId = products[0].id;
    productName = products[0].name;
  }

  if (selectEl && products.length > 0) {
    selectEl.innerHTML = products.map(p => `<option value="${p.id}">${p.name} (${p.cat})</option>`).join('');
    if (productId) selectEl.value = productId;
  }

  if (selectWrap) {
    selectWrap.style.display = isQuickMode ? 'block' : 'none';
  }
  if (toggleLabel) {
    toggleLabel.textContent = isQuickMode ? 'Hide Catalog' : 'Change Product';
  }

  let p = null;
  if (productId) {
    p = products.find(x => x.id === productId);
    if (p) productName = p.name;
  }

  if (currentQty === undefined || currentQty === null) {
    currentQty = (typeof INVENTORY !== 'undefined' && productId) ? INVENTORY.getQty(productId) : 0;
  }

  if (p) {
    _updateStockOutSelectedDisplay(p, currentQty);
  } else {
    if (idInput) idInput.value = productId || '';
    const nameEl = document.getElementById('stockOutProductName');
    if (nameEl) nameEl.textContent = productName || '';
    if (curQtyEl) curQtyEl.textContent = currentQty || 0;
  }

  _renderStockOutTileGrid(productId);

  // Variant checking
  let variants = [];
  if (p && p.variants) {
    try {
      variants = typeof p.variants === 'string' ? JSON.parse(p.variants) : (Array.isArray(p.variants) ? p.variants : []);
    } catch (e) { variants = []; }
  }

  if (variants && variants.length > 0) {
    if (varWrap && varSelect) {
      varWrap.style.display = 'block';
      let optionsHtml = '';
      variants.forEach((v, idx) => {
        const capLabel = typeof _fmtCap === 'function' ? _fmtCap(v) : (v.label || (v.capacity + ' GB'));
        const vPrice = v.price_php ? ` (₱${Number(v.price_php).toLocaleString()})` : '';
        const vStock = (v.stock !== undefined && v.stock !== null) ? Number(v.stock) : 0;
        optionsHtml += `<option value="${idx}">${capLabel}${vPrice} — Current Stock: ${vStock} units</option>`;
      });
      varSelect.innerHTML = optionsHtml;
      varSelect.value = '0';
      currentQty = (variants[0].stock !== undefined && variants[0].stock !== null) ? Number(variants[0].stock) : 0;
      if (curQtyEl) curQtyEl.textContent = currentQty;
    }
  } else {
    if (varWrap) varWrap.style.display = 'none';
    if (varSelect) varSelect.innerHTML = '';
  }

  if (projQtyEl) projQtyEl.textContent = currentQty !== null ? currentQty : 0;
  if (qtyInput) {
    qtyInput.value = '';
    qtyInput.max = currentQty > 0 ? currentQty : 9999;
  }
  if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
  if (staffInput) staffInput.value = 'Admin / Store Staff';
  if (reasonSelect) reasonSelect.value = 'Direct Store Sale / POS';
  if (notesInput) notesInput.value = '';

  modal.classList.add('open');
  setTimeout(() => { if (qtyInput) qtyInput.focus(); }, 120);
}
window.openStockOutModal = openStockOutModal;

function openQuickStockOut() {
  const products = typeof allProducts === 'function' ? allProducts() : [];
  if (!products.length) {
    showToast('No products available to stock out.');
    return;
  }
  openStockOutModal(null, null, null);
}
window.openQuickStockOut = openQuickStockOut;

function _onStockOutProductSelect(newId) {
  const products = typeof allProducts === 'function' ? allProducts() : [];
  const p = products.find(x => x.id === newId);
  if (!p) return;
  const currentQty = (typeof INVENTORY !== 'undefined') ? INVENTORY.getQty(newId) : 0;

  _updateStockOutSelectedDisplay(p, currentQty);

  const selectEl = document.getElementById('stockOutProductSelect');
  if (selectEl) selectEl.value = p.id;

  let variants = [];
  if (p.variants) {
    try {
      variants = typeof p.variants === 'string' ? JSON.parse(p.variants) : (Array.isArray(p.variants) ? p.variants : []);
    } catch (e) { variants = []; }
  }

  const varWrap = document.getElementById('stockOutVariantWrap');
  const varSelect = document.getElementById('stockOutVariantSelect');
  if (variants && variants.length > 0) {
    if (varWrap && varSelect) {
      varWrap.style.display = 'block';
      let optionsHtml = '';
      variants.forEach((v, idx) => {
        const capLabel = typeof _fmtCap === 'function' ? _fmtCap(v) : (v.label || (v.capacity + ' GB'));
        const vPrice = v.price_php ? ` (₱${Number(v.price_php).toLocaleString()})` : '';
        const vStock = (v.stock !== undefined && v.stock !== null) ? Number(v.stock) : 0;
        optionsHtml += `<option value="${idx}">${capLabel}${vPrice} — Current Stock: ${vStock} units</option>`;
      });
      varSelect.innerHTML = optionsHtml;
      varSelect.value = '0';
      const firstStock = (variants[0].stock !== undefined && variants[0].stock !== null) ? Number(variants[0].stock) : 0;
      document.getElementById('stockOutCurrentQty').textContent = firstStock;
    }
  } else {
    if (varWrap) varWrap.style.display = 'none';
    if (varSelect) varSelect.innerHTML = '';
    document.getElementById('stockOutCurrentQty').textContent = currentQty;
  }
  _calcStockOutProjected();
  _renderStockOutTileGrid(p.id);
}
window._onStockOutProductSelect = _onStockOutProductSelect;

function _onStockOutVariantChange(val) {
  const id = document.getElementById('stockOutProductId')?.value;
  const products = typeof allProducts === 'function' ? allProducts() : [];
  const p = products.find(x => x.id === id);
  if (!p) return;

  let variants = [];
  if (p.variants) {
    try {
      variants = typeof p.variants === 'string' ? JSON.parse(p.variants) : (Array.isArray(p.variants) ? p.variants : []);
    } catch (e) { variants = []; }
  }

  const curQtyEl = document.getElementById('stockOutCurrentQty');
  if (!curQtyEl) return;

  if (val === 'all') {
    const totalVStock = variants.reduce((sum, v) => sum + ((v.stock !== undefined && v.stock !== null) ? Number(v.stock) : 0), 0);
    curQtyEl.textContent = totalVStock;
  } else {
    const idx = parseInt(val);
    if (variants[idx]) {
      const vStock = (variants[idx].stock !== undefined && variants[idx].stock !== null) ? Number(variants[idx].stock) : 0;
      curQtyEl.textContent = vStock;
    }
  }
  _calcStockOutProjected();
}
window._onStockOutVariantChange = _onStockOutVariantChange;

function closeStockOutModal() {
  const modal = document.getElementById('stockOutModal');
  if (modal) modal.classList.remove('open');
}
window.closeStockOutModal = closeStockOutModal;

function _calcStockOutProjected() {
  const curStr = document.getElementById('stockOutCurrentQty')?.textContent || '0';
  const cur = parseInt(curStr.replace(/,/g, '')) || 0;
  const deduct = parseInt(document.getElementById('stockOutQty')?.value) || 0;
  const proj = document.getElementById('stockOutProjectedQty');
  if (proj) {
    const remain = Math.max(0, cur - (deduct > 0 ? deduct : 0));
    proj.textContent = remain.toLocaleString();
  }
}
window._calcStockOutProjected = _calcStockOutProjected;

let _pendingStockOutData = null;

function submitStockOut(e) {
  e.preventDefault();
  const id = document.getElementById('stockOutProductId').value;
  const name = document.getElementById('stockOutProductName').textContent;
  const currentQty = parseInt(document.getElementById('stockOutCurrentQty').textContent) || 0;
  const deductQty = parseInt(document.getElementById('stockOutQty').value) || 0;
  const reason = (document.getElementById('stockOutReason')?.value || 'Direct Store Sale / POS').trim();
  const date = document.getElementById('stockOutDate')?.value || new Date().toISOString().split('T')[0];
  const staff = (document.getElementById('stockOutProcessedBy')?.value || 'Admin').trim();
  const notes = (document.getElementById('stockOutNotes')?.value || '').trim();

  if (!id) {
    showToast('Please select a product.');
    return;
  }
  if (!deductQty || deductQty <= 0) {
    showToast('Please enter a quantity greater than zero.');
    return;
  }
  if (currentQty <= 0) {
    showToast('Cannot stock out: current stock is already 0 units.', 'error');
    return;
  }

  // Check if variant stock out applies
  const varWrap = document.getElementById('stockOutVariantWrap');
  const hasVariants = varWrap && varWrap.style.display !== 'none';
  const varSelectVal = hasVariants ? document.getElementById('stockOutVariantSelect')?.value : null;

  const products = typeof allProducts === 'function' ? allProducts() : [];
  let p = products.find(x => x.id === id);

  let variantTag = '';
  let updatedVariants = null;

  if (hasVariants && varSelectVal !== null && p) {
    let variants = [];
    try {
      variants = typeof p.variants === 'string' ? JSON.parse(p.variants) : (Array.isArray(p.variants) ? [...p.variants] : []);
    } catch (e) { variants = []; }

    if (variants.length > 0) {
      if (varSelectVal === 'all') {
        variants.forEach(v => {
          const oldV = (v.stock !== undefined && v.stock !== null) ? Number(v.stock) : 0;
          v.stock = Math.max(0, oldV - deductQty);
        });
        variantTag = 'All Variants';
      } else {
        const vIdx = parseInt(varSelectVal);
        if (variants[vIdx]) {
          const oldV = (variants[vIdx].stock !== undefined && variants[vIdx].stock !== null) ? Number(variants[vIdx].stock) : 0;
          variants[vIdx].stock = Math.max(0, oldV - deductQty);
          const capStr = typeof _fmtCap === 'function' ? _fmtCap(variants[vIdx]) : (variants[vIdx].label || variants[vIdx].capacity + ' GB');
          variantTag = capStr;
        }
      }

      updatedVariants = variants;
    }
  }

  // Calculate new total inventory quantity
  let newQty;
  if (updatedVariants && updatedVariants.length > 0) {
    newQty = updatedVariants.reduce((sum, v) => sum + Number(v.stock || 0), 0);
  } else {
    newQty = Math.max(0, currentQty - deductQty);
  }

  const exceedsWarning = deductQty > currentQty;

  _pendingStockOutData = {
    id,
    name,
    currentQty,
    deductQty,
    newQty,
    reason,
    date,
    staff,
    notes,
    variantTag,
    updatedVariants,
    product: p,
    exceedsWarning
  };

  openStockOutConfirmModal(_pendingStockOutData);
}
window.submitStockOut = submitStockOut;

function openStockOutConfirmModal(data) {
  const modal = document.getElementById('stockOutConfirmModal');
  if (!modal) return;

  const summaryEl = document.getElementById('stockOutConfirmSummary');
  if (summaryEl) {
    const prodImg = data.product ? _getStockOutProductImgUrl(data.product) : '';
    const variantHtml = data.variantTag ? `<div style="font-size:0.75rem;color:var(--text3);margin-top:2px">Variant: <strong style="color:var(--accent)">${data.variantTag}</strong></div>` : '';
    const warnHtml = data.exceedsWarning ? `
      <div style="background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.3);border-radius:8px;padding:8px 10px;margin-bottom:10px;color:#ef4444;font-size:0.8rem;line-height:1.4">
        ⚠️ <strong>Warning:</strong> Requested deduction of <strong>${data.deductQty} units</strong> exceeds available stock (<strong>${data.currentQty} units</strong>). Stock will become <strong>0 units</strong>.
      </div>
    ` : '';

    summaryEl.innerHTML = `
      ${warnHtml}
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid var(--border)">
        ${prodImg ? `<img src="${prodImg}" alt="" style="width:48px;height:48px;object-fit:cover;border-radius:8px;border:1px solid var(--border);background:var(--s3)">` : ''}
        <div style="flex:1;min-width:0">
          <div style="font-weight:700;font-size:0.92rem;color:var(--text);line-height:1.3">${data.name}</div>
          ${variantHtml}
          <div style="font-size:0.72rem;color:var(--text3);font-family:'JetBrains Mono',monospace;margin-top:2px">ID: ${data.id}</div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span style="color:var(--text3);font-size:0.83rem">Current Stock:</span>
        <span style="font-weight:700;font-size:0.85rem">${data.currentQty} units</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span style="color:var(--text3);font-size:0.83rem">Stock to Deduct:</span>
        <span style="font-family:'JetBrains Mono',monospace;font-size:1.15rem;font-weight:800;color:#ef4444">-${data.deductQty} units</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;padding-top:6px;border-top:1px dashed var(--border)">
        <span style="color:var(--text3);font-size:0.83rem">Projected New Total:</span>
        <span style="font-family:'JetBrains Mono',monospace;font-size:1rem;font-weight:800;color:var(--text)">${data.newQty} units</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span style="color:var(--text3);font-size:0.83rem">Reason / Type:</span>
        <span style="font-weight:600;font-size:0.83rem;color:var(--text)">${data.reason}</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span style="color:var(--text3);font-size:0.83rem">Processed By:</span>
        <span style="font-weight:600;font-size:0.83rem">${data.staff}</span>
      </div>
      ${data.notes ? `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
        <span style="color:var(--text3);font-size:0.83rem">Notes:</span>
        <span style="font-size:0.8rem;color:var(--text2);text-align:right;max-width:220px">${data.notes}</span>
      </div>` : ''}
    `;
  }

  modal.classList.add('open');
}
window.openStockOutConfirmModal = openStockOutConfirmModal;

function closeStockOutConfirmModal() {
  const modal = document.getElementById('stockOutConfirmModal');
  if (modal) modal.classList.remove('open');
}
window.closeStockOutConfirmModal = closeStockOutConfirmModal;

function confirmAndExecuteStockOut() {
  if (!_pendingStockOutData) {
    closeStockOutConfirmModal();
    return;
  }

  const { id, name, currentQty, deductQty, newQty, reason, date, staff, notes, variantTag, updatedVariants, product: p } = _pendingStockOutData;

  if (updatedVariants && updatedVariants.length > 0 && p) {
    p.variants = updatedVariants;
    const customs = getCustomProducts();
    const cpIdx = customs.findIndex(x => x.id === id);
    if (cpIdx !== -1) {
      customs[cpIdx].variants = updatedVariants;
      writeLS(CUSTOM_KEY, customs);
    } else {
      customs.push({ ...p, variants: updatedVariants });
      writeLS(CUSTOM_KEY, customs);
    }

    if (typeof SB !== 'undefined' && typeof SB.updateProduct === 'function') {
      SB.updateProduct(id, { variants: JSON.stringify(updatedVariants) })
        .catch(err => console.warn('[Stock Out] Variant SB sync error:', err));
    }
  }

  const variantNoteStr = variantTag ? `Variant: ${variantTag} (-${deductQty} units) • ` : '';
  const fullNotes = `${variantNoteStr}Reason: ${reason} • Processed by: ${staff}${notes ? ' • Notes: ' + notes : ''}`;

  // 1. Update Inventory store
  if (typeof INVENTORY !== 'undefined') {
    INVENTORY.setQty(id, newQty, `Stock Out (${reason})`, fullNotes);
  }

  // 2. Audit Trail
  pushAudit({
    type: 'stock_out',
    action: 'stock_out',
    productId: id,
    productName: variantTag ? `${name} [${variantTag}]` : name,
    variantTag: variantTag || null,
    quantityDeducted: deductQty,
    oldQty: currentQty,
    newQty: newQty,
    reason: reason,
    processedBy: staff,
    date: date,
    notes: fullNotes
  });

  // 3. Supabase Inventory Log if available
  if (typeof SB !== 'undefined' && typeof SB.pushInventoryLog === 'function') {
    SB.pushInventoryLog(id, -deductQty, `Stock Out: ${reason}`, fullNotes)
      .catch(err => console.warn('[Stock Out] SB log error:', err));
  }

  // 4. Update status if out of stock or low stock
  const threshold = (typeof INVENTORY !== 'undefined') ? INVENTORY.getLowStockThreshold() : 10;
  if (newQty <= 0) {
    setStockVal(id, 'outofstock', name);
  } else if (newQty <= threshold) {
    setStockVal(id, 'lowstock', name);
  }

  closeStockOutConfirmModal();
  closeStockOutModal();
  renderTable();
  if (typeof renderStats === 'function') renderStats();
  if (typeof renderInventoryLog === 'function') renderInventoryLog();
  if (typeof renderCharts === 'function') renderCharts();

  const successItemName = variantTag ? `${name} [${variantTag}]` : name;
  openStockOutSuccessModal(successItemName, deductQty, newQty, reason);
}
window.confirmAndExecuteStockOut = confirmAndExecuteStockOut;

function openStockOutSuccessModal(itemName, deductQty, newQty, reason) {
  const modal = document.getElementById('stockOutSuccessModal');
  const title = document.getElementById('stockOutSuccessTitle');
  const msg = document.getElementById('stockOutSuccessMessage');

  if (title) title.textContent = 'Stock Deducted Successfully!';
  if (msg) {
    msg.innerHTML = `Successfully deducted <strong>-${deductQty} units</strong> for <strong>${itemName}</strong>.<br><span style="font-size:0.8rem;color:var(--text3);margin-top:4px;display:inline-block">Reason: <strong>${reason}</strong> &bull; New Total Stock: <strong>${newQty} units</strong></span>`;
  }

  if (modal) modal.classList.add('open');
  _pendingStockOutData = null;
}
window.openStockOutSuccessModal = openStockOutSuccessModal;

function closeStockOutSuccessModal() {
  const modal = document.getElementById('stockOutSuccessModal');
  if (modal) modal.classList.remove('open');
}
window.closeStockOutSuccessModal = closeStockOutSuccessModal;

// Stock Adjustment Logic
function rowActAdjust(btn) {
  const { id, name } = _rowData(btn);
  const currentQty = (typeof INVENTORY !== 'undefined') ? INVENTORY.getQty(id) : 0;
  openStockAdjustModal(id, currentQty, name);
}

function openStockAdjustModal(productId, currentQty, productName) {
  const pIdInput = document.getElementById('adjProductId');
  if (pIdInput) pIdInput.value = productId;
  const pName = document.getElementById('adjProductName');
  if (pName) pName.textContent = productName || '';
  const reason = document.getElementById('adjReason');
  if (reason) reason.value = '';
  const notes = document.getElementById('adjNotes');
  if (notes) notes.value = '';

  const products = typeof allProducts === 'function' ? allProducts() : [];
  const p = products.find(x => x.id === productId);

  let variants = [];
  if (p && p.variants) {
    try {
      variants = typeof p.variants === 'string' ? JSON.parse(p.variants) : (Array.isArray(p.variants) ? p.variants : []);
    } catch (e) { variants = []; }
  }

  const varWrap = document.getElementById('adjVariantWrap');
  const varSelect = document.getElementById('adjVariantSelect');

  if (variants && variants.length > 0) {
    if (varWrap && varSelect) {
      varWrap.style.display = 'block';
      let optionsHtml = '';
      if (variants.length > 1) {
        optionsHtml += `<option value="all">All Variants (Total Stock: ${currentQty})</option>`;
      }
      variants.forEach((v, idx) => {
        const capLabel = typeof _fmtCap === 'function' ? _fmtCap(v) : (v.label || (v.capacity ? v.capacity + ' GB' : `Variant ${idx + 1}`));
        const vStock = (v.stock !== undefined && v.stock !== null && !isNaN(Number(v.stock)))
          ? Number(v.stock)
          : (v.qty !== undefined && v.qty !== null && !isNaN(Number(v.qty)) ? Number(v.qty) : (currentQty !== null ? currentQty : 0));
        optionsHtml += `<option value="${idx}">${capLabel} — Current Stock: ${vStock} units</option>`;
      });
      varSelect.innerHTML = optionsHtml;
      varSelect.value = variants.length === 1 ? '0' : 'all';
    }
  } else {
    if (varWrap) varWrap.style.display = 'none';
    if (varSelect) varSelect.innerHTML = '';
  }

  _onStockAdjustVariantChange(varSelect?.value || 'all');

  const modal = document.getElementById('stockAdjustModal');
  if (modal) modal.classList.add('open');
}

window._onStockAdjustVariantChange = function(val) {
  const id = document.getElementById('adjProductId')?.value;
  const products = typeof allProducts === 'function' ? allProducts() : [];
  const p = products.find(x => x.id === id);
  const currentTotal = (typeof INVENTORY !== 'undefined') ? INVENTORY.getQty(id) : 0;

  let oldVal = currentTotal;
  if (p && val !== 'all' && val !== null && val !== undefined) {
    const vIdx = parseInt(val, 10);
    let variants = [];
    try {
      variants = typeof p.variants === 'string' ? JSON.parse(p.variants) : (Array.isArray(p.variants) ? p.variants : []);
    } catch (e) {}
    if (variants[vIdx]) {
      const v = variants[vIdx];
      oldVal = (v.stock !== undefined && v.stock !== null && !isNaN(Number(v.stock)))
        ? Number(v.stock)
        : (v.qty !== undefined && v.qty !== null && !isNaN(Number(v.qty)) ? Number(v.qty) : currentTotal);
    }
  }

  const oldQtyEl = document.getElementById('adjOldQty');
  if (oldQtyEl) oldQtyEl.textContent = oldVal !== null ? oldVal : 0;
  const newQtyEl = document.getElementById('adjNewQty');
  if (newQtyEl) newQtyEl.value = oldVal !== null ? oldVal : 0;
};

function closeStockAdjustModal() {
  document.getElementById('stockAdjustModal').classList.remove('open');
}

function submitStockAdjust(e) {
  e.preventDefault();
  const id = document.getElementById('adjProductId').value;
  const name = document.getElementById('adjProductName').textContent;
  const oldQty = parseInt(document.getElementById('adjOldQty').textContent) || 0;
  const newQty = parseInt(document.getElementById('adjNewQty').value) || 0;
  const reason = document.getElementById('adjReason').value;
  const notes = document.getElementById('adjNotes').value.trim();

  if (!id) return;
  if (!reason) {
    showToast('Please select a reason for the adjustment.');
    return;
  }

  if (oldQty === newQty) {
    showToast('No changes made to quantity.');
    closeStockAdjustModal();
    return;
  }

  const variance = newQty - oldQty;
  const varSign = variance > 0 ? '+' : '';

  const varSelectVal = document.getElementById('adjVariantSelect')?.value || 'all';
  const products = typeof allProducts === 'function' ? allProducts() : [];
  const p = products.find(x => x.id === id);
  let updatedVariants = null;
  let variantTag = '';

  if (p && varSelectVal !== null) {
    let variants = [];
    try {
      variants = typeof p.variants === 'string' ? JSON.parse(p.variants) : (Array.isArray(p.variants) ? [...p.variants] : []);
    } catch (e) { variants = []; }

    if (variants.length > 0) {
      if (varSelectVal === 'all') {
        if (variants.length === 1) {
          variants[0].stock = newQty;
          variants[0].qty = newQty;
        } else {
          variants.forEach(v => {
            const vStock = (v.stock !== undefined && v.stock !== null && !isNaN(Number(v.stock))) ? Number(v.stock) : 0;
            const updated = Math.max(0, vStock + variance);
            v.stock = updated;
            v.qty = updated;
          });
        }
        variantTag = 'All Variants';
      } else {
        const vIdx = parseInt(varSelectVal, 10);
        if (variants[vIdx]) {
          variants[vIdx].stock = newQty;
          variants[vIdx].qty = newQty;
          const capStr = typeof _fmtCap === 'function' ? _fmtCap(variants[vIdx]) : (variants[vIdx].label || (variants[vIdx].capacity ? variants[vIdx].capacity + ' GB' : `Variant ${vIdx + 1}`));
          variantTag = capStr;
        }
      }

      updatedVariants = variants;
      p.variants = variants;

      // Update in custom products list
      const customs = getCustomProducts();
      let cpIdx = customs.findIndex(x => x.id === id);
      if (cpIdx !== -1) {
        customs[cpIdx].variants = variants;
        writeLS(CUSTOM_KEY, customs);
      } else {
        customs.push({ ...p, variants: variants });
        writeLS(CUSTOM_KEY, customs);
      }

      if (typeof SB !== 'undefined' && typeof SB.updateProduct === 'function') {
        SB.updateProduct(id, { variants: JSON.stringify(variants) })
          .catch(err => console.warn('[Stock Adjust] Variant sync error:', err));
      }
    }
  }

  // Calculate new total inventory quantity
  let totalInventoryQty = newQty;
  if (updatedVariants && updatedVariants.length > 0) {
    totalInventoryQty = updatedVariants.reduce((sum, v) => sum + Number(v.stock || 0), 0);
  }

  const variantNoteStr = variantTag ? `[Variant: ${variantTag}] ` : '';
  const fullNotes = `${variantNoteStr}${notes || reason}`;

  // Update Inventory
  if (typeof INVENTORY !== 'undefined') {
    INVENTORY.setQty(id, totalInventoryQty, reason, fullNotes);
  } else {
    // Push Audit Entry fallback
    pushAudit({
      type: 'stock_adjustment',
      action: 'adjusted',
      productId: id,
      productName: variantTag ? `${name} [${variantTag}]` : name,
      oldQty: oldQty,
      newQty: newQty,
      variance: variance,
      reason: reason,
      notes: fullNotes
    });
  }

  // Auto-update status if needed
  const threshold = (typeof INVENTORY !== 'undefined') ? INVENTORY.getLowStockThreshold() : 10;
  const currentStatus = getStatus(id);

  let nextStatus = currentStatus;
  if (totalInventoryQty === 0) {
    nextStatus = 'outofstock';
  } else if (totalInventoryQty <= threshold) {
    nextStatus = 'lowstock';
  } else if (currentStatus === 'outofstock' || currentStatus === 'lowstock') {
    nextStatus = 'normal';
  }

  if (currentStatus !== nextStatus) {
    setStockVal(id, nextStatus, name);
  }

  closeStockAdjustModal();
  renderTable();
  showToast(`Stock adjusted (${varSign}${variance}) for ${variantTag ? `${name} [${variantTag}]` : name}`);
}

function renderStats() {
  const stock = getStock();
  const products = allProducts();
  const total = products.length;
  const productIds = new Set(products.map(p => p.id));

  let saleCount = 0;
  let lowCount = 0;
  let oosCount = 0;

  const lowThreshold = (typeof INVENTORY !== 'undefined') ? INVENTORY.getLowStockThreshold() : 10;

  products.forEach(p => {
    const st = getStatus(p.id);
    if (st === 'sale') saleCount++;
    else if (st === 'lowstock') lowCount++;
    else if (st === 'outofstock') oosCount++;
  });

  document.getElementById('statTotal').innerHTML = `${total}<span style="font-size:0.85rem;margin-left:6px;opacity:0.75;font-weight:600">Products</span>`;
  document.getElementById('statNormal').innerHTML = `${total - saleCount - lowCount - oosCount}<span style="font-size:0.85rem;margin-left:6px;opacity:0.75;font-weight:600">Items</span>`;
  document.getElementById('statSale').innerHTML = `${saleCount}<span style="font-size:0.85rem;margin-left:6px;opacity:0.75;font-weight:600">Sale</span>`;
  document.getElementById('statLow').innerHTML = `${lowCount}<span style="font-size:0.85rem;margin-left:6px;opacity:0.75;font-weight:600">Low</span>`;
  document.getElementById('statOOS').innerHTML = `${oosCount}<span style="font-size:0.85rem;margin-left:6px;opacity:0.75;font-weight:600">OOS</span>`;
  _updateRestockBanner();

  // Clean up stock object if it contains removed products
  const stockKeys = Object.keys(stock);
  const deadKeys = stockKeys.filter(id => !productIds.has(id));
  if (deadKeys.length > 0) {
    const cleaned = { ...stock };
    deadKeys.forEach(id => delete cleaned[id]);
    writeLS(STOCK_KEY, cleaned);
  }
}

function _renderQtyCell(productId) {
  if (typeof INVENTORY === 'undefined') return '<span style="color:var(--text3);font-size:0.7rem">N/A</span>';
  const qty = INVENTORY.getQty(productId);
  if (qty === null) return '<span style="color:var(--text3);font-size:0.7rem">N/A</span>';
  const cls = qty === 0 ? 'qty-oos' : qty <= INVENTORY.getLowStockThreshold() ? 'qty-low' : 'qty-ok';
  return `<span class="inv-qty-badge ${cls}" id="qbadge-${productId}">${qty}</span>`;
}

function _updateRestockBanner() {
  const banner = document.getElementById('invRestockBanner');
  if (!banner || typeof INVENTORY === 'undefined') return;
  const products = typeof allProducts === 'function' ? allProducts() : [];
  const oosCount = products.filter(p => INVENTORY.getQty(p.id) === 0).length;
  if (oosCount > 0) {
    banner.classList.add('visible');
    const countEl = banner.querySelector('.inv-restock-count');
    if (countEl) countEl.textContent = oosCount;
  } else {
    banner.classList.remove('visible');
  }
}

function setStatus(productId, status, productName) {
  if (status === 'sale') {
    const saleCfg = readLS('ds_sale_config') || {};
    if (!saleCfg[productId]) {
      saleCfg[productId] = { discount: 0.15, updatedAt: new Date().toISOString() };
      writeLS('ds_sale_config', saleCfg);
    }
  }
  setStockVal(productId, status, productName);
  if (typeof INVENTORY !== 'undefined') {
    if (status === 'outofstock') {
      INVENTORY.setQty(productId, 0);
    } else if (status === 'normal') {
      const current = INVENTORY.getQty(productId);
      if (current === 0) INVENTORY.setQty(productId, INVENTORY.getLowStockThreshold() * 2 + 1);
    }
  }
  renderTable();
  if (typeof renderDeals === 'function') {
    try { renderDeals(); } catch (e) { }
  }
  const labels = { normal: 'marked In Stock', sale: 'marked On Sale', lowstock: 'marked Low Stock', outofstock: 'marked Out of Stock' };
  showToast(' ' + (productName || productId) + ' ' + (labels[status] || status));
}



function toggleRow(id, cb) {
  cb.checked ? selected.add(id) : selected.delete(id);
  const row = document.getElementById('row-' + id);
  if (row) row.classList.toggle('selected', cb.checked);
  updateSelCount();
}

function toggleAll(masterCb) {
  filtered.forEach(p => {
    masterCb.checked ? selected.add(p.id) : selected.delete(p.id);
    const row = document.getElementById('row-' + p.id);
    const cb = row && row.querySelector('input[type=checkbox]');
    if (cb) cb.checked = masterCb.checked;
    if (row) row.classList.toggle('selected', masterCb.checked);
  });
  updateSelCount();
}

function updateSelCount() {
  const el = document.getElementById('selCount');
  if (el) {
    el.textContent = selected.size ? selected.size + ' selected' : '0 selected';
  }
}

// Full system purge for a product
function _purgeProductFromSystem(productId) {
  // Collect keys first to avoid modification during iteration issues
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) {
    keys.push(localStorage.key(i));
  }

  keys.forEach(k => {
    if (!k) return;

    // Cleanup Cart
    if (k.endsWith('_cart')) {
      try {
        let cart = JSON.parse(localStorage.getItem(k) || '[]');
        const newCart = cart.filter(item => item.productId !== productId);
        if (newCart.length !== cart.length) localStorage.setItem(k, JSON.stringify(newCart));
      } catch (e) { }
    }

    // Cleanup Wishlist
    if (k.includes('wishlist')) {
      try {
        let wl = JSON.parse(localStorage.getItem(k) || '[]');
        const newWl = wl.filter(id => id !== productId);
        if (newWl.length !== wl.length) localStorage.setItem(k, JSON.stringify(newWl));
      } catch (e) { }
    }

    // Cleanup Build
    if (k.endsWith('_build')) {
      try {
        let build = JSON.parse(localStorage.getItem(k) || '{}');
        let buildChanged = false;
        Object.keys(build).forEach(slot => {
          if (build[slot] === productId) { delete build[slot]; buildChanged = true; }
        });
        if (buildChanged) localStorage.setItem(k, JSON.stringify(build));
      } catch (e) { }
    }

    // Update Orders (Mark items as deleted)
    if (k.endsWith('_orders')) {
      try {
        let orders = JSON.parse(localStorage.getItem(k) || '[]');
        let ordChanged = false;
        orders.forEach(order => {
          if (order.items) {
            order.items.forEach(item => {
              if (item.productId === productId && !item.name.includes('[Deleted]')) {
                item.name += ' [Deleted]';
                ordChanged = true;
              }
            });
          }
        });
        if (ordChanged) localStorage.setItem(k, JSON.stringify(orders));
      } catch (e) { }
    }

    // Cleanup Packages
    if (k === 'ds_custom_packages') {
      try {
        let pkgs = JSON.parse(localStorage.getItem(k) || '[]');
        let pkgChanged = false;
        pkgs.forEach(pkg => {
          if (pkg.slots) {
            Object.keys(pkg.slots).forEach(slot => {
              if (pkg.slots[slot] === productId) { delete pkg.slots[slot]; pkgChanged = true; }
            });
          }
        });
        if (pkgChanged) localStorage.setItem(k, JSON.stringify(pkgs));
      } catch (e) { }
    }
  });

  const stock = getStock();
  if (productId && stock[productId] !== undefined) {
    delete stock[productId];
    writeLS(STOCK_KEY, stock);
  }

  const saleCfg = readLS('ds_sale_config') || {};
  if (productId && saleCfg[productId] !== undefined) {
    delete saleCfg[productId];
    writeLS('ds_sale_config', saleCfg);
  }

  const invTrack = readLS('ds_inv') || {};
  if (productId && invTrack[productId] !== undefined) {
    delete invTrack[productId];
    writeLS('ds_inv', invTrack);
  }

  try { localStorage.removeItem('ds_reviews_' + productId); } catch (e) { }

  const imgs = getCustomImages();
  if (productId && imgs[productId] !== undefined) {
    delete imgs[productId];
    writeLS(IMG_KEY, imgs);
  }

  const desc = getCustomDescs();
  if (productId && desc[productId] !== undefined) {
    delete desc[productId];
    writeLS(DESC_KEY, desc);
  }


  const hidden = readLS('ds_hidden_products') || [];
  const hidIdx = hidden.indexOf(productId);
  if (hidIdx !== -1) { hidden.splice(hidIdx, 1); writeLS('ds_hidden_products', hidden); }

  try {
    window.dispatchEvent(new CustomEvent('ds:product:deleted', { detail: { productId } }));
  } catch (e) { }

  if (typeof renderNav === 'function') try { renderNav(); } catch (e) { }
  if (typeof renderCart === 'function') try { renderCart(); } catch (e) { }
  if (typeof _wishlist !== 'undefined' && Array.isArray(_wishlist)) {
    const wIdx = _wishlist.indexOf(productId);
    if (wIdx !== -1) _wishlist.splice(wIdx, 1);
  }
  if (typeof _updateWishlistBadge === 'function') try { _updateWishlistBadge(); } catch (e) { }
  if (typeof renderBuilder === 'function') try { renderBuilder(); } catch (e) { }
  if (typeof renderStore === 'function') try { renderStore(); } catch (e) { }
  if (typeof renderDeals === 'function') try { renderDeals(); } catch (e) { }
  if (typeof renderFeaturedPackages === 'function') try { renderFeaturedPackages(); } catch (e) { }
  if (typeof renderAllPackages === 'function') try { renderAllPackages(); } catch (e) { }
}

function deleteCustomProduct(id) {
  const isCustom = getCustomProducts().some(p => p.id === id);
  const allP = allProducts();
  const name = (allP.find(p => p.id === id) || {}).name || id;

  if (isCustom) {
    if (!confirm('Permanently delete "' + name + '"?\n\nThis will remove it from:\n\u2022 All user carts\n\u2022 All wishlists\n\u2022 All PC builds\n\u2022 Inventory & stock status\n\u2022 Flash Deals (if on sale)\n\nThis cannot be undone.')) return;
    writeLS(CUSTOM_KEY, getCustomProducts().filter(p => p.id !== id));
  } else {
    if (!confirm('Hide "' + name + '" from the store?\n\nThis will also clean it from all carts, builds, and wishlists.\nYou can restore it later.')) return;
    const hidden = readLS('ds_hidden_products') || [];
    if (!hidden.includes(id)) hidden.push(id);
    writeLS('ds_hidden_products', hidden);
  }

  _purgeProductFromSystem(id);

  pushAudit({ type: 'product_deleted', action: 'deleted', productId: id, productName: name });

  if (typeof SB !== 'undefined') {
    SB.deleteProduct(id).catch(e => console.warn('[Admin] Sync delete failed:', e));
  }

  renderTable();
  renderRecentList();
  showToast(isCustom ? 'Product deleted & purged from all users' : 'Product hidden & cleaned from all users');
}

// Add Product
let newImgBase64 = null;

function setupAddProduct() {
  const zone = document.getElementById('imgUploadZone');
  const input = document.getElementById('imgFileInput');
  zone.addEventListener('click', () => input.click());
  zone.addEventListener('dragover', e => { e.preventDefault(); zone.style.borderColor = 'var(--accent)'; });
  zone.addEventListener('dragleave', () => { zone.style.borderColor = ''; });
  zone.addEventListener('drop', e => { e.preventDefault(); zone.style.borderColor = ''; if (e.dataTransfer.files[0]) processImageFile(e.dataTransfer.files[0]); });
  input.addEventListener('change', () => { if (input.files[0]) processImageFile(input.files[0]); });
  ['apName', 'apPricePHP', 'apSpecs'].forEach(id => document.getElementById(id).addEventListener('input', updatePreview));

  // Auto-sync status based on quantity
  const qtyIn = document.getElementById('apQty');
  if (qtyIn) {
    qtyIn.addEventListener('input', function () {
      const qty = parseInt(this.value);
      if (isNaN(qty)) return;

      const statusSelect = document.getElementById('apStatus');
      if (!statusSelect) return;

      const threshold = (typeof INVENTORY !== 'undefined') ? INVENTORY.getLowStockThreshold() : 10;

      // If manually set to sale, don't override unless it hits 0 or user increases it way past low stock
      // But for simplicity, let's follow the user's logic: sync based on qty.
      // We'll preserve 'sale' if qty > threshold.

      let nextStatus = 'normal';
      if (qty === 0) {
        nextStatus = 'outofstock';
      } else if (qty <= threshold) {
        nextStatus = 'lowstock';
      } else {
        // If it was 'sale', keep it 'sale'. If it was 'lowstock'/'outofstock', move to 'normal'.
        if (statusSelect.value === 'sale') nextStatus = 'sale';
        else nextStatus = 'normal';
      }

      if (statusSelect.value !== nextStatus) {
        statusSelect.value = nextStatus;
        _handleStatusChange(nextStatus, true); // true to avoid circular qty setting
      }
    });
  }

  document.getElementById('apCat').addEventListener('change', function () {
    updatePreview();
  });

  document.getElementById('apImageUrl').addEventListener('input', function () {
    const preview = document.getElementById('apImageUrlPreview');
    const img = document.getElementById('apImageUrlImg');
    const url = this.value.trim();
    if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
      img.src = url;
      img.onerror = function () { preview.style.display = 'none'; };
      img.onload = function () { preview.style.display = ''; };
    } else {
      preview.style.display = 'none';
    }
    updatePreview();
  });

  renderRecentList();
  updatePreview();
}

// Image compression helper
async function _compressImage(base64, maxWidth = 600) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => resolve(base64);
    img.src = base64;
  });
}

async function processImageFile(file) {
  if (!file.type.startsWith('image/')) { showToast('Please select an image file'); return; }
  if (file.size > 4 * 1024 * 1024) { showToast('Image must be under 4 MB'); return; }
  const reader = new FileReader();
  reader.onload = async (e) => {
    const rawB64 = e.target.result;
    newImgBase64 = await _compressImage(rawB64);
    const zone = document.getElementById('imgUploadZone');
    zone.classList.add('has-img');
    zone.innerHTML = `<div class="upload-img-wrap"><img src="${newImgBase64}" alt="preview" style="max-width:100%;max-height:140px;object-fit:contain;border-radius:6px;display:block;margin:0 auto"></div><button class="btn-remove-img" onclick="removeNewImage(event)">Remove image</button>`;
    updatePreview();
  };
  reader.readAsDataURL(file);
}

function removeNewImage(e) {
  e.stopPropagation();
  newImgBase64 = null;
  const zone = document.getElementById('imgUploadZone');
  zone.classList.remove('has-img');
  zone.innerHTML = `<div class="upload-icon">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </svg>
  </div><div class="upload-label">Click or drag image here</div><div class="upload-hint">JPG, PNG, WebP — max 4 MB</div>`;
  updatePreview();
}

function updatePreview() {
  const name = (document.getElementById('apName')?.value || '').trim();
  const cat = document.getElementById('apCat')?.value || '';
  const php = parseFloat(document.getElementById('apPricePHP')?.value) || 0;
  const specs = (document.getElementById('apSpecs')?.value || '').trim();
  const imgEl = document.getElementById('previewImg');
  const _prevUrl = (document.getElementById('apImageUrl')?.value || '').trim();
  if (imgEl) {
    if (newImgBase64) {
      imgEl.innerHTML = `<img src="${newImgBase64}" alt="preview" style="width:100%;height:100%;object-fit:cover;border-radius:6px">`;
    } else if (_prevUrl) {
      const _catFallback = (cat || 'PRODUCT').replace(/'/g, "\\'");
      imgEl.innerHTML = `<img src="${_prevUrl}" alt="preview" style="width:100%;height:100%;object-fit:cover;border-radius:6px" onerror="this.onerror=null;var p=this.parentElement;if(p)p.textContent='${_catFallback}'">`;
    } else {
      imgEl.innerHTML = cat || 'PRODUCT';
    }
  }

  const pName = document.getElementById('previewName');
  if (pName) pName.textContent = name || 'Product Name';
  const pCat = document.getElementById('previewCat');
  if (pCat) pCat.textContent = cat || 'Category';
  const pSpecs = document.getElementById('previewSpecs');
  if (pSpecs) pSpecs.textContent = specs || 'Specifications will appear here';

  const status = document.getElementById('apStatus')?.value || 'normal';
  const discountVal = parseInt(document.getElementById('apDiscount')?.value) || 15;
  const discount = discountVal / 100;
  const salePHP = Math.round(php * (1 - discount));

  const pPrice = document.getElementById('previewPrice');
  if (pPrice) {
    if (php > 0) {
      if (status === 'sale') {
        pPrice.innerHTML =
          `<span style="text-decoration:line-through;opacity:0.6;font-size:0.8em;margin-right:8px">&#8369;${Math.round(php).toLocaleString()}</span>` +
          `<span style="color:var(--yellow)">&#8369;${salePHP.toLocaleString()}</span>`;
      } else {
        pPrice.innerHTML = '&#8369;' + Math.round(php).toLocaleString();
      }
    } else {
      pPrice.innerHTML = '&#8369;0';
    }
  }
}



function submitAddProduct(e) {
  e.preventDefault();
  const name = document.getElementById('apName').value.trim();
  const cat = document.getElementById('apCat').value;
  const php = parseFloat(document.getElementById('apPricePHP').value);
  const specs = document.getElementById('apSpecs').value.trim();
  const desc = document.getElementById('apDesc').value.trim();
  const benchRaw = document.getElementById('apBenchScore')?.value;
  const bench = benchRaw !== '' && benchRaw !== undefined ? Math.min(100, Math.max(0, parseInt(benchRaw) || 0)) : null;

  const socket = document.getElementById('apSocket')?.value || null;
  const memType = document.getElementById('apMemType')?.value || null;
  const wattage = parseInt(document.getElementById('apWattage')?.value) || 0;
  const gpuLength = parseInt(document.getElementById('apGpuLength')?.value) || 0;
  const maxGpuLen = parseInt(document.getElementById('apMaxGpuLength')?.value) || 0;
  const formFactor = document.getElementById('apFormFactor')?.value || null;
  const suppFf = document.getElementById('apSupportedFf')?.value || null;
  let variants = window._apVariants ? [...window._apVariants] : [];
  if (cat === 'Laptop' && (!variants || variants.length === 0)) {
    const ramEl = document.getElementById('apLaptopVariantRam');
    const storageEl = document.getElementById('apLaptopVariantStorage');
    const priceEl = document.getElementById('apLaptopVariantPrice');
    const ram = parseInt(ramEl?.value) || 16;
    const storage = parseInt(storageEl?.value) || 512;
    const varPrice = parseInt(priceEl?.value) || Math.round(php);
    if (ram && storage) {
      variants = [{
        ram: ram,
        storage: storage,
        capacity: ram,
        label: `${_fmtCap(ram)} RAM / ${_fmtCap(storage)} SSD`,
        price_php: varPrice,
        stock: 0
      }];
    }
  }

  if (!name) { showToast('Enter a product name'); return; }
  if (!cat) { showToast('Select a category'); return; }
  if (!php || php <= 0) { showToast('Enter a valid price'); return; }
  if (!specs) { showToast('Enter specifications'); return; }

  const isEdit = !!editingProductId;
  const id = isEdit ? editingProductId : 'custom_' + Date.now();
  const status = document.getElementById('apStatus')?.value || (isEdit ? 'normal' : 'outofstock');
  // New products are strictly initialized with 0 stock; edit keeps existing inventory
  const qty = isEdit ? ((typeof INVENTORY !== 'undefined') ? (INVENTORY.getQty(id) || 0) : 0) : 0;
  const discount = Math.max(1, Math.min(99, parseInt(document.getElementById('apDiscount')?.value) || 15)) / 100;
  const saleStart = document.getElementById('apSaleStart')?.value || '';
  const saleEnd = document.getElementById('apSaleEnd')?.value || '';

  if (BENCH_CATEGORIES.includes(cat)) {
    if (bench === null || bench <= 0 || bench > 100) {
      showToast(cat + ' products require a Benchmark Score (1\u2013100)');
      return;
    }
  }

  const prod = { id, name, cat, price: +(php / 57).toFixed(4), specs, socket, memType };
  if (bench !== null) prod.benchScore = bench;

  if (wattage > 0) prod.wattage = wattage;
  if (gpuLength > 0) prod.length_mm = gpuLength;
  if (maxGpuLen > 0) prod.max_gpu_length = maxGpuLen;
  if (formFactor) prod.form_factor = formFactor;
  if (suppFf) prod.supported_form_factors = suppFf;
  if (variants.length > 0) prod.variants = variants;

  const laptopType = (cat === 'Laptop') ? (document.getElementById('apLaptopType')?.value || 'Gaming') : '';
  if (laptopType) {
    prod.laptopType = laptopType;
    prod.use = laptopType;
  }

  // CPU Integrated Graphics (iGPU)
  if (cat === 'CPU') {
    const hasIgpu = document.getElementById('apHasIgpu')?.value === 'yes';
    const igpuModelRaw = (document.getElementById('apIgpuModel')?.value || document.getElementById('apIgpuSelect')?.value || '').trim();
    const igpuModel = hasIgpu ? (igpuModelRaw && igpuModelRaw !== 'custom' ? igpuModelRaw : 'Integrated Graphics') : 'None';
    prod.has_igpu = hasIgpu;
    prod.igpu = igpuModel;
    prod.igpu_model = igpuModel;
  }

  // Storage and Sync updates
  const customs = getCustomProducts();
  if (isEdit) {
    const idx = customs.findIndex(p => p.id === id);
    if (idx !== -1) {
      // Ensure existing variant stocks cannot be overwritten from edit product form
      const existingVariants = customs[idx].variants || [];
      if (prod.variants && existingVariants.length) {
        prod.variants = prod.variants.map(v => {
          const match = existingVariants.find(ev => ev.capacity === v.capacity);
          return match ? { ...v, stock: match.stock } : v;
        });
      }
      customs[idx] = prod;
    } else {
      customs.push(prod);
    }
  } else {
    customs.push(prod);
  }
  writeLS(CUSTOM_KEY, customs);

  const _imgUrlInput = (document.getElementById('apImageUrl')?.value || '').trim();
  let imageUrl = '';
  if (newImgBase64) {
    const imgs = getCustomImages(); imgs[id] = newImgBase64; writeLS(IMG_KEY, imgs);
    imageUrl = newImgBase64;
  } else if (_imgUrlInput) {
    const imgs = getCustomImages(); imgs[id] = _imgUrlInput; writeLS(IMG_KEY, imgs);
    imageUrl = _imgUrlInput;
  }

  if (desc) {
    const descs = getCustomDescs(); descs[id] = desc; writeLS(DESC_KEY, descs);
  }

  if (typeof SB !== 'undefined') {
    if (isEdit) {
      SB.updateProduct(id, {
        name, category: cat, price_php: Math.round(php), specs,
        description: desc, image_url: imageUrl,
        bench_score: prod.benchScore || 0, wattage: wattage || 0,
        socket, mem_type: memType,
        has_igpu: prod.has_igpu, igpu: prod.igpu, igpu_model: prod.igpu_model,
        length_mm: gpuLength || 0, max_gpu_length: maxGpuLen || 0,
        form_factor: formFactor, supported_form_factors: suppFf,
        variants: JSON.stringify(variants),
        use: laptopType || undefined,
        laptop_type: laptopType || undefined,
        sale_config: status === 'sale' ? { discount, startDate: saleStart, endDate: saleEnd } : null
      });
    } else {
      console.log('[Admin] Adding new product. Variants:', variants);
      const now = new Date().toISOString();
      SB.pushProduct({
        id, name, cat, price: prod.price, specs,
        description: desc, imageUrl: imageUrl,
        benchScore: prod.benchScore || 0, wattage: wattage || 0,
        stockStatus: status, stockQty: 0,
        socket, memType,
        has_igpu: prod.has_igpu, igpu: prod.igpu, igpu_model: prod.igpu_model,
        length_mm: gpuLength, max_gpu_length: maxGpuLen,
        form_factor: formFactor, supported_form_factors: suppFf,
        variants: JSON.stringify(variants),
        use: laptopType || undefined,
        laptop_type: laptopType || undefined,
        saleConfig: status === 'sale' ? { discount, startDate: saleStart, endDate: saleEnd } : null
      });
    }
  }

  // Save Status & Sale & Qty
  setStockVal(id, status, name);
  if (typeof INVENTORY !== 'undefined') {
    if (!isEdit) {
      INVENTORY.setQty(id, 0, 'Product Registered', 'Initial product master creation with 0 stock');
    }
  }
  if (status === 'sale') {
    const saleCfg = readLS('ds_sale_config') || {};
    saleCfg[id] = { discount, startDate: saleStart, endDate: saleEnd, updatedAt: new Date().toISOString() };
    writeLS('ds_sale_config', saleCfg);
  }

  pushAudit({
    type: isEdit ? 'product_updated' : 'product_added',
    action: isEdit ? 'updated' : 'added',
    productId: id, productName: name, category: cat, pricePHP: Math.round(php)
  });

  // showToast(name + (isEdit ? ' updated!' : ' added to store!'));
  resetAddForm();
  renderRecentList();
  renderStats();
  if (typeof renderDeals === 'function') {
    try { renderDeals(); } catch (e) { }
  }
  if (isEdit) {
    renderTable();
    switchTab('inventory');
  }
}

function resetAddForm() {
  editingProductId = null;

  const panelTitle = document.querySelector('#panelAddProduct .panel-title');
  if (panelTitle) panelTitle.textContent = 'Add New Product';

  const submitBtn = document.querySelector('#panelAddProduct .btn-add-product');
  if (submitBtn) submitBtn.textContent = 'Add Product to Store';

  const cancelBtn = document.getElementById('apCancelEdit');
  if (cancelBtn) cancelBtn.style.display = 'none';

  document.getElementById('addProductForm').reset();
  _toggleCompatFields('');
  newImgBase64 = null;
  const zone = document.getElementById('imgUploadZone');
  zone.classList.remove('has-img');
  zone.innerHTML = `<div class="upload-icon">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </svg>
  </div><div class="upload-label">Click or drag image here</div><div class="upload-hint">JPG, PNG, WebP — max 4 MB</div>`;

  ['apHasIgpu', 'apIgpuSelect', 'apIgpuModel'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = (id === 'apHasIgpu' ? 'no' : '');
  });
  if (document.getElementById('apCpuIgpuGroup')) document.getElementById('apCpuIgpuGroup').style.display = 'none';
  if (document.getElementById('apIgpuModelGroup')) document.getElementById('apIgpuModelGroup').style.display = 'none';
  if (document.getElementById('apIgpuModel')) document.getElementById('apIgpuModel').style.display = 'none';

  if (document.getElementById('apPowerGroup')) {
    ['apPowerGroup', 'apPhysicalGroup', 'apGpuLengthGroup', 'apMaxGpuLengthGroup',
      'apFormFactorGroup', 'apSupportedFfGroup', 'apCapacityGroup', 'apLaptopTypeGroup'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });
    ['apWattage', 'apGpuLength', 'apMaxGpuLength', 'apFormFactor', 'apSupportedFf', 'apLaptopType'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = (id === 'apLaptopType' ? 'Gaming' : '');
    });
    window._apVariants = [];
    _renderVariantsList();

    // Reset Power Label
    const wattLabel = document.getElementById('apWattageLabel');
    if (wattLabel) wattLabel.textContent = 'Power Draw (Watts)';
  }

  if (document.getElementById('apStatus')) {
    document.getElementById('apStatus').value = 'normal';
    _handleStatusChange('normal', true);
  }
  // Reset stock controls for Add Product mode
  const qtyGroup = document.getElementById('apQtyGroup');
  if (qtyGroup) qtyGroup.style.display = '';

  const stockInfoGroup = document.getElementById('apStockInfoGroup');
  if (stockInfoGroup) stockInfoGroup.style.display = 'none';

  const resetQtyIn = document.getElementById('apQty');
  if (resetQtyIn) {
    resetQtyIn.value = 0;
    resetQtyIn.readOnly = true;
    resetQtyIn.disabled = true;
    resetQtyIn.style.opacity = '0.75';
    resetQtyIn.style.cursor = 'not-allowed';
    resetQtyIn.style.background = 'rgba(255,255,255,0.03)';
  }
  const resetQtyLabel = document.getElementById('apQtyLabel');
  if (resetQtyLabel) resetQtyLabel.textContent = 'Initial Stock Quantity';

  if (document.getElementById('apStatus')) {
    document.getElementById('apStatus').value = 'outofstock';
    _handleStatusChange('outofstock', true);
  }
  if (document.getElementById('apDiscount')) document.getElementById('apDiscount').value = 15;
  if (document.getElementById('apSaleStart')) document.getElementById('apSaleStart').value = '';
  if (document.getElementById('apSaleEnd')) document.getElementById('apSaleEnd').value = '';

  updateBenchPreview('');
  updatePreview();
}

// function updateBenchPreview(val) { ... } // DELETED DUPLICATE

function renderRecentList() {
  const customs = getCustomProducts();
  const imgs = getCustomImages();
  const el = document.getElementById('recentList');
  if (!customs.length) {
    el.innerHTML = '<div style="font-size:0.78rem;color:var(--text3);padding:0.5rem 0">No custom products added yet.</div>';
    return;
  }
  el.innerHTML = [...customs].reverse().slice(0, 8).map(p => {
    const imgSrc = imgs[p.id];
    const thumb = imgSrc
      ? `<div class="recent-thumb"><img src="${imgSrc}" alt="${p.name}"></div>`
      : `<div class="recent-thumb">${p.cat.slice(0, 3)}</div>`;
    return `<div class="recent-item">${thumb}<div class="recent-info"><div class="recent-name">${p.name}</div><div class="recent-price">&#8369;${Math.round(p.price * 57).toLocaleString()}</div></div><button class="btn-recent-del" onclick="deleteCustomProduct('${p.id}')">&#x2715;</button></div>`;
  }).join('');
}

// Order Management
function isWalkInOrder(o) {
  if (!o) return false;
  const id = String(o.id || '').toUpperCase();
  const ch = String(o.channel || '').toLowerCase();
  const type = String(o.type || '').toLowerCase();
  const cust = String(o.customer || o.customer_name || '').toLowerCase();
  const addr = String(o.address || o.delivery_address || '').toLowerCase();
  return id.startsWith('POS-') || ch === 'pos' || type.includes('walk-in') || type.includes('pos') || cust.includes('walk-in') || addr.includes('walk-in');
}
window.isWalkInOrder = isWalkInOrder;

function sanitizeWalkInOrder(o) {
  if (!isWalkInOrder(o)) return false;
  let changed = false;
  const curPm = (o.paymentMethod || o.payment || o.payment_method || '').trim();
  if (!curPm || curPm.toLowerCase() === 'cod' || curPm.toLowerCase().includes('cash on delivery') || curPm === '—') {
    o.payment = 'Cash';
    o.payment_method = 'Cash';
    o.paymentMethod = 'Cash';
    changed = true;
  } else {
    if (o.payment !== curPm) { o.payment = curPm; changed = true; }
    if (o.payment_method !== curPm) { o.payment_method = curPm; changed = true; }
    if (o.paymentMethod !== curPm) { o.paymentMethod = curPm; changed = true; }
  }
  if (!o.payment_status || o.payment_status.toLowerCase() === 'pending') {
    o.payment_status = 'paid';
    o.paymentStatus = 'paid';
    changed = true;
  }
  if (!o.status || o.status.toLowerCase() === 'pending' || o.status === 'pending_verification') {
    o.status = 'completed';
    changed = true;
  }
  return changed;
}
window.sanitizeWalkInOrder = sanitizeWalkInOrder;

function _getAllOrders() {
  if (window._adminOrders && window._adminOrders.length) {
    window._adminOrders.forEach(sanitizeWalkInOrder);
    return window._adminOrders;
  }
  const allOrders = [];
  const seen = new Set();

  // 1. Sync from cached cloud orders first
  try {
    const synced = JSON.parse(localStorage.getItem('ds_admin_synced_orders') || localStorage.getItem('ds_owner_synced_orders') || '[]');
    if (Array.isArray(synced)) {
      synced.forEach(o => {
        if (o && o.id && !seen.has(o.id)) {
          seen.add(o.id);
          allOrders.push(o);
        }
      });
    }
  } catch (_) { }

  // 2. Aggregate all other local orders
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.includes('orders') || key === 'ds_admin_synced_orders' || key === 'ds_owner_synced_orders') continue;
    try {
      const arr = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(arr)) {
        arr.forEach(o => {
          if (o && o.id && !seen.has(o.id)) {
            seen.add(o.id);
            allOrders.push({ ...o, _key: key });
          }
        });
      }
    } catch { }
  }

  // Sanitize walk-in orders so they never display COD and always reflect paid in-store status
  allOrders.forEach(sanitizeWalkInOrder);

  // Auto-persist sanitization to localStorage
  try {
    ['ds_orders', 'ds_admin_synced_orders'].forEach(key => {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        let modified = false;
        arr.forEach(item => { if (sanitizeWalkInOrder(item)) modified = true; });
        if (modified) localStorage.setItem(key, JSON.stringify(arr));
      }
    });
  } catch (_) { }

  allOrders.sort((a, b) => {
    const valA = a.date || a.created_at || '';
    const valB = b.date || b.created_at || '';
    return valB.localeCompare(valA);
  });
  if (allOrders.length && (!window._adminOrders || !window._adminOrders.length)) {
    window._adminOrders = allOrders;
  }
  return allOrders;
}

function _mutateOrder(orderId, mutateFn) {
  if (window._adminOrders && window._adminOrders.length) {
    window._adminOrders.forEach(o => {
      if (o && o.id == orderId) mutateFn(o);
    });
  }
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.includes('orders')) continue;
    try {
      const arr = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(arr)) continue;
      let changed = false;
      arr.forEach(o => { if (o && o.id == orderId) { mutateFn(o); changed = true; } });
      if (changed) localStorage.setItem(key, JSON.stringify(arr));
    } catch { }
  }
}

function _deleteOrderFromStorage(orderId) {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.includes('orders')) keys.push(k);
  }
  keys.forEach(key => {
    try {
      const arr = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(arr)) return;
      const next = arr.filter(o => !(o && o.id === orderId));
      if (next.length !== arr.length) localStorage.setItem(key, JSON.stringify(next));
    } catch { }
  });
}

async function setOrderStatus(orderId, newStatus, options = {}) {
  try {
    // Prevent changing status if the order is already cancelled or received
    const currentOrders = _getAllOrders();
    const existingOrder = currentOrders.find(o => o.id === orderId);
    if (existingOrder) {
      if (existingOrder.status === 'cancelled') {
        showToast('Cannot change status: Order is already cancelled.');
        return;
      }
      if (existingOrder.status === 'received') {
        showToast('Cannot change status: Order is already completed (Received).');
        return;
      }
      if (existingOrder.status === 'cancel_requested') {
        showToast('This order has a pending cancellation request. Use Approve or Reject instead.');
        return;
      }
    }

    let targetStatus = newStatus;
    const isClaimedAction = (newStatus === 'claimed');
    if (isClaimedAction) {
      targetStatus = 'received';
    }

    // Allow Owner/Admin to cancel order directly
    if (targetStatus === 'cancelled') {
      if (!options.skipPrompt) {
        if (typeof openAdminCancelModal === 'function') {
          openAdminCancelModal(orderId);
          return;
        }
      }
    }
    // Intercept 'delivered': require Proof of Delivery popup window if not already provided
    if (targetStatus === 'delivered' && !options.skipProof && !options.deliveryPhoto) {
      const pm = (existingOrder?.payment_method || existingOrder?.payment || '').toLowerCase();
      const isPick = existingOrder?.delivery_method === 'Store Pickup' || ['pickup', 'pay_on_pickup', 'pay-on-pickup'].includes(pm) || pm.includes('pickup');
      if (!isPick) {
        if (typeof openAdminDeliveryProofModal === 'function') {
          openAdminDeliveryProofModal(orderId);
          return;
        }
      }
    }
    // Block setting door-to-door deliveries directly to received (must go through delivered -> customer received)
    if (targetStatus === 'received' && !isClaimedAction) {
      const pm = (existingOrder?.payment_method || existingOrder?.payment || '').toLowerCase();
      const isPick = existingOrder?.delivery_method === 'Store Pickup' || ['pickup', 'pay_on_pickup', 'pay-on-pickup'].includes(pm) || pm.includes('pickup');
      if (!isPick) {
        showToast('Admin cannot manually set status to received directly for door-to-door deliveries.');
        return;
      }
    }

    // 1. Optimistic Update (Local Storage & Local UI)
    const isProgressing = ['processing', 'shipped', 'ready_for_pickup', 'ready_to_pickup', 'delivered', 'received'].includes(targetStatus);
    const wasDeducted = existingOrder?.stock_deducted || !!existingOrder?.verifiedAt || !!existingOrder?.verified_at || isProgressing;
    const shouldDeductStock = isProgressing && !existingOrder?.stock_deducted;
    const shouldRestoreStock = (targetStatus === 'cancelled') && wasDeducted && !existingOrder?.stock_restored;

    if (shouldDeductStock && typeof INVENTORY !== 'undefined' && Array.isArray(existingOrder?.items)) {
      INVENTORY.deductOrderItems(existingOrder.items, 'order_verified', `Order: ${orderId}`);
    }
    if (shouldRestoreStock && typeof INVENTORY !== 'undefined' && Array.isArray(existingOrder?.items)) {
      INVENTORY.restoreOrderItems(existingOrder.items, 'order_cancelled', `Cancelled Order: ${orderId}`);
    }

    _mutateOrder(orderId, o => {
      o.status = targetStatus;
      if (shouldDeductStock) { o.stock_deducted = true; o.stock_restored = false; }
      if (targetStatus === 'cancelled') { o.stock_deducted = false; o.stock_restored = true; }
      const pm = (o.payment_method || o.payment || '').toLowerCase();
      const isPick = o.delivery_method === 'Store Pickup' || ['pickup', 'pay_on_pickup', 'pay-on-pickup'].includes(pm) || pm.includes('pickup');
      if (targetStatus === 'shipped') o.shippedAt = new Date().toISOString();
      if (targetStatus === 'ready_for_pickup' || targetStatus === 'ready_to_pickup') o.readyAt = new Date().toISOString();
      if (targetStatus === 'delivered') {
        o.deliveredAt = options.deliveredAt || new Date().toISOString();
        if (options.deliveryPhoto) o.deliveryPhoto = options.deliveryPhoto;
        if (options.deliveryNotes) o.deliveryNotes = options.deliveryNotes;
        if (options.receivedBy) o.receivedBy = options.receivedBy;
      }
      if (targetStatus === 'received') {
        o.stock_deducted = true;
        o.receivedAt = o.receivedAt || new Date().toISOString();
        if (isClaimedAction) o.claimedAt = o.claimedAt || new Date().toISOString();
        // If it's a pay on pickup order, claiming at store counter marks payment as paid
        if (isPick && o.payment_status !== 'paid') {
          o.payment_status = 'paid';
          o.paidAt = o.paidAt || new Date().toISOString();
        }
      }
      if (!isPick && (targetStatus === 'shipped' || targetStatus === 'delivered' || targetStatus === 'received')) {
        if (!o.courier || o.courier === '—') o.courier = 'Digispex';
        if (!o.tracking_number || o.tracking_number === '—' || o.tracking_number.startsWith('JNT-') || o.tracking_number.startsWith('LBC-')) {
          const cleanId = (o.id || '9999').replace(/[^0-9]/g, '');
          o.tracking_number = 'DSPX-' + (cleanId ? cleanId.padEnd(8, '0') : Math.floor(10000000 + Math.random() * 90000000)) + 'PH';
        }
      }
      if (targetStatus === 'cancelled') {
        o.stock_deducted = false;
        const isCOD = pm === 'cod' || pm.includes('cod') || pm.includes('cash on delivery');
        const isEWallet = ['gcash', 'paymaya', 'maya'].includes(pm) || pm.includes('gcash') || pm.includes('maya');
        if (isPick || isCOD) {
          o.payment_status = 'cancelled';
        } else if (isEWallet || o.payment_status === 'paid') {
          o.payment_status = 'refunded';
        } else {
          o.payment_status = 'cancelled';
        }
      }
    });

    // Refresh UI immediately (Optimistic)
    renderOrders();
    if (targetStatus === 'received') renderTable();

    // Log Audit
    pushAudit({ type: 'order_status_change', orderId, newStatus: targetStatus });

    // Data retrieval for sync
    const allOrders = _getAllOrders();
    const order = allOrders.find(o => o.id === orderId);

    // Notifications
    if (typeof NOTIFY !== 'undefined') {
      const userId = order?.userId || null;
      console.log(`[ADMIN] Pushing order status notification. Order: ${orderId}, Status: ${targetStatus}, UserID: ${userId}`);
      NOTIFY.pushOrderStatus(orderId, targetStatus, userId);
    }

    // 2. Background Sync to Cloud
    if (typeof SB !== 'undefined') {
      const extra = { paymentMethod: order?.payment_method || order?.payment || 'cod' };
      const addr = order ? (order.address || order.delivery_address || 'Customer Address') : 'Customer Address';

      if (targetStatus === 'shipped') { extra.shippedAt = new Date().toISOString(); extra.location = 'Dispatch Center'; }
      if (targetStatus === 'ready_for_pickup' || targetStatus === 'ready_to_pickup') { extra.readyAt = new Date().toISOString(); extra.location = 'Store Counter'; }
      if (targetStatus === 'delivered') {
        extra.deliveredAt = options.deliveredAt || new Date().toISOString();
        extra.location = addr;
        if (options.deliveryPhoto) extra.deliveryPhoto = options.deliveryPhoto;
        if (options.deliveryNotes) extra.deliveryNotes = options.deliveryNotes;
        if (options.receivedBy) extra.receivedBy = options.receivedBy;
      }
      if (targetStatus === 'received') {
        extra.receivedAt = new Date().toISOString();
        if (order?.payment_status === 'paid') extra.paymentStatus = 'paid';
      }
      if (targetStatus === 'cancelled') { extra.cancelledAt = new Date().toISOString(); }

      // Pass tracking if admin filled it in
      const trackingEl = document.getElementById('adminTrackingNumber');
      if (trackingEl && trackingEl.value) extra.trackingNumber = trackingEl.value.trim();

      try {
        await SB.updateOrderStatus(orderId, targetStatus, extra);
        if (order?.payment_status === 'paid' && SB.updatePaymentStatus) {
          await SB.updatePaymentStatus(orderId, 'paid');
        }
        const statusLbl = (targetStatus === 'ready_for_pickup' || targetStatus === 'ready_to_pickup') ? 'Ready to Pick up' : (isClaimedAction ? 'Claimed (Received)' : targetStatus);
        if (targetStatus !== 'processing' && targetStatus !== 'shipped' && targetStatus !== 'delivered') {
          showToast('Sync successful: Order ' + orderId + ' marked ' + statusLbl);
        }
      } catch (e) {
        console.error('[Admin] Sync failed, but local data saved:', e);
      }
    } else {
      const statusLbl = (targetStatus === 'ready_for_pickup' || targetStatus === 'ready_to_pickup') ? 'Ready to Pick up' : (isClaimedAction ? 'Claimed (Received)' : targetStatus);
      if (targetStatus !== 'processing' && targetStatus !== 'shipped' && targetStatus !== 'delivered') {
        showToast('Order ' + orderId + ' marked ' + statusLbl);
      }
    }
  } catch (err) {
    console.error('[Admin] setOrderStatus error:', err);
    showToast('Failed to update order status.', 'error');
  } finally {
    // Final UI refresh to be absolutely sure
    renderOrders();
  }
}



let _adminOrderStatusFilter = 'all';
let _rejectTargetOrderId = null;

function filterOrdersByStatus(status) {
  _adminOrderStatusFilter = status || 'all';
  renderOrders();
}
window.filterOrdersByStatus = filterOrdersByStatus;

async function adminVerifyOrder(orderId) {
  try {
    const allOrders = _getAllOrders();
    const order = allOrders.find(o => o.id === orderId);
    if (!order) {
      showToast('Order not found.', 'error');
      return;
    }

    if (order.status !== 'pending' && order.status !== 'pending_verification' && order.status) {
      showToast(`Order ${orderId} is already ${order.status}.`, 'info');
      return;
    }

    const nowIso = new Date().toISOString();
    let adminName = 'Admin';
    try {
      const sess = JSON.parse(localStorage.getItem('ds_auth_session') || '{}');
      if (sess && sess.name) adminName = sess.name;
      else if (sess && (sess.user_metadata?.full_name || sess.email)) adminName = sess.user_metadata?.full_name || sess.email;
    } catch (_) { }

    // â”€â”€ DEDUCT PRODUCT QUANTITY ON ORDER VERIFICATION â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    // Product quantity decreases once verified by admin
    if (!order.stock_deducted && typeof INVENTORY !== 'undefined' && Array.isArray(order.items)) {
      INVENTORY.deductOrderItems(order.items, 'order_verified', `Order Verified: ${orderId}`);
    }

    // 1. Optimistic Update locally
    _mutateOrder(orderId, o => {
      o.status = 'processing';
      o.verifiedAt = nowIso;
      o.verifiedBy = adminName;
      o.stock_deducted = true;
    });

    renderOrders();
    if (typeof renderTable === 'function') renderTable();
    if (typeof renderStats === 'function') renderStats();
    if (typeof renderMasterlistTable === 'function') renderMasterlistTable();
    if (typeof renderInventoryLog === 'function') renderInventoryLog();
    if (typeof posRenderGrid === 'function') posRenderGrid();

    // 2. Audit Trail
    pushAudit({
      type: 'order_verified',
      orderId,
      customer: order.customer || 'Customer',
      verifiedBy: adminName,
      total: order.total
    });

    // 3. Notify Customer
    if (typeof NOTIFY !== 'undefined') {
      const userId = order.userId || order.user_id || null;
      NOTIFY.pushOrderStatus(orderId, 'verified', userId);
    }

    // 4. Background Sync to Supabase
    if (typeof SB !== 'undefined') {
      try {
        await SB.updateOrderStatus(orderId, 'processing', {
          verifiedAt: nowIso,
          verifiedBy: adminName,
          stock_deducted: true,
          paymentMethod: order.payment_method || order.payment || 'cod'
        });
        if (typeof SB.broadcastRefresh === 'function') {
          SB.broadcastRefresh();
        }
        if (SB.pushAuditEntry) {
          SB.pushAuditEntry({
            type: 'order_verified',
            orderId,
            customer: order.customer || 'Customer',
            verifiedBy: adminName,
            timestamp: nowIso
          });
        }
      } catch (e) {
        console.warn('[Admin] Sync verify failed, local saved:', e);
      }
    }

    showToast(`Order ${orderId} verified successfully! Moved to Processing.`, 'success');

    // 5. Send Customer Verification Email (Shopee-style Digispex confirmation)
    try {
      await sendOrderVerifiedEmail(order);
    } catch (emailErr) {
      console.warn('[Admin] Failed to send order verification email:', emailErr);
    }

    // Update modal if currently opened
    const modal = document.getElementById('orderDetailModal');
    if (modal && modal.classList.contains('open') && document.getElementById('mdlOrderId')?.textContent === orderId) {
      const updated = _getAllOrders().find(o => o.id === orderId);
      if (updated) _populateOrderModal(updated);
    }
  } catch (err) {
    console.error('[Admin] adminVerifyOrder error:', err);
    showToast('Failed to verify order.', 'error');
  }
}
window.adminVerifyOrder = adminVerifyOrder;

// ────────────────────────────────────────────────────────────
// ORDER VERIFICATION EMAIL MODULE (SHOPEE STYLE / DIGISPEX BRANDING)
// ────────────────────────────────────────────────────────────

const DIGISPEX_EMAILJS_DEFAULTS = {
  publicKey: 'z96xC0z0PS53uJLqG',
  serviceId: 'service_734a5m3',
  templateId: 'template_vw117ms'
};

function getEmailJsConfig() {
  return {
    publicKey: DIGISPEX_EMAILJS_DEFAULTS.publicKey,
    serviceId: DIGISPEX_EMAILJS_DEFAULTS.serviceId,
    templateId: DIGISPEX_EMAILJS_DEFAULTS.templateId
  };
}

function _resolveItemPhotoUrl(item) {
  try {
    let p = null;
    if (item.productId && typeof getProduct === 'function') {
      p = getProduct(item.productId);
    }
    const adminImages = typeof getAdminImages === 'function' ? getAdminImages() : {};
    let src = (item.productId && adminImages[item.productId]) ||
      item.image || item.imageUrl || item.image_url ||
      p?.image || p?.imageUrl || p?.image_url;

    if (!src || src.startsWith('data:')) {
      return 'https://digispex.online/assets/logo.png';
    }
    if (src.startsWith('assets/')) {
      return 'https://digispex.online/' + src;
    }
    if (src.startsWith('./assets/')) {
      return 'https://digispex.online/' + src.replace('./', '');
    }
    return src;
  } catch (_) {
    return 'https://digispex.online/assets/logo.png';
  }
}

function generateOrderEmailPayload(order) {
  if (!order) return null;
  const rawId = String(order.id || 'ORDER').replace(/^#/, '');
  const orderId = rawId;
  const customerName = order.customer || order.customer_name || order.customerName || 'Valued Customer';
  let customerEmail = order.email || order.customer_email || order.userEmail || order.customerEmail || '';

  // Look up in active session or users if missing
  if (!customerEmail && (order.userId || order.user_id)) {
    const uid = order.userId || order.user_id;
    try {
      const sess = JSON.parse(localStorage.getItem('ds_auth_session') || '{}');
      if (sess && (sess.id === uid || sess.uid === uid || sess.email)) customerEmail = sess.email;
      if (!customerEmail) {
        const users = JSON.parse(localStorage.getItem('ds_users') || '[]');
        const u = Array.isArray(users) ? users.find(x => x.id === uid || x.userId === uid) : null;
        if (u && u.email) customerEmail = u.email;
      }
    } catch (_) { }
  }

  // If customerEmail is missing, we leave it empty and skip email dispatch without popup
  if (!customerEmail) {
    console.warn('[Admin Email] No customer email found for Order #' + orderId);
  }

  const phone = order.phone || order.customer_phone || '639939678990';

  // Customer additional delivery info / notes
  let additionalInfo = (order.additionalInfo || order.additional_info || order.delivery_notes || order.notes || '').trim();
  if (additionalInfo.startsWith('[CANCEL REQUEST]') || additionalInfo === 'Pay-on-pickup order') {
    additionalInfo = '';
  }

  const baseAddress = (order.address || order.delivery_address || 'DigiSpex Store, General Santos City (In-Store Pickup)').trim();
  const hasAdditionalAlready = Boolean(additionalInfo && baseAddress.toLowerCase().includes(additionalInfo.toLowerCase()));
  
  // Full shipping address combined with additional info so {{shipping_address}} contains everything
  const shippingAddress = (additionalInfo && !hasAdditionalAlready)
    ? `${baseAddress} (${additionalInfo})`
    : baseAddress;

  // Payment Method Label
  const isWalkIn = isWalkInOrder(order);
  const pmRaw = (order.paymentMethod || order.payment || order.payment_method || (isWalkIn ? 'cash' : 'cod')).toLowerCase();
  let paymentMethodDisplay = 'Cash on Delivery (COD)';
  let isCOD = false;
  if (isWalkIn) {
    paymentMethodDisplay = order.paymentMethod || order.payment || order.payment_method || 'Cash';
    if (paymentMethodDisplay.toLowerCase() === 'cod' || paymentMethodDisplay.toLowerCase().includes('cash on delivery')) {
      paymentMethodDisplay = 'Cash';
    }
    isCOD = false;
  } else if (pmRaw.includes('cod') || pmRaw.includes('cash on delivery')) {
    paymentMethodDisplay = 'Cash On Delivery (COD)';
    isCOD = true;
  } else if (pmRaw === 'cash') {
    paymentMethodDisplay = 'Cash';
    isCOD = false;
  } else if (pmRaw.includes('gcash')) {
    paymentMethodDisplay = 'GCash';
  } else if (pmRaw.includes('maya')) {
    paymentMethodDisplay = 'Maya';
  } else if (pmRaw.includes('pickup')) {
    paymentMethodDisplay = 'Store Pickup (Pay-on-pickup)';
  } else {
    paymentMethodDisplay = order.paymentMethod || order.payment || order.payment_method || 'Standard';
  }

  // Order Date & Payment Date
  let orderDateStr = '';
  try {
    const d = order.date || order.createdAt || order.created_at;
    const dateObj = d ? new Date(d) : new Date();
    orderDateStr = formatMMDDYYYY(dateObj, true);
  } catch (_) {
    orderDateStr = new Date().toLocaleString('en-PH');
  }

  let paymentDateStr = isCOD ? 'Upon Delivery' : orderDateStr;

  // Amounts
  const ordTotalNum = order.total !== undefined ? (typeof order.total === 'string' ? parseFloat(order.total.replace(/,/g, '')) : Number(order.total)) : 0;
  const ordSubtotalNum = order.subtotal !== undefined ? Number(order.subtotal) : ordTotalNum;
  const shippingFeeNum = order.shipping_fee !== undefined ? Number(order.shipping_fee) : 0;

  const subtotalFormatted = ordSubtotalNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const shippingFeeFormatted = shippingFeeNum > 0 ? ('₱' + shippingFeeNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) : '₱0.00';
  const totalFormatted = ordTotalNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Amount Paid: For COD it is 0.00 (matching Shopee screenshot), for paid methods it's total
  const amountPaidFormatted = isCOD ? '0.00' : totalFormatted;

  // Items List
  const items = Array.isArray(order.items) ? order.items : [];
  const itemsHtml = items.map((i, idx) => {
    const itemName = i.name || i.productId || 'Computer Component';
    const itemQty = i.qty || 1;
    const itemPrice = typeof _resolveAdminItemPhpPrice === 'function' ? _resolveAdminItemPhpPrice(i, order) : Math.round((i.price || 0) * (i.price < 2500 ? 57 : 1));
    const itemPriceFormatted = itemPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const itemImg = _resolveItemPhotoUrl(i);
    const itemVariation = i.variation || i.variant || (i.isBundle ? 'Custom PC Build Package' : 'Standard Edition');

    return `
      <div style="padding: 14px 0; border-top: 1px dashed #e2e8f0;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="width: 72px; vertical-align: top; padding-right: 14px;">
              <img src="${itemImg}" alt="${itemName}" width="68" height="68" style="width: 68px; height: 68px; object-fit: cover; border-radius: 8px; border: 1px solid #e2e8f0; display: block; background: #f8fafc;">
            </td>
            <td style="vertical-align: top; font-size: 13px; line-height: 1.45;">
              <div style="font-weight: 600; color: #0f172a; margin-bottom: 4px;">${idx + 1}. ${itemName}</div>
              <div style="color: #64748b; font-size: 12px; margin-bottom: 2px;">Variation: <span style="color: #334155;">${itemVariation}</span></div>
              <div style="color: #64748b; font-size: 12px; margin-bottom: 2px;">Quantity: <span style="color: #334155; font-weight: 600;">${itemQty}</span></div>
              <div style="color: #64748b; font-size: 12px;">Price: <span style="color: #0f172a; font-weight: 700; font-family: 'JetBrains Mono', monospace;">₱${itemPriceFormatted}</span></div>
            </td>
          </tr>
        </table>
      </div>
    `;
  }).join('');

  // What's Next Text tailored to method
  let whatsNextText = 'Kindly wait for your shipment and have cash ready to pay for your products upon delivery. Once you receive and accept the product(s), kindly confirm this with us in Digispex.';
  if (!isCOD && (pmRaw.includes('gcash') || pmRaw.includes('maya'))) {
    whatsNextText = 'Your payment has been received and verified. Our warehouse team is securely packing your hardware with anti-static protection. Once your package arrives, kindly inspect and confirm receipt in Digispex.';
  } else if (pmRaw.includes('pickup')) {
    whatsNextText = 'Your order has been approved and is being assembled. You will receive an alert once it is ready for collection at DigiSpex Store, General Santos City. Please bring your Order ID and a valid ID.';
  }

  // Full Responsive Email HTML (Self-contained, inlined styles)
  const fullHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Digispex Order Confirmation</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1e293b;">
  <center style="width: 100%; background-color: #f1f5f9; padding: 24px 0;">
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; text-align: left;">
      <tr>
        <td style="padding: 28px 24px 20px 24px; text-align: center; border-bottom: 1px solid #f1f5f9;">
          <a href="https://digispex.online" target="_blank" style="text-decoration: none; display: inline-flex; align-items: center; justify-content: center; gap: 8px;">
            <img src="https://digispex.online/assets/logo.png" alt="Digispex Logo" width="34" height="34" style="width: 34px; height: 34px; vertical-align: middle; object-fit: contain; border: 0; display: inline-block;">
            <span style="font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 25px; font-weight: 800; color: #0284c7; letter-spacing: -0.5px; vertical-align: middle;">Digispex</span>
          </a>
        </td>
      </tr>
      <tr>
        <td style="padding: 24px 28px;">
          <p style="font-size: 14px; line-height: 1.5; color: #334155; margin: 0 0 8px 0;">
            Hello <strong style="color: #0f172a;">${customerName}</strong>,
          </p>
          <p style="font-size: 13.5px; line-height: 1.55; color: #475569; margin: 0 0 18px 0;">
            Your ${paymentMethodDisplay} payment request for order <span style="color: #0284c7; font-weight: 700; font-family: 'JetBrains Mono', monospace;">#${orderId}</span> has been approved. We have notified our team to start shipping your item(s).
          </p>
          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 18px 0 16px 0;">
          
          <div style="font-size: 12.5px; font-weight: 700; color: #0f172a; text-transform: uppercase; letter-spacing: 0.6px; margin-bottom: 10px;">ORDER DETAILS</div>
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px; line-height: 1.55;">
            <tr>
              <td style="color: #64748b; width: 120px; padding: 3px 0;">Order ID:</td>
              <td style="color: #0284c7; font-weight: 700; font-family: 'JetBrains Mono', monospace; padding: 3px 0;">#${orderId}</td>
            </tr>
            <tr>
              <td style="color: #64748b; padding: 3px 0;">Order Date:</td>
              <td style="color: #1e293b; font-weight: 500; padding: 3px 0;">${orderDateStr}</td>
            </tr>
            <tr>
              <td style="color: #64748b; padding: 3px 0;">Seller:</td>
              <td style="padding: 3px 0;">
                <a href="https://digispex.online" style="color: #0284c7; text-decoration: none; font-weight: 500;">Digispex Official Store</a>
              </td>
            </tr>
          </table>

          <div style="margin-top: 14px;">
            ${itemsHtml}
          </div>

          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 18px 0 14px 0;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px; line-height: 1.6;">
            <tr>
              <td style="color: #64748b; padding: 3px 0;">Subtotal:</td>
              <td style="text-align: right; color: #1e293b; font-weight: 600; font-family: 'JetBrains Mono', monospace; padding: 3px 0;">₱${subtotalFormatted}</td>
            </tr>
            <tr style="border-top: 1px solid #e2e8f0;">
              <td style="color: #0f172a; font-weight: 700; padding: 8px 0 2px 0;">Total Payment:</td>
              <td style="text-align: right; color: #0284c7; font-weight: 800; font-size: 16px; font-family: 'JetBrains Mono', monospace; padding: 8px 0 2px 0;">₱${totalFormatted}</td>
            </tr>
          </table>

          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 18px 0 16px 0;">
          <div style="font-size: 12.5px; font-weight: 700; color: #0f172a; text-transform: uppercase; letter-spacing: 0.6px; margin-bottom: 10px;">DELIVERY DETAILS</div>
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px; line-height: 1.55;">
            <tr>
              <td style="color: #64748b; width: 130px; padding: 3px 0; vertical-align: top;">Recipient Name:</td>
              <td style="color: #0f172a; font-weight: 600; padding: 3px 0;">${customerName}</td>
            </tr>
            <tr>
              <td style="color: #64748b; padding: 3px 0; vertical-align: top;">Phone Number:</td>
              <td style="color: #334155; font-family: 'JetBrains Mono', monospace; padding: 3px 0;">${phone}</td>
            </tr>
            <tr>
              <td style="color: #64748b; padding: 3px 0; vertical-align: top;">Shipping Address:</td>
              <td style="color: #334155; line-height: 1.45; padding: 3px 0;">${shippingAddress}</td>
            </tr>
          </table>

          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 18px 0 16px 0;">
          <div style="font-size: 12.5px; font-weight: 700; color: #0f172a; text-transform: uppercase; letter-spacing: 0.6px; margin-bottom: 10px;">PAYMENT DETAILS</div>
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px; line-height: 1.55;">
            <tr>
              <td style="color: #64748b; width: 130px; padding: 3px 0;">Payment Method:</td>
              <td style="color: #0f172a; font-weight: 600; padding: 3px 0;">${paymentMethodDisplay}</td>
            </tr>
            <tr>
              <td style="color: #64748b; padding: 3px 0;">Payment Date:</td>
              <td style="color: #334155; padding: 3px 0;">${paymentDateStr}</td>
            </tr>
            <tr>
              <td style="color: #64748b; padding: 3px 0;">Amount Paid:</td>
              <td style="color: #0f172a; font-weight: 700; font-family: 'JetBrains Mono', monospace; padding: 3px 0;">₱${amountPaidFormatted}</td>
            </tr>
          </table>

          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 18px 0 16px 0;">
          <div style="font-size: 12.5px; font-weight: 700; color: #0f172a; text-transform: uppercase; letter-spacing: 0.6px; margin-bottom: 10px;">WHAT'S NEXT</div>
          <p style="font-size: 13px; color: #475569; line-height: 1.55; margin: 0 0 12px 0;">
            ${whatsNextText}
          </p>
          <p style="font-size: 13px; color: #1e293b; font-weight: 600; margin: 0 0 14px 0;">
            Don't stop building &amp; gaming
          </p>
          <p style="font-size: 13px; color: #334155; line-height: 1.45; margin: 0 0 16px 0;">
            Cheers,<br>
            <strong style="color: #0284c7; font-family: 'Outfit', sans-serif;">Digispex Team</strong>
          </p>

          <div style="font-size: 12.5px; color: #64748b; padding-top: 14px; border-top: 1px solid #f1f5f9;">
            Need help? Contact us <a href="https://digispex.online" target="_blank" style="color: #0284c7; text-decoration: none; font-weight: 600;">here</a>.
          </div>
        </td>
      </tr>
    </table>
  </center>
</body>
</html>`;

  return {
    to_name: customerName,
    to_email: customerEmail,
    email: customerEmail,
    customer_email: customerEmail,
    user_email: customerEmail,
    recipient_email: customerEmail,
    recipient_name: customerName,
    customer_name: customerName,
    reply_to: customerEmail,
    order_id: orderId,
    order_date: orderDateStr,
    payment_method: paymentMethodDisplay,
    payment_date: paymentDateStr,
    amount_paid: amountPaidFormatted,
    phone_number: phone,
    shipping_address: shippingAddress,
    delivery_address: shippingAddress,
    address: shippingAddress,
    additional_info: additionalInfo,
    additionalInfo: additionalInfo,
    subtotal: subtotalFormatted,
    shipping_fee: shippingFeeFormatted,
    total_payment: totalFormatted,
    total_amount: totalFormatted,
    total: totalFormatted,
    items_html: itemsHtml,
    message_html: fullHtml,
    message: fullHtml,
    whats_next_text: whatsNextText,
    full_html: fullHtml
  };
}
window.generateOrderEmailPayload = generateOrderEmailPayload;

async function sendOrderVerifiedEmail(order) {
  try {
    const payload = generateOrderEmailPayload(order);
    if (!payload) return;

    if (!payload.to_email) {
      console.warn('[Admin Email] Order #' + payload.order_id + ' has no customer email address. Skipping email.');
      return;
    }

    if (typeof emailjs === 'undefined') {
      console.warn('[Admin Email] EmailJS library is not loaded.');
      return;
    }

    const cfg = getEmailJsConfig();
    console.log('[Admin Email] Sending with EmailJS:', { serviceId: cfg.serviceId, templateId: cfg.templateId, to_email: payload.to_email });

    emailjs.init(cfg.publicKey);
    await emailjs.send(cfg.serviceId, cfg.templateId, payload, cfg.publicKey);
    console.log('[Admin Email] Order confirmation email successfully sent for #' + payload.order_id + ' to ' + payload.to_email);

    pushAudit({
      type: 'order_verified_email_sent',
      orderId: payload.order_id,
      customer: payload.customer_name,
      email: payload.to_email
    });
  } catch (err) {
    console.error('[Admin Email] Failed to send order verification email:', err);
  }
}
window.sendOrderVerifiedEmail = sendOrderVerifiedEmail;

let _currentPreviewPayload = null;

function openOrderEmailPreviewModal(orderOrId) {
  let order = orderOrId;
  if (!order || typeof order === 'string') {
    const all = _getAllOrders();
    order = (orderOrId ? all.find(o => o.id === orderOrId) : null) || all[0];
  }

  // Fallback demo order if none exists
  if (!order) {
    order = {
      id: '261014HQ6HEDJP',
      customer: 'Rylie Ochoa',
      email: 'customer@example.com',
      phone: '639939678990',
      address: 'Block 3 Lot 1, Zaldivar Subdivision, City Heights, General Santos City, Mindanao, South Cotabato, 9500',
      payment: 'cod',
      payment_method: 'cod',
      subtotal: 320,
      shipping_fee: 0,
      total: 320,
      items: [
        {
          name: 'Genshin Impact Extended Mousepad | Large Gaming Deskmat',
          variation: 'Yae Miko, 700x300 (3mm thick)',
          qty: 1,
          price: 320,
          image: 'https://digispex.online/assets/logo.png'
        }
      ]
    };
  }

  const payload = generateOrderEmailPayload(order);
  _currentPreviewPayload = payload;

  const recipientEl = document.getElementById('emailPreviewRecipient');
  if (recipientEl) recipientEl.textContent = payload.to_email ? `${payload.customer_name} <${payload.to_email}>` : `${payload.customer_name} (No email provided)`;

  const container = document.getElementById('emailPreviewContainer');
  if (container) {
    container.innerHTML = payload.full_html;
  }

  const modal = document.getElementById('orderEmailPreviewModal');
  if (modal) modal.classList.add('open');
}
window.openOrderEmailPreviewModal = openOrderEmailPreviewModal;

function closeOrderEmailPreviewModal() {
  document.getElementById('orderEmailPreviewModal')?.classList.remove('open');
}
window.closeOrderEmailPreviewModal = closeOrderEmailPreviewModal;

function previewCurrentOrderEmail() {
  const oid = document.getElementById('mdlOrderId')?.textContent?.trim();
  if (oid) openOrderEmailPreviewModal(oid);
  else openOrderEmailPreviewModal();
}
window.previewCurrentOrderEmail = previewCurrentOrderEmail;

function copyEmailPreviewHtml() {
  if (!_currentPreviewPayload || !_currentPreviewPayload.full_html) {
    showToast('No email template loaded', 'error');
    return;
  }
  navigator.clipboard.writeText(_currentPreviewPayload.full_html).then(() => {
    showToast('✓ Email HTML copied to clipboard! You can paste it into EmailJS template body.', 'success');
  }).catch(() => {
    showToast('Failed to copy to clipboard', 'error');
  });
}
window.copyEmailPreviewHtml = copyEmailPreviewHtml;

async function sendPreviewEmailNow() {
  if (!_currentPreviewPayload) return;
  const targetEmail = prompt('Enter recipient email address to send this test confirmation to:', _currentPreviewPayload.to_email || 'test@example.com');
  if (!targetEmail) return;

  const testPayload = { ..._currentPreviewPayload, to_email: targetEmail.trim() };
  try {
    const cfg = getEmailJsConfig();
    if (typeof emailjs === 'undefined') throw new Error('EmailJS CDN not loaded');
    emailjs.init(cfg.publicKey);
    showToast('Sending test email to ' + targetEmail + '...', 'info');
    await emailjs.send(cfg.serviceId, cfg.templateId, testPayload);
    showToast('✓ Test verification email sent successfully to ' + targetEmail, 'success');
  } catch (err) {
    alert('Failed to send email via EmailJS:\n' + (err.text || err.message || JSON.stringify(err)) + '\n\nPlease ensure your Template ID in Admin Settings matches the template created in your EmailJS dashboard.');
  }
}
window.sendPreviewEmailNow = sendPreviewEmailNow;

async function sendTestOrderVerifiedEmail() {
  openOrderEmailPreviewModal();
  sendPreviewEmailNow();
}
window.sendTestOrderVerifiedEmail = sendTestOrderVerifiedEmail;

let _rejectModalMode = 'reject';

function openAdminRejectModal(orderId) {
  _rejectTargetOrderId = orderId;
  _rejectModalMode = 'reject';
  const titleEl = document.getElementById('adminRejectModalTitle');
  if (titleEl) titleEl.innerHTML = `Reject Order <span id="rejectModalOrderId" style="font-size:0.8rem;color:var(--text3);font-family:'JetBrains Mono',monospace">${orderId || ''}</span>`;
  const descEl = document.getElementById('adminRejectModalDesc');
  if (descEl) descEl.textContent = 'Select or enter the reason for rejecting this order. The customer will be notified with this reason.';
  const btnEl = document.getElementById('adminRejectConfirmBtn');
  if (btnEl) btnEl.textContent = 'Confirm Rejection';
  const oidEl = document.getElementById('rejectModalOrderId');
  if (oidEl) oidEl.textContent = orderId;
  const sel = document.getElementById('adminRejectReasonSel');
  if (sel) sel.value = 'Invalid or incomplete delivery address';
  const customGroup = document.getElementById('adminRejectCustomGroup');
  if (customGroup) customGroup.style.display = 'none';
  const customText = document.getElementById('adminRejectCustomText');
  if (customText) customText.value = '';
  document.getElementById('adminRejectModal')?.classList.add('open');
}
window.openAdminRejectModal = openAdminRejectModal;

function openAdminCancelModal(orderId) {
  _rejectTargetOrderId = orderId;
  _rejectModalMode = 'cancel';
  const titleEl = document.getElementById('adminRejectModalTitle');
  if (titleEl) titleEl.innerHTML = `Cancel Order <span id="rejectModalOrderId" style="font-size:0.8rem;color:var(--text3);font-family:'JetBrains Mono',monospace">${orderId || ''}</span>`;
  const descEl = document.getElementById('adminRejectModalDesc');
  if (descEl) descEl.textContent = 'Select or enter the reason for cancelling this order. Deducted stock will be restored to inventory and the customer will be notified.';
  const btnEl = document.getElementById('adminRejectConfirmBtn');
  if (btnEl) btnEl.textContent = 'Confirm Cancellation';
  const oidEl = document.getElementById('rejectModalOrderId');
  if (oidEl) oidEl.textContent = orderId;
  const sel = document.getElementById('adminRejectReasonSel');
  if (sel) sel.value = 'Cancelled by Admin';
  const customGroup = document.getElementById('adminRejectCustomGroup');
  if (customGroup) customGroup.style.display = 'none';
  const customText = document.getElementById('adminRejectCustomText');
  if (customText) customText.value = '';
  document.getElementById('adminRejectModal')?.classList.add('open');
}
window.openAdminCancelModal = openAdminCancelModal;

function closeAdminRejectModal() {
  _rejectTargetOrderId = null;
  document.getElementById('adminRejectModal')?.classList.remove('open');
}
window.closeAdminRejectModal = closeAdminRejectModal;

function onAdminRejectReasonChange(val) {
  const customGroup = document.getElementById('adminRejectCustomGroup');
  if (customGroup) {
    customGroup.style.display = (val === 'custom') ? 'block' : 'none';
  }
}
window.onAdminRejectReasonChange = onAdminRejectReasonChange;

async function confirmAdminRejectOrder() {
  const orderId = _rejectTargetOrderId;
  if (!orderId) return;

  const isCancelMode = (_rejectModalMode === 'cancel');
  const sel = document.getElementById('adminRejectReasonSel');
  let reason = sel ? sel.value : (isCancelMode ? 'Cancelled by Admin' : 'Order not verified by admin');
  if (reason === 'custom') {
    const customText = document.getElementById('adminRejectCustomText')?.value.trim();
    if (!customText) {
      showToast(`Please enter a ${isCancelMode ? 'cancellation' : 'rejection'} reason.`, 'error');
      return;
    }
    reason = customText;
  }

  try {
    const allOrders = _getAllOrders();
    const order = allOrders.find(o => o.id === orderId);
    if (!order) {
      showToast('Order not found.', 'error');
      closeAdminRejectModal();
      return;
    }

    const nowIso = new Date().toISOString();

    // 1. Mutate local state
    const pm = (order.payment_method || order.payment || '').toLowerCase();
    const isPickup = ['pickup', 'pay_on_pickup', 'pay-on-pickup'].includes(pm) || pm.includes('pickup');
    const isCOD = pm === 'cod' || pm.includes('cod') || pm.includes('cash on delivery');
    const isEWallet = ['gcash', 'paymaya', 'maya'].includes(pm) || pm.includes('gcash') || pm.includes('maya');

    const wasDeducted = order?.stock_deducted || !!order?.verifiedAt || !!order?.verified_at || ['processing', 'shipped', 'ready_for_pickup', 'ready_to_pickup', 'delivered', 'received', 'cancel_requested'].includes(order?.status);
    if (wasDeducted && !order?.stock_restored && typeof INVENTORY !== 'undefined' && Array.isArray(order?.items)) {
      INVENTORY.restoreOrderItems(order.items, isCancelMode ? 'order_cancelled' : 'order_rejected', `${isCancelMode ? 'Cancelled' : 'Rejected'} Order: ${orderId}`);
    }

    _mutateOrder(orderId, o => {
      o.status = 'cancelled';
      o.cancelledAt = nowIso;
      if (isCancelMode) {
        o.cancellationReason = 'Cancelled by Admin: ' + reason;
      } else {
        o.rejectionReason = reason;
        o.cancellationReason = 'Rejected by Admin: ' + reason;
      }
      o.stock_deducted = false;
      o.stock_restored = true;
      if (isPickup || isCOD) {
        o.payment_status = 'cancelled';
      } else if (isEWallet || o.payment_status === 'paid') {
        o.payment_status = 'refunded';
      } else {
        o.payment_status = 'cancelled';
      }
    });

    closeAdminRejectModal();
    renderOrders();

    // 2. Audit Trail
    pushAudit({
      type: isCancelMode ? 'order_cancelled_by_admin' : 'order_rejected',
      orderId,
      reason,
      customer: order.customer || 'Customer'
    });

    // 3. Notify Customer
    if (typeof NOTIFY !== 'undefined') {
      const userId = order.userId || order.user_id || null;
      NOTIFY.pushOrderStatus(orderId, isCancelMode ? 'cancelled' : 'rejected', userId);
    }

    // 4. Background Sync to Supabase
    if (typeof SB !== 'undefined') {
      try {
        await SB.updateOrderStatus(orderId, 'cancelled', {
          cancelledAt: nowIso,
          paymentMethod: order.payment_method || order.payment || 'cod'
        });
        if (window.SBClient) {
          const notePrefix = isCancelMode ? '[CANCELLED BY ADMIN] ' : '[REJECTED BY ADMIN] ';
          await window.SBClient.from('orders')
            .update({ notes: (order.notes ? order.notes + '\n' : '') + notePrefix + reason })
            .eq('id', orderId);
        }
        if (SB.pushAuditEntry) {
          SB.pushAuditEntry({
            type: isCancelMode ? 'order_cancelled_by_admin' : 'order_rejected',
            orderId,
            reason,
            customer: order.customer || 'Customer',
            timestamp: nowIso
          });
        }
      } catch (e) {
        console.warn('[Admin] Sync rejection/cancellation failed, local saved:', e);
      }
    }

    showToast(`Order ${orderId} ${isCancelMode ? 'cancelled.' : 'rejected and cancelled.'}`, 'info');

    // Update modal if currently opened
    const modal = document.getElementById('orderDetailModal');
    if (modal && modal.classList.contains('open') && document.getElementById('mdlOrderId')?.textContent === orderId) {
      const updated = _getAllOrders().find(o => o.id === orderId);
      if (updated) _populateOrderModal(updated);
    }
  } catch (err) {
    console.error('[Admin] confirmAdminRejectOrder error:', err);
    showToast(`Failed to ${isCancelMode ? 'cancel' : 'reject'} order.`, 'error');
  }
}
window.confirmAdminRejectOrder = confirmAdminRejectOrder;

function renderOrders() {
  const rawOrders = _getAllOrders();
  const allOrders = rawOrders.filter(o => !isWalkInOrder(o));
  const pending = allOrders.filter(o => (o.status || 'pending') === 'pending' || o.status === 'pending_verification').length;
  const proc = allOrders.filter(o => o.status === 'processing').length;
  const shipped = allOrders.filter(o => o.status === 'shipped' || o.status === 'ready_for_pickup' || o.status === 'ready_to_pickup').length;
  const delivered = allOrders.filter(o => o.status === 'delivered').length;
  const received = allOrders.filter(o => o.status === 'received').length;
  const cancelled = allOrders.filter(o => o.status === 'cancelled' || o.status === 'cancel_requested' || o.status === 'returned' || o.status === 'refunded').length;

  if (document.getElementById('orderStatTotal')) document.getElementById('orderStatTotal').textContent = allOrders.length;
  if (document.getElementById('orderStatPending')) document.getElementById('orderStatPending').textContent = pending;
  if (document.getElementById('orderStatProc')) document.getElementById('orderStatProc').textContent = proc;
  if (document.getElementById('orderStatShipped')) document.getElementById('orderStatShipped').textContent = shipped;
  if (document.getElementById('orderStatDelivered')) document.getElementById('orderStatDelivered').textContent = delivered;
  if (document.getElementById('orderStatReceived')) document.getElementById('orderStatReceived').textContent = received;
  if (document.getElementById('orderStatCancelled')) document.getElementById('orderStatCancelled').textContent = cancelled;

  // Refresh tab badge count
  const badgeCount = pending + allOrders.filter(o => o.status === 'cancel_requested' || o.status === 'return_requested').length;
  const tabBadge = document.getElementById('orderTabBadge');
  if (tabBadge) {
    tabBadge.textContent = badgeCount > 9 ? '9+' : String(badgeCount);
    tabBadge.style.display = badgeCount > 0 ? 'inline-flex' : 'none';
  }

  // Update active state on status cards
  const activeStatus = _adminOrderStatusFilter || 'all';
  ['all', 'pending', 'processing', 'shipped', 'delivered', 'received', 'cancelled'].forEach(s => {
    const el = document.getElementById(`statCard-${s}`);
    if (el) el.classList.toggle('active', s === activeStatus);
  });

  const tbody = document.getElementById('ordersTableBody');
  if (!tbody) return;

  if (!allOrders.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="7">No orders placed yet.</td></tr>';
    return;
  }

  // Filter orders by active status
  let displayedOrders = allOrders;
  if (activeStatus !== 'all') {
    if (activeStatus === 'pending') {
      displayedOrders = allOrders.filter(o => ((o.status || 'pending') === 'pending' || o.status === 'pending_verification') && !isWalkInOrder(o));
    } else if (activeStatus === 'processing') {
      displayedOrders = allOrders.filter(o => o.status === 'processing');
    } else if (activeStatus === 'shipped') {
      displayedOrders = allOrders.filter(o => o.status === 'shipped' || o.status === 'ready_for_pickup' || o.status === 'ready_to_pickup');
    } else if (activeStatus === 'received') {
      displayedOrders = allOrders.filter(o => o.status === 'received' || o.status === 'return_requested');
    } else if (activeStatus === 'cancelled') {
      displayedOrders = allOrders.filter(o => o.status === 'cancelled' || o.status === 'cancel_requested' || o.status === 'returned' || o.status === 'refunded');
    } else {
      displayedOrders = allOrders.filter(o => (o.status || '').toLowerCase() === activeStatus.toLowerCase());
    }
  }

  if (!displayedOrders.length) {
    const statusLabels = { pending: 'Pending Verification', processing: 'Processing', shipped: 'Shipped', delivered: 'Delivered', received: 'Received', cancelled: 'Cancelled' };
    const statusName = statusLabels[activeStatus] || (activeStatus.charAt(0).toUpperCase() + activeStatus.slice(1));
    tbody.innerHTML = `<tr class="empty-row"><td colspan="7">No <strong>${statusName}</strong> orders found.</td></tr>`;
    return;
  }

  tbody.innerHTML = displayedOrders.map(o => {
    const isWalkIn = isWalkInOrder(o);
    const st = o.status || (isWalkIn ? 'completed' : 'pending');
    let pm = (o.paymentMethod || o.payment || o.payment_method || (isWalkIn ? 'cash' : '')).toLowerCase();
    if (isWalkIn && (!pm || pm === 'cod' || pm.includes('cash on delivery'))) {
      pm = 'cash';
    }
    const isPickup = ['pickup', 'pay_on_pickup', 'pay-on-pickup'].includes(pm) || pm.includes('pickup') || o.delivery_method === 'Store Pickup';
    const isCOD = !isWalkIn && (pm === 'cod' || pm.includes('cod') || pm.includes('cash on delivery'));
    const isPending = !isWalkIn && (st === 'pending' || st === 'pending_verification');
    const isCancelReq = st === 'cancel_requested';
    const isReturnReq = st === 'return_requested';
    const isLocked = (st === 'received' || st === 'cancelled' || st === 'returned' || st === 'refunded' || (isWalkIn && st === 'completed'));

    const itemPreview = (o.items || []).slice(0, 2)
      .map(i => i.name + (i.qty > 1 ? ' ×' + i.qty : '')).join(', ')
      + ((o.items || []).length > 2 ? ' +' + (o.items.length - 2) + ' more' : '');

    let statusBtns = '';
    if (isWalkIn) {
      statusBtns = `<span style="font-size:0.72rem;color:var(--green);font-weight:700;padding:3px 8px;background:rgba(34,197,94,0.1);border-radius:4px;border:1px solid rgba(34,197,94,0.25)">✓ POS Sale</span>`;
    } else if (isPending) {
      statusBtns = `
        <button class="btn-action btn-ord-verify" onclick="adminVerifyOrder('${o.id}')" title="Verify & approve order">✓ Verify</button>
        <button class="btn-action btn-ord-reject" onclick="openAdminRejectModal('${o.id}')" title="Reject order">✕ Reject</button>
      `;
    } else if (isCancelReq) {
      statusBtns = `
        <button class="btn-action" style="background:rgba(34,197,94,0.1);color:#22c55e;border:1px solid rgba(34,197,94,0.3)" onclick="adminApproveCancellation('${o.id}')">✓ Approve</button>
        <button class="btn-action" style="background:rgba(239,68,68,0.1);color:#ef4444;border:1px solid rgba(239,68,68,0.3)" onclick="adminRejectCancellation('${o.id}')">✕ Reject</button>
      `;
    } else if (isReturnReq) {
      statusBtns = `
        <button class="btn-action" style="background:rgba(34,197,94,0.12);color:#22c55e;border:1px solid rgba(34,197,94,0.3);font-weight:700" onclick="adminApproveReturnRefund('${o.id}')">✓ Refund</button>
        <button class="btn-action" style="background:rgba(239,68,68,0.12);color:#ef4444;border:1px solid rgba(239,68,68,0.3);font-weight:700" onclick="adminRejectReturnRefund('${o.id}')">✕ Reject</button>
      `;
    } else if (!isLocked) {
      const cancelBtn = `<button class="btn-action btn-ord-reject" style="background:rgba(239,68,68,0.12);color:#ef4444;border:1px solid rgba(239,68,68,0.3)" onclick="openAdminCancelModal('${o.id}')" title="Cancel order">Cancel</button>`;
      if (st === 'processing') {
        const nextLabel = isPickup ? 'Ready to Pick up' : 'Shipped';
        const clickAction = isPickup ? `setOrderStatus('${o.id}','ready_for_pickup')` : `openAdminDispatchModal('${o.id}','shipped')`;
        statusBtns = `<button class="btn-action btn-ord-ship" onclick="${clickAction}">${nextLabel}</button> ${cancelBtn}`;
      } else if (st === 'shipped' || st === 'ready_for_pickup' || st === 'ready_to_pickup') {
        const nextAction = isPickup ? `setOrderStatus('${o.id}','claimed')` : `openAdminDeliveryProofModal('${o.id}')`;
        const nextBtnLabel = isPickup ? 'Claimed' : 'Delivered';
        statusBtns = `<button class="btn-action btn-ord-delv" onclick="${nextAction}">${nextBtnLabel}</button> ${cancelBtn}`;
      } else {
        statusBtns = cancelBtn;
      }
    }

    const dateVal = o.date || o.created_at || '';
    const dateStr = formatMMDDYYYY(dateVal, true);

    let paySt = o.payment_status || o.paymentStatus || (isWalkIn ? 'paid' : 'pending');
    if (isWalkIn && paySt === 'pending') {
      paySt = 'paid';
    }
    if ((isPickup || isCOD) && (paySt === 'refunded' || st === 'cancelled')) {
      paySt = (st === 'cancelled' || paySt === 'refunded') ? 'cancelled' : paySt;
    }
    const payColor = { pending: '#f59e0b', paid: '#22c55e', failed: '#ef4444', refunded: '#3b82f6', cancelled: '#6b7280', void: '#6b7280', unpaid: '#6b7280' }[paySt] || '#f59e0b';
    const payStBadge = `<div style="font-size:0.65rem;font-weight:700;margin-top:4px;color:${payColor};background:${payColor}22;padding:2px 6px;border-radius:4px;display:inline-block;">${paySt.toUpperCase()}</div>`;

    let displayPaymentMethod = o.paymentMethod || o.payment || o.payment_method || (isWalkIn ? 'Cash' : '—');
    if (isWalkIn && (!displayPaymentMethod || displayPaymentMethod.toLowerCase() === 'cod' || displayPaymentMethod.toLowerCase().includes('cash on delivery') || displayPaymentMethod === '—')) {
      displayPaymentMethod = 'Cash';
    }

    const statusBadgeLabel = (st === 'ready_for_pickup' || st === 'ready_to_pickup')
      ? 'READY TO PICK UP'
      : (isPending ? 'PENDING VERIFICATION' : (isCancelReq ? 'CANCEL_REQ' : (isReturnReq ? 'RETURN REQUESTED' : (st === 'returned' ? 'RETURNED' : st.toUpperCase()))));

    return `<tr id="orow-${o.id}">
      <td class="clickable-cell" onclick="openOrderDetails('${o.id}')" style="cursor:pointer">
        <div class="order-id-cell" style="color:var(--accent);font-weight:700;text-decoration:underline;text-underline-offset:2px">${o.id || '—'}</div>
        <div class="order-date-cell">${dateStr}</div>
      </td>
      <td class="clickable-cell" onclick="openOrderDetails('${o.id}')" style="cursor:pointer">
        <div class="order-cust-cell" style="font-weight:600">${o.customer || '—'}</div>
        <div class="order-email-cell" style="font-size:0.75rem;color:var(--text3);margin-top:2px">${o.email || ''}</div>
      </td>
      <td class="clickable-cell" onclick="openOrderDetails('${o.id}')" style="cursor:pointer">
        <div class="order-items-cell">${itemPreview || '—'}</div>
        <div class="order-count-cell">${(o.items || []).length} item(s)</div>
      </td>
      <td class="clickable-cell" onclick="openOrderDetails('${o.id}')" style="cursor:pointer">
        <span class="order-total-cell" style="font-weight:700;color:var(--green)">&#8369;${(o.total || 0).toLocaleString()}</span>
      </td>
      <td class="clickable-cell" onclick="openOrderDetails('${o.id}')" style="cursor:pointer">
        <div class="order-pm-cell" style="font-family:'JetBrains Mono',monospace;font-size:0.75rem;text-transform:uppercase;color:var(--text2)">
          ${displayPaymentMethod}
        </div>
        ${payStBadge}
      </td>
      <td class="clickable-cell" onclick="openOrderDetails('${o.id}')" style="cursor:pointer">
        <span class="ot-status ${isPending ? 'pending' : st}">${statusBadgeLabel}</span>
        ${isWalkIn ? `<div style="font-size:0.62rem;color:var(--green);margin-top:3px;font-weight:600">✓ In-Store Walk-in</div>` : ''}
        ${o.tracking_number ? `<div style="font-size:0.65rem;color:var(--accent);margin-top:3px;font-family:'JetBrains Mono',monospace;display:flex;align-items:center;gap:3px"><span>📦 ${o.courier ? o.courier + ': ' : ''}${o.tracking_number}</span></div>` : ''}
        ${isPending ? `<div style="font-size:0.62rem;color:#f97316;margin-top:3px;font-weight:600">⏳ Awaiting Verification</div>` : ''}
        ${isCancelReq ? `<div style="font-size:0.62rem;color:#f59e0b;margin-top:3px;font-weight:600">⚠ Cancel Requested</div>` : ''}
        ${o.deliveryPhoto ? `
      <div style="grid-column:span 2;background:rgba(34,197,94,0.06);border:1px solid rgba(34,197,94,0.25);border-radius:8px;padding:8px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px">
        <div style="display:flex;align-items:center;gap:10px">
          <img src="${o.deliveryPhoto}" alt="Proof of Delivery" style="width:48px;height:48px;object-fit:cover;border-radius:6px;border:1px solid rgba(34,197,94,0.4);cursor:pointer" onclick="viewDeliveryProofPhoto('${o.id}')">
          <div>
            <div style="font-size:0.68rem;color:#10b981;font-weight:700;text-transform:uppercase;letter-spacing:0.5px">Proof of Delivery (POD)</div>
            <div style="font-size:0.8rem;color:var(--text);font-weight:600">
              ${o.deliveredAt ? formatMMDDYYYY(o.deliveredAt, true) : 'Delivered'}
              ${o.receivedBy ? ` &bull; Recipient: ${o.receivedBy}` : ''}
            </div>
            ${o.deliveryNotes ? `<div style="font-size:0.72rem;color:var(--text3);margin-top:2px">${o.deliveryNotes}</div>` : ''}
          </div>
        </div>
        <button type="button" class="btn-action no-print" onclick="viewDeliveryProofPhoto('${o.id}')" style="font-size:0.72rem;padding:3px 8px;background:rgba(34,197,94,0.15);color:#10b981;border:1px solid rgba(34,197,94,0.3)">
          ðŸ” View Full Photo
        </button>
      </div>` : ''}
      ${o.verifiedAt ? `<div style="font-size:0.62rem;color:#10b981;margin-top:3px;line-height:1.1">✓ Verified: ${formatMMDDYYYY(o.verifiedAt, true)}</div>` : ''}
        ${o.readyAt ? `<div style="font-size:0.62rem;color:#06b6d4;margin-top:3px;line-height:1.1">Ready: ${formatMMDDYYYY(o.readyAt, true)}</div>` : ''}
        ${o.shippedAt ? `<div style="font-size:0.62rem;color:var(--text3);margin-top:3px;line-height:1.1">Ship: ${formatMMDDYYYY(o.shippedAt, true)}</div>` : ''}
        ${o.deliveredAt ? `<div style="font-size:0.62rem;color:var(--text3);line-height:1.1">Delv: ${new Date(o.deliveredAt).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>` : ''}
        ${o.receivedAt ? `<div style="font-size:0.62rem;color:var(--green);line-height:1.1">Recv: ${formatMMDDYYYY(o.receivedAt, true)}</div>` : ''}
      </td>
      <td>
        <div class="order-row-actions">
          ${statusBtns} ${o.deliveryPhoto ? `<button type="button" class="btn-ord-proof" onclick="viewDeliveryProofPhoto('${o.id}')" title="View Proof of Delivery Photo">ðŸ“· Proof</button>` : ''}
          <div class="action-divider"></div>
          <button class="btn-action btn-admin-chat" onclick="openAdminChat('${o.id}','${o.user_id || ''}')">Chat</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

function deleteOrder(orderId) {
  if (!confirm('Permanently delete order ' + orderId + '? This cannot be undone.')) return;
  _deleteOrderFromStorage(orderId);
  pushAudit({ type: 'order_deleted', orderId });
  if (typeof SB !== 'undefined') SB.deleteOrder(orderId);
  renderOrders();
  showToast('Order ' + orderId + ' deleted');
}

// Audit Trail & System Logging Engine
let auditTypeFilter = 'all';

function renderAudit(targetContext) {
  const log = readLS(AUDIT_KEY) || [];

  // Determine active elements (Admin vs Owner)
  const isOwner = targetContext === 'owner' || (!document.getElementById('auditList') && !!document.getElementById('auditListOwner'));
  const el = isOwner ? document.getElementById('auditListOwner') : document.getElementById('auditList');
  if (!el) return;

  const searchIn = isOwner ? document.getElementById('auditSearchInputOwner') : document.getElementById('auditSearchInput');
  const typeSel = isOwner ? document.getElementById('auditTypeFilterOwner') : document.getElementById('auditTypeFilter');
  const sevSel = isOwner ? document.getElementById('auditSeverityFilterOwner') : document.getElementById('auditSeverityFilter');
  const periodSel = isOwner ? null : document.getElementById('auditPeriodFilter');

  const q = (searchIn?.value || '').toLowerCase().trim();
  const category = typeSel?.value || 'all';
  const severity = sevSel?.value || 'all';
  const period = periodSel?.value || 'all';

  // Compute live KPI counters across all records
  let secCount = 0, adminCount = 0, invCount = 0;
  log.forEach(e => {
    const t = (e.type || '').toLowerCase();
    const s = (e.severity || '').toLowerCase();
    if (t.startsWith('security_') || s === 'security' || t.includes('unauthorized') || t.includes('otp_')) {
      secCount++;
    } else if (t.startsWith('order_') || t.startsWith('cancel_') || t.startsWith('shipment_') || t === 'payment_status_updated' || t === 'admin_created') {
      adminCount++;
    } else if (t === 'status_change' || t === 'stock_adjustment' || t === 'stock_in' || t.startsWith('product_')) {
      invCount++;
    }
  });

  const kpiTotalEl = document.getElementById(isOwner ? 'auditKpiTotalOwner' : 'auditKpiTotal');
  const kpiSecEl = document.getElementById(isOwner ? 'auditKpiSecurityOwner' : 'auditKpiSecurity');
  const kpiAdminEl = document.getElementById(isOwner ? 'auditKpiAdminOwner' : 'auditKpiAdmin');
  const kpiInvEl = document.getElementById(isOwner ? 'auditKpiInventoryOwner' : 'auditKpiInventory');

  if (kpiTotalEl) kpiTotalEl.textContent = log.length.toLocaleString();
  if (kpiSecEl) kpiSecEl.textContent = secCount.toLocaleString();
  if (kpiAdminEl) kpiAdminEl.textContent = adminCount.toLocaleString();
  if (kpiInvEl) kpiInvEl.textContent = invCount.toLocaleString();

  // Filter records
  const now = Date.now();
  const filtered = log.filter(entry => {
    const t = (entry.type || '').toLowerCase();
    const sev = (entry.severity || 'info').toLowerCase();

    // 1. Category Filter
    if (category === 'security') {
      if (!t.startsWith('security_') && sev !== 'security' && !t.includes('unauthorized') && !t.includes('otp_')) return false;
    } else if (category === 'orders') {
      if (!t.startsWith('order_') && !t.startsWith('cancel_') && !t.startsWith('shipment_') && t !== 'payment_status_updated') return false;
    } else if (category === 'inventory') {
      if (t !== 'status_change' && t !== 'stock_adjustment' && t !== 'stock_in') return false;
    } else if (category === 'products') {
      if (!t.startsWith('product_') && !t.includes('package')) return false;
    } else if (category === 'admin') {
      if (t !== 'admin_created' && t !== 'security_account_updated' && entry.actorRole !== 'admin' && entry.actorRole !== 'owner') return false;
    }

    // 2. Severity Filter
    if (severity !== 'all') {
      if (sev !== severity) return false;
    }

    // 3. Period Filter
    if (period !== 'all' && entry.ts) {
      const entryTime = new Date(entry.ts).getTime();
      const diffMs = now - entryTime;
      if (period === 'today' && diffMs > 86400000) return false;
      if (period === 'week' && diffMs > 7 * 86400000) return false;
      if (period === 'month' && diffMs > 30 * 86400000) return false;
    }

    // 4. Search Query
    if (q) {
      const actor = (entry.actor || '').toLowerCase();
      const role = (entry.actorRole || '').toLowerCase();
      const email = (entry.actorEmail || '').toLowerCase();
      const target = (entry.target || entry.productName || entry.productId || entry.orderId || '').toLowerCase();
      const details = (entry.details || entry.notes || entry.reason || '').toLowerCase();
      const typeStr = t;
      if (!actor.includes(q) && !role.includes(q) && !email.includes(q) && !target.includes(q) && !details.includes(q) && !typeStr.includes(q)) {
        return false;
      }
    }

    return true;
  });

  // Store filtered records globally for CSV export
  window._lastFilteredAudit = filtered;

  if (!filtered.length) {
    el.innerHTML = '<div class="audit-empty">No audit entries found matching the active filter criteria.</div>';
    return;
  }

  el.innerHTML = filtered.map(entry => {
    const ts = entry.ts ? new Date(entry.ts) : null;
    const timeStr = ts ? ts.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) + ' ' + ts.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' }) : '—';

    let iconClass = 'icon-system';
    let iconChar = '⚡';
    let actionHtml = '';
    let detailHtml = '';
    const sev = (entry.severity || 'info').toLowerCase();
    const sevLabel = sev === 'security' ? 'SECURITY ALERT' : sev.toUpperCase();
    const sevPill = `<span class="audit-severity-pill ${sev}">${sevLabel}</span>`;

    // Actor attribution tag
    const actorName = entry.actor || 'System';
    const actorRole = (entry.actorRole || 'system').toUpperCase();
    const actorEmailStr = entry.actorEmail ? ` (${entry.actorEmail})` : '';
    const actorTag = `<div class="audit-actor-tag">
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
      <span>By: <strong>${actorName}</strong> [${actorRole}]${actorEmailStr}</span>
    </div>`;

    const t = entry.type || '';

    // ── Security Events ──
    if (t === 'security_login_failed') {
      iconClass = 'icon-security';
      iconChar = '🛡️';
      actionHtml = `Failed Login Attempt <span class="audit-type-badge badge-security">SECURITY</span>${sevPill}`;
      detailHtml = `Target Account: <strong>${entry.target || entry.actorEmail || 'Unknown'}</strong> &nbsp;&#8212;&nbsp; ${entry.details || 'Incorrect credentials provided'}`;
    } else if (t === 'security_login_success') {
      iconClass = 'icon-order';
      iconChar = '🔑';
      actionHtml = `Successful User Sign-In <span class="audit-type-badge badge-order">AUTH</span>${sevPill}`;
      detailHtml = `User: <strong>${actorName}</strong> successfully authenticated into the system.`;
    } else if (t === 'security_logout') {
      iconClass = 'icon-product';
      iconChar = '🚪';
      actionHtml = `User Signed Out <span class="audit-type-badge badge-product">AUTH</span>${sevPill}`;
      detailHtml = `User: <strong>${actorName}</strong> terminated their active session.`;
    } else if (t === 'security_unauthorized_access') {
      iconClass = 'icon-security';
      iconChar = '🚫';
      actionHtml = `Unauthorized Access Blocked <span class="audit-type-badge badge-security">ACCESS VIOLATION</span>${sevPill}`;
      detailHtml = `${entry.details || 'Restricted page access attempt intercepted by security guard.'} Target: <strong>${entry.target || 'Protected Resource'}</strong>`;
    } else if (t === 'security_password_reset_request') {
      iconClass = 'icon-admin';
      iconChar = '✉️';
      actionHtml = `Password Reset Requested <span class="audit-type-badge badge-admin">SECURITY</span>${sevPill}`;
      detailHtml = `Verification code OTP sent to target: <strong>${entry.target || 'User Email'}</strong>`;
    } else if (t === 'security_otp_failed') {
      iconClass = 'icon-security';
      iconChar = '⚠️';
      actionHtml = `Recovery OTP Verification Failed <span class="audit-type-badge badge-security">SECURITY</span>${sevPill}`;
      detailHtml = `Invalid or expired password reset OTP submitted for target: <strong>${entry.target || 'User'}</strong>`;
    } else if (t === 'security_otp_success') {
      iconClass = 'icon-order';
      iconChar = '✓';
      actionHtml = `Recovery OTP Verified <span class="audit-type-badge badge-order">SECURITY</span>${sevPill}`;
      detailHtml = `Password reset verification code confirmed for target: <strong>${entry.target || 'User'}</strong>`;
    } else if (t === 'security_password_updated') {
      iconClass = 'icon-security';
      iconChar = '🔒';
      actionHtml = `Account Password Changed <span class="audit-type-badge badge-security">CREDENTIALS</span>${sevPill}`;
      detailHtml = `Password successfully updated. Former sessions invalidated. Target: <strong>${entry.target || 'Account'}</strong>`;
    } else if (t === 'security_account_updated') {
      iconClass = 'icon-admin';
      iconChar = '🛡️';
      actionHtml = `Account Security Settings Updated <span class="audit-type-badge badge-admin">CREDENTIALS</span>${sevPill}`;
      detailHtml = `${entry.details || 'Credentials or email modified.'} Target: <strong>${entry.target || 'Account'}</strong>`;
    } else if (t === 'security_account_registered') {
      iconClass = 'icon-order';
      iconChar = '👤';
      actionHtml = `New Customer Registered <span class="audit-type-badge badge-order">REGISTRATION</span>${sevPill}`;
      detailHtml = `Account created for: <strong>${entry.target || actorName}</strong>`;
    } else if (t === 'admin_created') {
      iconClass = 'icon-admin';
      iconChar = '👑';
      actionHtml = `New Administrator Account Created <span class="audit-type-badge badge-admin">ADMIN MGMT</span>${sevPill}`;
      detailHtml = `Target Admin Email: <strong>${entry.target || '—'}</strong> &nbsp;&#8212;&nbsp; ${entry.details || 'Provisioned with administrative privileges'}`;
    }

    // ── Order Events ──
    else if (t === 'order_placed') {
      iconClass = 'icon-order';
      iconChar = '📦';
      actionHtml = `Order Placed <span class="audit-type-badge badge-order">ORDER</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> &nbsp;&#8212;&nbsp; Customer: ${entry.customer || 'Guest'} &nbsp;&#8212;&nbsp; Amount: ₱${Number(entry.total || 0).toLocaleString()} &nbsp;(${entry.itemCount || 0} items)`;
    } else if (t === 'order_verified') {
      iconClass = 'icon-order';
      iconChar = '✓';
      actionHtml = `Order Verified & Confirmed <span class="audit-type-badge badge-order">ORDER</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> &nbsp;&#8212;&nbsp; Customer: ${entry.customer || '—'}`;
    } else if (t === 'order_rejected') {
      iconClass = 'icon-del';
      iconChar = '✕';
      actionHtml = `Order Rejected <span class="audit-type-badge badge-del">ORDER</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> &nbsp;&#8212;&nbsp; Reason: <em>${entry.reason || 'None provided'}</em>`;
    } else if (t === 'order_status_change') {
      iconClass = 'icon-order';
      iconChar = '⇄';
      const sColor = { processing: 'var(--orange)', shipped: 'var(--accent)', delivered: 'var(--green)', cancelled: 'var(--red)' }[entry.newStatus] || 'var(--text3)';
      actionHtml = `Order Status Updated <span class="audit-type-badge badge-order">ORDER</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> &nbsp;&#8212;&nbsp; New Status: <span style="color:${sColor};font-weight:700">${entry.newStatus || '?'}</span>`;
    } else if (t === 'order_deleted') {
      iconClass = 'icon-del';
      iconChar = '🗑️';
      actionHtml = `Order Deleted <span class="audit-type-badge badge-del">ORDER</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> permanently removed from records.`;
    } else if (t === 'cancel_approved') {
      iconClass = 'icon-del';
      iconChar = '✕';
      actionHtml = `Order Cancellation Approved <span class="audit-type-badge badge-del">ORDER</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> cancellation request accepted.`;
    } else if (t === 'cancel_rejected') {
      iconClass = 'icon-order';
      iconChar = '⇄';
      actionHtml = `Order Cancellation Rejected <span class="audit-type-badge badge-order">ORDER</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> cancellation request rejected; order resumed.`;
    } else if (t === 'shipment_dispatched') {
      iconClass = 'icon-order';
      iconChar = '🚚';
      actionHtml = `Shipment Dispatched <span class="audit-type-badge badge-order">FULFILLMENT</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> &nbsp;&#8212;&nbsp; Courier: <strong>${entry.courier || 'Standard'}</strong> &nbsp;&#8212;&nbsp; Tracking: <strong>${entry.trackingNumber || 'N/A'}</strong>`;
    } else if (t === 'payment_status_updated') {
      iconClass = 'icon-order';
      iconChar = '💳';
      actionHtml = `Payment Status Updated <span class="audit-type-badge badge-order">PAYMENT</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> &nbsp;&#8212;&nbsp; Payment status set to: <strong>${entry.newStatus || 'unknown'}</strong>`;
    }

    // ── Inventory & Product Events ──
    else if (t === 'status_change') {
      iconClass = 'icon-status';
      iconChar = '⇄';
      const oldColor = { normal: 'var(--green)', lowstock: 'var(--orange)', outofstock: 'var(--red)', sale: 'var(--yellow)' }[entry.oldStatus] || 'var(--text3)';
      const newColor = { normal: 'var(--green)', lowstock: 'var(--orange)', outofstock: 'var(--red)', sale: 'var(--yellow)' }[entry.newStatus] || 'var(--text3)';
      actionHtml = `Stock Status Changed <span class="audit-type-badge badge-status">INVENTORY</span>${sevPill}`;
      detailHtml = `Product: <strong>${entry.productName || entry.productId}</strong> &nbsp;&#8212;&nbsp; <span style="color:${oldColor}">${entry.oldStatus || 'normal'}</span> <span class="status-arrow">&#8594;</span> <span style="color:${newColor};font-weight:700">${entry.newStatus || '?'}</span>`;
    } else if (t === 'stock_in') {
      iconClass = 'icon-adjust';
      iconChar = '📥';
      actionHtml = `Stock Received (Stock In) <span class="audit-type-badge badge-adjust" style="background:rgba(16,185,129,0.15);color:#10b981;border-color:rgba(16,185,129,0.3)">STOCK IN</span>${sevPill}`;
      detailHtml = `Product: <strong>${entry.productName || entry.productId}</strong> &nbsp;&#8212;&nbsp; Qty: ${entry.oldQty} <span class="status-arrow">&#8594;</span> ${entry.newQty} (<strong style="color:var(--green)">+${entry.quantityAdded}</strong>)<br><span style="color:var(--text3);font-size:0.75rem;margin-top:2px;display:inline-block">${entry.receivedBy ? 'Received by: <strong>' + entry.receivedBy + '</strong>' : ''}${entry.notes ? ' &bull; ' + entry.notes : ''}</span>`;
    } else if (t === 'stock_adjustment') {
      iconClass = 'icon-adjust';
      iconChar = '⚙';
      const varSign = entry.variance > 0 ? '+' : '';
      const varColor = entry.variance > 0 ? 'var(--green)' : 'var(--red)';
      actionHtml = `Stock Level Adjusted <span class="audit-type-badge badge-adjust">INVENTORY</span>${sevPill}`;
      detailHtml = `Product: <strong>${entry.productName || entry.productId}</strong> &nbsp;&#8212;&nbsp; Qty: ${entry.oldQty} <span class="status-arrow">&#8594;</span> ${entry.newQty} (<span style="color:${varColor};font-weight:700">${varSign}${entry.variance}</span>)<br><span style="color:var(--text3);font-size:0.75rem;margin-top:2px;display:inline-block">Reason: ${entry.reason || 'Manual'} ${entry.notes ? ' — ' + entry.notes : ''}</span>`;
    } else if (t === 'product_added' || t === 'product_updated' || t === 'product_deleted') {
      iconClass = t === 'product_deleted' ? 'icon-del' : 'icon-product';
      iconChar = t === 'product_deleted' ? '✕' : '+';
      const verb = t === 'product_deleted' ? 'Deleted' : (t === 'product_updated' ? 'Updated' : 'Added');
      actionHtml = `Product ${verb} <span class="audit-type-badge badge-product">CATALOG</span>${sevPill}`;
      detailHtml = `Product: <strong>${entry.productName || entry.productId}</strong>` + (entry.pricePHP ? ` &nbsp;&#8212;&nbsp; Price: ₱${Number(entry.pricePHP).toLocaleString()}` : '') + (entry.category ? ` &nbsp;&#8212;&nbsp; Cat: ${entry.category}` : '');
    }

    // ── Generic Fallback ──
    else {
      actionHtml = `${entry.type || 'System Activity'} <span class="audit-type-badge badge-system">SYSTEM</span>${sevPill}`;
      detailHtml = entry.details || entry.notes || JSON.stringify(entry).slice(0, 100);
    }

    return `<div class="audit-entry">
      <div class="audit-icon ${iconClass}">${iconChar}</div>
      <div class="audit-meta">
        <div class="audit-action">${actionHtml}</div>
        <div class="audit-detail">${detailHtml}</div>
        ${actorTag}
      </div>
      <div class="audit-ts">${timeStr}</div>
    </div>`;
  }).join('');
}

// Export Audit Logs to CSV
function exportAuditLogsCSV() {
  const log = window._lastFilteredAudit || (readLS(AUDIT_KEY) || []);
  if (!log.length) {
    showToast('No audit entries available to export.', 'info');
    return;
  }

  const headers = ['ID', 'Timestamp', 'Severity', 'Category', 'Actor', 'Role', 'Email', 'Target', 'Details'];
  const rows = log.map(e => [
    e.id || '',
    e.ts || '',
    e.severity || 'info',
    e.type || 'system_event',
    e.actor || 'System',
    e.actorRole || 'system',
    e.actorEmail || '',
    (e.target || e.productName || e.productId || e.orderId || '').replace(/"/g, '""'),
    (e.details || e.notes || e.reason || '').replace(/"/g, '""')
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(r => r.map(col => `"${String(col).replace(/"/g, '""')}"`).join(','))
  ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dStr = new Date().toISOString().split('T')[0];
  a.href = url;
  a.download = `Digispex_Audit_Logs_${dStr}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Audit Log exported successfully as CSV!', 'success');
}

// Clear Audit Log
function clearAuditLog() {
  if (!confirm('Are you sure you want to clear the audit log buffer? This action cannot be undone.')) return;
  writeLS(AUDIT_KEY, []);
  renderAudit();
  if (typeof renderOwnerAudit === 'function') renderOwnerAudit();
  showToast('Audit log buffer cleared', 'info');
}

window.renderAudit = renderAudit;
window.exportAuditLogsCSV = exportAuditLogsCSV;
window.clearAuditLog = clearAuditLog;

function restoreHiddenProducts() {
  if (!confirm('Restore all hidden built-in products? They will reappear in the store.')) return;
  writeLS('ds_hidden_products', []);
  renderTable();
  renderStats();
  showToast('All hidden products restored');
}

function clearAuditLog() {
  if (!confirm('Clear the entire audit log? This cannot be undone.')) return;
  writeLS(AUDIT_KEY, []);
  renderAudit();
  showToast('Audit log cleared');
}

function showToast(msg) {
  /* Toasts disabled */
  console.log('[Toast Silenced]:', msg);
}

// Package Manager
const PKG_STORE_KEY = 'ds_custom_packages';
const SLOT_KEYS = ['CPU', 'GPU', 'Motherboard', 'RAM', 'Storage', 'PSU', 'Cooling', 'Case'];
const SLOT_LABELS = {
  CPU: 'Processor', GPU: 'Graphics Card', Motherboard: 'Motherboard',
  RAM: 'Memory', Storage: 'Storage', PSU: 'Power Supply',
  Cooling: 'CPU Cooler', Case: 'Case'
};

function adminGetPackages() {
  try {
    const saved = JSON.parse(localStorage.getItem(PKG_STORE_KEY) || 'null');
    if (saved && Array.isArray(saved)) return saved;
  } catch (e) { }
  return typeof PACKAGES !== 'undefined' ? JSON.parse(JSON.stringify(PACKAGES)) : [];
}

function adminSavePackages(pkgs) {
  writeLS(PKG_STORE_KEY, pkgs);
  try { localStorage.setItem('ds_packages_updated', Date.now()); } catch (e) { }
}

async function adminResetPackages() {
  if (!confirm('Reset all packages to defaults? This will PERMANENTLY remove all custom packages from the cloud.')) return;

  const pkgs = adminGetPackages();

  // Clear locally
  localStorage.removeItem(PKG_STORE_KEY);

  // Sync deletions to Supabase
  if (typeof SB !== 'undefined' && SB.deletePackage) {
    try {
      showToast('Clearing cloud data...');
      // Delete one by one since we don't have a bulk delete for packages
      for (const p of pkgs) {
        if (p.id) await SB.deletePackage(p.id);
      }
    } catch (e) {
      console.warn('[Admin] Cloud reset partial failure:', e);
    }
  }

  adminRenderPackages();
  showToast('Packages reset to defaults');
}

function adminRenderPackages() {
  const el = document.getElementById('pkgAdminGrid');
  if (!el) return;
  const pkgs = adminGetPackages();

  if (!pkgs.length) {
    el.innerHTML = '<div style="color:var(--text3);padding:2rem;text-align:center">No packages yet. Click + New Package to create one.</div>';
    return;
  }

  el.innerHTML = pkgs.map((pkg, idx) => {
    const slots = pkg.slots || {};
    const compRows = SLOT_KEYS.map(k => {
      if (!slots[k]) return '';
      const p = (typeof getProduct === 'function') ? getProduct(slots[k]) : null;
      let name = p ? p.name : slots[k];
      if (k === 'RAM' && p) {
        const vIdx = slots.RAM_variantIdx ?? slots.slotVariants?.RAM ?? null;
        if (vIdx !== null && typeof getComponentVariants === 'function') {
          const vars = getComponentVariants(p);
          if (vars && vars[vIdx]) {
            const vName = (vars[vIdx].name || vars[vIdx].label || '').toString().trim();
            if (vName) name += ` <span style="color:var(--accent);font-weight:600">(${vName})</span>`;
          }
        }
      }
      return `<div style="display:flex;justify-content:space-between;gap:.5rem;font-size:.72rem;padding:.18rem 0;border-bottom:1px solid var(--border)">
        <span style="color:var(--text3);min-width:80px;flex-shrink:0">${SLOT_LABELS[k] || k}</span>
        <span style="color:var(--text);text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${name}</span>
      </div>`;
    }).join('');

    const phpTotal = SLOT_KEYS.reduce((sum, k) => {
      if (!slots[k]) return sum;
      const p = (typeof getProduct === 'function') ? getProduct(slots[k]) : null;
      if (!p) return sum;
      let eff = (typeof getEffectivePrice === 'function') ? getEffectivePrice(p.id) : (p.price * 57);
      if (k === 'RAM') {
        const vIdx = slots.RAM_variantIdx ?? slots.slotVariants?.RAM ?? null;
        if (vIdx !== null && typeof getComponentVariants === 'function') {
          const vars = getComponentVariants(p);
          if (vars && vars[vIdx] && vars[vIdx].price_php) {
            eff = vars[vIdx].price_php;
          }
        }
      }
      return sum + eff;
    }, 0);

    return `
    <div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:1.1rem;margin-bottom:1rem;border-left:3px solid ${pkg.color || 'var(--accent)'}">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:.6rem;gap:.5rem;flex-wrap:wrap">
        <div style="display:flex;align-items:center;gap:.5rem;flex-wrap:wrap">
          <span style="font-family:'Bebas Neue',sans-serif;font-size:1.15rem;letter-spacing:1px;color:var(--text)">${pkg.name}</span>
          <span style="font-size:.68rem;padding:2px 7px;border-radius:4px;background:var(--s2);color:var(--accent);font-family:'JetBrains Mono',monospace">${pkg.category}</span>
          ${pkg.featured ? '<span style="font-size:.65rem;padding:2px 7px;border-radius:4px;background:rgba(245,158,11,0.15);color:var(--yellow)">FEATURED</span>' : ''}
        </div>
        <div style="display:flex;gap:.4rem">
          <button class="btn-action btn-normal" onclick="adminOpenEditPkg(${idx})" style="font-size:.72rem;padding:.25rem .65rem">Edit</button>
          <button class="btn-action btn-del"    onclick="adminDeletePkg(${idx})"   style="font-size:.72rem;padding:.25rem .65rem">Delete</button>
        </div>
      </div>
      <div style="font-size:.76rem;color:var(--text3);margin-bottom:.6rem;font-style:italic">${pkg.tagline || ''}</div>
      <div>${compRows}</div>
      <div style="font-size:.82rem;font-family:'JetBrains Mono',monospace;color:var(--accent);margin-top:.6rem">&#8369;${Math.round(phpTotal).toLocaleString()}</div>
    </div>`;
  }).join('');
}

let _editPkgIdx = null;

function adminOpenNewPkg() {
  _editPkgIdx = null;
  document.getElementById('pkgEditModalTitle').textContent = 'New Package';
  document.getElementById('peditName').value = '';
  document.getElementById('peditTagline').value = '';
  document.getElementById('peditCat').value = 'Gaming';
  document.getElementById('peditFeatured').checked = false;
  _renderPeditSlots({});
  document.getElementById('pkgEditModal').classList.add('open');
}

function adminOpenEditPkg(idx) {
  const pkgs = adminGetPackages();
  const pkg = pkgs[idx];
  if (!pkg) return;
  _editPkgIdx = idx;
  document.getElementById('pkgEditModalTitle').textContent = 'Edit Package';
  document.getElementById('peditName').value = pkg.name;
  document.getElementById('peditTagline').value = pkg.tagline || '';
  document.getElementById('peditCat').value = pkg.category || 'Gaming';
  document.getElementById('peditFeatured').checked = !!pkg.featured;
  _renderPeditSlots(pkg.slots || {});
  document.getElementById('pkgEditModal').classList.add('open');
}

function closePkgEditModal() {
  document.getElementById('pkgEditModal').classList.remove('open');
}

function _renderPeditSlots(currentSlots) {
  const el = document.getElementById('peditSlots');
  if (!el) return;
  function opts(cat, selectedId) {
    const prods = (typeof getProductsByCategory === 'function') ? getProductsByCategory(cat) : [];
    return prods.map(p =>
      `<option value="${p.id}" ${p.id === selectedId ? 'selected' : ''}>${p.name}</option>`
    ).join('');
  }
  el.innerHTML = SLOT_KEYS.map(k => {
    const isRam = (k === 'RAM');
    return `
    <div style="display:grid;grid-template-columns:110px 1fr 54px;gap:.5rem;align-items:center;padding:3px 0">
      <label style="font-size:.75rem;color:var(--text3);font-family:'JetBrains Mono',monospace">${SLOT_LABELS[k] || k}</label>
      <div style="display:flex;flex-direction:column;gap:.35rem;width:100%">
        <select class="form-select" id="pedit_slot_${k}" style="font-size:.75rem;padding:.3rem .5rem" onchange="_onPeditSlotChange('${k}')">
          <option value="">— None —</option>
          ${opts(k, currentSlots[k] || '')}
        </select>
        ${isRam ? `
        <div id="pedit_variant_wrap_RAM" style="display:none;align-items:center;gap:.4rem;background:var(--s2);padding:4px 8px;border-radius:6px;border:1px solid var(--border)">
          <span style="font-size:.7rem;color:var(--accent);font-weight:600;white-space:nowrap">RAM Variant:</span>
          <select class="form-select" id="pedit_variant_RAM" style="font-size:.72rem;padding:.2rem .4rem;flex:1" onchange="_updatePeditUI()">
          </select>
        </div>` : ''}
      </div>
      <div id="pedit_img_${k}" style="width:54px;height:54px;border-radius:6px;background:var(--s2);background-size:cover;background-position:center;border:1px solid var(--border)"></div>
    </div>`;
  }).join('');

  if (!document.getElementById('peditCompat')) {
    const compatDiv = document.createElement('div');
    compatDiv.id = 'peditCompat';
    compatDiv.style.marginTop = '1rem';
    compatDiv.style.padding = '0.8rem';
    compatDiv.style.background = 'var(--s2)';
    compatDiv.style.borderRadius = '8px';
    compatDiv.style.fontSize = '0.75rem';
    compatDiv.style.color = 'var(--text2)';
    el.parentNode.appendChild(compatDiv);
  }

  const initialRamVarIdx = currentSlots.RAM_variantIdx ?? currentSlots.slotVariants?.RAM ?? null;
  _updatePeditRamVariants(initialRamVarIdx);

  setTimeout(_updatePeditUI, 50);
}

function _onPeditSlotChange(slotKey) {
  if (slotKey === 'RAM') {
    _updatePeditRamVariants();
  }
  _updatePeditUI();
}

function _updatePeditRamVariants(savedVariantIdx = null) {
  const ramId = document.getElementById('pedit_slot_RAM')?.value;
  const wrap = document.getElementById('pedit_variant_wrap_RAM');
  const sel = document.getElementById('pedit_variant_RAM');
  if (!wrap || !sel) return;

  if (!ramId) {
    wrap.style.display = 'none';
    sel.innerHTML = '';
    return;
  }

  const p = (typeof getProduct === 'function') ? getProduct(ramId) : null;
  const vars = (p && typeof getComponentVariants === 'function') ? getComponentVariants(p) : (p?.variants || []);

  if (Array.isArray(vars) && vars.length > 0) {
    const selectedIdx = savedVariantIdx !== null ? Number(savedVariantIdx) : (Number(sel.value) || 0);
    sel.innerHTML = vars.map((v, i) => {
      const vName = v.name || v.label || `Option ${i + 1}`;
      const price = v.price_php ? ` — ₱${Number(v.price_php).toLocaleString()}` : '';
      return `<option value="${i}" ${i === selectedIdx ? 'selected' : ''}>${vName}${price}</option>`;
    }).join('');
    wrap.style.display = 'flex';
  } else {
    wrap.style.display = 'none';
    sel.innerHTML = '';
  }
}

function _updatePeditUI() {
  const slots = {};

  let adminImgs = {};
  try { adminImgs = typeof getAdminImages === 'function' ? getAdminImages() : JSON.parse(localStorage.getItem('ds_custom_images') || '{}'); } catch (e) { }

  SLOT_KEYS.forEach(k => {
    const val = document.getElementById('pedit_slot_' + k)?.value;
    if (val) slots[k] = val;

    const imgEl = document.getElementById('pedit_img_' + k);
    if (imgEl) {
      if (val && typeof getProduct === 'function') {
        const p = getProduct(val);
        if (p) {
          const src = adminImgs[val] || p.image || p.imageUrl || p.image_url || (typeof makePlaceholder === 'function' ? makePlaceholder(p.cat || k) : '');
          if (src) {
            imgEl.style.backgroundImage = `url('${src}')`;
          } else {
            imgEl.style.backgroundImage = 'none';
          }
        } else {
          imgEl.style.backgroundImage = 'none';
        }
      } else {
        imgEl.style.backgroundImage = 'none';
      }
    }
  });

  const compatEl = document.getElementById('peditCompat');
  if (!compatEl) return;

  const cpu = slots.CPU ? getProduct(slots.CPU) : null;
  const mb = slots.Motherboard ? getProduct(slots.Motherboard) : null;
  const ram = slots.RAM ? getProduct(slots.RAM) : null;
  const gpu = slots.GPU ? getProduct(slots.GPU) : null;
  const psu = slots.PSU ? getProduct(slots.PSU) : null;

  let issues = [];

  const getSock = (s) => (s || '').toUpperCase().replace(/SOCKET\s+/i, '').replace(/\s+/g, '');
  if (cpu && mb) {
    let cS = getSock(cpu.socket);
    let mS = getSock(mb.socket);
    if (cS === 'A4') cS = 'AM4';
    if (cS === 'A5') cS = 'AM5';
    if (mS === 'A4') mS = 'AM4';
    if (mS === 'A5') mS = 'AM5';

    if (cS && mS && cS !== mS && !cS.includes(mS) && !mS.includes(cS)) {
      issues.push(`Socket Mismatch: CPU is ${cpu.socket || 'Unknown'}, MB is ${mb.socket || 'Unknown'}`);
    }
  }

  let platMem = null;
  if (cpu && cpu.memType) platMem = cpu.memType;
  else if (cpu && (cpu.socket || '').toUpperCase().includes('AM5')) platMem = 'DDR5';
  else if (cpu && (cpu.socket || '').toUpperCase().includes('AM4')) platMem = 'DDR4';
  if (mb && mb.memType) platMem = mb.memType;

  if (platMem && ram) {
    let rM = (ram.memType || '').toUpperCase().trim();
    let pM = platMem.toUpperCase().trim();
    if ((pM.includes('DDR4') && rM.includes('DDR5')) || (pM.includes('DDR5') && rM.includes('DDR4'))) {
      issues.push(`Memory Mismatch: Platform needs ${platMem}, RAM is ${ram.memType || 'Unknown'}`);
    }
  }

  if (gpu && psu) {
    let capMatch = (psu.capacity || psu.wattage || psu.name || '').toString().match(/(\d+)W/i);
    let cap = capMatch ? parseInt(capMatch[1], 10) : 0;
    let est = (gpu.power || 200) + (cpu ? (cpu.tdp || 100) : 100) + 50;
    if (cap > 0 && cap < est) {
      issues.push(`Low Power: PSU ${cap}W is below estimated ${est}W`);
    }
  }

  if (issues.length > 0) {
    compatEl.innerHTML = issues.join('<br>');
    compatEl.style.color = 'var(--red)';
    compatEl.style.border = '1px solid rgba(239, 68, 68, 0.3)';
    compatEl.style.background = 'rgba(239, 68, 68, 0.05)';
  } else if (Object.keys(slots).filter(k => !k.startsWith('_')).length >= 2) {
    compatEl.innerHTML = 'Selected components appear compatible';
    compatEl.style.color = 'var(--green)';
    compatEl.style.border = '1px solid rgba(34, 197, 94, 0.3)';
    compatEl.style.background = 'rgba(34, 197, 94, 0.05)';
  } else {
    compatEl.innerHTML = 'Add more components to check compatibility';
    compatEl.style.color = 'var(--text2)';
    compatEl.style.border = '1px solid var(--border)';
    compatEl.style.background = 'var(--s2)';
  }

  let totalPhp = 0;
  SLOT_KEYS.forEach(k => {
    const val = slots[k];
    if (val && typeof getProduct === 'function') {
      const p = getProduct(val);
      if (p) {
        let eff = (typeof getEffectivePrice === 'function') ? getEffectivePrice(p.id) : (p.price * 57);
        if (k === 'RAM') {
          const vSel = document.getElementById('pedit_variant_RAM');
          const vIdx = (vSel && vSel.value !== '' && !isNaN(Number(vSel.value))) ? Number(vSel.value) : null;
          if (vIdx !== null && typeof getComponentVariants === 'function') {
            const vars = getComponentVariants(p);
            if (vars && vars[vIdx] && vars[vIdx].price_php) {
              eff = vars[vIdx].price_php;
            }
          }
        }
        totalPhp += eff;
      }
    }
  });

  const totalEl = document.getElementById('peditTotalPrice');
  if (totalEl) {
    totalEl.innerHTML = totalPhp > 0
      ? `Estimated Total: <span style="color:var(--text);font-weight:800">₱${Math.round(totalPhp).toLocaleString()}</span>`
      : '';
  }
}

function savePkgEdit() {
  const name = document.getElementById('peditName').value.trim();
  const tagline = document.getElementById('peditTagline').value.trim();
  const cat = document.getElementById('peditCat').value;
  const featured = document.getElementById('peditFeatured').checked;
  if (!name) { showToast('Enter a package name'); return; }
  if (!tagline) { showToast('Enter a tagline'); return; }
  const slots = {};
  SLOT_KEYS.forEach(k => {
    const val = document.getElementById('pedit_slot_' + k)?.value;
    if (val) slots[k] = val;
  });

  if (slots.RAM) {
    const varSel = document.getElementById('pedit_variant_RAM');
    if (varSel && varSel.value !== '' && !isNaN(Number(varSel.value))) {
      const vIdx = parseInt(varSel.value, 10);
      slots.RAM_variantIdx = vIdx;
      slots.slotVariants = { RAM: vIdx };
    }
  }
  const colors = ['#3b82f6', '#ef4444', '#f59e0b', '#a855f7', '#22c55e', '#06b6d4', '#8b5cf6', '#ec4899'];
  slots._ui_color = document.getElementById('pkgEditModal').style.getPropertyValue('--pc-color') || colors[0];
  if (!Object.keys(slots).filter(k => !k.startsWith('_')).length) { showToast('Select at least one component'); return; }

  const pkgs = adminGetPackages();
  if (_editPkgIdx === null) {
    const id = 'pkg_admin_' + Date.now();
    const color = colors[pkgs.length % colors.length];
    pkgs.push({ id, name, category: cat, icon: '', tagline, color, featured, slots });
    if (typeof SB !== 'undefined') SB.pushPackage(pkgs[pkgs.length - 1]);
    pushAudit({ type: 'product_added', action: 'added', productId: id, productName: name, category: 'Package' });
    showToast(name + ' created!');
  } else {
    const existing = pkgs[_editPkgIdx];
    pkgs[_editPkgIdx] = { ...existing, name, category: cat, tagline, featured, slots };
    if (typeof SB !== 'undefined') SB.pushPackage(pkgs[_editPkgIdx]);
    pushAudit({ type: 'product_added', action: 'added', productId: existing.id, productName: name, category: 'Package (edited)' });
    showToast(name + ' saved!');
  }
  adminSavePackages(pkgs);

  closePkgEditModal();
  adminRenderPackages();
}

let currentPackageToDeleteIndex = -1;

function adminDeletePkg(idx) {
  const pkgs = adminGetPackages();
  const pkg = pkgs[idx];
  if (!pkg) return;

  currentPackageToDeleteIndex = idx;

  const titleEl = document.getElementById('deleteConfirmTitle');
  const msgEl = document.getElementById('deleteConfirmMessage');
  const modal = document.getElementById('deleteConfirmModal');
  const confirmBtn = document.getElementById('deleteConfirmBtn');

  if (titleEl && msgEl && modal && confirmBtn) {
    titleEl.innerText = 'Delete Package';
    msgEl.innerText = 'Are you sure you want to delete "' + pkg.name + '"? This cannot be undone.';

    modal.classList.add('open');

    confirmBtn.onclick = function () {
      modal.classList.remove('open');
      _executeAdminDeletePkg(currentPackageToDeleteIndex);
    };
  } else {
    // Fallback if modal isn't in DOM
    if (!confirm('Delete "' + pkg.name + '"? This cannot be undone.')) return;
    _executeAdminDeletePkg(idx);
  }
}

function _executeAdminDeletePkg(idx) {
  const pkgs = adminGetPackages();
  const pkg = pkgs[idx];
  if (!pkg) return;

  pkgs.splice(idx, 1);
  adminSavePackages(pkgs);
  pushAudit({ type: 'product_added', action: 'deleted', productId: pkg.id, productName: pkg.name, category: 'Package' });
  /* Sync to Supabase */
  if (typeof SB !== 'undefined') SB.deletePackage(pkg.id);
  adminSavePackages(pkgs);

  adminRenderPackages();
  showToast('Package deleted');
}

// Initialize page
(async function () {
  if (typeof SB !== 'undefined') {
    await SB.pull();
  }
  renderTable();
  setupAddProduct();
  if (typeof renderOrders === 'function') renderOrders();
  if (typeof renderAudit === 'function') renderAudit();
  if (typeof adminRenderPackages === 'function') adminRenderPackages();

  // Start realtime AFTER SB is fully ready
  if (typeof NOTIFY !== 'undefined' && NOTIFY.initRealtimeSync) {
    await NOTIFY.initRealtimeSync(
      () => { if (typeof renderTable === 'function') renderTable(); },
      (order) => {
        console.log('[ADMIN] Order update received:', order.id, order.status);
        if (!window._adminOrdersLocked && typeof SB !== 'undefined' && SB.pullAllOrders) {
          SB.pullAllOrders().then((orders) => {
            if (orders && orders.length) window._adminOrders = orders;
            if (typeof renderOrders === 'function') renderOrders();
            if (typeof renderAudit === 'function') renderAudit();
          });
        }
      },
      (msg) => {
        if (typeof handleIncomingRealtimeMessage === 'function') {
          handleIncomingRealtimeMessage(msg);
        }
      }
    );
  }
})();

// Real-time synchronization for multi-tab testing
window.addEventListener('storage', (e) => {
  if (!e.key) return;
  // If orders or inventory changes in another tab, refresh our views
  if (e.key.includes('orders') || e.key.includes('ds_inv') || e.key.includes('ds_stock')) {
    console.log('[Admin] Storage sync triggered by:', e.key);
    if (typeof renderOrders === 'function') renderOrders();
    if (typeof renderTable === 'function') renderTable();
    if (typeof renderStats === 'function') renderStats();
    if (typeof renderAudit === 'function') renderAudit();
  } else if (e.key.endsWith('_cart') || e.key.endsWith('_build')) {
    if (typeof fetchSessionInterestData === 'function') {
      fetchSessionInterestData().then(() => {
        if (typeof renderTable === 'function') renderTable();
      });
    }
  }
});

window.addEventListener('ds_cart_updated', () => {
  if (typeof fetchSessionInterestData === 'function') {
    fetchSessionInterestData().then(() => {
      if (typeof renderTable === 'function') renderTable();
    });
  }
});

async function refreshAdminOrders() {
  const btn = document.getElementById('btnRefreshOrders');
  if (btn) {
    btn.disabled = true;
    btn.classList.add('spinning');
  }

  try {
    if (typeof SB !== 'undefined' && SB.pull) {
      console.log('[ADMIN] Manual refresh: Fetching latest data from Supabase...');
      // SB.pull() handles pulling all orders for admins and updates localStorage
      await SB.pull();

      if (typeof renderOrders === 'function') renderOrders();
      if (typeof renderAudit === 'function') renderAudit();

      if (typeof showToast === 'function') showToast('Data refreshed from cloud');
      console.log('[ADMIN] Refresh complete.');
    }
  } catch (e) {
    console.error('[Admin] Manual refresh failed:', e);
    if (typeof showToast === 'function') showToast('Refresh failed', 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.classList.remove('spinning');
    }
  }
}
window.refreshAdminOrders = refreshAdminOrders;
window.cancelEditProduct = cancelEditProduct;


/** Benchmark Score Calculator **/

let currentBenchScore = 0;

function openBenchCalculator() {
  const cat = document.getElementById('apCat').value;
  if (!['CPU', 'GPU', 'RAM', 'Storage'].includes(cat)) {
    showToast('Select a hardware category first', 'error');
    return;
  }

  document.getElementById('benchCalcTitle').textContent = cat + ' Performance Calculator';
  document.getElementById('benchCalcModal').classList.add('open');
  document.getElementById('benchCalcResultArea').style.display = 'none';

  _renderBenchCalcFields(cat);
}

function closeBenchCalculator() {
  document.getElementById('benchCalcModal').classList.remove('open');
}

function _renderBenchCalcFields(cat) {
  const container = document.getElementById('benchCalcFields');
  let html = '';

  if (cat === 'CPU') {
    html = `
      <div class="bench-calc-field-row">
        <div class="form-group">
          <label class="form-label">Cores</label>
          <input class="form-input" type="number" id="bcCpuCores" value="6" oninput="updateBenchHeuristic()">
        </div>
        <div class="form-group">
          <label class="form-label">Threads</label>
          <input class="form-input" type="number" id="bcCpuThreads" value="12" oninput="updateBenchHeuristic()">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Max Boost Clock (GHz)</label>
        <input class="form-input" type="number" id="bcCpuClock" value="4.4" step="0.1" oninput="updateBenchHeuristic()">
      </div>
    `;
  } else if (cat === 'GPU') {
    html = `
      <div class="form-group">
        <label class="form-label">Series / Generation</label>
        <select class="form-select" id="bcGpuGen" onchange="updateBenchHeuristic()">
          <option value="1.3">RTX 40-Series / RX 7000 (Latest)</option>
          <option value="1.0" selected>RTX 30-Series / RX 6000 (Mid)</option>
          <option value="0.75">RTX 20-Series / RX 5000 (Older)</option>
          <option value="0.5">GTX 16 / Entry Level</option>
        </select>
      </div>
      <div class="bench-calc-field-row">
        <div class="form-group">
          <label class="form-label">VRAM (GB)</label>
          <input class="form-input" type="number" id="bcGpuVram" value="8" oninput="updateBenchHeuristic()">
        </div>
        <div class="form-group">
          <label class="form-label">Boost Clock (MHz)</label>
          <input class="form-input" type="number" id="bcGpuClock" value="1800" oninput="updateBenchHeuristic()">
        </div>
      </div>
    `;
  } else if (cat === 'RAM') {
    html = `
      <div class="form-group">
        <label class="form-label">Speed (MHz)</label>
        <input class="form-input" type="number" id="bcRamSpeed" value="3200" oninput="updateBenchHeuristic()">
      </div>
      <div class="form-group">
        <label class="form-label">CAS Latency (CL)</label>
        <input class="form-input" type="number" id="bcRamCL" value="16" oninput="updateBenchHeuristic()">
      </div>
    `;
  } else if (cat === 'Storage') {
    html = `
      <div class="form-group">
        <label class="form-label">Drive Type</label>
        <select class="form-select" id="bcStorType" onchange="updateBenchHeuristic()">
          <option value="95">NVMe Gen 5 (Flagship)</option>
          <option value="85" selected>NVMe Gen 4 (High-end)</option>
          <option value="70">NVMe Gen 3 (Mid-range)</option>
          <option value="45">SATA SSD (Budget)</option>
          <option value="15">HDD (Legacy)</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Max Read Speed (MB/s)</label>
        <input class="form-input" type="number" id="bcStorSpeed" value="5000" oninput="updateBenchHeuristic()">
      </div>
    `;
  }

  container.innerHTML = html;
  updateBenchHeuristic();
}

function updateBenchHeuristic() {
  const cat = document.getElementById('apCat').value;
  let score = 0;

  if (cat === 'CPU') {
    const cores = parseInt(document.getElementById('bcCpuCores').value) || 0;
    const threads = parseInt(document.getElementById('bcCpuThreads').value) || 0;
    const clock = parseFloat(document.getElementById('bcCpuClock').value) || 0;

    // Weighted heuristic
    score = (cores * 3) + (threads * 1) + (clock * 10);
    // Architecture bonus/cap
    if (cores >= 12) score += 10;
    if (clock >= 5.2) score += 5;
  }
  else if (cat === 'GPU') {
    const gen = parseFloat(document.getElementById('bcGpuGen').value) || 1;
    const vram = parseInt(document.getElementById('bcGpuVram').value) || 0;
    const clock = parseInt(document.getElementById('bcGpuClock').value) || 0;

    score = ((vram * 4) + (clock * 0.02)) * gen;
  }
  else if (cat === 'RAM') {
    const speed = parseInt(document.getElementById('bcRamSpeed').value) || 0;
    const cl = parseInt(document.getElementById('bcRamCL').value) || 16;

    const speedScore = (speed / 100) * 1.5;
    const latencyAdj = (20 - cl) * 1.5;
    score = speedScore + latencyAdj + 20;
  }
  else if (cat === 'Storage') {
    const typeBase = parseInt(document.getElementById('bcStorType').value) || 0;
    const speed = parseInt(document.getElementById('bcStorSpeed').value) || 0;

    const speedBonus = Math.min(10, speed / 1000);
    score = typeBase + speedBonus;
  }

  score = Math.round(Math.max(1, Math.min(100, score)));
  currentBenchScore = score;

  // Update UI Result
  document.getElementById('benchCalcResultArea').style.display = 'block';
  document.getElementById('bcScoreVal').textContent = score;

  const { label, target } = _getPerfTier(score, cat);
  document.getElementById('bcTierLabel').textContent = label;
  document.getElementById('bcTargetLabel').textContent = target;

  // Color coordination
  let color = '#2563eb';
  if (score >= 95) color = '#ef4444';
  else if (score >= 80) color = '#f97316';
  else if (score >= 55) color = '#2563eb';
  else if (score >= 30) color = '#22c55e';
  else color = '#64748b';

  document.getElementById('bcScoreVal').style.color = color;
  document.getElementById('bcTierLabel').style.color = color;
}

function _getPerfTier(score, cat) {
  let label = 'Entry-level';
  let target = 'Standard productivity';

  if (score >= 95) {
    label = 'Flagship / Enthusiast';
    target = 'Extreme 4K / Professional Work';
  } else if (score >= 80) {
    label = 'High-End Performance';
    target = 'Solid 1440p / AAA Gaming';
  } else if (score >= 55) {
    label = 'Mid-Range Balanced';
    target = '1080p Ultra / Workstation';
  } else if (score >= 30) {
    label = 'Budget / Mainstream';
    target = '1080p Standard Gaming';
  } else {
    label = 'Entry-Level / Essential';
    target = 'Office & Home use';
  }

  return { label, target };
}

function applyBenchScore() {
  const input = document.getElementById('apBenchScore');
  if (input) {
    input.value = currentBenchScore;
    updateBenchPreview(currentBenchScore);
    showToast('Score applied: ' + currentBenchScore, 'success');
    closeBenchCalculator();
  }
}

// ═══ Capacity & Laptop Variant System ═══

if (!window._apVariants) window._apVariants = [];

function _fmtCap(val) {
  if (val && typeof val === 'object') {
    if (val.label) return val.label;
    if (val.ram && val.storage) {
      return `${_fmtCap(val.ram)} RAM / ${_fmtCap(val.storage)} SSD`;
    }
    return _fmtCap(val.capacity);
  }
  const gb = parseInt(val);
  if (isNaN(gb)) return val || 'Option';
  if (gb >= 1000) return (gb / 1000) + ' TB';
  return gb + ' GB';
}

function addCapacityVariant() {
  const capEl = document.getElementById('apVariantCapacity');
  const priceEl = document.getElementById('apVariantPrice');
  const cap = parseInt(capEl?.value);
  const price = parseInt(priceEl?.value);

  if (!cap || cap <= 0) { showToast('Select a capacity'); return; }
  if (!price || price <= 0) { showToast('Enter a valid price'); return; }
  // Check for duplicate
  if (window._apVariants.some(v => v.capacity === cap)) {
    showToast('This capacity is already added'); return;
  }
  // All variants start with 0 stock - Restock must happen via Inventory Stock In
  window._apVariants.push({ capacity: cap, price_php: price, stock: 0 });
  window._apVariants.sort((a, b) => a.capacity - b.capacity);
  _renderVariantsList();
  capEl.value = '';
  priceEl.value = '';
  showToast(_fmtCap(cap) + ' variant added (Stock: 0 — Restock via Inventory → + Stock In Delivery)', 'info');
}

function addLaptopVariant() {
  const ramEl = document.getElementById('apLaptopVariantRam');
  const storageEl = document.getElementById('apLaptopVariantStorage');
  const priceEl = document.getElementById('apLaptopVariantPrice');

  const ram = parseInt(ramEl?.value);
  const storage = parseInt(storageEl?.value);
  const price = parseInt(priceEl?.value);

  if (!ram || ram <= 0) { showToast('Select RAM capacity'); return; }
  if (!storage || storage <= 0) { showToast('Select Storage capacity'); return; }
  if (!price || price <= 0) { showToast('Enter a valid price'); return; }

  const ramLabel = _fmtCap(ram);
  const storageLabel = _fmtCap(storage);
  const label = `${ramLabel} RAM / ${storageLabel} SSD`;

  if (window._apVariants.some(v => (v.ram === ram && v.storage === storage) || v.label === label)) {
    showToast('This RAM and Storage configuration is already added');
    return;
  }

  window._apVariants.push({
    ram: ram,
    storage: storage,
    capacity: ram,
    label: label,
    price_php: price,
    stock: 0
  });

  window._apVariants.sort((a, b) => {
    if (a.ram && b.ram && a.ram !== b.ram) return a.ram - b.ram;
    if (a.storage && b.storage && a.storage !== b.storage) return a.storage - b.storage;
    return (a.capacity || 0) - (b.capacity || 0);
  });

  _renderVariantsList();
  if (priceEl) priceEl.value = '';
  showToast(label + ' added (Stock: 0 — Restock via Inventory → + Stock In Delivery)', 'info');
}
window.addLaptopVariant = addLaptopVariant;

function updateVariantStock(idx, newStock) {
  // Variant stock cannot be directly modified here
}

function removeCapacityVariant(idx) {
  window._apVariants.splice(idx, 1);
  _renderVariantsList();
}

function _renderVariantsList() {
  const el = document.getElementById('apVariantsList');
  if (!el) return;
  if (!window._apVariants || !window._apVariants.length) {
    el.innerHTML = '<div style="color:var(--text3);font-size:0.78rem;padding:6px 0">No variants added yet.</div>';
    return;
  }
  el.innerHTML = window._apVariants.map((v, i) => {
    const vStock = v.stock !== undefined ? v.stock : 0;
    const title = v.label || (v.ram && v.storage ? `${_fmtCap(v.ram)} RAM / ${_fmtCap(v.storage)} SSD` : _fmtCap(v.capacity));
    return `
    <div style="display:flex;align-items:center;gap:10px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:8px 12px">
      <div style="display:flex;flex-direction:column;flex:1">
        <span style="font-weight:700;font-size:0.88rem;color:var(--text)">${title}</span>
        ${v.ram && v.storage ? `<span style="font-size:0.72rem;color:var(--text3)">RAM: ${_fmtCap(v.ram)} &bull; Storage: ${_fmtCap(v.storage)} SSD</span>` : ''}
      </div>
      <span style="color:var(--text2);font-size:0.84rem;font-weight:700">&#8369;${Number(v.price_php).toLocaleString()}</span>
      <div style="display:flex;align-items:center;gap:6px">
        <span style="font-size:0.75rem;color:var(--text3)">Stock:</span>
        <span style="font-family:'JetBrains Mono',monospace;font-weight:700;font-size:0.82rem;color:var(--accent);background:rgba(255,255,255,0.05);padding:3px 8px;border-radius:4px;border:1px solid var(--border)">${vStock} in stock</span>
      </div>
      <button type="button" onclick="removeCapacityVariant(${i})" style="background:none;border:none;color:var(--red);cursor:pointer;font-size:1.2rem;line-height:1;padding:2px 6px" title="Remove">&times;</button>
    </div>
  `;
  }).join('');
}

/* ----------------------------------------------------------
   ADMIN SETTINGS HANDLERS
   ---------------------------------------------------------- */

async function handleAdminUpdateEmail(e) {
  e.preventDefault();
  const newEmail = document.getElementById('newEmail').value.trim().toLowerCase();
  const confirmPassword = document.getElementById('emailConfirmPassword').value;
  const btn = document.getElementById('btnUpdateEmail');

  if (!newEmail || !confirmPassword) return;

  if (confirmPassword.length < 6) {
    showToast('Password must be at least 6 characters.', 'error');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Updating...';

  try {
    // 1. Verify current password by signing in again
    const currentSession = JSON.parse(localStorage.getItem('ds_auth_session'));
    const { error: signInError } = await window.SBClient.auth.signInWithPassword({
      email: currentSession.email,
      password: confirmPassword
    });

    if (signInError) throw new Error('Verification failed: Incorrect password.');

    // 2. Update Auth Email
    const { error: updateError } = await window.SBClient.auth.updateUser({ email: newEmail });
    if (updateError) throw updateError;

    // 3. Update Profile Email
    const { error: profileError } = await window.SBClient
      .from('profiles')
      .update({ email: newEmail })
      .eq('id', currentSession.id);

    if (profileError) console.warn('[Settings] Profile sync failed:', profileError.message);

    showToast('Confirmation email sent to ' + newEmail + '. Please confirm to complete the change.', 'success');

    // Update local session email
    currentSession.email = newEmail;
    localStorage.setItem('ds_auth_session', JSON.stringify(currentSession));

    document.getElementById('updateEmailForm').reset();
  } catch (err) {
    showToast(err.message || 'Failed to update email.', 'error');
    console.error('[Settings] Email Update Error:', err);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Update Email';
  }
}

async function handleAdminUpdatePassword(e) {
  e.preventDefault();
  const currentPassword = document.getElementById('currentPassword').value;
  const newPassword = document.getElementById('newPassword').value;
  const confirmNewPassword = document.getElementById('confirmNewPassword').value;
  const btn = document.getElementById('btnUpdatePassword');

  if (newPassword !== confirmNewPassword) {
    showToast('New passwords do not match.', 'error');
    return;
  }

  if (newPassword.length < 6) {
    showToast('New password must be at least 6 characters.', 'error');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Updating...';

  try {
    // 1. Verify current password
    const currentSession = JSON.parse(localStorage.getItem('ds_auth_session'));
    const { error: signInError } = await window.SBClient.auth.signInWithPassword({
      email: currentSession.email,
      password: currentPassword
    });

    if (signInError) {
      throw new Error('Verification failed: Incorrect current password.');
    }

    // 2. Update Auth Password
    const { error: updateError } = await window.SBClient.auth.updateUser({ password: newPassword });
    if (updateError) throw updateError;

    showToast('Password updated successfully!', 'success');
    document.getElementById('updatePasswordForm').reset();
  } catch (err) {
    showToast(err.message || 'Failed to update password.', 'error');
    console.error('[Settings] Password Update Error:', err);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Update Password';
  }
}

window.handleAdminUpdateEmail = handleAdminUpdateEmail;
window.handleAdminUpdatePassword = handleAdminUpdatePassword;

// --- Real-time Admin Sync ---
document.addEventListener('DOMContentLoaded', async () => {
  await window.SBClient.auth.getSession();
  // Immediately pull orders from Supabase for live parity
  if (typeof SB !== 'undefined' && SB.pullAllOrders) {
    SB.pullAllOrders().then((orders) => {
      if (orders && orders.length) {
        window._adminOrders = orders;
        try { localStorage.setItem('ds_admin_synced_orders', JSON.stringify(orders)); } catch (e) { }
        if (typeof renderOrders === 'function') renderOrders();
        if (typeof _refreshOrdersTabBadge === 'function') _refreshOrdersTabBadge();
      }
    }).catch(err => console.warn('[Admin] Initial pullAllOrders failed:', err));
  }
  if (typeof NOTIFY !== 'undefined' && NOTIFY.initRealtimeSync) {
    await NOTIFY.initRealtimeSync(
      () => {
        if (typeof renderTable === 'function') renderTable();
      },
      (order) => {
        console.log('[ADMIN] Order update received:', order.id, order.status);
        if (!window._adminOrdersLocked && typeof SB !== 'undefined' && SB.pullAllOrders) {
          SB.pullAllOrders().then((orders) => {
            if (orders) window._adminOrders = orders;
            if (typeof renderOrders === 'function') renderOrders();
            if (typeof renderAudit === 'function') renderAudit();
          });
        }
      },
      (msg) => {
        if (typeof handleIncomingRealtimeMessage === 'function') {
          handleIncomingRealtimeMessage(msg);
        }
      }
    );
  }
});

// Listen for global notification events to refresh orders
window.addEventListener('ds_notification_received', (e) => {
  const notif = e.detail;
  if (notif && (notif.type === 'order_status' || notif.type === 'customer_msg' || notif.type === 'order_message')) {
    console.log('[ADMIN] Refreshing orders due to global notification:', notif.type);
    if (!window._adminOrdersLocked && typeof SB !== 'undefined' && SB.pullAllOrders) {
      SB.pullAllOrders().then((orders) => {
        if (orders) window._adminOrders = orders;
        if (typeof renderOrders === 'function') renderOrders();
      });
    }
  }
});

console.log('[ADMIN] admin.js loaded successfully. refreshAdminOrders is ready.');









function openOrderDetails(id) {
  try {
    console.log('[ADMIN] Attempting to open order details for ID:', id);
    const modal = document.getElementById('orderDetailModal');
    if (!modal) {
      console.error('[ADMIN] orderDetailModal element not found in DOM');
      return;
    }

    const allOrders = _getAllOrders();
    console.log('[ADMIN] Total orders in memory:', allOrders.length);

    const o = allOrders.find(x => x.id === id);
    if (!o) {
      console.error('[ADMIN] Order not found in _getAllOrders list. ID:', id);
      // Fallback: search in raw filtered list if available
      if (typeof filtered !== 'undefined') {
        const fallback = filtered.find(x => x.id === id);
        if (fallback) {
          console.log('[ADMIN] Found order in fallback filtered list');
          _populateOrderModal(fallback);
          return;
        }
      }
      showToast('Error: Order details not found.', 'error');
      return;
    }

    _populateOrderModal(o);
  } catch (err) {
    console.error('[ADMIN] Critical error in openOrderDetails:', err);
  }
}

function _resolveAdminItemPhpPrice(i, order) {
  if (!i) return 0;
  if (i.price_php !== undefined && i.price_php !== null && !isNaN(Number(i.price_php)) && Number(i.price_php) > 0) {
    return Number(i.price_php);
  }

  // If bundle has slots or bundleItems, calculate sum of parts
  if (i.isBundle || i.type === 'bundle') {
    if (i.bundleItems && Array.isArray(i.bundleItems) && i.bundleItems.length) {
      const bSum = i.bundleItems.reduce((acc, b) => {
        const bp = b.price_php || (b.productId && typeof getProduct === 'function' && getProduct(b.productId) ? getEffectivePrice(b.productId) : 0);
        if (bp > 0) return acc + bp;
        const rawB = typeof b.price === 'string' ? parseFloat(b.price.replace(/,/g, '')) : (Number(b.price) || 0);
        return acc + (rawB < 1000 && rawB > 0 ? Math.round(rawB * 57) : rawB);
      }, 0);
      if (bSum > 0) return bSum;
    }
    if (i.slots) {
      const bSum = Object.values(i.slots).reduce((acc, pid) => {
        if (!pid) return acc;
        const p = typeof getProduct === 'function' ? getProduct(pid) : null;
        return acc + (p ? (typeof getEffectivePrice === 'function' ? getEffectivePrice(pid) : (p.price || 0)) : 0);
      }, 0);
      if (bSum > 0) return bSum;
    }
  }

  // If item has a valid product in catalog
  if (i.productId && typeof getProduct === 'function') {
    const p = getProduct(i.productId);
    if (p && typeof getEffectivePrice === 'function') {
      const eff = getEffectivePrice(i.productId);
      if (eff > 0) return eff;
    }
  }

  const pPrice = typeof i.price === 'string' ? parseFloat(i.price.replace(/,/g, '')) : (Number(i.price) || 0);
  const ordTotal = typeof order?.total === 'string' ? parseFloat(order.total.replace(/,/g, '')) : (Number(order?.total) || 0);

  // If order total exists and pPrice * qty is small compared to order total (indicates stored in USD)
  if (ordTotal > 500 && pPrice > 0 && (pPrice * (i.qty || 1)) < (ordTotal * 0.45)) {
    return Math.round(pPrice * 57);
  }

  // If order total exists and pPrice is already in PHP (close to order total / 1.12)
  if (ordTotal > 500 && pPrice > 0 && Math.abs(pPrice - (ordTotal / 1.12)) < Math.abs((pPrice * 57) - (ordTotal / 1.12))) {
    return Math.round(pPrice);
  }

  return pPrice < 2500 && pPrice > 0 ? Math.round(pPrice * 57) : Math.round(pPrice);
}
window._resolveAdminItemPhpPrice = _resolveAdminItemPhpPrice;

function _populateOrderModal(o) {
  console.log('[ADMIN] Populating modal with order:', o.id);

  document.getElementById('mdlOrderId').textContent = o.id;
  document.getElementById('mdlCust').textContent = o.customer || o.userId || '—';
  document.getElementById('mdlEmail').textContent = o.email || '—';
  document.getElementById('mdlDate').textContent = formatMMDDYYYY(o.date || o.createdAt, true);

  const stEl = document.getElementById('mdlStatus');
  stEl.textContent = (o.status || 'pending').toUpperCase();
  stEl.className = 'ostatus ' + (o.status || 'pending');

  // Calculation for breakdown (mirroring checkout logic)
  const items = o.items || [];
  let subtotal = 0;

  const itemsHtml = items.length ? items.map(i => {
    const finalPrice = _resolveAdminItemPhpPrice(i, o);
    const lineTotal = finalPrice * (i.qty || 1);
    subtotal += lineTotal;

    const bundlePartsList = ((i.isBundle || i.type === 'bundle') && i.bundleItems && i.bundleItems.length)
      ? `<div style="font-size:0.75rem;color:var(--text3);margin-top:6px;padding:8px;border-left:3px solid var(--accent);background:rgba(255,255,255,0.02);border-radius:0 6px 6px 0;display:flex;flex-direction:column;gap:5px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <span style="font-weight:700;color:var(--text2);text-transform:uppercase;font-size:0.68rem;letter-spacing:0.5px">Custom PC Components</span>
            ${!['cancelled','received'].includes(o.status) ? `
            <button type="button" class="btn-action" style="font-size:0.7rem;padding:2px 8px;border-radius:4px;background:rgba(99,102,241,0.15);color:#818cf8;border:1px solid rgba(99,102,241,0.3);cursor:pointer;display:inline-flex;align-items:center;gap:4px" onclick="openAdminSwapPartModal('${o.id}')">
              🔄 Swap Component
            </button>` : ''}
          </div>
          ${i.bundleItems.map(b => {
        const bp = b.price_php || (b.productId && typeof getProduct === 'function' && getProduct(b.productId) ? getEffectivePrice(b.productId) : (b.price < 1000 && b.price > 0 ? b.price * 57 : b.price));
        const isReq = o.partChangeRequest && o.partChangeRequest.slot === b.slot && o.partChangeRequest.status !== 'completed' && o.partChangeRequest.status !== 'cancelled';
        const reqBadge = isReq ? `<span style="font-size:0.65rem;font-weight:700;color:#f59e0b;background:rgba(245,158,11,0.15);padding:1px 5px;border-radius:4px;border:1px solid rgba(245,158,11,0.3)">Change Requested</span>` : '';
        const canAsk = !['cancelled','received','delivered'].includes(o.status);
        const askBtn = canAsk ? `
          <button type="button" style="background:rgba(245,158,11,0.12);color:#f59e0b;border:1px solid rgba(245,158,11,0.3);font-size:0.68rem;font-weight:600;padding:2px 6px;border-radius:4px;cursor:pointer;white-space:nowrap;margin-left:auto" onclick="openAdminPartChangeModal('${o.id}', '${encodeURIComponent(b.slot || '')}', '${encodeURIComponent(b.productId || '')}')">
            ⚠️ Ask to Change
          </button>` : '';
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px dashed rgba(255,255,255,0.05)">
            <div style="display:flex;align-items:center;gap:6px;overflow:hidden;flex:1">
              <span style="font-weight:700;color:var(--text1);min-width:70px">${b.slot}:</span>
              <span style="white-space:nowrap;text-overflow:ellipsis;overflow:hidden" title="${b.name}">${b.name}</span>
              <span style="color:var(--text3);font-size:0.7rem;flex-shrink:0">(${peso(bp)})</span>
              ${reqBadge}
            </div>
            ${askBtn}
          </div>
        `;
      }).join('')}
         </div>`
      : '';

    return `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;padding:0.6rem 0;border-bottom:1px solid var(--border)">
        <div style="flex:1">
           <div style="display:flex;align-items:center;gap:6px">
             <span style="font-weight:600;font-size:0.85rem">${i.name || i.productId || '?'}</span>
             ${(i.isBundle || i.type === 'bundle') ? '<span style="font-size:0.62rem;padding:1px 5px;border-radius:4px;background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;font-weight:700">BUNDLE</span>' : ''}
           </div>
           <div style="color:var(--text3);font-size:0.75rem">Qty: ${i.qty || 1} × ${peso(finalPrice)}</div>
           ${bundlePartsList}
        </div>
        <div style="font-weight:700;font-family:'JetBrains Mono',monospace;margin-left:8px">${peso(lineTotal)}</div>
      </div>
    `;
  }).join('') : '<div style="color:var(--text3);font-size:0.8rem">No items found</div>';

  // Resolve true PHP subtotal (handling legacy orders where subtotal was stored in USD)
  let orderSubtotal = subtotal;
  const ordTotal = o.total !== undefined ? (typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : Number(o.total)) : 0;

  if (o.subtotal !== undefined && o.subtotal !== null && Number(o.subtotal) > 0) {
    const rawSub = Number(o.subtotal);
    if (ordTotal > 500 && rawSub < (ordTotal * 0.45)) {
      orderSubtotal = subtotal > 0 ? subtotal : Math.round(rawSub * 57);
    } else {
      orderSubtotal = rawSub;
    }
  } else if (subtotal > 0) {
    orderSubtotal = subtotal;
  } else if (ordTotal > 0) {
    orderSubtotal = ordTotal;
  }

  const vat = (o.vat !== undefined && o.vat !== null) ? Number(o.vat) : 0;
  const isPickupOrder = (o.delivery_method === 'Store Pickup' || (o.payment || o.payment_method || '').toLowerCase().includes('pickup'));
  const hasBundleOrder = (o.items || []).some(i => i.isBundle || i.type === 'bundle' || (i.name && i.name.toLowerCase().includes('custom pc')));
  const shipping = (o.shipping_fee !== undefined && o.shipping_fee !== null) ? Number(o.shipping_fee) : 0;
  const finalOrderTotal = ordTotal > 0 ? ordTotal : (orderSubtotal + vat + shipping);

  const vatRowHtml = vat > 0 ? `
      <div style="display:flex;justify-content:space-between;margin-bottom:4px">
        <span style="color:var(--text3)">VAT</span>
        <span>${peso(vat)}</span>
      </div>` : '';

  const breakdownHtml = `
    <div style="margin-top:0.5rem;padding:0.75rem;background:rgba(255,255,255,0.02);border-radius:8px;font-size:0.85rem">
      <div style="display:flex;justify-content:space-between;margin-bottom:4px">
        <span style="color:var(--text3)">Subtotal</span>
        <span>${peso(orderSubtotal)}</span>
      </div>
      ${vatRowHtml}
      <div style="display:flex;justify-content:space-between;margin-bottom:8px">
        <span style="color:var(--text3)">Shipping Fee</span>
        <span>${shipping === 0 ? 'FREE' : peso(shipping)}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-weight:700;font-size:1rem;color:var(--green);border-top:1px solid var(--border);padding-top:8px">
        <span>Total</span>
        <span>${peso(finalOrderTotal)}</span>
      </div>
    </div>
  `;

  const mdlItemsEl = document.getElementById('mdlItems');
  if (mdlItemsEl) mdlItemsEl.innerHTML = itemsHtml;

  const mdlTotalEl = document.getElementById('mdlTotal');
  if (mdlTotalEl) mdlTotalEl.innerHTML = peso(o.total);

  // We reuse mdlExtra for both payment/delivery info AND the breakdown
  const paymentMethodLabels = {
    cod: 'Cash on Delivery',
    cash: 'Cash',
    card: 'Card',
    gcash: 'GCash',
    paymaya: 'Maya',
    maya: 'Maya',
    bank_transfer: 'Bank Transfer',
    pickup: 'Pay-on-pickup',
    pay_on_pickup: 'Pay-on-pickup'
  };
  const isWalkIn = isWalkInOrder(o);
  let payMethod = o.paymentMethod || o.payment_method || o.payment || (isWalkIn ? 'Cash' : 'cod');
  if (isWalkIn && (String(payMethod).toLowerCase() === 'cod' || String(payMethod).toLowerCase().includes('cash on delivery'))) {
    payMethod = 'Cash';
  }
  const payMethodLbl = paymentMethodLabels[String(payMethod).toLowerCase()] || payMethod;
  document.getElementById('mdlPayment').textContent = payMethodLbl;

  const paymentStatusColors = { pending: '#f59e0b', paid: '#22c55e', failed: '#ef4444', refunded: '#3b82f6', cancelled: '#6b7280', void: '#6b7280', unpaid: '#6b7280' };
  let paySt = o.payment_status || (isWalkIn ? 'paid' : 'pending');
  if (isWalkIn && paySt === 'pending') paySt = 'paid';
  const pmLower = String(payMethod).toLowerCase();
  const isPickupModal = ['pickup', 'pay_on_pickup', 'pay-on-pickup'].includes(pmLower) || pmLower.includes('pickup') || o.delivery_method === 'Store Pickup';
  const isCODModal = !isWalkIn && (pmLower === 'cod' || pmLower.includes('cod') || pmLower.includes('cash on delivery'));
  if ((isPickupModal || isCODModal) && (paySt === 'refunded' || o.status === 'cancelled')) {
    paySt = (o.status === 'cancelled' || paySt === 'refunded') ? 'cancelled' : paySt;
  }
  const isOrderLocked = (o.status === 'received' || o.status === 'cancelled');
  const payColor = paymentStatusColors[paySt] || '#f59e0b';

  let courierDisplay = o.courier || 'Digispex';
  if (/^(j&t|jnt|lbc|flash|ninja|courier)$/i.test(courierDisplay.trim()) || courierDisplay.toLowerCase().includes('j&t') || courierDisplay.toLowerCase().includes('jnt') || courierDisplay.toLowerCase().includes('logistics') || courierDisplay.toLowerCase().includes('delivery')) {
    courierDisplay = 'Digispex';
  }

  let trackingDisplay = o.tracking_number;
  if (!trackingDisplay || trackingDisplay === '—' || trackingDisplay === 'N/A' || trackingDisplay.startsWith('JNT-') || trackingDisplay.startsWith('LBC-')) {
    const isDispatched = (o.status === 'shipped' || o.status === 'delivered' || o.status === 'received' || o.shippedAt || o.deliveredAt || o.receivedAt);
    if (isDispatched) {
      const cleanId = (o.id || '9999').replace(/[^0-9]/g, '');
      trackingDisplay = 'DSPX-' + (cleanId ? cleanId.padEnd(8, '0') : '98234123') + 'PH';
    }
  }

  const extraInfoHtml = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;margin-bottom:1rem;padding:0.75rem;background:rgba(255,255,255,0.03);border-radius:8px;border:1px solid var(--border)">
      <div>
        <div style="font-size:0.68rem;color:var(--text3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Payment Status</div>
        <div style="display:flex;align-items:center;gap:6px">
          ${(isOrderLocked || isWalkIn) ? `
            <span style="background:${payColor}22;color:${payColor};border:1px solid ${payColor}44;border-radius:4px;font-size:0.72rem;font-weight:700;padding:2px 8px;display:inline-block" title="${isWalkIn ? 'Walk-in In-Store Sale' : 'Payment status is locked for ' + o.status + ' orders'}">
              ${paySt.toUpperCase()}
            </span>
          ` : `
            <select onchange="adminUpdatePaymentStatus('${o.id}', this.value)" style="background:var(--s2);color:${payColor};border:1px solid var(--border);border-radius:4px;font-size:0.72rem;font-weight:700;padding:2px 6px;cursor:pointer">
              <option value="pending" ${paySt === 'pending' ? 'selected' : ''}>PENDING</option>
              <option value="paid" ${paySt === 'paid' ? 'selected' : ''}>PAID (VERIFIED)</option>
              <option value="refunded" ${paySt === 'refunded' ? 'selected' : ''}>REFUNDED</option>
              <option value="failed" ${paySt === 'failed' ? 'selected' : ''}>FAILED</option>
              <option value="cancelled" ${paySt === 'cancelled' ? 'selected' : ''}>CANCELLED</option>
            </select>
          `}
        </div>
      </div>
      <div>
        <div style="font-size:0.68rem;color:var(--text3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Fulfillment</div>
        <div style="font-size:0.82rem;font-weight:600">${o.delivery_method || 'Standard Delivery'}</div>
      </div>
      ${!isPickupModal ? (
      trackingDisplay ? `
        <div style="grid-column:span 2;background:rgba(59,130,246,0.06);border:1px solid rgba(59,130,246,0.2);border-radius:6px;padding:6px 10px;display:flex;justify-content:space-between;align-items:center">
          <div>
            <div style="font-size:0.65rem;color:var(--accent);font-weight:700;text-transform:uppercase">Courier Tracking</div>
            <div style="font-size:0.82rem;font-weight:600">${courierDisplay}: <span style="font-family:'JetBrains Mono',monospace;color:var(--text)">${trackingDisplay}</span></div>
          </div>
          ${(!isOrderLocked) ? `<button class="btn-action no-print" onclick="openAdminDispatchModal('${o.id}', '${o.status}')" style="font-size:0.7rem;padding:3px 8px">Edit Tracking</button>` : ''}
        </div>` : (
        (!isOrderLocked) ? `
          <div class="no-print admin-no-tracking" style="grid-column:span 2;display:flex;justify-content:space-between;align-items:center;background:rgba(255,255,255,0.02);padding:5px 8px;border-radius:6px;border:1px dashed var(--border)">
            <span style="font-size:0.75rem;color:var(--text3)">No tracking assigned yet</span>
            <button class="btn-action no-print" onclick="openAdminDispatchModal('${o.id}', 'shipped')" style="font-size:0.7rem;padding:2px 7px">+ Assign Courier</button>
          </div>` : `
          <div style="grid-column:span 2;background:rgba(59,130,246,0.06);border:1px solid rgba(59,130,246,0.2);border-radius:6px;padding:6px 10px;display:flex;justify-content:space-between;align-items:center">
            <div>
              <div style="font-size:0.65rem;color:var(--accent);font-weight:700;text-transform:uppercase">Courier Tracking</div>
              <div style="font-size:0.82rem;font-weight:600">Digispex: <span style="font-family:'JetBrains Mono',monospace;color:var(--text)">DSPX-${(o.id || '9999').replace(/[^0-9]/g, '').padEnd(8, '0')}PH</span></div>
            </div>
          </div>`
      )
    ) : ''}

      ${o.phone || o.customer_phone ? `
      <div>
        <div style="font-size:0.68rem;color:var(--text3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Phone</div>
        <div style="font-size:0.82rem">${o.phone || o.customer_phone || '—'}</div>
      </div>` : ''}
      ${o.payment_reference ? `
      <div>
        <div style="font-size:0.68rem;color:var(--text3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Payment Ref #</div>
        <div style="font-size:0.82rem;font-family:'JetBrains Mono',monospace;font-weight:700;color:var(--accent)">${o.payment_reference}</div>
      </div>` : ''}
      ${o.address || o.delivery_address ? `
      <div style="grid-column:span 2">
        <div style="font-size:0.68rem;color:var(--text3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Delivery Address</div>
        <div style="font-size:0.82rem">${o.address || o.delivery_address || '—'}</div>
      </div>` : ''}
      ${o.deliveryPhoto ? `
      <div style="grid-column:span 2;background:rgba(34,197,94,0.06);border:1px solid rgba(34,197,94,0.25);border-radius:8px;padding:8px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px">
        <div style="display:flex;align-items:center;gap:10px">
          <img src="${o.deliveryPhoto}" alt="Proof of Delivery" style="width:48px;height:48px;object-fit:cover;border-radius:6px;border:1px solid rgba(34,197,94,0.4);cursor:pointer" onclick="viewDeliveryProofPhoto('${o.id}')">
          <div>
            <div style="font-size:0.68rem;color:#10b981;font-weight:700;text-transform:uppercase;letter-spacing:0.5px">Proof of Delivery (POD)</div>
            <div style="font-size:0.8rem;color:var(--text);font-weight:600">
              ${o.deliveredAt ? formatMMDDYYYY(o.deliveredAt, true) : 'Delivered'}
              ${o.receivedBy ? ` &bull; Recipient: ${o.receivedBy}` : ''}
            </div>
            ${o.deliveryNotes ? `<div style="font-size:0.72rem;color:var(--text3);margin-top:2px">${o.deliveryNotes}</div>` : ''}
          </div>
        </div>
        <button type="button" class="btn-action no-print" onclick="viewDeliveryProofPhoto('${o.id}')" style="font-size:0.72rem;padding:3px 8px;background:rgba(34,197,94,0.15);color:#10b981;border:1px solid rgba(34,197,94,0.3)">
          ðŸ” View Full Photo
        </button>
      </div>` : ''}
      ${o.verifiedAt ? `
      <div style="grid-column:span 2">
        <div style="font-size:0.68rem;color:#10b981;text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Verified By Admin</div>
        <div style="font-size:0.82rem;color:var(--text);font-weight:600">
          ${o.verifiedBy ? o.verifiedBy + ' · ' : ''}${formatMMDDYYYY(o.verifiedAt, true)}
        </div>
      </div>` : ''}
      ${o.rejectionReason || (o.status === 'cancelled' && o.cancellationReason) ? `
      <div style="grid-column:span 2">
        <div style="font-size:0.68rem;color:var(--red);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Rejection / Cancellation Reason</div>
        <div style="font-size:0.82rem;color:var(--red)">${o.rejectionReason || o.cancellationReason}</div>
      </div>` : ''}
      ${o.notes || o.additionalInfo ? `
      <div style="grid-column:span 2">
        <div style="font-size:0.68rem;color:var(--text3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Additional Address Info</div>
        <div style="font-size:0.82rem;color:var(--accent);font-weight:600">${o.notes || o.additionalInfo}</div>
      </div>` : ''}
    </div>
    <div style="font-weight:700;margin-bottom:0.5rem;font-size:0.9rem">Order Summary</div>
    ${breakdownHtml}`;

  const mdlExtraEl = document.getElementById('mdlExtra');
  if (mdlExtraEl) mdlExtraEl.innerHTML = extraInfoHtml;

  // Clear existing banners
  const existingCancelBanner = document.getElementById('adminCancelBanner');
  if (existingCancelBanner) existingCancelBanner.remove();
  const existingVerifyBanner = document.getElementById('adminVerifyBanner');
  if (existingVerifyBanner) existingVerifyBanner.remove();
  const existingPartChangeBanner = document.getElementById('adminPartChangeBanner');
  if (existingPartChangeBanner) existingPartChangeBanner.remove();
  const existingReturnRefundBanner = document.getElementById('adminReturnRefundBanner');
  if (existingReturnRefundBanner) existingReturnRefundBanner.remove();

  const isPending = (o.status === 'pending' || o.status === 'pending_verification');

  if (isPending) {
    const banner = document.createElement('div');
    banner.id = 'adminVerifyBanner';
    banner.className = 'admin-cancel-banner';
    banner.style.background = 'rgba(249, 115, 22, 0.1)';
    banner.style.borderColor = 'rgba(249, 115, 22, 0.35)';
    banner.innerHTML = `
      <div class="acb-header">
        <span class="acb-icon" style="font-size:1.4rem">⏳</span>
        <div>
          <div class="acb-title" style="color:#f97316">Awaiting Admin Verification</div>
          <div class="acb-reason">Please verify customer delivery info and component stocks before approving.</div>
        </div>
      </div>
      <div class="acb-actions" style="gap:0.6rem">
        <button class="btn-action btn-ord-verify" style="padding:0.5rem 1.1rem;font-size:0.82rem" onclick="adminVerifyOrder('${o.id}')">
          ✓ Verify & Approve Order
        </button>
        <button class="btn-action btn-ord-reject" style="padding:0.5rem 1.1rem;font-size:0.82rem" onclick="openAdminRejectModal('${o.id}')">
          ✕ Reject Order
        </button>
      </div>
    `;
    const modalBody = document.querySelector('#orderDetailModal .modal-body') ||
      document.querySelector('#orderDetailModal .modal-content');
    if (modalBody) modalBody.insertBefore(banner, modalBody.firstChild);
    else document.getElementById('orderDetailModal').appendChild(banner);
  } else if (o.status === 'cancel_requested') {
    const reason = o.cancellationReason || (o.notes || '').split('[CANCEL REQUEST] ')[1] || 'No reason provided.';
    const banner = document.createElement('div');
    banner.id = 'adminCancelBanner';
    banner.className = 'admin-cancel-banner';
    banner.innerHTML = `
      <div class="acb-header">
        <span class="acb-icon">⚠️</span>
        <div>
          <div class="acb-title">Cancellation Requested</div>
          <div class="acb-reason">&ldquo;${reason}&rdquo;</div>
        </div>
      </div>
      <div class="acb-actions">
        <button class="acb-btn-approve" onclick="adminApproveCancellation('${o.id}')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 13l4 4L19 7"/></svg>
          Approve Cancellation
        </button>
        <button class="acb-btn-reject" onclick="adminRejectCancellation('${o.id}')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>
          Reject Request
        </button>
      </div>
    `;
    // Insert banner at top of modal body
    const modalBody = document.querySelector('#orderDetailModal .modal-body') ||
      document.querySelector('#orderDetailModal .modal-content');
    if (modalBody) modalBody.insertBefore(banner, modalBody.firstChild);
    else document.getElementById('orderDetailModal').appendChild(banner);
  } else if (o.status === 'return_requested' || (o.returnRefundRequest && o.returnRefundRequest.status === 'pending')) {
    const rr = o.returnRefundRequest || {};
    const reason = rr.reason || o.returnReason || (o.notes || '').split('[RETURN REQUEST')[1] || 'Product issue reported by customer';
    const typeLabel = rr.type || 'Return & Refund';
    const notesHtml = rr.notes ? `<div style="font-size:0.78rem;color:var(--text2);margin-top:4px;font-style:italic">&ldquo;${rr.notes}&rdquo;</div>` : '';
    const photoHtml = rr.photoProof ? `
      <div style="margin-top:6px">
        <a href="${rr.photoProof}" target="_blank" style="color:var(--accent);font-size:0.75rem;text-decoration:underline;display:inline-flex;align-items:center;gap:4px">
          📷 View Customer Photo Evidence
        </a>
      </div>` : '';

    const banner = document.createElement('div');
    banner.id = 'adminReturnRefundBanner';
    banner.className = 'admin-cancel-banner';
    banner.style.background = 'rgba(239, 68, 68, 0.08)';
    banner.style.borderColor = 'rgba(239, 68, 68, 0.35)';
    banner.innerHTML = `
      <div class="acb-header">
        <span class="acb-icon" style="font-size:1.4rem">🔄</span>
        <div>
          <div class="acb-title" style="color:#ef4444">Return / Refund Requested (${typeLabel})</div>
          <div class="acb-reason"><strong>Reason:</strong> ${reason}</div>
          ${notesHtml}
          ${photoHtml}
        </div>
      </div>
      <div class="acb-actions" style="gap:0.6rem">
        <button class="btn-action" style="padding:0.45rem 1rem;font-size:0.8rem;background:#22c55e;color:#fff;font-weight:700;border:none;border-radius:6px;cursor:pointer" onclick="adminApproveReturnRefund('${o.id}')">
          ✓ Approve & Refund Order
        </button>
        <button class="btn-action" style="padding:0.45rem 0.9rem;font-size:0.8rem;background:rgba(239,68,68,0.15);color:#ef4444;border:1px solid rgba(239,68,68,0.3);border-radius:6px;cursor:pointer" onclick="adminRejectReturnRefund('${o.id}')">
          ✕ Reject Request
        </button>
        <button class="btn-action" style="padding:0.45rem 0.9rem;font-size:0.8rem;background:rgba(255,255,255,0.06);border:1px solid var(--border);border-radius:6px;cursor:pointer" onclick="openChat('${o.id}')">
          💬 Message Customer
        </button>
      </div>
    `;
    const modalBody = document.querySelector('#orderDetailModal .modal-body') ||
      document.querySelector('#orderDetailModal .modal-content');
    if (modalBody) modalBody.insertBefore(banner, modalBody.firstChild);
    else document.getElementById('orderDetailModal').appendChild(banner);
  }

  // Part Change Request Banner
  if (o.partChangeRequest && o.partChangeRequest.status !== 'completed' && o.partChangeRequest.status !== 'cancelled') {
    const pcReq = o.partChangeRequest;
    const banner = document.createElement('div');
    banner.id = 'adminPartChangeBanner';
    banner.className = 'admin-cancel-banner';

    if (pcReq.status === 'customer_accepted') {
      banner.style.background = 'rgba(16, 185, 129, 0.1)';
      banner.style.borderColor = 'rgba(16, 185, 129, 0.35)';
      banner.innerHTML = `
        <div class="acb-header">
          <span class="acb-icon" style="font-size:1.4rem">✅</span>
          <div>
            <div class="acb-title" style="color:#10b981">Customer Accepted Part Replacement</div>
            <div class="acb-reason">Customer agreed to change <strong>${pcReq.slot}</strong> to <strong>${pcReq.suggestedProductName}</strong>.</div>
          </div>
        </div>
        <div class="acb-actions" style="gap:0.6rem">
          <button class="btn-action" style="padding:0.45rem 1rem;font-size:0.8rem;background:#10b981;color:#fff;font-weight:700;border:none;border-radius:6px;cursor:pointer" onclick="adminApplyCustomerAcceptedPartChange('${o.id}')">
            ✓ Apply Change to Order
          </button>
          <button class="btn-action" style="padding:0.45rem 0.9rem;font-size:0.8rem;background:rgba(255,255,255,0.06);border:1px solid var(--border);border-radius:6px;cursor:pointer" onclick="openChat('${o.id}')">
            💬 Open Chat
          </button>
        </div>
      `;
    } else {
      banner.style.background = 'rgba(245, 158, 11, 0.1)';
      banner.style.borderColor = 'rgba(245, 158, 11, 0.35)';
      banner.innerHTML = `
        <div class="acb-header">
          <span class="acb-icon" style="font-size:1.4rem">⚠️</span>
          <div>
            <div class="acb-title" style="color:#f59e0b">Part Change Request Pending Customer</div>
            <div class="acb-reason">Awaiting customer response for <strong>${pcReq.slot}</strong> (${pcReq.originalProductName}). ${pcReq.suggestedProductName ? `Suggested: <strong>${pcReq.suggestedProductName}</strong>.` : ''}</div>
          </div>
        </div>
        <div class="acb-actions" style="gap:0.6rem">
          <button class="btn-action" style="padding:0.45rem 0.9rem;font-size:0.8rem;background:rgba(245,158,11,0.15);color:#f59e0b;border:1px solid rgba(245,158,11,0.3);border-radius:6px;cursor:pointer" onclick="openChat('${o.id}')">
            💬 Open Chat
          </button>
          <button class="btn-action" style="padding:0.45rem 0.9rem;font-size:0.8rem;background:rgba(99,102,241,0.15);color:#818cf8;border:1px solid rgba(99,102,241,0.3);border-radius:6px;cursor:pointer" onclick="openAdminSwapPartModal('${o.id}', '${pcReq.slot}')">
            🔄 Force Replace Part
          </button>
          <button class="btn-action" style="padding:0.45rem 0.9rem;font-size:0.8rem;background:transparent;color:var(--text3);border:1px solid var(--border);border-radius:6px;cursor:pointer" onclick="cancelAdminPartChangeRequest('${o.id}')">
            ✕ Dismiss
          </button>
        </div>
      `;
    }
    const modalBody = document.querySelector('#orderDetailModal .modal-body') ||
      document.querySelector('#orderDetailModal .modal-content');
    if (modalBody) modalBody.insertBefore(banner, modalBody.firstChild);
    else document.getElementById('orderDetailModal').appendChild(banner);
  }

  // Populate cancel button slot in modal footer for active orders
  const cancelSlot = document.getElementById('adminMdlCancelSlot');
  if (cancelSlot) {
    const isLocked = ['cancelled', 'delivered', 'received'].includes(o.status) || (isWalkIn && o.status === 'completed');
    if (!isLocked && o.status !== 'cancel_requested' && !isPending) {
      cancelSlot.innerHTML = `
        <button type="button" style="background:rgba(239,68,68,0.12);color:#ef4444;border:1px solid rgba(239,68,68,0.3);padding:0.5rem 0.85rem;font-size:0.82rem;font-weight:700;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;gap:5px" onclick="openAdminCancelModal('${o.id}')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
          Cancel Order
        </button>
      `;
    } else {
      cancelSlot.innerHTML = '';
    }
  }

  document.getElementById('orderDetailModal').classList.add('open');
}

async function adminApproveCancellation(orderId) {
  if (!confirm('Approve this cancellation? The order will be marked as cancelled.')) return;

  const allOrders = _getAllOrders();
  const order = allOrders.find(o => o.id === orderId);
  const pm = (order?.payment_method || order?.payment || '').toLowerCase();
  const isPickup = ['pickup', 'pay_on_pickup', 'pay-on-pickup'].includes(pm) || pm.includes('pickup');
  const isCOD = pm === 'cod' || pm.includes('cod') || pm.includes('cash on delivery');
  const isEWallet = ['gcash', 'paymaya', 'maya'].includes(pm) || pm.includes('gcash') || pm.includes('maya');

  const wasDeducted = order?.stock_deducted || !!order?.verifiedAt || !!order?.verified_at || ['processing', 'shipped', 'ready_for_pickup', 'ready_to_pickup', 'delivered', 'received', 'cancel_requested'].includes(order?.status);
  if (wasDeducted && !order?.stock_restored && typeof INVENTORY !== 'undefined' && Array.isArray(order?.items)) {
    INVENTORY.restoreOrderItems(order.items, 'order_cancelled', `Approved Cancellation: ${orderId}`);
  }

  _mutateOrder(orderId, o => {
    o.status = 'cancelled';
    o.cancelledAt = new Date().toISOString();
    o.stock_deducted = false;
    o.stock_restored = true;
    if (isPickup || isCOD) {
      o.payment_status = 'cancelled';
    } else if (isEWallet || o.payment_status === 'paid') {
      o.payment_status = 'refunded';
    } else {
      o.payment_status = 'cancelled';
    }
  });
  renderOrders();

  // Block realtime listeners from overwriting the optimistic update for 3 seconds
  window._adminOrdersLocked = true;
  setTimeout(() => { window._adminOrdersLocked = false; }, 3000);

  // Close modal
  const modal = document.getElementById('orderDetailModal');
  if (modal) modal.classList.remove('open');

  // Sync to Supabase
  if (typeof SB !== 'undefined') {
    await SB.updateOrderStatus(orderId, 'cancelled', {
      cancelledAt: new Date().toISOString(),
      paymentMethod: order?.payment_method || order?.payment || 'cod'
    });
  }

  // Notify the customer
  const userId = order?.userId || order?.user_id || null;
  if (typeof NOTIFY !== 'undefined') {
    NOTIFY._push_cancel_outcome(orderId, userId, true);
  }

  pushAudit({ type: 'cancel_approved', orderId });
  showToast('Cancellation approved. Order marked as cancelled.');
}

async function adminRejectCancellation(orderId) {
  if (!confirm('Reject this cancellation request? The order will return to processing.')) return;

  _mutateOrder(orderId, o => {
    o.status = 'processing';
    delete o.cancellationReason;
    delete o.cancelRequestedAt;
  });
  renderOrders();

  // Block realtime listeners from overwriting the optimistic update for 3 seconds
  window._adminOrdersLocked = true;
  setTimeout(() => { window._adminOrdersLocked = false; }, 3000);

  // Close modal
  const modal = document.getElementById('orderDetailModal');
  if (modal) modal.classList.remove('open');

  // Sync to Supabase
  if (typeof SB !== 'undefined') {
    await SB.updateOrderStatus(orderId, 'processing', {});
  }

  // Notify the customer
  const order = _getAllOrders().find(o => o.id === orderId);
  const userId = order?.userId || order?.user_id || null;
  if (typeof NOTIFY !== 'undefined') {
    NOTIFY._push_cancel_outcome(orderId, userId, false);
  }

  pushAudit({ type: 'cancel_rejected', orderId });
  showToast('Cancellation request rejected. Order resumed.');
}

async function adminApproveReturnRefund(orderId) {
  if (!confirm('Approve return/refund for this order? The order will be marked as returned/refunded and stock will be restored.')) return;

  const allOrders = _getAllOrders();
  const order = allOrders.find(o => o.id === orderId);
  if (!order) return;

  // Restore inventory items
  if (order?.stock_deducted && typeof INVENTORY !== 'undefined' && Array.isArray(order.items)) {
    INVENTORY.restoreOrderItems(order.items, 'return_refund', `Approved Return/Refund: ${orderId}`);
  }

  _mutateOrder(orderId, o => {
    o.status = 'returned';
    o.payment_status = 'refunded';
    o.returnedAt = new Date().toISOString();
    o.stock_deducted = false;
    if (o.returnRefundRequest) {
      o.returnRefundRequest.status = 'approved';
      o.returnRefundRequest.resolvedAt = new Date().toISOString();
    }
  });

  renderOrders();

  // Block realtime listeners from overwriting optimistic update for 3 seconds
  window._adminOrdersLocked = true;
  setTimeout(() => { window._adminOrdersLocked = false; }, 3000);

  openOrderDetails(orderId);

  // Sync to Supabase
  if (typeof SB !== 'undefined') {
    await SB.updateOrderStatus(orderId, 'returned', {
      paymentStatus: 'refunded',
      returnedAt: new Date().toISOString()
    }).catch(e => console.warn('[ADMIN] Supabase return update failed:', e));
  }

  // Notify customer & send chat confirmation
  const userId = order.userId || order.user_id || null;
  if (typeof CHAT !== 'undefined' && CHAT.sendAdmin) {
    CHAT.sendAdmin(orderId, `Your return/refund request for order #${orderId} has been APPROVED. The refund of ${peso(order.total)} has been processed. Thank you for your patience!`, userId);
  }
  if (typeof NOTIFY !== 'undefined' && NOTIFY.pushSellerReply) {
    NOTIFY.pushSellerReply(orderId, `Your return/refund request for order #${orderId} was approved.`, userId);
  }

  pushAudit({ type: 'return_approved', orderId });
  showToast('Return & refund approved successfully.', 'success');
}
window.adminApproveReturnRefund = adminApproveReturnRefund;

function _escTextReturn(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function adminRejectReturnRefund(orderId) {
  const modal = document.getElementById('rejectReturnRefundModal');
  if (!modal) return;

  const idInput = document.getElementById('rejectReturnRefundOrderId');
  if (idInput) idInput.value = orderId;

  const summaryEl = document.getElementById('rejectReturnRefundOrderSummary');
  const allOrders = typeof _getAllOrders === 'function' ? _getAllOrders() : [];
  const order = allOrders.find(o => o.id === orderId);

  if (summaryEl) {
    if (order) {
      const custName = order.shippingAddress?.fullName || order.customer || 'Customer';
      const orderTotal = typeof peso === 'function' ? peso(order.total || 0) : `₱${Number(order.total || 0).toLocaleString()}`;
      const returnReason = order.returnRefundRequest?.reason || order.returnRefundRequest?.customerReason || '';

      summaryEl.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <span style="color:var(--text3);font-size:0.8rem">Order ID:</span>
          <span style="font-family:'JetBrains Mono',monospace;font-weight:700;color:var(--accent);font-size:0.85rem">#${_escTextReturn(orderId)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <span style="color:var(--text3);font-size:0.8rem">Customer:</span>
          <span style="font-weight:600;font-size:0.85rem;color:var(--text)">${_escTextReturn(custName)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span style="color:var(--text3);font-size:0.8rem">Refund Amount:</span>
          <span style="font-family:'JetBrains Mono',monospace;font-weight:700;color:var(--text);font-size:0.9rem">${orderTotal}</span>
        </div>
        ${returnReason ? `
        <div style="margin-top:8px;padding-top:6px;border-top:1px dashed var(--border);font-size:0.78rem;color:var(--text2)">
          <strong style="color:var(--text3)">Customer Note:</strong> "${_escTextReturn(returnReason)}"
        </div>` : ''}
      `;
    } else {
      summaryEl.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span style="color:var(--text3);font-size:0.8rem">Order ID:</span>
          <span style="font-family:'JetBrains Mono',monospace;font-weight:700">#${_escTextReturn(orderId)}</span>
        </div>
      `;
    }
  }

  const quickSel = document.getElementById('rejectReturnQuickReason');
  if (quickSel) quickSel.value = 'Does not meet store return policy condition';

  const reasonText = document.getElementById('rejectReturnReasonText');
  if (reasonText) reasonText.value = 'Does not meet store return policy condition';

  modal.classList.add('open');
}
window.adminRejectReturnRefund = adminRejectReturnRefund;

function onRejectReturnQuickReasonChange(val) {
  const reasonText = document.getElementById('rejectReturnReasonText');
  if (!reasonText) return;
  if (val === 'custom') {
    reasonText.value = '';
    reasonText.focus();
  } else {
    reasonText.value = val;
  }
}
window.onRejectReturnQuickReasonChange = onRejectReturnQuickReasonChange;

function closeRejectReturnRefundModal() {
  const modal = document.getElementById('rejectReturnRefundModal');
  if (modal) modal.classList.remove('open');
}
window.closeRejectReturnRefundModal = closeRejectReturnRefundModal;

async function confirmAndExecuteRejectReturnRefund() {
  const idInput = document.getElementById('rejectReturnRefundOrderId');
  const orderId = idInput?.value;
  if (!orderId) {
    closeRejectReturnRefundModal();
    return;
  }

  const reasonText = document.getElementById('rejectReturnReasonText');
  const reason = (reasonText?.value || '').trim() || 'Does not meet store return policy condition';

  _mutateOrder(orderId, o => {
    o.status = 'received';
    if (o.returnRefundRequest) {
      o.returnRefundRequest.status = 'rejected';
      o.returnRefundRequest.rejectReason = reason;
      o.returnRefundRequest.resolvedAt = new Date().toISOString();
    }
  });

  renderOrders();

  window._adminOrdersLocked = true;
  setTimeout(() => { window._adminOrdersLocked = false; }, 3000);

  if (typeof openOrderDetails === 'function') {
    openOrderDetails(orderId);
  }

  // Sync to Supabase
  if (typeof SB !== 'undefined') {
    await SB.updateOrderStatus(orderId, 'received', {
      returnRefundRequest: { status: 'rejected', rejectReason: reason }
    }).catch(e => console.warn('[ADMIN] Supabase reject return sync failed:', e));
  }

  // Notify customer
  const allOrders = _getAllOrders();
  const order = allOrders.find(o => o.id === orderId);
  const userId = order?.userId || order?.user_id || null;

  if (typeof CHAT !== 'undefined' && CHAT.sendAdmin) {
    CHAT.sendAdmin(orderId, `Your return/refund request for order #${orderId} could not be approved. Reason: ${reason}. Please chat with us if you have any questions.`, userId);
  }
  if (typeof NOTIFY !== 'undefined' && NOTIFY.pushSellerReply) {
    NOTIFY.pushSellerReply(orderId, `Return/refund request rejected: ${reason}`, userId);
  }

  pushAudit({ type: 'return_rejected', orderId, reason });

  closeRejectReturnRefundModal();
  openRejectReturnSuccessModal(orderId, reason);
}
window.confirmAndExecuteRejectReturnRefund = confirmAndExecuteRejectReturnRefund;

function openRejectReturnSuccessModal(orderId, reason) {
  const modal = document.getElementById('rejectReturnSuccessModal');
  const title = document.getElementById('rejectReturnSuccessTitle');
  const msg = document.getElementById('rejectReturnSuccessMessage');

  if (title) title.textContent = 'Return/Refund Request Rejected';
  if (msg) {
    msg.innerHTML = `Return/refund request for order <strong>#${_escTextReturn(orderId)}</strong> has been rejected.<br><span style="font-size:0.8rem;color:var(--text3);margin-top:6px;display:inline-block">Reason: <strong>${_escTextReturn(reason)}</strong></span>`;
  }

  if (modal) modal.classList.add('open');
}
window.openRejectReturnSuccessModal = openRejectReturnSuccessModal;

function closeRejectReturnSuccessModal() {
  const modal = document.getElementById('rejectReturnSuccessModal');
  if (modal) modal.classList.remove('open');
}
window.closeRejectReturnSuccessModal = closeRejectReturnSuccessModal;

// ────────────────────────────────────────────────────────────
// ORDER DISPATCH & PAYMENT MANAGEMENT MODULE
// ────────────────────────────────────────────────────────────

function openAdminDispatchModal(orderId, nextStatus = 'shipped') {
  const allOrders = _getAllOrders();
  const order = allOrders.find(o => o.id === orderId);
  if (!order) {
    showToast('Order not found', 'error');
    return;
  }

  if (order.status === 'received' || order.status === 'cancelled') {
    showToast(`Cannot assign or edit courier: Order is already ${order.status}.`, 'error');
    return;
  }

  const pmLower = (order.payment_method || order.payment || '').toLowerCase();
  const isPickup = order.delivery_method === 'Store Pickup' || ['pickup', 'pay_on_pickup', 'pay-on-pickup'].includes(pmLower) || pmLower.includes('pickup');
  if (isPickup) {
    showToast('Cannot assign a courier to a Store Pickup / Pay on Pickup order.', 'error');
    return;
  }

  const modal = document.getElementById('adminDispatchModal');
  if (!modal) {
    setOrderStatus(orderId, nextStatus);
    return;
  }

  document.getElementById('dspTargetOrderId').value = orderId;
  document.getElementById('dspTargetStatus').value = nextStatus;
  document.getElementById('dspOrderId').textContent = orderId;

  const courierSelect = document.getElementById('dspCourierSelect');
  const trackingInput = document.getElementById('dspTrackingInput');
  const notesInput = document.getElementById('dspNotesInput');

  if (courierSelect) {
    courierSelect.value = order.courier || 'Digispex';
    if (!courierSelect.value) courierSelect.selectedIndex = 0;
  }
  if (trackingInput) {
    if (order.tracking_number) {
      trackingInput.value = order.tracking_number;
    } else {
      autoGenTrackingNum();
    }
  }
  if (notesInput) {
    notesInput.value = order.dispatch_notes || '';
  }

  const confirmBtn = document.getElementById('dspConfirmBtn');
  if (confirmBtn) {
    confirmBtn.textContent = nextStatus === 'ready_for_pickup' ? 'Mark Ready for Pickup' : 'Confirm & Mark Shipped';
  }

  modal.classList.add('open');
}

function closeAdminDispatchModal() {
  const modal = document.getElementById('adminDispatchModal');
  if (modal) modal.classList.remove('open');
}

function autoGenTrackingNum() {
  const courier = document.getElementById('dspCourierSelect')?.value || 'Digispex';
  const prefixMap = {
    'Digispex': 'DSPX',
    'Store Pickup': 'PK'
  };
  const prefix = prefixMap[courier] || 'DSPX';
  const randomNum = Math.floor(10000000 + Math.random() * 90000000);
  const genNum = `${prefix}-${randomNum}PH`;
  const input = document.getElementById('dspTrackingInput');
  if (input) input.value = genNum;
  return genNum;
}

function onCourierSelectChange(val) {
  const trkWrap = document.getElementById('dspTrackingInput');
  if (trkWrap && !trkWrap.value) {
    autoGenTrackingNum();
  }
}

async function confirmAdminDispatch() {
  const orderId = document.getElementById('dspTargetOrderId')?.value;
  if (!orderId) return;

  const allOrders = _getAllOrders();
  const order = allOrders.find(o => o.id === orderId);
  if (order) {
    if (order.status === 'received' || order.status === 'cancelled') {
      showToast(`Cannot assign or edit courier: Order is already ${order.status}.`, 'error');
      closeAdminDispatchModal();
      return;
    }

    const pmLower = (order.payment_method || order.payment || '').toLowerCase();
    const isPickup = order.delivery_method === 'Store Pickup' || ['pickup', 'pay_on_pickup', 'pay-on-pickup'].includes(pmLower) || pmLower.includes('pickup');
    if (isPickup) {
      showToast('Cannot assign a courier to a Pay on Pickup / Store Pickup order.', 'error');
      closeAdminDispatchModal();
      return;
    }
  }

  const nextStatus = document.getElementById('dspTargetStatus')?.value || 'shipped';
  const courier = document.getElementById('dspCourierSelect')?.value || 'Digispex';
  let trackingNum = document.getElementById('dspTrackingInput')?.value.trim();
  const notes = document.getElementById('dspNotesInput')?.value.trim();

  if (!trackingNum && courier !== 'Store Pickup') {
    autoGenTrackingNum();
    trackingNum = document.getElementById('dspTrackingInput')?.value.trim();
  }

  _mutateOrder(orderId, o => {
    o.courier = courier;
    if (trackingNum) o.tracking_number = trackingNum;
    if (notes) o.dispatch_notes = notes;
    if (nextStatus === 'shipped') o.shippedAt = new Date().toISOString();
    if (nextStatus === 'ready_for_pickup') o.readyAt = new Date().toISOString();
  });

  closeAdminDispatchModal();

  // Call setOrderStatus which records audit and syncs to cloud
  await setOrderStatus(orderId, nextStatus);

  pushAudit({
    type: 'shipment_dispatched',
    orderId,
    courier,
    tracking: trackingNum || 'N/A'
  });

  showToast(`Order ${orderId} dispatched via ${courier} (Tracking: ${trackingNum || 'N/A'})`, 'success');
}

async function adminUpdatePaymentStatus(orderId, newPayStatus) {
  if (!orderId || !newPayStatus) return;

  const allOrders = _getAllOrders();
  const order = allOrders.find(o => o.id === orderId);
  if (order && (order.status === 'received' || order.status === 'cancelled')) {
    showToast(`Payment status cannot be changed: Order is already ${order.status}.`, 'error');
    return;
  }

  _mutateOrder(orderId, o => {
    o.payment_status = newPayStatus;
    if (newPayStatus === 'paid') o.paidAt = new Date().toISOString();
  });

  renderOrders();

  // Sync to Supabase
  if (typeof SB !== 'undefined' && SB.updatePaymentStatus) {
    try {
      await SB.updatePaymentStatus(orderId, newPayStatus);
    } catch (e) {
      console.warn('[Admin] Failed to sync payment status update:', e);
    }
  }

  pushAudit({
    type: 'payment_status_updated',
    orderId,
    newStatus: newPayStatus
  });

  showToast(`Payment status updated to ${newPayStatus.toUpperCase()} for order ${orderId}`, 'success');
}

window.openOrderDetails = openOrderDetails;
window.adminApproveCancellation = adminApproveCancellation;
window.adminRejectCancellation = adminRejectCancellation;
window.openAdminDispatchModal = openAdminDispatchModal;
window.closeAdminDispatchModal = closeAdminDispatchModal;
window.confirmAdminDispatch = confirmAdminDispatch;
window.autoGenTrackingNum = autoGenTrackingNum;
window.onCourierSelectChange = onCourierSelectChange;
window.adminUpdatePaymentStatus = adminUpdatePaymentStatus;




// ────────────────────────────────────────────────────────────
// ITEM MASTERLIST WITH COMPATIBILITY & SESSIONS LOGIC
// ────────────────────────────────────────────────────────────

let _sessionInterestLoading = false;

async function fetchSessionInterestData() {
  if (typeof window._dsSessionInterest === 'undefined') {
    window._dsSessionInterest = { carts: {}, builds: {} };
  }

  // 1. Always compile what's in localStorage (covers same-device sessions)
  _compileLocalSessionInterest();
  const cartsMap = { ...window._dsSessionInterest.carts };
  const buildsMap = { ...window._dsSessionInterest.builds };

  if (!window.SBClient) {
    window._dsSessionInterest.carts = cartsMap;
    window._dsSessionInterest.builds = buildsMap;
    return;
  }

  try {
    // 2. Derive order interest from the global orders table
    const orders = (typeof window._adminOrders !== 'undefined' && window._adminOrders.length)
      ? window._adminOrders
      : await (async () => {
        if (typeof SB !== 'undefined' && SB.pullAllOrders) return await SB.pullAllOrders();
        return [];
      })();

    orders.forEach(o => {
      if (o.status === 'cancelled') return; // skip cancelled orders

      // items may come as a raw JSON string from Supabase JSONB columns
      let itemsArr = o.items;
      if (typeof itemsArr === 'string') {
        try { itemsArr = JSON.parse(itemsArr); } catch { itemsArr = []; }
      }
      if (!Array.isArray(itemsArr)) itemsArr = [];

      itemsArr.forEach(item => {
        const pid = String(item.productId || item.product_id || item.id || '');
        if (!pid) return;
        const qty = parseInt(item.qty) || 1;
        cartsMap[pid] = (cartsMap[pid] || 0) + qty;
      });
    });

    // 3. Try reading builds (usually also RLS-restricted, best-effort)
    const buildRes = await window.SBClient.from('builds').select('slots');
    if (buildRes.data && buildRes.data.length > 0) {
      buildRes.data.forEach(row => {
        const slots = typeof row.slots === 'string' ? JSON.parse(row.slots) : (row.slots || {});
        Object.values(slots).forEach(pid => {
          if (pid) {
            const key = String(pid);
            buildsMap[key] = (buildsMap[key] || 0) + 1;
          }
        });
      });
    }
  } catch (e) {
    console.warn('[Admin] fetchSessionInterestData error, using local + order fallback:', e);
  }

  window._dsSessionInterest.carts = cartsMap;
  window._dsSessionInterest.builds = buildsMap;
  console.log('[Admin] Session interest compiled. Cart entries:', Object.keys(cartsMap).length);
}


function _compileLocalSessionInterest() {
  const cartsMap = {};
  const buildsMap = {};

  // Loop through localStorage keys to extract all carts and builds
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;

    if (key.endsWith('_cart')) {
      try {
        const cart = JSON.parse(localStorage.getItem(key) || '[]');
        cart.forEach(item => {
          if (item.productId) {
            const pid = String(item.productId);
            const qty = parseInt(item.qty) || 1;
            cartsMap[pid] = (cartsMap[pid] || 0) + qty;
          }
        });
      } catch (e) { }
    } else if (key.endsWith('_build')) {
      try {
        const build = JSON.parse(localStorage.getItem(key) || '{}');
        Object.values(build).forEach(pid => {
          if (pid) {
            const idStr = String(pid);
            buildsMap[idStr] = (buildsMap[idStr] || 0) + 1;
          }
        });
      } catch (e) { }
    }
  }

  window._dsSessionInterest.carts = cartsMap;
  window._dsSessionInterest.builds = buildsMap;
}

function switchInventorySubtab(subtab) {
  const isStock = subtab === 'stock';
  const isMaster = subtab === 'masterlist';
  const isLog = subtab === 'log';

  const btnStock = document.getElementById('btnSubtabStock');
  const btnMaster = document.getElementById('btnSubtabMasterlist');
  const btnLog = document.getElementById('btnSubtabLog');

  if (btnStock) {
    btnStock.classList.toggle('active', isStock);
    btnStock.style.color = isStock ? 'var(--text)' : 'var(--text3)';
    btnStock.style.fontWeight = isStock ? '600' : '500';
  }
  if (btnMaster) {
    btnMaster.classList.toggle('active', isMaster);
    btnMaster.style.color = isMaster ? 'var(--text)' : 'var(--text3)';
    btnMaster.style.fontWeight = isMaster ? '600' : '500';
  }
  if (btnLog) {
    btnLog.classList.toggle('active', isLog);
    btnLog.style.color = isLog ? 'var(--text)' : 'var(--text3)';
    btnLog.style.fontWeight = isLog ? '600' : '500';
  }

  const stockContainer = document.getElementById('invStockContainer');
  const masterContainer = document.getElementById('invMasterlistContainer');
  const logContainer = document.getElementById('invLogContainer');

  if (stockContainer) stockContainer.style.display = isStock ? '' : 'none';
  if (masterContainer) masterContainer.style.display = isMaster ? '' : 'none';
  if (logContainer) logContainer.style.display = isLog ? '' : 'none';

  if (isMaster) {
    renderMasterlistTable(true);
  } else if (isLog) {
    renderInventoryLog();
  }
}



function openItemReportModal(productId) {
  const products = allProducts();
  const p = products.find(x => x.id === productId);
  if (!p) return;

  document.getElementById('invReportModalTitle').textContent = `Item Report Summary: ${p.name}`;

  const log = readLS(AUDIT_KEY) || [];
  const invLogs = log.filter(entry =>
    entry.productId === productId &&
    (entry.type === 'stock_adjustment' ||
      entry.type === 'stock_in' ||
      entry.type === 'product_added' ||
      entry.type === 'product_updated' ||
      entry.type === 'status_change')
  );

  const tbody = document.getElementById('invReportModalBody');
  if (invLogs.length === 0) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="4">No log entries for this item.</td></tr>';
  } else {
    tbody.innerHTML = invLogs.sort((a, b) => new Date(b.ts || b._ts || Date.now()) - new Date(a.ts || a._ts || Date.now())).map(entry => {
      const d = new Date(entry.ts || entry._ts || Date.now());
      const dateStr = formatMMDDYYYY(d);
      const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

      let action = '';
      let qtyChange = '—';
      let notes = '—';

      if (entry.type === 'product_added') {
        action = '<span style="color:var(--accent);font-weight:600">Product Added</span>';
        qtyChange = entry.stockQty !== undefined ? `Initial: ${entry.stockQty}` : '—';
        notes = `Category: ${entry.category || 'N/A'}`;
      } else if (entry.type === 'product_updated') {
        action = '<span style="color:var(--blue);font-weight:600">Product Updated</span>';
        notes = `Category: ${entry.category || 'N/A'}`;
      } else if (entry.type === 'stock_adjustment') {
        action = '<span style="color:var(--yellow);font-weight:600">Stock Adjusted</span>';
        const v = entry.variance;
        const vStr = v > 0 ? `+${v}` : v;
        qtyChange = `<span style="color:${v > 0 ? 'var(--green)' : 'var(--red)'};font-weight:600">${vStr}</span> (Now: ${entry.newQty})`;
        notes = `${entry.reason || 'Manual'} — ${entry.notes || 'None'}`;
      } else if (entry.type === 'stock_in') {
        action = '<span style="color:#10b981;font-weight:700">Stock In (Delivery)</span>';
        const v = entry.quantityAdded || entry.variance || 0;
        qtyChange = `<span style="color:var(--green);font-weight:700">+${v}</span> (Now: ${entry.newQty})`;
        notes = `Supplier: ${entry.supplier || 'N/A'} | DR: ${entry.referenceNo || 'N/A'}`;
      } else if (entry.type === 'status_change') {
        action = '<span style="color:var(--text);font-weight:600">Status Change</span>';
        notes = `Changed from ${entry.oldStatus || 'unknown'} to ${entry.newStatus || 'unknown'}`;
      }

      return `
        <tr>
          <td style="color:var(--text2);font-size:0.85rem">${dateStr}<br><span style="font-size:0.75rem">${timeStr}</span></td>
          <td>${action}</td>
          <td>${qtyChange}</td>
          <td style="color:var(--text3);font-size:0.85rem">${notes}</td>
        </tr>
      `;
    }).join('');
  }

  document.getElementById('invReportModal').classList.add('open');
}

function renderInventoryLog() {
  const tbody = document.getElementById('invLogTableBody');
  if (!tbody) return;

  const log = readLS(AUDIT_KEY) || [];
  const products = allProducts();
  const invLogs = log.filter(entry =>
    entry.type === 'stock_adjustment' ||
    entry.type === 'stock_in' ||
    entry.type === 'product_added' ||
    entry.type === 'product_updated' ||
    entry.type === 'status_change'
  );

  const productStats = {};

  products.forEach(p => {
    productStats[p.id] = {
      name: p.name,
      cat: p.cat,
      itemsIn: 0,
      itemsOut: 0,
      currentStock: typeof INVENTORY !== 'undefined' ? INVENTORY.getQty(p.id) : 0
    };
  });

  invLogs.forEach(entry => {
    if (!entry.productId || !productStats[entry.productId]) return;

    if (entry.type === 'stock_in' && entry.quantityAdded) {
      productStats[entry.productId].itemsIn += entry.quantityAdded;
    } else if (entry.type === 'stock_adjustment' && entry.variance) {
      if (entry.variance > 0) {
        productStats[entry.productId].itemsIn += entry.variance;
      } else {
        productStats[entry.productId].itemsOut += Math.abs(entry.variance);
      }
    } else if (entry.type === 'product_added' && entry.stockQty) {
      productStats[entry.productId].itemsIn += entry.stockQty;
    }
  });

  const sortedProducts = Object.keys(productStats).map(k => ({ id: k, ...productStats[k] })).sort((a, b) => a.name.localeCompare(b.name));

  const q = (document.getElementById('invLogSearchInput')?.value || '').toLowerCase().trim();
  const cat = document.getElementById('invLogCatFilter')?.value || 'All';

  let filteredProducts = sortedProducts;
  if (q || cat !== 'All') {
    filteredProducts = filteredProducts.filter(p => {
      const matchQ = !q || (p.name && p.name.toLowerCase().includes(q)) || (p.cat && p.cat.toLowerCase().includes(q));
      const matchC = cat === 'All' || p.cat === cat;
      return matchQ && matchC;
    });
  }

  const countEl = document.getElementById('invLogCount');
  if (countEl) {
    countEl.textContent = `${filteredProducts.length} ${filteredProducts.length === 1 ? 'item' : 'items'}`;
  }

  if (filteredProducts.length === 0) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="5">No products match your search.</td></tr>';
    return;
  }

  tbody.innerHTML = filteredProducts.map(p => {
    return `
      <tr style="cursor:pointer" onclick="openItemReportModal('${p.id}')">
        <td style="font-weight:600; color:var(--accent)">${p.name}</td>
        <td><span class="cat-tag">${p.cat}</span></td>
        <td style="color:var(--green);font-weight:600">${p.itemsIn}</td>
        <td style="color:var(--red);font-weight:600">${p.itemsOut}</td>
        <td style="font-weight:600">${p.currentStock !== null ? p.currentStock : 'N/A'}</td>
      </tr>
    `;
  }).join('');
}

async function renderMasterlistTable() {
  const tbody = document.getElementById('masterlistTableBody');
  if (!tbody) return;

  const q = (document.getElementById('masterSearchInput')?.value || '').toLowerCase();
  const cat = document.getElementById('masterCatFilter')?.value || 'All';

  const products = allProducts();
  const imgs = getCustomImages();

  const filtered = products.filter(p => {
    let variants = [];
    try {
      if (Array.isArray(p.variants)) variants = p.variants;
      else if (typeof p.variants === 'string' && p.variants.trim().startsWith('[')) variants = JSON.parse(p.variants);
    } catch (e) { variants = []; }

    const vMatch = variants.some(v => {
      const capStr = v.capacity ? (_fmtCap(v.capacity) + ' ' + v.capacity + 'gb ' + v.capacity + 'tb') : '';
      const nameStr = (v.name || v.label || '').toLowerCase();
      return capStr.toLowerCase().includes(q) || nameStr.includes(q);
    });

    const mQ = !q || p.name.toLowerCase().includes(q) || p.specs.toLowerCase().includes(q) || (p.socket && p.socket.toLowerCase().includes(q)) || vMatch;
    const mC = cat === 'All' || p.cat === cat;

    return mQ && mC;
  });

  if (!filtered.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="5">No products match your filters.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(p => {
    const imgSrc = imgs[p.id] || p.image || p.imageUrl || p.image_url;
    const thumb = imgSrc
      ? `<img src="${imgSrc}" style="width:36px;height:36px;object-fit:cover;border-radius:6px;display:block;" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
      : '';
    const placeholder = `<div style="width:36px;height:36px;display:flex;align-items:center;justify-content:center;font-family:'JetBrains Mono',monospace;font-size:0.48rem;font-weight:700;text-transform:uppercase;color:var(--accent);letter-spacing:0.5px;text-align:center;line-height:1.2;background:var(--s2);border-radius:6px">${p.cat.slice(0, 3).toUpperCase()}</div>`;

    // 1. Variants & Pricing List
    let variants = [];
    try {
      if (Array.isArray(p.variants)) variants = p.variants;
      else if (typeof p.variants === 'string' && p.variants.trim().startsWith('[')) variants = JSON.parse(p.variants);
    } catch (e) { variants = []; }

    let variantsHtml = '';
    if (variants && variants.length > 0) {
      variantsHtml = `
        <div class="master-variant-list">
          <div style="font-size:0.67rem;font-weight:700;color:#a855f7;text-transform:uppercase;letter-spacing:0.5px;display:flex;align-items:center;gap:4px;margin-bottom:2px">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>
            ${variants.length} Option${variants.length > 1 ? 's' : ''}
          </div>
          <div style="display:flex;flex-direction:column;gap:3px">
            ${variants.map(v => {
        const capLabel = v.capacity ? _fmtCap(v.capacity) : (v.name || v.label || 'Option');
        const priceNum = Number(v.price_php || v.price || 0);
        const vStock = v.stock !== undefined ? Number(v.stock) : (v.qty !== undefined ? Number(v.qty) : (p.stockQty !== undefined ? p.stockQty : 50));
        const stockColor = vStock <= 0 ? 'var(--red)' : vStock <= 10 ? 'var(--yellow)' : 'var(--green)';
        return `
                <div class="master-variant-chip" style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                  <span class="var-cap">${capLabel}</span>
                  <span class="var-price">₱${priceNum.toLocaleString()}</span>
                  <span class="var-stock" style="color:${stockColor};font-size:0.7rem;font-weight:700;background:rgba(255,255,255,0.05);padding:1px 6px;border-radius:4px">${vStock} left</span>
                </div>
              `;
      }).join('')}
          </div>
        </div>
      `;
    } else {
      const basePrice = Number(p.pricePHP || p.price_php || p.price || 0);
      variantsHtml = `
        <div>
          <div style="font-size:0.84rem;font-weight:700;color:var(--text);font-family:'JetBrains Mono',monospace">₱${basePrice.toLocaleString()}</div>
          <div style="font-size:0.68rem;color:var(--text3);margin-top:2px">Single Model</div>
        </div>
      `;
    }

    // 2. Compatibility Specs Badge Generation
    const compatBadges = [];
    if (p.socket && ['CPU', 'Motherboard'].includes(p.cat)) {
      compatBadges.push(`<span class="master-spec-badge socket-badge">socket: ${p.socket}</span>`);
    }
    if (p.memType && ['CPU', 'Motherboard', 'RAM'].includes(p.cat)) {
      compatBadges.push(`<span class="master-spec-badge mem-badge">ram: ${p.memType}</span>`);
    }
    if (p.form_factor && ['Motherboard', 'Case'].includes(p.cat)) {
      compatBadges.push(`<span class="master-spec-badge form-badge">factor: ${p.form_factor}</span>`);
    }
    if (p.supported_form_factors && ['Case', 'GPU'].includes(p.cat)) {
      const list = p.supported_form_factors.split(',').map(s => s.trim());
      list.forEach(item => {
        if (item) compatBadges.push(`<span class="master-spec-badge form-badge">fits: ${item}</span>`);
      });
    }

    const compatHtml = compatBadges.length > 0
      ? compatBadges.join('')
      : `<span style="color:var(--text3);font-size:0.75rem">No specific compatibility restrictions</span>`;

    // 3. Physical Dimensions & Power Draw
    const physList = [];
    if (p.wattage) {
      if (p.cat === 'PSU') {
        physList.push(`capacity: ${p.wattage}W`);
      } else {
        physList.push(`draw: ${p.wattage}W`);
      }
    }
    if (p.length_mm) {
      physList.push(`length: ${p.length_mm}mm`);
    }
    if (p.max_gpu_length) {
      physList.push(`gpu clearance: ${p.max_gpu_length}mm`);
    }

    const physHtml = physList.length > 0
      ? physList.map(item => `<div style="font-size:0.72rem;font-family:'JetBrains Mono',monospace;color:var(--text2)">${item}</div>`).join('')
      : `<span style="color:var(--text3);font-size:0.75rem">N/A</span>`;

    return `<tr>
      <td>
        <div style="display:flex;align-items:center;gap:0.65rem">
          ${thumb}${!imgSrc ? placeholder : `<div style="display:none">${placeholder}</div>`}
          <div>
            <div class="prod-name" style="font-weight:600">${p.name}</div>
            <div class="prod-specs" style="font-size:0.7rem;color:var(--text3);margin-top:2px">${p.specs.length > 55 ? p.specs.slice(0, 55) + '…' : p.specs}</div>
          </div>
        </div>
      </td>
      <td><span class="cat-tag">${p.cat}</span></td>
      <td>${variantsHtml}</td>
      <td>
        <div style="display:flex;flex-wrap:wrap;gap:2px">${compatHtml}</div>
      </td>
      <td>
        <div>${physHtml}</div>
      </td>
    </tr>`;
  }).join('');
}

window.addEventListener('ds_data_synced', () => {
  if (typeof renderTable === 'function') renderTable();
  if (typeof renderStats === 'function') renderStats();
  if (typeof renderShipments === 'function') renderShipments();
  // Re-fetch orders unless a cancellation action is protecting the optimistic update
  if (!window._adminOrdersLocked && typeof SB !== 'undefined' && SB.pullAllOrders) {
    SB.pullAllOrders().then((orders) => {
      if (orders && orders.length) window._adminOrders = orders;
      if (typeof renderOrders === 'function') renderOrders();
    });
  } else if (!window._adminOrdersLocked && typeof renderOrders === 'function') {
    renderOrders();
  }
  if (typeof renderMasterlistTable === 'function') {
    const masterContainer = document.getElementById('invMasterlistContainer');
    if (masterContainer && masterContainer.style.display !== 'none') {
      renderMasterlistTable(true);
    }
  }
});
window.addEventListener('ds_new_order', async (e) => {
  console.log('[ADMIN] New order arrived:', e.detail ? e.detail.id : '');
  const newOrder = e.detail;
  if (newOrder && newOrder.id && typeof _recordUnseenOrder === 'function') {
    _recordUnseenOrder(newOrder.id);
  }
  if (typeof playNotificationChime === 'function') {
    playNotificationChime();
  }
  if (!window._adminOrdersLocked && typeof SB !== 'undefined' && SB.pullAllOrders) {
    const orders = await SB.pullAllOrders();
    if (orders && orders.length) window._adminOrders = orders;
    const currentActiveTab = document.querySelector('.admin-tab.active')?.dataset?.tab;
    if (currentActiveTab === 'orders' && typeof renderOrders === 'function') {
      renderOrders();
    }
  }
  if (typeof _refreshOrdersTabBadge === 'function') _refreshOrdersTabBadge();
  if (typeof _refreshBell === 'function') _refreshBell();
});

window.addEventListener('ds_order_updated', async (e) => {
  const order = e.detail;
  if (!order || (!order.id && !order.orderId)) return;
  const orderId = order.id || order.orderId;
  console.log('[ADMIN] Realtime order update received:', orderId, order.status);
  if (window._adminOrders && window._adminOrders.length) {
    const o = window._adminOrders.find(item => item && item.id === orderId);
    if (o) {
      o.status = order.status || o.status;
      if (order.shipped_at || order.shippedAt) o.shippedAt = order.shipped_at || order.shippedAt;
      if (order.delivered_at || order.deliveredAt) o.deliveredAt = order.delivered_at || order.deliveredAt;
      if (order.received_at || order.receivedAt) o.receivedAt = order.received_at || order.receivedAt;
      if (order.cancelled_at || order.cancelledAt) o.cancelledAt = order.cancelled_at || order.cancelledAt;
      if (order.tracking_number || order.trackingNumber) o.tracking_number = order.tracking_number || order.trackingNumber;
    }
  }
  _mutateOrder(orderId, o => {
    o.status = order.status || o.status;
    if (order.shipped_at || order.shippedAt) o.shippedAt = order.shipped_at || order.shippedAt;
    if (order.delivered_at || order.deliveredAt) o.deliveredAt = order.delivered_at || order.deliveredAt;
    if (order.received_at || order.receivedAt) o.receivedAt = order.received_at || order.receivedAt;
    if (order.cancelled_at || order.cancelledAt) o.cancelledAt = order.cancelled_at || order.cancelledAt;
    if (order.tracking_number || order.trackingNumber) o.tracking_number = order.tracking_number || order.trackingNumber;
  });
  if (typeof renderOrders === 'function') renderOrders();
  if (typeof renderShipments === 'function') renderShipments();
  if (typeof _refreshOrdersTabBadge === 'function') _refreshOrdersTabBadge();
});

let chartSalesInstance = null;
let chartStocksInstance = null;

let _activeAnalyticsSubtab = 'charts';

function switchAnalyticsSubtab(tab) {
  _activeAnalyticsSubtab = tab || 'charts';

  const tabs = [
    { id: 'btnSubtabCharts', view: 'analyticsViewCharts', key: 'charts' },
    { id: 'btnSubtabSales', view: 'analyticsViewSales', key: 'sales' },
    { id: 'btnSubtabInventory', view: 'analyticsViewInventory', key: 'inventory' },
    { id: 'btnSubtabTransactions', view: 'analyticsViewTransactions', key: 'transactions' }
  ];

  tabs.forEach(t => {
    const btn = document.getElementById(t.id);
    const view = document.getElementById(t.view);
    const isActive = t.key === _activeAnalyticsSubtab;
    if (btn) {
      btn.style.background = isActive ? 'var(--accent)' : 'var(--s2)';
      btn.style.color = isActive ? '#fff' : 'var(--text2)';
      btn.style.borderColor = isActive ? 'var(--accent)' : 'var(--border)';
    }
    if (view) {
      view.style.display = isActive ? 'block' : 'none';
    }
  });

  const statusWrap = document.getElementById('repStatusFilterWrap');
  const catWrap = document.getElementById('repCategoryFilterWrap');
  const chartIntervalWrap = document.getElementById('analyticsChartGroupingWrap');

  if (statusWrap) statusWrap.style.display = (_activeAnalyticsSubtab === 'sales' || _activeAnalyticsSubtab === 'transactions') ? 'flex' : 'none';
  if (catWrap) catWrap.style.display = (_activeAnalyticsSubtab === 'inventory' || _activeAnalyticsSubtab === 'sales') ? 'flex' : 'none';
  if (chartIntervalWrap) chartIntervalWrap.style.display = (_activeAnalyticsSubtab === 'charts') ? 'flex' : 'none';

  renderActiveReport();
}
window.switchAnalyticsSubtab = switchAnalyticsSubtab;

function onReportPeriodChange(val) {
  const dStartInput = document.getElementById('repDateStart');
  const dEndInput = document.getElementById('repDateEnd');
  const now = new Date();
  const toIsoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  if (val === 'today') {
    if (dStartInput) dStartInput.value = toIsoDate(now);
    if (dEndInput) dEndInput.value = toIsoDate(now);
  } else if (val === 'week') {
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    if (dStartInput) dStartInput.value = toIsoDate(sevenDaysAgo);
    if (dEndInput) dEndInput.value = toIsoDate(now);
  } else if (val === 'month') {
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    if (dStartInput) dStartInput.value = toIsoDate(firstDay);
    if (dEndInput) dEndInput.value = toIsoDate(now);
  } else if (val === 'last_month') {
    const firstDayLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastDayLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);
    if (dStartInput) dStartInput.value = toIsoDate(firstDayLastMonth);
    if (dEndInput) dEndInput.value = toIsoDate(lastDayLastMonth);
  } else if (val === 'year') {
    const firstDayYear = new Date(now.getFullYear(), 0, 1);
    if (dStartInput) dStartInput.value = toIsoDate(firstDayYear);
    if (dEndInput) dEndInput.value = toIsoDate(now);
  } else if (val === 'all') {
    if (dStartInput) dStartInput.value = '';
    if (dEndInput) dEndInput.value = '';
  }
  renderActiveReport();
}
window.onReportPeriodChange = onReportPeriodChange;

function onReportDateInputChange() {
  const periodSel = document.getElementById('repPeriodFilter');
  if (periodSel) periodSel.value = 'custom';
  renderActiveReport();
}
window.onReportDateInputChange = onReportDateInputChange;

function _getFilteredOrders() {
  const orders = _getAllOrders();
  const period = document.getElementById('repPeriodFilter')?.value || 'month';
  const statusFilter = document.getElementById('repStatusFilter')?.value || 'all';
  const catFilter = document.getElementById('repCategoryFilter')?.value || 'All';
  const dStart = document.getElementById('repDateStart')?.value;
  const dEnd = document.getElementById('repDateEnd')?.value;

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  return orders.filter(o => {
    const orderDate = new Date(o.orderDate || o.date || o.created_at || 0);
    const isOrderDateValid = !isNaN(orderDate.getTime());

    // If explicit calendar dates are selected, filter strictly by them
    if (dStart || dEnd) {
      if (dStart) {
        const start = new Date(dStart + 'T00:00:00');
        if (orderDate < start) return false;
      }
      if (dEnd) {
        const end = new Date(dEnd + 'T23:59:59');
        if (orderDate > end) return false;
      }
    } else if (period !== 'all') {
      if (period === 'today') {
        if (!isOrderDateValid || orderDate < startOfDay) return false;
      } else if (period === 'week') {
        const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        if (!isOrderDateValid || orderDate < sevenDaysAgo) return false;
      } else if (period === 'month') {
        const firstDayMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        if (!isOrderDateValid || orderDate < firstDayMonth) return false;
      } else if (period === 'last_month') {
        const firstDayLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const lastDayLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
        if (!isOrderDateValid || orderDate < firstDayLastMonth || orderDate > lastDayLastMonth) return false;
      } else if (period === 'year') {
        const firstDayYear = new Date(now.getFullYear(), 0, 1);
        if (!isOrderDateValid || orderDate < firstDayYear) return false;
      }
    }

    // Status filter
    const st = (o.status || '').toLowerCase();
    const paySt = (o.payment_status || '').toLowerCase();
    if (statusFilter === 'completed') {
      if (st !== 'delivered' && st !== 'received' && paySt !== 'paid') return false;
    } else if (statusFilter === 'processing') {
      if (st !== 'processing' && st !== 'shipped' && st !== 'confirmed' && st !== 'ready_for_pickup' && st !== 'ready_to_pickup') return false;
    } else if (statusFilter === 'pending') {
      if (st !== 'pending' && st !== 'pending_verification') return false;
    } else if (statusFilter === 'cancelled') {
      if (st !== 'cancelled') return false;
    }

    // Category filter
    if (catFilter !== 'All') {
      const items = Array.isArray(o.items) ? o.items : [];
      const hasCat = items.some(i => (i.category || i.cat) === catFilter);
      if (!hasCat) return false;
    }

    return true;
  });
}

function renderSalesReport() {
  const filteredOrders = _getFilteredOrders();
  const completedOrders = filteredOrders.filter(o => o.status !== 'cancelled' && (o.status === 'delivered' || o.status === 'received' || o.payment_status === 'paid'));

  const grossRev = completedOrders.reduce((sum, o) => {
    const val = typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : (Number(o.total) || 0);
    return sum + val;
  }, 0);

  const completedCount = completedOrders.length;
  const totalOrdersCount = filteredOrders.length;
  const aov = completedCount > 0 ? Math.round(grossRev / completedCount) : 0;

  let totalItemsSold = 0;
  const productSalesMap = {};
  const paymentMethodMap = {};

  completedOrders.forEach(o => {
    const items = Array.isArray(o.items) ? o.items : [];
    items.forEach(i => {
      const qty = Number(i.qty) || 1;
      totalItemsSold += qty;
      const pid = i.productId || i.id || i.name || 'Unknown';
      const pName = i.name || pid;
      const pCat = i.category || i.cat || 'Components';
      const itemPrice = _resolveAdminItemPhpPrice(i, o);
      const lineTotal = itemPrice * qty;

      if (!productSalesMap[pid]) {
        productSalesMap[pid] = { id: pid, name: pName, cat: pCat, qtySold: 0, totalRevenue: 0 };
      }
      productSalesMap[pid].qtySold += qty;
      productSalesMap[pid].totalRevenue += lineTotal;
    });

    const pm = (o.payment || o.payment_method || 'cod').toLowerCase();
    const pmLabels = { cod: 'Cash on Delivery', gcash: 'GCash', paymaya: 'Maya', maya: 'Maya', pickup: 'Store Pickup', pay_on_pickup: 'Store Pickup', bank_transfer: 'Bank Transfer' };
    const pmLabel = pmLabels[pm] || pm.toUpperCase();
    const orderTotal = typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : (Number(o.total) || 0);

    if (!paymentMethodMap[pmLabel]) {
      paymentMethodMap[pmLabel] = { count: 0, volume: 0 };
    }
    paymentMethodMap[pmLabel].count += 1;
    paymentMethodMap[pmLabel].volume += orderTotal;
  });

  // Update KPI Cards
  const elGross = document.getElementById('repSalesGrossRev');
  if (elGross) elGross.textContent = peso(grossRev);
  const elComp = document.getElementById('repSalesCompletedOrders');
  if (elComp) elComp.textContent = completedCount.toLocaleString();
  const elTotSub = document.getElementById('repSalesTotalOrdersSub');
  if (elTotSub) elTotSub.textContent = `${totalOrdersCount.toLocaleString()} total orders placed`;
  const elAov = document.getElementById('repSalesAov');
  if (elAov) elAov.textContent = peso(aov);
  const elItems = document.getElementById('repSalesItemsSold');
  if (elItems) elItems.textContent = totalItemsSold.toLocaleString();

  // Top Products Table
  const topProducts = Object.values(productSalesMap).sort((a, b) => b.totalRevenue - a.totalRevenue);
  const elTopCount = document.getElementById('repTopProductsCount');
  if (elTopCount) elTopCount.textContent = `${topProducts.length} products`;

  const tbodyTop = document.getElementById('repSalesTopProductsTbody');
  if (tbodyTop) {
    if (!topProducts.length) {
      tbodyTop.innerHTML = '<tr class="empty-row"><td colspan="5" style="text-align:center;padding:1.5rem;color:var(--text3)">No sales records found for the selected period/filter.</td></tr>';
    } else {
      tbodyTop.innerHTML = topProducts.slice(0, 15).map((p, idx) => {
        return `<tr>
          <td style="font-weight:700;color:var(--text3)">#${idx + 1}</td>
          <td><span style="font-weight:600;color:var(--text)">${p.name}</span></td>
          <td><span style="font-size:0.75rem;padding:2px 8px;border-radius:4px;background:rgba(255,255,255,0.06);color:var(--text2)">${p.cat}</span></td>
          <td style="font-weight:600">${p.qtySold.toLocaleString()}</td>
          <td style="text-align:right;font-weight:700;color:var(--accent)">${peso(p.totalRevenue)}</td>
        </tr>`;
      }).join('');
    }
  }

  // Payment Methods Breakdown Table
  const tbodyPm = document.getElementById('repSalesByPaymentTbody');
  if (tbodyPm) {
    const pmEntries = Object.entries(paymentMethodMap);
    if (!pmEntries.length) {
      tbodyPm.innerHTML = '<tr class="empty-row"><td colspan="3" style="text-align:center;padding:1.5rem;color:var(--text3)">No payment records.</td></tr>';
    } else {
      tbodyPm.innerHTML = pmEntries.map(([method, data]) => {
        return `<tr>
          <td><span style="font-weight:600">${method}</span></td>
          <td>${data.count.toLocaleString()}</td>
          <td style="text-align:right;font-weight:700;color:var(--green)">${peso(data.volume)}</td>
        </tr>`;
      }).join('');
    }
  }
}

function renderInventoryReport() {
  const products = allProducts();
  const catFilter = document.getElementById('repCategoryFilter')?.value || 'All';

  let stockData = {};
  try { stockData = JSON.parse(localStorage.getItem('ds_stock') || '{}'); } catch { }
  let invData = {};
  try { invData = JSON.parse(localStorage.getItem('ds_inv') || '{}'); } catch { }

  const filteredProducts = catFilter === 'All' ? products : products.filter(p => (p.cat || p.category) === catFilter);

  let totalSkus = filteredProducts.length;
  let totalStockUnits = 0;
  let totalAssetVal = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  const categoryMap = {};

  const detailedRows = filteredProducts.map(p => {
    const pid = p.id || p.productId;
    const cat = p.cat || p.category || 'General';
    const phpPrice = p.price_php || (p.price ? Math.round(p.price * 57) : 0);

    const invItem = invData[pid];
    let qty = 50;
    if (invItem !== undefined) {
      qty = typeof invItem === 'number' ? invItem : (invItem.qty !== undefined ? invItem.qty : 50);
    }

    const explicitStatus = stockData[pid] || 'normal';
    let statusLabel = 'In Stock';
    let statusColor = '#10b981';

    if (explicitStatus === 'outofstock' || qty <= 0) {
      statusLabel = 'Out of Stock';
      statusColor = '#ef4444';
      outOfStockCount++;
    } else if (explicitStatus === 'lowstock' || qty <= 10) {
      statusLabel = 'Low Stock';
      statusColor = '#f59e0b';
      lowStockCount++;
    } else if (explicitStatus === 'sale') {
      statusLabel = 'On Sale';
      statusColor = '#3b82f6';
    }

    const lineVal = phpPrice * qty;
    totalStockUnits += qty;
    totalAssetVal += lineVal;

    if (!categoryMap[cat]) {
      categoryMap[cat] = { skus: 0, units: 0, value: 0 };
    }
    categoryMap[cat].skus += 1;
    categoryMap[cat].units += qty;
    categoryMap[cat].value += lineVal;

    return {
      id: pid,
      name: p.name || pid,
      cat,
      price: phpPrice,
      qty,
      statusLabel,
      statusColor,
      totalVal: lineVal
    };
  });

  // Update KPI Cards
  const elSku = document.getElementById('repInvSkuCount');
  if (elSku) elSku.textContent = totalSkus.toLocaleString();
  const elUnits = document.getElementById('repInvStockUnits');
  if (elUnits) elUnits.textContent = totalStockUnits.toLocaleString();
  const elVal = document.getElementById('repInvAssetVal');
  if (elVal) elVal.textContent = peso(totalAssetVal);
  const elLow = document.getElementById('repInvLowStock');
  if (elLow) elLow.textContent = lowStockCount.toLocaleString();
  const elOut = document.getElementById('repInvOutStock');
  if (elOut) elOut.textContent = outOfStockCount.toLocaleString();

  // Detailed Inventory Table
  const elItemCount = document.getElementById('repInvItemCount');
  if (elItemCount) elItemCount.textContent = `${detailedRows.length} items`;
  const tbodyDetailed = document.getElementById('repInvDetailedTbody');
  if (tbodyDetailed) {
    if (!detailedRows.length) {
      tbodyDetailed.innerHTML = '<tr class="empty-row"><td colspan="6" style="text-align:center;padding:1.5rem;color:var(--text3)">No products in this category.</td></tr>';
    } else {
      tbodyDetailed.innerHTML = detailedRows.map(r => {
        return `<tr>
          <td><div style="font-weight:600;color:var(--text)">${r.name}</div><div style="font-size:0.7rem;color:var(--text3);font-family:'JetBrains Mono',monospace">${r.id}</div></td>
          <td><span style="font-size:0.75rem;padding:2px 8px;border-radius:4px;background:rgba(255,255,255,0.06);color:var(--text2)">${r.cat}</span></td>
          <td style="color:var(--text2)">${peso(r.price)}</td>
          <td style="font-weight:700">${r.qty}</td>
          <td><span style="font-size:0.72rem;padding:2px 8px;border-radius:4px;background:${r.statusColor}22;color:${r.statusColor};font-weight:600">${r.statusLabel}</span></td>
          <td style="text-align:right;font-weight:700;color:var(--accent)">${peso(r.totalVal)}</td>
        </tr>`;
      }).join('');
    }
  }
}

function renderTransactionsReport() {
  const filteredOrders = _getFilteredOrders();

  let paidVol = 0;
  let paidCount = 0;
  let pendingVol = 0;
  let pendingCount = 0;
  let cancelledVol = 0;
  let cancelledCount = 0;

  filteredOrders.forEach(o => {
    const total = typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : (Number(o.total) || 0);
    const st = (o.status || '').toLowerCase();
    const paySt = (o.payment_status || '').toLowerCase();
    const isWalkIn = isWalkInOrder(o);

    if (st === 'cancelled') {
      cancelledVol += total;
      cancelledCount++;
    } else if (st === 'delivered' || st === 'received' || st === 'completed' || paySt === 'paid' || isWalkIn) {
      paidVol += total;
      paidCount++;
    } else {
      pendingVol += total;
      pendingCount++;
    }
  });

  // KPI elements
  const elCount = document.getElementById('repTransTotalCount');
  if (elCount) elCount.textContent = filteredOrders.length.toLocaleString();
  const elPaid = document.getElementById('repTransPaidVol');
  if (elPaid) elPaid.textContent = peso(paidVol);
  const elPaidSub = document.getElementById('repTransPaidSub');
  if (elPaidSub) elPaidSub.textContent = `${paidCount.toLocaleString()} paid transactions`;
  const elPending = document.getElementById('repTransPendingVol');
  if (elPending) elPending.textContent = peso(pendingVol);
  const elPendingSub = document.getElementById('repTransPendingSub');
  if (elPendingSub) elPendingSub.textContent = `${pendingCount.toLocaleString()} pending orders`;
  const elCancelled = document.getElementById('repTransCancelledVol');
  if (elCancelled) elCancelled.textContent = peso(cancelledVol);
  const elCancelledSub = document.getElementById('repTransCancelledSub');
  if (elCancelledSub) elCancelledSub.textContent = `${cancelledCount.toLocaleString()} cancelled orders`;

  // Ledger Table
  const elLedgerCount = document.getElementById('repTransLedgerCount');
  if (elLedgerCount) elLedgerCount.textContent = `${filteredOrders.length} entries`;

  const tbodyLedger = document.getElementById('repTransLedgerTbody');
  if (tbodyLedger) {
    if (!filteredOrders.length) {
      tbodyLedger.innerHTML = '<tr class="empty-row"><td colspan="8" style="text-align:center;padding:1.5rem;color:var(--text3)">No transactions found for the selected filter.</td></tr>';
    } else {
      tbodyLedger.innerHTML = filteredOrders.map(o => {
        const dt = o.date || o.created_at || '';
        let dateStr = '—';
        if (dt) {
          const dObj = new Date(dt);
          if (!isNaN(dObj.getTime())) {
            dateStr = dObj.toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
          } else {
            dateStr = dt;
          }
        }
        const items = Array.isArray(o.items) ? o.items : [];
        const itemsPreview = items.map(i => `${i.name || i.productId} (×${i.qty || 1})`).join(', ');

        const isWalkIn = isWalkInOrder(o);
        let pm = (o.paymentMethod || o.payment || o.payment_method || (isWalkIn ? 'cash' : 'cod')).toLowerCase();
        if (isWalkIn && (pm === 'cod' || pm.includes('cash on delivery'))) pm = 'cash';
        const pmLabels = { cod: 'Cash on Delivery', cash: 'Cash', card: 'Card', gcash: 'GCash', paymaya: 'Maya', maya: 'Maya', pickup: 'Store Pickup', pay_on_pickup: 'Store Pickup', bank_transfer: 'Bank Transfer' };
        const pmLabel = pmLabels[pm] || (isWalkIn ? 'Cash' : pm.toUpperCase());

        const st = o.status || (isWalkIn ? 'completed' : 'pending');
        let paySt = o.payment_status || o.paymentStatus || (isWalkIn ? 'paid' : 'pending');
        if (isWalkIn && paySt === 'pending') paySt = 'paid';
        const isPickup = ['pickup', 'pay_on_pickup', 'pay-on-pickup'].includes(pm) || pm.includes('pickup');
        const isCOD = !isWalkIn && (pm === 'cod' || pm.includes('cod') || pm.includes('cash on delivery'));
        if ((isPickup || isCOD) && (paySt === 'refunded' || st === 'cancelled')) {
          paySt = (st === 'cancelled' || paySt === 'refunded') ? 'cancelled' : paySt;
        }

        const payColor = { pending: '#f59e0b', paid: '#22c55e', failed: '#ef4444', refunded: '#3b82f6', cancelled: '#6b7280', void: '#6b7280', unpaid: '#6b7280' }[paySt] || '#f59e0b';
        const total = typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : (Number(o.total) || 0);

        return `<tr>
          <td><div style="font-weight:700;color:var(--accent);font-family:'JetBrains Mono',monospace">${o.id || '—'}</div></td>
          <td style="font-size:0.8rem;color:var(--text2)">${dateStr}</td>
          <td><div style="font-weight:600">${o.customer || o.customerName || '—'}</div><div style="font-size:0.72rem;color:var(--text3)">${o.email || ''}</div></td>
          <td style="max-width:220px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:0.8rem;color:var(--text2)" title="${itemsPreview}">${itemsPreview || '—'}</td>
          <td style="font-size:0.8rem;font-weight:600;color:var(--text2)">${pmLabel}</td>
          <td><span style="font-size:0.68rem;padding:2px 7px;border-radius:4px;background:${payColor}22;color:${payColor};font-weight:700">${paySt.toUpperCase()}</span></td>
          <td><span class="ot-status ${st}">${(st === 'ready_for_pickup' || st === 'ready_to_pickup') ? 'READY TO PICK UP' : st.toUpperCase()}</span></td>
          <td style="text-align:right;font-weight:700;color:var(--green)">${peso(total)}</td>
        </tr>`;
      }).join('');
    }
  }
}

function renderAnalyticsCharts() {
  const filter = document.getElementById('analyticsTimeFilter') ? document.getElementById('analyticsTimeFilter').value : 'date';
  const period = document.getElementById('repPeriodFilter')?.value || 'all';
  const dStart = document.getElementById('repDateStart')?.value;
  const dEnd = document.getElementById('repDateEnd')?.value;
  const orders = (typeof _getFilteredOrders === 'function') ? _getFilteredOrders() : _getAllOrders();

  let audit = (function () { try { return JSON.parse(localStorage.getItem(AUDIT_KEY) || '[]'); } catch (e) { return []; } })();
  if (dStart || dEnd) {
    audit = audit.filter(a => {
      const d = new Date(a.ts || 0);
      if (isNaN(d.getTime())) return false;
      if (dStart && d < new Date(dStart + 'T00:00:00')) return false;
      if (dEnd && d > new Date(dEnd + 'T23:59:59')) return false;
      return true;
    });
  } else if (period !== 'all') {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    audit = audit.filter(a => {
      const d = new Date(a.ts || 0);
      if (isNaN(d.getTime())) return false;
      if (period === 'today') return d >= startOfDay;
      if (period === 'week') return d >= new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      if (period === 'month') return d >= new Date(now.getFullYear(), now.getMonth(), 1);
      if (period === 'last_month') {
        const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const last = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
        return d >= first && d <= last;
      }
      if (period === 'year') return d >= new Date(now.getFullYear(), 0, 1);
      return true;
    });
  }

  // Update Overview Snapshot Cards
  const completedOrders = orders.filter(o => o.status !== 'cancelled' && (o.status === 'delivered' || o.status === 'received' || o.payment_status === 'paid'));
  const totalRev = completedOrders.reduce((sum, o) => {
    const val = typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : (Number(o.total) || 0);
    return sum + val;
  }, 0);

  const products = allProducts();
  let invData = {}; try { invData = JSON.parse(localStorage.getItem('ds_inv') || '{}'); } catch { }
  let totalStockUnits = 0;
  products.forEach(p => {
    const invItem = invData[p.id];
    let qty = 50;
    if (invItem !== undefined) qty = typeof invItem === 'number' ? invItem : (invItem.qty !== undefined ? invItem.qty : 50);
    totalStockUnits += qty;
  });

  const elRev = document.getElementById('kpiChartsRevenue');
  if (elRev) elRev.textContent = peso(totalRev);
  const elOrders = document.getElementById('kpiChartsOrders');
  if (elOrders) elOrders.textContent = orders.length.toLocaleString();
  const elSkus = document.getElementById('kpiChartsSkus');
  if (elSkus) elSkus.textContent = products.length.toLocaleString();
  const elUnits = document.getElementById('kpiChartsStockUnits');
  if (elUnits) elUnits.textContent = totalStockUnits.toLocaleString();

  const formatDate = (dateStr, type) => {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    if (type === 'day' || type === 'date') return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (type === 'week') {
      const start = new Date(d);
      start.setDate(d.getDate() - d.getDay()); // Sunday
      return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
    }
    if (type === 'month') return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const salesMap = {};
  const stocksOutMap = {};

  orders.forEach(o => {
    if (o.status === 'cancelled') return;

    const payMethod = (o.payment_method || o.payment || 'cod').toLowerCase();
    const isOnlinePayment = payMethod === 'gcash' || payMethod === 'paymaya' || payMethod === 'maya' || payMethod === 'bank_transfer';

    if (!isOnlinePayment && o.status !== 'received' && o.status !== 'delivered') return;

    const key = formatDate(o.orderDate || o.date || o.created_at, filter);
    if (!key) return;

    if (!salesMap[key]) salesMap[key] = 0;
    salesMap[key] += (parseFloat(o.total) || 0);

    if (!stocksOutMap[key]) stocksOutMap[key] = 0;
    if (o.items && Array.isArray(o.items)) {
      o.items.forEach(item => {
        stocksOutMap[key] += (parseInt(item.qty) || 1);
      });
    }
  });

  const stocksInMap = {};
  audit.forEach(a => {
    if (a.type !== 'stock_adjustment' && a.type !== 'inventory_change' && a.type !== 'stock_in') return;
    const key = formatDate(a.ts, filter);
    if (!key) return;
    if (!stocksInMap[key]) stocksInMap[key] = 0;
    if (!stocksOutMap[key]) stocksOutMap[key] = 0;

    let variance = 0;
    if (a.type === 'stock_in') variance = parseFloat(a.quantityAdded || 0);
    else if (a.variance !== undefined) variance = parseFloat(a.variance);
    else if (a.change !== undefined) variance = parseFloat(a.change);

    if (variance > 0) stocksInMap[key] += variance;
    else if (variance < 0) stocksOutMap[key] += Math.abs(variance);
  });

  const allKeys = new Set([...Object.keys(salesMap), ...Object.keys(stocksInMap), ...Object.keys(stocksOutMap)]);
  let sortedKeys = Array.from(allKeys).sort((a, b) => new Date(a) - new Date(b));

  if (sortedKeys.length === 0) {
    const todayKey = formatDate(new Date(), filter);
    if (todayKey) sortedKeys = [todayKey];
  }

  const salesData = sortedKeys.map(k => salesMap[k] || 0);
  const stocksInData = sortedKeys.map(k => stocksInMap[k] || 0);
  const stocksOutData = sortedKeys.map(k => stocksOutMap[k] || 0);

  const rootStyle = getComputedStyle(document.documentElement);
  const chartTextColor = rootStyle.getPropertyValue('--text2').trim() || '#94a3b8';
  const chartLegendColor = rootStyle.getPropertyValue('--text').trim() || '#e2e8f0';
  const chartGridColor = rootStyle.getPropertyValue('--border').trim() || 'rgba(128,128,128,0.2)';

  const formatTickDate = function (val) {
    const label = this.getLabelForValue(val);
    if (!label) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(label)) {
      const parts = label.split('-');
      const d = new Date(parts[0], parts[1] - 1, parts[2]);
      return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
    }
    return label;
  };

  const formatTooltipTitle = function (context) {
    const label = context[0]?.label || '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(label)) {
      const parts = label.split('-');
      const d = new Date(parts[0], parts[1] - 1, parts[2]);
      return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
    }
    return label;
  };

  const ctxSales = document.getElementById('chartSales');
  if (ctxSales && typeof Chart !== 'undefined') {
    if (chartSalesInstance) chartSalesInstance.destroy();
    chartSalesInstance = new Chart(ctxSales, {
      type: 'bar',
      data: {
        labels: sortedKeys,
        datasets: [{
          label: 'Sales Revenue (PHP)',
          data: salesData,
          borderColor: '#ff6b35',
          backgroundColor: '#ff6b35',
          fill: true,
          tension: 0.4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, grid: { color: chartGridColor }, ticks: { color: chartTextColor } },
          x: { grid: { color: chartGridColor }, ticks: { color: chartTextColor, callback: formatTickDate } }
        },
        plugins: {
          legend: { labels: { color: chartLegendColor } },
          tooltip: { callbacks: { title: formatTooltipTitle } }
        }
      }
    });
  }

  const ctxStocks = document.getElementById('chartStocks');
  if (ctxStocks && typeof Chart !== 'undefined') {
    if (chartStocksInstance) chartStocksInstance.destroy();
    chartStocksInstance = new Chart(ctxStocks, {
      type: 'bar',
      data: {
        labels: sortedKeys,
        datasets: [
          {
            label: 'Stock In',
            data: stocksInData,
            backgroundColor: '#16a34a'
          },
          {
            label: 'Stock Out',
            data: stocksOutData,
            backgroundColor: '#ef4444'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, grid: { color: chartGridColor }, ticks: { color: chartTextColor } },
          x: { grid: { color: chartGridColor }, ticks: { color: chartTextColor, callback: formatTickDate } }
        },
        plugins: {
          legend: { labels: { color: chartLegendColor } },
          tooltip: { callbacks: { title: formatTooltipTitle } }
        }
      }
    });
  }
}

function renderActiveReport() {
  if (_activeAnalyticsSubtab === 'charts') {
    renderAnalyticsCharts();
  } else if (_activeAnalyticsSubtab === 'sales') {
    renderSalesReport();
  } else if (_activeAnalyticsSubtab === 'inventory') {
    renderInventoryReport();
  } else if (_activeAnalyticsSubtab === 'transactions') {
    renderTransactionsReport();
  }
}
window.renderActiveReport = renderActiveReport;

function renderAnalytics() {
  const dStartInput = document.getElementById('repDateStart');
  const dEndInput = document.getElementById('repDateEnd');
  if (dStartInput && !dStartInput.value) {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const toIsoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    dStartInput.value = toIsoDate(firstDay);
    if (dEndInput && !dEndInput.value) dEndInput.value = toIsoDate(now);
  }
  renderActiveReport();
}
window.renderAnalytics = renderAnalytics;
window.renderAnalyticsCharts = renderAnalyticsCharts;
// --- Promos Management ---
function getPromoCodes() {
  try {
    const list = JSON.parse(localStorage.getItem('ds_promo_codes') || '[]');
    if (!Array.isArray(list)) return [];
    return list.filter(p => p && p.type !== 'shipping' && p.type !== 'free_shipping').map(p => {
      let baseType = p.type || 'percent';
      let metaLimit = null;
      let metaStart = null;
      let metaEnd = null;
      if (typeof p.type === 'string') {
        if (p.type.startsWith('json:')) {
          try {
            const parsed = JSON.parse(p.type.slice(5));
            baseType = parsed.baseType || 'percent';
            metaLimit = parsed.usageLimit;
            metaStart = parsed.startDate;
            metaEnd = parsed.endDate;
          } catch(e) {}
        } else if (p.type.startsWith('{')) {
          try {
            const parsed = JSON.parse(p.type);
            baseType = parsed.baseType || 'percent';
            metaLimit = parsed.usageLimit;
            metaStart = parsed.startDate;
            metaEnd = parsed.endDate;
          } catch(e) {}
        }
      }
      return {
        ...p,
        type: baseType,
        usageLimit: p.usageLimit != null ? p.usageLimit : (metaLimit != null ? metaLimit : null),
        startDate: p.startDate || metaStart || null,
        endDate: p.endDate || metaEnd || null
      };
    });
  } catch (e) { return []; }
}
function savePromoCodes(codes) {
  localStorage.setItem('ds_promo_codes', JSON.stringify(codes));
}

function handlePromoTypeChange(type) {
  const valInput = document.getElementById('newPromoValue');
  const valLabel = document.getElementById('promoValueLabel');
  if (!valInput) return;
  if (type === 'percent') {
    valInput.disabled = false;
    valInput.placeholder = '10';
    if (valLabel) valLabel.textContent = 'Discount Value (%)';
  } else {
    valInput.disabled = false;
    valInput.placeholder = '100';
    if (valLabel) valLabel.textContent = 'Discount Value (₱)';
  }
}
window.handlePromoTypeChange = handlePromoTypeChange;

async function adminRenderPromos() {
  const tbody = document.getElementById('promoTableBody');
  if (!tbody) return;

  if (window.SBClient) {
    try {
      const { data: remotePromos, error } = await window.SBClient.from('promo_codes').select('*');
      if (!error && Array.isArray(remotePromos)) {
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
      console.warn('[SB] Failed to sync promos in adminRenderPromos:', err);
    }
  }

  const codes = getPromoCodes();
  if (!codes.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="7">No promo codes registered.</td></tr>';
    return;
  }

  let codesModified = false;
  tbody.innerHTML = codes.map((c, i) => {
    let durationText = 'Ongoing';
    if (c.startDate || c.endDate) {
      const formatDT = (val, fallback) => {
        if (!val) return fallback;
        const d = new Date(val);
        if (isNaN(d.getTime())) return String(val);
        const dateStr = `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
        const hasTime = String(val).includes('T') || String(val).includes(':');
        if (!hasTime) return dateStr;
        let hours = d.getHours();
        const minutes = String(d.getMinutes()).padStart(2, '0');
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12 || 12;
        return `${dateStr} ${hours}:${minutes} ${ampm}`;
      };
      const start = formatDT(c.startDate, 'Now');
      const end = formatDT(c.endDate, 'No end');
      durationText = `${start} - ${end}`;
    }

    const orderStats = typeof getPromoUsageFromOrders === 'function' ? getPromoUsageFromOrders(c.code) : { count: 0, users: [] };
    const rawLimit = c.usageLimit != null ? c.usageLimit : (c.usage_limit != null ? c.usage_limit : null);
    const limit = (rawLimit != null && rawLimit !== '' && Number(rawLimit) > 0) ? Number(rawLimit) : null;

    const distinctUsers = Array.isArray(c.usedBy) ? Array.from(new Set(c.usedBy.filter(Boolean))) : [];
    if (Array.isArray(c.usedBy) && c.usedBy.length !== distinctUsers.length) {
      c.usedBy = distinctUsers;
      codesModified = true;
    }

    // Accurate calculation based on deduplicated orders and distinct users (auto-heals legacy double-counting)
    const timesUsed = Math.max(orderStats.count, distinctUsers.length);

    if (c.timesUsed !== timesUsed || c.times_used !== timesUsed) {
      c.timesUsed = timesUsed;
      c.times_used = timesUsed;
      codesModified = true;
    }

    let usageBadge = '';
    if (limit) {
      const isMax = timesUsed >= limit;
      usageBadge = `<span style="font-weight:600;color:${isMax ? 'var(--red)' : 'var(--text)'}">${timesUsed} / ${limit}</span>` +
        (isMax ? ` <span style="font-size:0.72rem;background:rgba(239,68,68,0.15);color:var(--red);padding:2px 6px;border-radius:4px;font-weight:700">LIMIT REACHED</span>` : '');
    } else {
      usageBadge = `<span style="color:var(--text2)">${timesUsed} used <span style="font-size:0.75rem;color:var(--text3)">(Unlimited)</span></span>`;
    }

    const typeLabel = c.type === 'percent' ? 'Percentage' : 'Fixed Amount';
    const valLabel = c.type === 'percent' ? c.value + '%' : '&#8369;' + Number(c.value).toLocaleString();

    // Check expiration and schedule status
    const dateStatus = typeof isPromoDateActive === 'function' ? isPromoDateActive(c.startDate, c.endDate) : { active: true };
    const isExpired = !dateStatus.active && dateStatus.reason === 'expired';
    const isScheduled = !dateStatus.active && dateStatus.reason === 'not_yet_active';

    let statusBadge = '';
    if (isExpired) {
      statusBadge = `<span style="font-size:0.75rem;background:rgba(239,68,68,0.15);color:var(--red);padding:3px 10px;border-radius:20px;font-weight:700;display:inline-flex;align-items:center;gap:6px"><span style="width:6px;height:6px;border-radius:50%;background:var(--red)"></span>EXPIRED</span>`;
    } else if (isScheduled) {
      statusBadge = `<span style="font-size:0.75rem;background:rgba(245,158,11,0.15);color:#f59e0b;padding:3px 10px;border-radius:20px;font-weight:700;display:inline-flex;align-items:center;gap:6px"><span style="width:6px;height:6px;border-radius:50%;background:#f59e0b"></span>SCHEDULED</span>`;
    } else {
      statusBadge = `<span style="font-size:0.75rem;background:rgba(16,185,129,0.15);color:var(--green);padding:3px 10px;border-radius:20px;font-weight:700;display:inline-flex;align-items:center;gap:6px"><span style="width:6px;height:6px;border-radius:50%;background:var(--green)"></span>ACTIVE</span>`;
    }

    return `
    <tr style="${isExpired ? 'opacity:0.85;' : ''}">
      <td style="font-weight:600;font-family:'JetBrains Mono',monospace;color:var(--accent)">${c.code}</td>
      <td>${typeLabel}</td>
      <td>${valLabel}</td>
      <td>${usageBadge}</td>
      <td><span style="font-size:0.8rem;background:rgba(16,185,129,0.12);color:var(--green);padding:2px 8px;border-radius:4px;font-weight:600">1 per account</span></td>
      <td style="font-size:0.85rem;color:var(--text-light)">${durationText}</td>
      <td style="text-align:center">${statusBadge}</td>
    </tr>
  `;
  }).join('');

  if (codesModified) {
    savePromoCodes(codes);
  }

  // Ensure all current codes are backed up to Supabase with proper metadata encoding
  if (typeof SB !== 'undefined' && SB.pushPromoCode) {
    codes.forEach(c => SB.pushPromoCode(c));
  }
}

// Global helper for checking promo date validity
function isPromoDateActive(startDateStr, endDateStr) {
  const now = new Date();

  if (startDateStr) {
    const start = new Date(startDateStr);
    if (!isNaN(start.getTime())) {
      const hasSpecificTime = String(startDateStr).includes('T') || String(startDateStr).includes(':');
      if (hasSpecificTime) {
        const match = String(startDateStr).match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?/);
        let wallClockStartMs = start.getTime();
        if (match) {
          const [, y, m, d, hr, mn, sc] = match;
          wallClockStartMs = new Date(Number(y), Number(m) - 1, Number(d), Number(hr), Number(mn), Number(sc || 0), 0).getTime();
        }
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

async function adminAddPromo() {
  const code = document.getElementById('newPromoCode').value.trim().toUpperCase();
  const type = document.getElementById('newPromoType').value;
  let val = parseFloat(document.getElementById('newPromoValue').value);
  const limitVal = document.getElementById('newPromoLimit') ? document.getElementById('newPromoLimit').value.trim() : '';
  const startDate = document.getElementById('newPromoStart').value.trim();
  const endDate = document.getElementById('newPromoEnd').value.trim();

  if (!code) { showToast('Enter a promo code', 'error'); return; }

  if (type === 'percent') {
    if (isNaN(val) || val <= 0 || val > 100) { showToast('Enter a valid percentage between 1 and 100', 'error'); return; }
  } else {
    if (isNaN(val) || val <= 0) { showToast('Enter a valid discount value (₱)', 'error'); return; }
  }

  let usageLimit = null;
  if (limitVal !== '') {
    usageLimit = parseInt(limitVal, 10);
    if (isNaN(usageLimit) || usageLimit <= 0) {
      showToast('Usage limit must be a positive number', 'error');
      return;
    }
  }
  if (startDate && endDate) {
    const sTime = new Date(startDate).getTime();
    const eTime = new Date(endDate).getTime();
    if (!isNaN(sTime) && !isNaN(eTime) && sTime > eTime) {
      showToast('Start date & time must be before or equal to end date & time', 'error');
      return;
    }
  }

  const codes = getPromoCodes();
  if (codes.find(c => c.code === code)) {
    showToast('Promo code already exists', 'error'); return;
  }

  const newPromo = {
    code,
    type,
    value: val,
    usageLimit: usageLimit,
    timesUsed: 0,
    usedBy: []
  };
  if (startDate) {
    const sDate = new Date(startDate);
    newPromo.startDate = !isNaN(sDate.getTime()) ? sDate.toISOString() : startDate;
  }
  if (endDate) {
    const eDate = new Date(endDate);
    newPromo.endDate = !isNaN(eDate.getTime()) ? eDate.toISOString() : endDate;
  }

  codes.push(newPromo);
  savePromoCodes(codes);

  if (typeof SB !== 'undefined' && SB.pushPromoCode) {
    await SB.pushPromoCode(newPromo);
  }

  document.getElementById('newPromoCode').value = '';
  document.getElementById('newPromoValue').value = '';
  document.getElementById('newPromoType').value = 'percent';
  handlePromoTypeChange('percent');
  if (document.getElementById('newPromoLimit')) document.getElementById('newPromoLimit').value = '';
  document.getElementById('newPromoStart').value = '';
  document.getElementById('newPromoEnd').value = '';
  adminRenderPromos();
  showToast('Promo code added successfully');
}

// Deprecated: kept for backwards-compatibility; delete button has been removed from UI
function adminDeletePromo(idx) {
  console.warn('[Admin] Promo deletion is disabled. Use expiration instead.');
}


window.addEventListener('themeChanged', () => {
  if (typeof renderAnalytics === 'function') {
    renderAnalytics();
  }
});

function exportActiveReportExcel() {
  if (typeof XLSX === 'undefined') {
    if (typeof showToast === 'function') showToast('XLSX library is not loaded', 'error');
    return;
  }
  const dateStr = new Date().toISOString().split('T')[0];
  const workbook = XLSX.utils.book_new();

  if (_activeAnalyticsSubtab === 'sales') {
    const filteredOrders = _getFilteredOrders();
    const completedOrders = filteredOrders.filter(o => o.status !== 'cancelled' && (o.status === 'delivered' || o.status === 'received' || o.status === 'completed' || o.payment_status === 'paid' || isWalkInOrder(o)));

    const salesRows = [];
    completedOrders.forEach(o => {
      const items = Array.isArray(o.items) ? o.items : [];
      const isWalkIn = isWalkInOrder(o);
      let pm = o.paymentMethod || o.payment || o.payment_method || (isWalkIn ? 'Cash' : '');
      if (isWalkIn && (pm.toLowerCase() === 'cod' || pm.toLowerCase().includes('cash on delivery'))) pm = 'Cash';
      items.forEach(i => {
        const qty = Number(i.qty) || 1;
        const price = _resolveAdminItemPhpPrice(i, o);
        salesRows.push({
          'Order ID': o.id || '',
          'Order Date': o.date || o.created_at || '',
          'Customer': o.customer || o.customerName || '',
          'Product Name': i.name || i.productId || '',
          'Category': i.category || i.cat || 'Components',
          'Unit Price (PHP)': price,
          'Quantity': qty,
          'Line Total (PHP)': price * qty,
          'Payment Method': pm,
          'Status': o.status || ''
        });
      });
    });

    const ws = XLSX.utils.json_to_sheet(salesRows.length ? salesRows : [{ 'Notice': 'No completed sales found for this filter' }]);
    XLSX.utils.book_append_sheet(workbook, ws, 'Sales Summary');
    XLSX.writeFile(workbook, `Digispex_Sales_Report_${dateStr}.xlsx`);
    if (typeof showToast === 'function') showToast('Sales Report exported successfully', 'success');

  } else if (_activeAnalyticsSubtab === 'inventory') {
    const products = allProducts();
    const catFilter = document.getElementById('repCategoryFilter')?.value || 'All';
    const filteredProducts = catFilter === 'All' ? products : products.filter(p => (p.cat || p.category) === catFilter);

    let stockData = {}; try { stockData = JSON.parse(localStorage.getItem('ds_stock') || '{}'); } catch { }
    let invData = {}; try { invData = JSON.parse(localStorage.getItem('ds_inv') || '{}'); } catch { }

    const invRows = filteredProducts.map(p => {
      const pid = p.id || p.productId;
      const cat = p.cat || p.category || 'General';
      const price = p.price_php || (p.price ? Math.round(p.price * 57) : 0);
      const invItem = invData[pid];
      let qty = 50;
      if (invItem !== undefined) qty = typeof invItem === 'number' ? invItem : (invItem.qty !== undefined ? invItem.qty : 50);
      const explicitStatus = stockData[pid] || 'normal';
      let status = 'In Stock';
      if (explicitStatus === 'outofstock' || qty <= 0) status = 'Out of Stock';
      else if (explicitStatus === 'lowstock' || qty <= 10) status = 'Low Stock';
      else if (explicitStatus === 'sale') status = 'On Sale';

      return {
        'Product ID / SKU': pid,
        'Product Name': p.name || pid,
        'Category': cat,
        'Unit Price (PHP)': price,
        'Stock Quantity': qty,
        'Stock Status': status,
        'Total Valuation (PHP)': price * qty
      };
    });

    const ws = XLSX.utils.json_to_sheet(invRows);
    XLSX.utils.book_append_sheet(workbook, ws, 'Inventory Summary');
    XLSX.writeFile(workbook, `Digispex_Inventory_Report_${dateStr}.xlsx`);
    if (typeof showToast === 'function') showToast('Inventory Report exported successfully', 'success');

  } else {
    // Transactions / Charts
    const filteredOrders = _getFilteredOrders();
    const transRows = filteredOrders.map(o => {
      const items = Array.isArray(o.items) ? o.items : [];
      const itemsStr = items.map(i => `${i.name || i.productId} (x${i.qty || 1})`).join('; ');
      const isWalkIn = isWalkInOrder(o);
      let pm = o.paymentMethod || o.payment || o.payment_method || (isWalkIn ? 'Cash' : '');
      if (isWalkIn && (pm.toLowerCase() === 'cod' || pm.toLowerCase().includes('cash on delivery'))) pm = 'Cash';
      let paySt = o.payment_status || o.paymentStatus || (isWalkIn ? 'paid' : 'pending');
      if (isWalkIn && paySt === 'pending') paySt = 'paid';
      return {
        'Order ID': o.id || '',
        'Date': o.date || o.created_at || '',
        'Customer Name': o.customer || o.customerName || '',
        'Email': o.email || '',
        'Payment Method': pm,
        'Payment Status': paySt,
        'Order Status': o.status || (isWalkIn ? 'completed' : 'pending'),
        'Total Amount (PHP)': typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : (Number(o.total) || 0),
        'Items Purchased': itemsStr
      };
    });

    const ws = XLSX.utils.json_to_sheet(transRows.length ? transRows : [{ 'Notice': 'No transactions found for this filter' }]);
    XLSX.utils.book_append_sheet(workbook, ws, 'Transactions');
    XLSX.writeFile(workbook, `Digispex_Transactions_Report_${dateStr}.xlsx`);
    if (typeof showToast === 'function') showToast('Transactions Report exported successfully', 'success');
  }
}
window.exportActiveReportExcel = exportActiveReportExcel;
window.handleExcelExport = exportActiveReportExcel;

function exportActiveReportCSV() {
  const dateStr = new Date().toISOString().split('T')[0];
  let filename = `Digispex_${_activeAnalyticsSubtab}_Report_${dateStr}.csv`;
  let csvRows = [];

  if (_activeAnalyticsSubtab === 'sales') {
    csvRows.push(['Order ID', 'Date', 'Customer', 'Product', 'Category', 'Unit Price', 'Quantity', 'Line Total', 'Payment Method', 'Status']);
    const completed = _getFilteredOrders().filter(o => o.status !== 'cancelled' && (o.status === 'delivered' || o.status === 'received' || o.status === 'completed' || o.payment_status === 'paid' || isWalkInOrder(o)));
    completed.forEach(o => {
      const items = Array.isArray(o.items) ? o.items : [];
      const isWalkIn = isWalkInOrder(o);
      let pm = o.paymentMethod || o.payment || o.payment_method || (isWalkIn ? 'Cash' : '');
      if (isWalkIn && (pm.toLowerCase() === 'cod' || pm.toLowerCase().includes('cash on delivery'))) pm = 'Cash';
      items.forEach(i => {
        const qty = Number(i.qty) || 1;
        const price = _resolveAdminItemPhpPrice(i, o);
        csvRows.push([
          o.id || '', o.date || o.created_at || '', o.customer || '',
          i.name || '', i.category || i.cat || '', price, qty, price * qty,
          pm, o.status || (isWalkIn ? 'completed' : '')
        ]);
      });
    });
  } else if (_activeAnalyticsSubtab === 'inventory') {
    csvRows.push(['SKU', 'Product Name', 'Category', 'Unit Price', 'Stock Quantity', 'Status', 'Total Valuation']);
    const products = allProducts();
    const catFilter = document.getElementById('repCategoryFilter')?.value || 'All';
    const filteredProducts = catFilter === 'All' ? products : products.filter(p => (p.cat || p.category) === catFilter);
    let stockData = {}; try { stockData = JSON.parse(localStorage.getItem('ds_stock') || '{}'); } catch { }
    let invData = {}; try { invData = JSON.parse(localStorage.getItem('ds_inv') || '{}'); } catch { }

    filteredProducts.forEach(p => {
      const pid = p.id || p.productId;
      const cat = p.cat || p.category || 'General';
      const price = p.price_php || (p.price ? Math.round(p.price * 57) : 0);
      const invItem = invData[pid];
      let qty = 50;
      if (invItem !== undefined) qty = typeof invItem === 'number' ? invItem : (invItem.qty !== undefined ? invItem.qty : 50);
      const explicitStatus = stockData[pid] || 'normal';
      let status = 'In Stock';
      if (explicitStatus === 'outofstock' || qty <= 0) status = 'Out of Stock';
      else if (explicitStatus === 'lowstock' || qty <= 10) status = 'Low Stock';
      else if (explicitStatus === 'sale') status = 'On Sale';

      csvRows.push([pid, p.name || pid, cat, price, qty, status, price * qty]);
    });
  } else {
    csvRows.push(['Order ID', 'Date', 'Customer', 'Email', 'Payment Method', 'Payment Status', 'Order Status', 'Total Amount', 'Items']);
    const orders = _getFilteredOrders();
    orders.forEach(o => {
      const items = Array.isArray(o.items) ? o.items : [];
      const itemsStr = items.map(i => `${i.name || i.productId} (x${i.qty || 1})`).join('; ');
      const isWalkIn = isWalkInOrder(o);
      let pm = o.paymentMethod || o.payment || o.payment_method || (isWalkIn ? 'Cash' : '');
      if (isWalkIn && (pm.toLowerCase() === 'cod' || pm.toLowerCase().includes('cash on delivery'))) pm = 'Cash';
      let paySt = o.payment_status || o.paymentStatus || (isWalkIn ? 'paid' : 'pending');
      if (isWalkIn && paySt === 'pending') paySt = 'paid';
      csvRows.push([
        o.id || '', o.date || o.created_at || '', o.customer || '', o.email || '',
        pm, paySt, o.status || (isWalkIn ? 'completed' : 'pending'),
        typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : (Number(o.total) || 0),
        itemsStr
      ]);
    });
  }

  const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map(e => e.map(val => `"${String(val || '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (typeof showToast === 'function') showToast('CSV downloaded successfully', 'success');
}
window.exportActiveReportCSV = exportActiveReportCSV;

function printActiveReport() {
  const period = document.getElementById('repPeriodFilter')?.options[document.getElementById('repPeriodFilter').selectedIndex]?.text || 'All Time';
  const subtabNames = {
    charts: 'Executive Overview & Visual Trends',
    sales: 'Sales Summary & Performance Report',
    inventory: 'Inventory & Stock Valuation Report',
    transactions: 'Transaction Ledger & Settlement Report'
  };
  const title = subtabNames[_activeAnalyticsSubtab] || 'Business Report';

  let printContentHtml = '';
  if (_activeAnalyticsSubtab === 'sales') {
    const gross = document.getElementById('repSalesGrossRev')?.textContent || '₱0';
    const comp = document.getElementById('repSalesCompletedOrders')?.textContent || '0';
    const aov = document.getElementById('repSalesAov')?.textContent || '₱0';
    const items = document.getElementById('repSalesItemsSold')?.textContent || '0';
    const topTbody = document.getElementById('repSalesTopProductsTbody')?.innerHTML || '';
    const pmTbody = document.getElementById('repSalesByPaymentTbody')?.innerHTML || '';

    printContentHtml = `
      <div class="kpi-grid">
        <div class="kpi-box"><h4>Gross Sales Revenue</h4><div class="kpi-num">${gross}</div></div>
        <div class="kpi-box"><h4>Completed Orders</h4><div class="kpi-num">${comp}</div></div>
        <div class="kpi-box"><h4>Average Order Value</h4><div class="kpi-num">${aov}</div></div>
        <div class="kpi-box"><h4>Total Units Sold</h4><div class="kpi-num">${items}</div></div>
      </div>
      <h3>Top Selling Products</h3>
      <table class="rpt-table">
        <thead><tr><th>#</th><th>Product</th><th>Category</th><th>Units Sold</th><th style="text-align:right">Total Sales</th></tr></thead>
        <tbody>${topTbody}</tbody>
      </table>
      <br>
      <h3>Sales by Payment Method</h3>
      <table class="rpt-table">
        <thead><tr><th>Payment Method</th><th>Orders</th><th style="text-align:right">Total Revenue</th></tr></thead>
        <tbody>${pmTbody}</tbody>
      </table>
    `;
  } else if (_activeAnalyticsSubtab === 'inventory') {
    const skus = document.getElementById('repInvSkuCount')?.textContent || '0';
    const units = document.getElementById('repInvStockUnits')?.textContent || '0';
    const val = document.getElementById('repInvAssetVal')?.textContent || '₱0';
    const low = document.getElementById('repInvLowStock')?.textContent || '0';
    const out = document.getElementById('repInvOutStock')?.textContent || '0';
    const detTbody = document.getElementById('repInvDetailedTbody')?.innerHTML || '';

    printContentHtml = `
      <div class="kpi-grid">
        <div class="kpi-box"><h4>Catalog SKUs</h4><div class="kpi-num">${skus}</div></div>
        <div class="kpi-box"><h4>Total Stock Units</h4><div class="kpi-num">${units}</div></div>
        <div class="kpi-box"><h4>Asset Valuation</h4><div class="kpi-num">${val}</div></div>
        <div class="kpi-box"><h4>Low Stock (<10)</h4><div class="kpi-num">${low}</div></div>
        <div class="kpi-box"><h4>Out of Stock</h4><div class="kpi-num">${out}</div></div>
      </div>
      <h3>Detailed Inventory Status</h3>
      <table class="rpt-table">
        <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th style="text-align:right">Total Value</th></tr></thead>
        <tbody>${detTbody}</tbody>
      </table>
    `;
  } else {
    // Transactions
    const total = document.getElementById('repTransTotalCount')?.textContent || '0';
    const paid = document.getElementById('repTransPaidVol')?.textContent || '₱0';
    const pending = document.getElementById('repTransPendingVol')?.textContent || '₱0';
    const cancelled = document.getElementById('repTransCancelledVol')?.textContent || '₱0';
    const transTbody = document.getElementById('repTransLedgerTbody')?.innerHTML || '';

    printContentHtml = `
      <div class="kpi-grid">
        <div class="kpi-box"><h4>Total Transactions</h4><div class="kpi-num">${total}</div></div>
        <div class="kpi-box"><h4>Settled / Paid Volume</h4><div class="kpi-num">${paid}</div></div>
        <div class="kpi-box"><h4>Pending Settlement</h4><div class="kpi-num">${pending}</div></div>
        <div class="kpi-box"><h4>Cancelled / Void</h4><div class="kpi-num">${cancelled}</div></div>
      </div>
      <h3>Transaction Ledger</h3>
      <table class="rpt-table">
        <thead><tr><th>Order ID</th><th>Date & Time</th><th>Customer</th><th>Items</th><th>Payment Method</th><th>Payment Status</th><th>Order Status</th><th style="text-align:right">Amount</th></tr></thead>
        <tbody>${transTbody}</tbody>
      </table>
    `;
  }

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    if (typeof showToast === 'function') showToast('Please allow popups to print report', 'error');
    return;
  }

  const nowStr = new Date().toLocaleString('en-PH', { month: 'long', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>${title} - Digispex</title>
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #1e293b; background: #fff; padding: 24px; line-height: 1.4; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 20px; }
        .brand { font-size: 24px; font-weight: 800; color: #3b82f6; letter-spacing: -0.5px; }
        .brand-sub { font-size: 11px; color: #64748b; margin-top: 2px; text-transform: uppercase; letter-spacing: 0.5px; }
        .report-meta { text-align: right; font-size: 12px; color: #64748b; }
        .report-title { font-size: 18px; font-weight: 700; color: #0f172a; margin-top: 4px; }
        .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 24px; }
        .kpi-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; }
        .kpi-box h4 { margin: 0; font-size: 10px; text-transform: uppercase; color: #64748b; letter-spacing: 0.5px; }
        .kpi-num { font-size: 20px; font-weight: 800; color: #0f172a; margin-top: 4px; }
        h3 { font-size: 14px; color: #0f172a; margin: 16px 0 8px 0; text-transform: uppercase; letter-spacing: 0.5px; }
        .rpt-table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 16px; }
        .rpt-table th { background: #f1f5f9; padding: 8px 10px; text-align: left; font-weight: 700; color: #475569; border: 1px solid #cbd5e1; }
        .rpt-table td { padding: 7px 10px; border: 1px solid #e2e8f0; color: #334155; }
        .rpt-table tr:nth-child(even) td { background: #f8fafc; }
        .footer { margin-top: 30px; border-top: 1px solid #e2e8f0; padding-top: 12px; font-size: 10px; color: #94a3b8; display: flex; justify-content: space-between; }
        @media print {
          body { padding: 0; }
          button { display: none; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <div class="brand">DIGISPEX</div>
          <div class="brand-sub">Computer Hardware & Tech Solutions · General Santos City</div>
          <div class="report-title">${title}</div>
        </div>
        <div class="report-meta">
          <div><strong>Period:</strong> ${period}</div>
          <div><strong>Generated:</strong> ${nowStr}</div>
          <div><strong>Generated by:</strong> Admin System</div>
        </div>
      </div>

      ${printContentHtml}

      <div class="footer">
        <div>Digispex Store Confidential Business Report</div>
        <div>Page 1 of 1</div>
      </div>
      <script>
        window.onload = function() {
          setTimeout(function() { window.print(); }, 200);
        };
      <\/script>
    </body>
    </html>
  `);
  printWindow.document.close();
}
window.printActiveReport = printActiveReport;

window.printOrderDetails = function () {
  const modalBody = document.querySelector('#orderDetailModal .modal-body');
  if (!modalBody) return;
  const clone = modalBody.cloneNode(true);
  const banner = clone.querySelector('.admin-cancel-banner');
  if (banner) banner.remove();

  const statusEl = clone.querySelector('#mdlStatus');
  if (statusEl && statusEl.parentElement) {
    statusEl.parentElement.remove();
  }

  // Remove buttons, no-print elements, and "No tracking assigned yet" placeholder
  clone.querySelectorAll('.no-print, .admin-no-tracking, button, .btn-action').forEach(el => el.remove());
  clone.querySelectorAll('div, span, p').forEach(el => {
    if (el.textContent && el.textContent.includes('No tracking assigned yet')) {
      el.remove();
    }
  });

  // Convert select dropdowns to clean text for printing
  clone.querySelectorAll('select').forEach(sel => {
    const selectedText = (sel.options && sel.selectedIndex >= 0) ? sel.options[sel.selectedIndex].text : sel.value;
    const span = document.createElement('span');
    span.style.fontWeight = '700';
    span.style.fontSize = '0.82rem';
    span.textContent = selectedText;
    sel.replaceWith(span);
  });

  const printWindow = window.open('', '_blank');
  printWindow.document.write(`
    <html>
      <head>
        <title>Print Order - Digispex</title>
        <style>
          body { font-family: 'Inter', sans-serif; padding: 20px; color: #000; background: #fff; line-height: 1.5; }
          .ostatus { font-weight: bold; text-transform: uppercase; }
          .pending { color: #f59e0b; }
          .processing { color: #f59e0b; }
          .shipped { color: #3b82f6; }
          .delivered { color: #22c55e; }
          .received { color: #22c55e; }
          .cancelled { color: #ef4444; }
          .no-print, button, .btn-action, .admin-no-tracking { display: none !important; }
          hr { border: none; border-top: 1px solid #ccc; margin: 15px 0; }
          @media print {
            @page { margin: 0; }
            body { padding: 2cm; }
            .no-print, button, .btn-action, .admin-no-tracking { display: none !important; }
          }
        </style>
      </head>
      <body>
        <div style="text-align: center; margin-bottom: 20px;">
          <img src="${new URL('assets/logo.png', window.location.href).href}" alt="Digispex Logo" style="height: 60px; margin-bottom: 10px; display: inline-block;">
          <h2 style="margin: 0; color: #3b82f6;">Digispex - Order Details</h2>
          <p style="margin: 5px 0 0 0; color: #555;"><strong>Order ID:</strong> ${document.getElementById('mdlOrderId').textContent}</p>
        </div>
        <hr>
        ${clone.innerHTML}
        <script>
          setTimeout(() => {
            window.print();
            window.close();
          }, 500);
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();
};

/* ═══════════════════════════════════════════════════════════════
   POS  —  Point of Sale
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ── State ──────────────────────────────────────────────────── */
  let _posCart   = [];          // [{id, name, cat, price, qty, imgSrc}]
  let _posPromo  = null;        // {code, discount, type} or null
  let _posPayMethod = 'cash';   // 'cash' | 'card' | 'gcash'
  let _posCatFilter = 'All';

  /* ── Helpers ────────────────────────────────────────────────── */
    function _pesoFmt(n) {
    return '\u20b1' + Math.round(Number(n || 0)).toLocaleString('en-PH');
  }
  window._pesoFmt = _pesoFmt;

  function _getProductPrice(p) {
    // resolve peso price
    const php = Math.round((p.price || 0) * 57);
    // check if on sale
    const saleCfg = (() => { try { return JSON.parse(localStorage.getItem('ds_sale_config') || '{}'); } catch { return {}; } })();
    const cfg = saleCfg[p.id] || {};
    const st = getStatus(p.id);
    if (st === 'sale' && cfg.discount) {
      return Math.round(php * (1 - cfg.discount));
    }
    return php;
  }

  function _posSubtotal() {
    return _posCart.reduce((s, item) => s + item.price * item.qty, 0);
  }

  function _posDiscount() {
    if (!_posPromo) return 0;
    const sub = _posSubtotal();
    if (_posPromo.type === 'percent') return Math.round(sub * _posPromo.discount / 100);
    if (_posPromo.type === 'fixed')   return Math.min(_posPromo.discount, sub);
    return 0;
  }

  function _posTotal() {
    return Math.max(0, _posSubtotal() - _posDiscount());
  }

  /* ── Global exports (called from HTML onclick) ──────────────── */
  window.posInit = function () {
    _posCart       = [];
    _posPromo      = null;
    _posPayMethod  = 'cash';
    _posCatFilter  = 'All';

    const si = document.getElementById('posSearchInput');
    if (si) si.value = '';
    const pn = document.getElementById('posCustomerName');
    if (pn) pn.value = '';
    const pi = document.getElementById('posPromoInput');
    if (pi) pi.value = '';
    const ta = document.getElementById('posTenderAmount');
    if (ta) ta.value = '';

    // reset category buttons
    document.querySelectorAll('.pos-cat-btn').forEach(b => b.classList.toggle('active', b.dataset.cat === 'All'));
    // reset pay method
    document.querySelectorAll('.pos-pay-method').forEach(b => b.classList.remove('active'));
    const cashBtn = document.getElementById('posPayCash');
    if (cashBtn) cashBtn.classList.add('active');
    const tr = document.getElementById('posTenderRow');
    if (tr) tr.style.display = '';

    posRenderGrid();
    posRenderCart();
    posUpdateTotals();
    if (typeof posRenderCashSummary === 'function') posRenderCashSummary();
    if (typeof renderPosTransactions === 'function') renderPosTransactions();
  };

  window.posSetCat = function (btn, cat) {
    _posCatFilter = cat;
    document.querySelectorAll('.pos-cat-btn').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
    posRenderGrid();
  };

  window.posFilterProducts = function () {
    const input = document.getElementById('posSearchInput');
    const clr = document.getElementById('posSearchClear');
    if (clr && input) {
      clr.style.display = input.value.trim() ? 'flex' : 'none';
    }
    posRenderGrid();
  };

  window.posClearSearch = function () {
    const input = document.getElementById('posSearchInput');
    if (input) {
      input.value = '';
      input.focus();
    }
    const clr = document.getElementById('posSearchClear');
    if (clr) clr.style.display = 'none';
    posRenderGrid();
  };

  /* â”€â”€ POS Product Variant Helpers & Modal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  let _posActiveVarProductId = null;
  let _posActiveEditCartItemId = null;
  let _posSelectedVarIdx = 0;
  let _posSelectedVarQty = 1;

  function _getProductVariants(p) {
    if (!p || !p.variants) return [];
    let vars = p.variants;
    if (typeof vars === 'string' && vars.trim()) {
      try { vars = JSON.parse(vars); } catch (e) { vars = []; }
    }
    if (typeof vars === 'string' && vars.trim()) {
      try { vars = JSON.parse(vars); } catch (e) { vars = []; }
    }
    return Array.isArray(vars) ? vars : [];
  }

  function _getVariantLabel(v) {
    if (!v) return 'Default';
    if (v.label && String(v.label).trim()) return String(v.label).trim();
    if (v.ram && v.storage) {
      const ramNum = Number(v.ram);
      const storNum = Number(v.storage);
      const ramStr = (!isNaN(ramNum) && ramNum >= 1000) ? (ramNum / 1000) + ' TB' : (v.ram + ' GB');
      const storStr = (!isNaN(storNum) && storNum >= 1000) ? (storNum / 1000) + ' TB' : (v.storage + ' GB');
      return `${ramStr} RAM / ${storStr} SSD`;
    }
    if (v.capacity) {
      const capNum = Number(v.capacity);
      return (!isNaN(capNum) && capNum >= 1000) ? (capNum / 1000) + ' TB' : (v.capacity + ' GB');
    }
    return 'Variant';
  }

  function _getVariantStock(v, parentQty = 0) {
    if (!v) return 0;
    if (v.stock !== undefined && v.stock !== null && !isNaN(Number(v.stock))) {
      return Number(v.stock);
    }
    if (v.qty !== undefined && v.qty !== null && !isNaN(Number(v.qty))) {
      return Number(v.qty);
    }
    return Number(parentQty || 0);
  }

  function _getVariantPrice(v, p) {
    if (v && v.price_php !== undefined && v.price_php !== null && !isNaN(Number(v.price_php))) {
      return Math.round(Number(v.price_php));
    }
    return _getProductPrice(p);
  }

  function _highlightCard(id) {
    const card = document.querySelector(`.pos-product-card[data-id="${id}"]`);
    if (card) {
      card.classList.add('pos-card-added');
      setTimeout(() => card.classList.remove('pos-card-added'), 400);
    }
  }

  window.posOpenVariantModal = function (productId, editCartItemId = null) {
    const products = allProducts();
    const p = products.find(x => x.id === productId);
    if (!p) return;

    const variants = _getProductVariants(p);
    if (!variants.length) {
      posAddToCartDirect(productId);
      return;
    }

    _posActiveVarProductId = productId;
    _posActiveEditCartItemId = editCartItemId;

    const parentStock = (typeof INVENTORY !== 'undefined') ? INVENTORY.getQty(p.id) : (p.stockQty || 0);
    const imgs = getCustomImages();
    const imgSrc = imgs[p.id] || p.image || p.imageUrl || p.image_url || '';

    // If editing existing item in cart, select its current variant & qty
    let defaultIdx = 0;
    let defaultQty = 1;
    if (editCartItemId) {
      const existing = _posCart.find(c => c.id === editCartItemId);
      if (existing) {
        if (existing.variantIdx !== null && existing.variantIdx !== undefined && variants[existing.variantIdx]) {
          defaultIdx = existing.variantIdx;
        }
        defaultQty = existing.qty || 1;
      }
    } else {
      // Find first variant in stock
      const firstInStock = variants.findIndex(v => _getVariantStock(v, parentStock) > 0);
      if (firstInStock !== -1) defaultIdx = firstInStock;
    }

    _posSelectedVarIdx = defaultIdx;
    _posSelectedVarQty = defaultQty;

    // Render Product Header
    const headerEl = document.getElementById('posVarProdHeader');
    if (headerEl) {
      headerEl.innerHTML = `
        <div style="width:48px;height:48px;border-radius:8px;background:var(--surface);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;overflow:hidden;flex-shrink:0">
          ${imgSrc ? `<img src="${imgSrc}" alt="${_escPos(p.name)}" style="width:100%;height:100%;object-fit:cover" onerror="this.style.display='none'">` : `<span style="font-size:0.75rem;font-weight:700;color:var(--accent)">${(p.cat||'PRD').slice(0,3)}</span>`}
        </div>
        <div style="flex:1;min-width:0">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:2px">
            <span style="font-size:0.65rem;font-weight:700;padding:1px 6px;border-radius:4px;background:var(--badge-bg);color:var(--accent);border:1px solid var(--badge-border)">${p.cat || 'Item'}</span>
            <span style="font-size:0.68rem;color:var(--text3)">${variants.length} variant${variants.length > 1 ? 's' : ''} available</span>
          </div>
          <div style="font-weight:700;font-size:0.92rem;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${_escPos(p.name)}">${_escPos(p.name)}</div>
        </div>
      `;
    }

    // Render Variants List
    _renderPosVariantList(p, variants, parentStock);

    // Update Quantity & Total preview
    _updatePosVariantQtyAndTotal(p, variants, parentStock);

    const btnText = document.getElementById('posVarAddBtnText');
    if (btnText) {
      btnText.textContent = editCartItemId ? 'Update Cart Item' : 'Add to Cart';
    }

    const modal = document.getElementById('posVariantModal');
    if (modal) modal.classList.add('open');
  };

  window.closePosVariantModal = function () {
    const modal = document.getElementById('posVariantModal');
    if (modal) modal.classList.remove('open');
    _posActiveVarProductId = null;
    _posActiveEditCartItemId = null;
  };

  function _renderPosVariantList(p, variants, parentStock) {
    const listEl = document.getElementById('posVarList');
    if (!listEl) return;

    listEl.innerHTML = variants.map((v, idx) => {
      const vStock = _getVariantStock(v, parentStock);
      const isOOS = vStock <= 0;
      const isSelected = idx === _posSelectedVarIdx;
      const vPrice = _getVariantPrice(v, p);
      const label = _getVariantLabel(v);

      return `
        <div class="pos-var-card ${isSelected ? 'selected' : ''} ${isOOS ? 'disabled' : ''}"
             onclick="posSelectVariantIdx(${idx})"
             data-var-idx="${idx}"
             style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:var(--surface);border:1px solid ${isSelected ? 'var(--accent)' : 'var(--border)'};border-radius:10px;cursor:${isOOS ? 'not-allowed' : 'pointer'};transition:all 0.18s ease;opacity:${isOOS ? '0.5' : '1'}">
          <div style="display:flex;align-items:center;gap:10px">
            <input type="radio" name="posVariantRadio" value="${idx}" ${isSelected ? 'checked' : ''} ${isOOS ? 'disabled' : ''} style="accent-color:var(--accent);pointer-events:none">
            <div>
              <div style="font-weight:700;color:var(--text);font-size:0.86rem">${_escPos(label)}</div>
              <div style="font-size:0.72rem;font-weight:600;margin-top:2px;color:${isOOS ? 'var(--red)' : vStock <= 5 ? 'var(--yellow)' : 'var(--green)'}">
                ${isOOS ? 'Out of Stock' : `${vStock} units in stock`}
              </div>
            </div>
          </div>
          <div style="text-align:right">
            <div style="font-weight:800;font-size:0.95rem;color:var(--accent)">&#8369;${vPrice.toLocaleString('en-PH')}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  window.posSelectVariantIdx = function (idx) {
    const products = allProducts();
    const p = products.find(x => x.id === _posActiveVarProductId);
    if (!p) return;
    const variants = _getProductVariants(p);
    if (!variants[idx]) return;

    const parentStock = (typeof INVENTORY !== 'undefined') ? INVENTORY.getQty(p.id) : (p.stockQty || 0);
    const vStock = _getVariantStock(variants[idx], parentStock);
    if (vStock <= 0) {
      alert('This variant is out of stock.');
      return;
    }

    _posSelectedVarIdx = idx;
    _renderPosVariantList(p, variants, parentStock);
    _updatePosVariantQtyAndTotal(p, variants, parentStock);
  };

  function _updatePosVariantQtyAndTotal(p, variants, parentStock) {
    const v = variants[_posSelectedVarIdx];
    const vStock = v ? _getVariantStock(v, parentStock) : 0;
    const vPrice = v ? _getVariantPrice(v, p) : 0;

    const noticeEl = document.getElementById('posVarStockNotice');
    if (noticeEl) {
      noticeEl.textContent = vStock > 0 ? `Max available: ${vStock}` : 'Out of stock';
      noticeEl.style.color = vStock <= 0 ? 'var(--red)' : vStock <= 5 ? 'var(--yellow)' : 'var(--text3)';
    }

    const qtyInput = document.getElementById('posVarQtyInput');
    if (qtyInput) {
      qtyInput.max = Math.max(1, vStock);
      if (_posSelectedVarQty > vStock && vStock > 0) _posSelectedVarQty = vStock;
      if (_posSelectedVarQty < 1) _posSelectedVarQty = 1;
      qtyInput.value = _posSelectedVarQty;
      qtyInput.disabled = vStock <= 0;
    }

    const totalEl = document.getElementById('posVarTotalPreview');
    if (totalEl) {
      totalEl.textContent = _pesoFmt(vPrice * (vStock > 0 ? _posSelectedVarQty : 0));
    }

    const addBtn = document.getElementById('posVarAddBtn');
    if (addBtn) {
      addBtn.disabled = vStock <= 0;
    }
  }

  window.posVarStepQty = function (delta) {
    const products = allProducts();
    const p = products.find(x => x.id === _posActiveVarProductId);
    if (!p) return;
    const variants = _getProductVariants(p);
    const v = variants[_posSelectedVarIdx];
    const parentStock = (typeof INVENTORY !== 'undefined') ? INVENTORY.getQty(p.id) : (p.stockQty || 0);
    const vStock = v ? _getVariantStock(v, parentStock) : 0;
    if (vStock <= 0) return;

    _posSelectedVarQty = Math.max(1, Math.min(vStock, _posSelectedVarQty + delta));
    _updatePosVariantQtyAndTotal(p, variants, parentStock);
  };

  window.posVarOnQtyChange = function () {
    const input = document.getElementById('posVarQtyInput');
    if (!input) return;
    const val = parseInt(input.value) || 1;

    const products = allProducts();
    const p = products.find(x => x.id === _posActiveVarProductId);
    if (!p) return;
    const variants = _getProductVariants(p);
    const v = variants[_posSelectedVarIdx];
    const parentStock = (typeof INVENTORY !== 'undefined') ? INVENTORY.getQty(p.id) : (p.stockQty || 0);
    const vStock = v ? _getVariantStock(v, parentStock) : 0;

    _posSelectedVarQty = Math.max(1, Math.min(vStock > 0 ? vStock : 1, val));
    _updatePosVariantQtyAndTotal(p, variants, parentStock);
  };

  window.posSubmitVariantChoice = function () {
    const products = allProducts();
    const p = products.find(x => x.id === _posActiveVarProductId);
    if (!p) return;
    const variants = _getProductVariants(p);
    const variant = variants[_posSelectedVarIdx];
    if (!variant) return;

    const parentStock = (typeof INVENTORY !== 'undefined') ? INVENTORY.getQty(p.id) : (p.stockQty || 0);
    const vStock = _getVariantStock(variant, parentStock);
    if (vStock <= 0) {
      alert('The selected variant is out of stock.');
      return;
    }

    const qty = Math.max(1, Math.min(vStock, _posSelectedVarQty));
    const cartItemId = `${p.id}__v${_posSelectedVarIdx}`;
    const vPrice = _getVariantPrice(variant, p);
    const vLabel = _getVariantLabel(variant);
    const imgs = getCustomImages();
    const imgSrc = imgs[p.id] || p.image || p.imageUrl || p.image_url || '';

    if (_posActiveEditCartItemId) {
      // Editing existing item in cart
      if (_posActiveEditCartItemId !== cartItemId) {
        _posCart = _posCart.filter(c => c.id !== _posActiveEditCartItemId);
        const existingNew = _posCart.find(c => c.id === cartItemId);
        if (existingNew) {
          existingNew.qty = Math.min(vStock, existingNew.qty + qty);
        } else {
          _posCart.push({
            id: cartItemId,
            productId: p.id,
            name: p.name,
            cat: p.cat,
            price: vPrice,
            qty: qty,
            variantIdx: _posSelectedVarIdx,
            variantLabel: vLabel,
            maxStock: vStock,
            imgSrc
          });
        }
      } else {
        const item = _posCart.find(c => c.id === _posActiveEditCartItemId);
        if (item) {
          item.qty = qty;
          item.price = vPrice;
          item.maxStock = vStock;
        }
      }
    } else {
      // Adding new item
      const existing = _posCart.find(c => c.id === cartItemId);
      if (existing) {
        if (existing.qty + qty > vStock) {
          alert(`Cannot add more. You have ${existing.qty} in cart and maximum stock is ${vStock}.`);
          return;
        }
        existing.qty += qty;
      } else {
        _posCart.push({
          id: cartItemId,
          productId: p.id,
          name: p.name,
          cat: p.cat,
          price: vPrice,
          qty: qty,
          variantIdx: _posSelectedVarIdx,
          variantLabel: vLabel,
          maxStock: vStock,
          imgSrc
        });
      }
    }

    closePosVariantModal();
    posRenderCart();
    posUpdateTotals();
    posRenderGrid();
    _highlightCard(p.id);
  };

  window.posAddToCart = function (id) {
    const products = allProducts();
    const p = products.find(x => x.id === id);
    if (!p) return;

    const variants = _getProductVariants(p);
    if (variants.length > 0) {
      // Item has variants -> let admin choose variant!
      posOpenVariantModal(id);
      return;
    }

    posAddToCartDirect(id);
  };

  function posAddToCartDirect(id) {
    const products = allProducts();
    const p = products.find(x => x.id === id);
    if (!p) return;

    const st = getStatus(p.id);
    const parentStock = (typeof INVENTORY !== 'undefined') ? INVENTORY.getQty(p.id) : (p.stockQty || 0);
    if (st === 'outofstock' || (parentStock !== null && parentStock <= 0)) {
      alert('This item is out of stock.');
      return;
    }

    const existing = _posCart.find(c => c.id === id);
    if (existing) {
      if (parentStock !== null && existing.qty + 1 > parentStock) {
        alert(`Cannot add more. Only ${parentStock} unit(s) available.`);
        return;
      }
      existing.qty++;
    } else {
      const imgs = getCustomImages();
      const imgSrc = imgs[p.id] || p.image || p.imageUrl || p.image_url || '';
      _posCart.push({
        id: p.id,
        productId: p.id,
        name: p.name,
        cat: p.cat,
        price: _getProductPrice(p),
        qty: 1,
        variantIdx: null,
        variantLabel: '',
        maxStock: parentStock !== null ? parentStock : 9999,
        imgSrc
      });
    }

    posRenderCart();
    posUpdateTotals();
    posRenderGrid();
    _highlightCard(id);
  }

  window.posRemoveFromCart = function (id) {
    _posCart = _posCart.filter(c => c.id !== id);
    posRenderCart();
    posUpdateTotals();
    posRenderGrid(); // refresh availability badges
  };

  window.posQtyChange = function (id, delta) {
    const item = _posCart.find(c => c.id === id);
    if (!item) return;
    if (delta > 0 && item.maxStock !== undefined && item.qty + delta > item.maxStock) {
      alert(`Cannot add more. Only ${item.maxStock} unit(s) available.`);
      return;
    }
    item.qty = Math.max(1, item.qty + delta);
    posRenderCart();
    posUpdateTotals();
    posRenderGrid();
  };

  window.posClearCart = function () {
    if (!_posCart.length) return;
    _posCart  = [];
    _posPromo = null;
    const pi = document.getElementById('posPromoInput');
    if (pi) pi.value = '';
    const pm = document.getElementById('posPromoMsg');
    if (pm) { pm.textContent = ''; pm.className = 'pos-promo-msg'; }
    posRenderCart();
    posRenderGrid();
    posUpdateTotals();
  };

  window.posSetPayMethod = function (method, btn) {
    _posPayMethod = method;
    document.querySelectorAll('.pos-pay-method').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const tr = document.getElementById('posTenderRow');
    if (tr) tr.style.display = method === 'cash' ? '' : 'none';
    const cd = document.getElementById('posChangeDisplay');
    if (cd) cd.style.display = 'none';
  };

  window.posUpdateChange = function () {
    const total   = _posTotal();
    const tendered = parseFloat(document.getElementById('posTenderAmount').value) || 0;
    const change   = tendered - total;
    const cd = document.getElementById('posChangeDisplay');
    const ca = document.getElementById('posChangeAmt');
    if (cd && ca) {
      cd.style.display = tendered > 0 ? '' : 'none';
      ca.textContent = _pesoFmt(Math.max(0, change));
      ca.style.color = change < 0 ? 'var(--red)' : 'var(--green)';
    }
  };

  window.posSetTenderQuick = function (mode, val) {
    const tInput = document.getElementById('posTenderAmount');
    if (!tInput) return;
    const currentTotal = _posTotal();
    if (mode === 'exact') {
      tInput.value = currentTotal > 0 ? currentTotal.toFixed(2) : '0.00';
    } else if (mode === 'add') {
      const curr = parseFloat(tInput.value) || 0;
      tInput.value = (curr + val).toFixed(2);
    } else if (mode === 'set') {
      tInput.value = Number(val).toFixed(2);
    }
    posUpdateChange();
  };

  window.posApplyPromo = function () {
    const code = (document.getElementById('posPromoInput').value || '').trim().toUpperCase();
    const msg  = document.getElementById('posPromoMsg');
    if (!code) {
      _posPromo = null;
      msg.textContent = '';
      msg.className = 'pos-promo-msg';
      posUpdateTotals();
      return;
    }

    const promos = (() => { try { return JSON.parse(localStorage.getItem('ds_promos') || '[]'); } catch { return []; } })();
    const promo  = promos.find(p => (p.code || '').toUpperCase() === code);

    if (!promo) {
      _posPromo = null;
      msg.textContent = 'Promo code not found.';
      msg.className = 'pos-promo-msg pos-promo-err';
      posUpdateTotals();
      return;
    }

    // Validate expiry
    const now = new Date();
    if (promo.endDate) {
      const end = new Date(promo.endDate);
      // treat endDate as end of day
      end.setHours(23, 59, 59, 999);
      if (now > end) {
        _posPromo = null;
        msg.textContent = 'This promo code has expired.';
        msg.className = 'pos-promo-msg pos-promo-err';
        posUpdateTotals();
        return;
      }
    }
    if (promo.startDate) {
      const start = new Date(promo.startDate);
      if (now < start) {
        _posPromo = null;
        msg.textContent = 'This promo code is not yet active.';
        msg.className = 'pos-promo-msg pos-promo-err';
        posUpdateTotals();
        return;
      }
    }

    // Validate min spend
    const sub = _posSubtotal();
    if (promo.minSpend && sub < promo.minSpend) {
      _posPromo = null;
      msg.textContent = `Minimum spend of ${_pesoFmt(promo.minSpend)} required.`;
      msg.className = 'pos-promo-msg pos-promo-err';
      posUpdateTotals();
      return;
    }

    // Apply
    if (promo.discountType === 'fixed' || promo.type === 'fixed') {
      _posPromo = { code, discount: parseFloat(promo.discountValue || promo.discount || 0), type: 'fixed' };
    } else {
      _posPromo = { code, discount: parseFloat(promo.discountValue || promo.discount || 0), type: 'percent' };
    }
    msg.textContent = `✓ ${code} applied — ${_posPromo.type === 'percent' ? _posPromo.discount + '% off' : _pesoFmt(_posPromo.discount) + ' off'}`;
    msg.className = 'pos-promo-msg pos-promo-ok';
    posUpdateTotals();
  };

  function _escPos(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  window.closePosConfirmModal = function () {
    const modal = document.getElementById('posConfirmPaymentModal');
    if (modal) modal.classList.remove('open');
  };

  window.posCharge = function () {
    if (!_posCart || !_posCart.length) {
      alert('Your POS cart is empty. Please select and add products to the cart first.');
      return;
    }
    const total = _posTotal();
    const tenderInput = document.getElementById('posTenderAmount');
    let tendered = _posPayMethod === 'cash' ? parseFloat(tenderInput ? tenderInput.value : '') : 0;

    // In cash mode: if tender is empty or 0, default to exact cash handed over
    if (_posPayMethod === 'cash') {
      if (isNaN(tendered) || tendered <= 0) {
        tendered = total;
        if (tenderInput) tenderInput.value = total.toFixed(2);
        posUpdateChange();
      } else if (tendered < total) {
        alert(`The amount tendered (${_pesoFmt(tendered)}) is less than the total (${_pesoFmt(total)}).\nPlease enter at least ${_pesoFmt(total)}.`);
        if (tenderInput) tenderInput.focus();
        return;
      }
    }

    const customer = (document.getElementById('posCustomerName')?.value || '').trim() || 'Walk-in Customer';
    const payLabel = _posPayMethod === 'card' ? 'Card / Terminal' : (_posPayMethod === 'gcash' ? 'GCash' : 'Cash');
    const totalUnits = _posCart.reduce((sum, item) => sum + (item.qty || 1), 0);
    const discount = _posDiscount();

    const summaryEl = document.getElementById('posConfirmSummary');
    if (summaryEl) {
      summaryEl.innerHTML = `
        <div style="display:flex;justify-content:space-between;margin-bottom:6px">
          <span style="color:var(--text3)">Customer:</span>
          <span style="font-weight:600;color:var(--text)">${_escPos(customer)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:6px">
          <span style="color:var(--text3)">Payment Method:</span>
          <span style="font-weight:600;color:var(--text)">${payLabel}</span>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:4px">
          <span style="color:var(--text3)">Total Items:</span>
          <span style="font-weight:600;color:var(--text)">${totalUnits} unit(s) (${_posCart.length} item line${_posCart.length > 1 ? 's' : ''})</span>
        </div>
        <div style="margin:6px 0 8px;padding:6px 8px;background:var(--surface);border:1px solid var(--border);border-radius:6px;max-height:120px;overflow-y:auto">
          ${_posCart.map(c => `
            <div style="display:flex;justify-content:space-between;font-size:0.75rem;margin-bottom:3px;color:var(--text2)">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:240px">${_escPos(c.name)}${c.variantLabel ? ` <b style="color:var(--accent)">(${_escPos(c.variantLabel)})</b>` : ''} Ã— ${c.qty}</span>
              <span style="font-weight:600;color:var(--text);margin-left:8px">${_pesoFmt(c.price * c.qty)}</span>
            </div>
          `).join('')}
        </div>
        ${discount > 0 ? `
        <div style="display:flex;justify-content:space-between;margin-bottom:6px;color:var(--green)">
          <span>Discount applied${_posPromo ? ' (' + _escPos(_posPromo.code) + ')' : ''}:</span>
          <span>-${_pesoFmt(discount)}</span>
        </div>` : ''}
        <hr style="border:none;border-top:1px dashed var(--border);margin:8px 0">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <span style="font-weight:700;color:var(--text);font-size:0.95rem">Total Payable:</span>
          <span style="font-weight:800;color:var(--accent);font-size:1.15rem">${_pesoFmt(total)}</span>
        </div>
        ${_posPayMethod === 'cash' ? `
        <div style="display:flex;justify-content:space-between;margin-top:6px;color:var(--text2);font-size:0.82rem">
          <span>Amount Tendered:</span>
          <span style="font-weight:600">${_pesoFmt(tendered)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;margin-top:3px;color:var(--green);font-size:0.82rem;font-weight:600">
          <span>Change Due:</span>
          <span>${_pesoFmt(Math.max(0, tendered - total))}</span>
        </div>` : ''}
      `;
    }

    const modal = document.getElementById('posConfirmPaymentModal');
    if (modal) {
      modal.classList.add('open');
      const submitBtn = document.getElementById('posConfirmSubmitBtn');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          Confirm &amp; Process
        `;
      }
    } else {
      if (confirm(`Confirm POS Payment:\n\nCustomer: ${customer}\nPayment Method: ${payLabel}\nTotal Amount: ${_pesoFmt(total)}\n\nDo you want to process this payment and complete the sale?`)) {
        posExecuteCharge();
      }
    }
  };

  window.posExecuteCharge = function () {
    if (!_posCart || !_posCart.length) {
      alert('Add items to the cart first.');
      closePosConfirmModal();
      return;
    }
    const total = _posTotal();
    if (_posPayMethod === 'cash') {
      const tenderInput = document.getElementById('posTenderAmount');
      let tendered = parseFloat(tenderInput ? tenderInput.value : '');
      if (isNaN(tendered) || tendered <= 0) {
        tendered = total;
        if (tenderInput) tenderInput.value = total.toFixed(2);
      } else if (tendered < total) {
        alert('Tendered amount is less than the total.');
        closePosConfirmModal();
        return;
      }
    }

    const submitBtn = document.getElementById('posConfirmSubmitBtn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Processing...';
    }

    // Build order object (mirrors the app's order structure)
    const orderId  = 'POS-' + Date.now() + '-' + Math.floor(Math.random() * 9000 + 1000);
    const customer = (document.getElementById('posCustomerName').value || '').trim() || 'Walk-in Customer';
    const now      = new Date().toISOString();

    const order = {
      id: orderId,
      date: now,
      created_at: now,
      customer,
      email: '',
      phone: '',
      address: 'Walk-in / In-Store',
      type: 'Walk-in POS',
      payment: _posPayMethod === 'card' ? 'Card' : (_posPayMethod === 'gcash' ? 'GCash' : 'Cash'),
      payment_method: _posPayMethod === 'card' ? 'Card' : (_posPayMethod === 'gcash' ? 'GCash' : 'Cash'),
      paymentMethod: _posPayMethod === 'card' ? 'Card' : (_posPayMethod === 'gcash' ? 'GCash' : 'Cash'),
      payment_status: 'paid',
      paymentStatus: 'paid',
      delivery_method: 'Walk-in Pickup',
      status: 'completed',
      items: _posCart.map(c => ({
        id: c.id,
        productId: c.productId || c.id,
        name: c.name,
        cat: c.cat,
        price: c.price,
        qty: c.qty,
        variantIdx: c.variantIdx ?? null,
        variant: c.variantLabel || null,
        selectedVariant: c.variantLabel || null,
        total: c.price * c.qty
      })),
      subtotal: _posSubtotal(),
      discount: _posDiscount(),
      promoCode: _posPromo ? _posPromo.code : '',
      total: total,
      tendered: _posPayMethod === 'cash' ? (parseFloat(document.getElementById('posTenderAmount')?.value) || total) : total,
      change: _posPayMethod === 'cash' ? Math.max(0, (parseFloat(document.getElementById('posTenderAmount')?.value) || total) - total) : 0,
      channel: 'pos'
    };

    // ── Persist order locally ──────────────────────────────────
    const savedOrders = (() => { try { return JSON.parse(localStorage.getItem('ds_orders') || '[]'); } catch { return []; } })();
    savedOrders.unshift(order);
    localStorage.setItem('ds_orders', JSON.stringify(savedOrders));

    // Update admin in-memory cache
    if (!window._adminOrders) window._adminOrders = [];
    window._adminOrders.unshift(order);
    try { localStorage.setItem('ds_admin_synced_orders', JSON.stringify(window._adminOrders.slice(0, 500))); } catch (e) {}

    // ── Push to Supabase (best-effort) ─────────────────────────
    if (typeof SB !== 'undefined' && SB.pushOrder) {
      SB.pushOrder(order).catch(e => console.warn('[POS] Supabase push failed:', e));
    }

    // ── Deduct stock ──────────────────────────────────────────
    if (typeof INVENTORY !== 'undefined' && Array.isArray(order.items)) {
      INVENTORY.deductOrderItems(order.items, 'pos_sale', `POS Sale: ${orderId}`);
    }
    // Audit log entry
    try {
      const log = JSON.parse(localStorage.getItem('ds_audit_log') || '[]');
      log.unshift({
        id: 'audit_' + Date.now(),
        ts: now,
        type: 'pos_sale',
        severity: 'info',
        actor: 'Admin (POS)',
        actorRole: 'admin',
        target: orderId,
        details: `POS sale: ${customer}, ${_posCart.length} item(s), total ${_pesoFmt(total)}, payment: ${order.paymentMethod}`
      });
      localStorage.setItem('ds_audit_log', JSON.stringify(log.slice(0, 500)));
    } catch (e) {}

        // â”€â”€ Log Cash In & Cash Out for POS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    if (_posPayMethod === 'cash') {
      const tenderInput = document.getElementById('posTenderAmount');
      let tVal = parseFloat(tenderInput ? tenderInput.value : '');
      if (isNaN(tVal) || tVal <= 0) tVal = total;
      const changeVal = Math.max(0, tVal - total);

      // Cash In: money made from the sale
      posRecordCashMovement({
        type: 'in',
        category: 'sale',
        amount: total,
        reason: `POS Sale: ${orderId} (${customer})`,
        notes: `Tendered: ${_pesoFmt(tVal)}, Total: ${_pesoFmt(total)}`,
        orderId: orderId,
        timestamp: now
      });

      // Cash Out: change given out to customer
      if (changeVal > 0) {
        posRecordCashMovement({
          type: 'out',
          category: 'change',
          amount: changeVal,
          reason: `Change given for ${orderId} (Tendered ${_pesoFmt(tVal)})`,
          notes: `Customer: ${customer}`,
          orderId: orderId,
          timestamp: now
        });
      }
    }
    if (typeof posRenderCashSummary === 'function') posRenderCashSummary();
    if (typeof renderPosTransactions === 'function') renderPosTransactions();

    closePosConfirmModal();
    showToast('Payment processed successfully!', 'success');

    // ── Show receipt ──────────────────────────────────────────
    posShowReceipt(order);
  };

  window.closePosReceipt = function () {
    document.getElementById('posReceiptModal').classList.remove('open');
  };

  window.posNewTransaction = function () {
    closePosReceipt();
    posInit();
  };

  window.posPrintReceipt = function () {
    const body = document.getElementById('posReceiptBody').innerHTML;
    const w = window.open('', '_blank', 'width=420,height=600');
    w.document.write(`<!DOCTYPE html><html><head><title>Receipt — Digispex</title>
      <style>
        body{font-family:'Courier New',monospace;font-size:12px;max-width:380px;margin:auto;padding:20px;color:#111}
        h2{text-align:center;margin:0 0 4px}
        .sub{text-align:center;color:#555;font-size:11px;margin-bottom:16px}
        table{width:100%;border-collapse:collapse;margin-bottom:12px}
        td{padding:3px 0}
        td:last-child{text-align:right}
        .divider{border:none;border-top:1px dashed #999;margin:10px 0}
        .total-row{font-weight:bold;font-size:13px}
        .footer{text-align:center;margin-top:16px;font-size:11px;color:#777}
      </style></head><body>${body}
      <script>setTimeout(()=>{window.print();window.close();},400);<\/script>
    </body></html>`);
    w.document.close();
  };

  /* ── Internal renderers ─────────────────────────────────────── */
  function posRenderGrid() {
    const grid = document.getElementById('posProductGrid');
    if (!grid) return;

    const q   = (document.getElementById('posSearchInput')?.value || '').toLowerCase();
    const cat = _posCatFilter;

    const products = allProducts().filter(p => {
      const st = getStatus(p.id);
      const mQ = !q || p.name.toLowerCase().includes(q) || (p.specs || '').toLowerCase().includes(q) || p.cat.toLowerCase().includes(q);
      const mC = cat === 'All' || p.cat === cat;
      return mQ && mC && st !== 'outofstock'; // hide OOS
    });

    if (!products.length) {
      grid.innerHTML = `<div class="pos-empty-grid">
        <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <p>No products found matching your filter</p>
      </div>`;
      return;
    }

    const imgs = getCustomImages();
    const saleCfg = (() => { try { return JSON.parse(localStorage.getItem('ds_sale_config') || '{}'); } catch { return {}; } })();

    grid.innerHTML = products.map(p => {
      const st  = getStatus(p.id);
      const php = Math.round((p.price || 0) * 57);
      const cfg = saleCfg[p.id] || {};
      const salePrice = (st === 'sale' && cfg.discount) ? Math.round(php * (1 - cfg.discount)) : null;
      const displayPrice = salePrice || php;

      const imgSrc = imgs[p.id] || p.image || p.imageUrl || p.image_url || '';
      const thumb  = imgSrc
        ? `<img src="${imgSrc}" alt="${_escPos(p.name)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
        : '';
      const fallback = `<div class="pos-card-thumb-fallback">${(p.cat || 'PRD').slice(0, 3).toUpperCase()}</div>`;

      const variants = _getProductVariants(p);
      const hasVariants = variants.length > 0;
      let gridPrice = salePrice || php;
      if (hasVariants) {
        const prices = variants.map(v => _getVariantPrice(v, p)).filter(pr => pr > 0);
        if (prices.length) gridPrice = Math.min(...prices);
      }

      const inCartItems = _posCart.filter(c => c.productId === p.id);
      const inCartQty = inCartItems.reduce((s, c) => s + c.qty, 0);
      const badge  = inCartQty > 0 ? `<span class="pos-in-cart-badge" title="${inCartQty} in cart">${inCartQty}</span>` : '';
      const varTag = hasVariants ? `<span class="pos-badge pos-badge-var">${variants.length} Variants</span>` : '';
      const saleTag = (!hasVariants && salePrice) ? `<span class="pos-badge pos-badge-sale">SALE</span>` : '';
      const lowTag  = st === 'lowstock' ? `<span class="pos-badge pos-badge-low"><span class="pos-badge-dot"></span>Low Stock</span>` : '';

      return `<div class="pos-product-card${inCartQty > 0 ? ' in-cart' : ''}" data-id="${p.id}" onclick="posAddToCart('${p.id}')">
        ${badge}
        <div class="pos-card-thumb">
          <div class="pos-card-badges">
            ${varTag}
            ${saleTag}
            ${lowTag}
          </div>
          ${thumb}${fallback}
        </div>
        <div class="pos-card-info">
          <div class="pos-card-cat">${p.cat}</div>
          <div class="pos-card-name" title="${_escPos(p.name)}">${p.name}</div>
          <div class="pos-card-bottom-row">
            <div class="pos-card-price-wrap">
              ${hasVariants ? `<span class="pos-card-from">From</span>` : ''}
              ${(!hasVariants && salePrice) ? `<span class="pos-card-orig">&#8369;${php.toLocaleString()}</span>` : ''}
              <span class="pos-card-price">&#8369;${gridPrice.toLocaleString()}</span>
            </div>
            <button type="button" class="pos-card-add-btn${hasVariants ? ' pos-btn-var' : ''}" onclick="event.stopPropagation();posAddToCart('${p.id}')" title="${hasVariants ? 'Choose options / variants' : 'Add to cart'}">
              ${hasVariants ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/></svg>` : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`}
            </button>
          </div>
        </div>
      </div>`;
    }).join('');
  }

  function posRenderCart() {
    const container = document.getElementById('posCartItems');
    const empty     = document.getElementById('posCartEmpty');
    const countEl   = document.getElementById('posCartCount');
    if (!container) return;

    const totalQty = _posCart.reduce((s, c) => s + c.qty, 0);
    if (countEl) countEl.textContent = totalQty;

    if (!_posCart.length) {
      if (empty) empty.style.display = 'flex';
      // Remove old items but keep the empty placeholder
      [...container.children].forEach(ch => { if (ch.id !== 'posCartEmpty') ch.remove(); });
      return;
    }
    if (empty) empty.style.display = 'none';

    // Remove old item rows
    [...container.children].forEach(ch => { if (ch.id !== 'posCartEmpty') ch.remove(); });

    _posCart.forEach(item => {
      const div = document.createElement('div');
      div.className = 'pos-cart-item';
      div.innerHTML = `
        <div class="pos-ci-thumb">
          ${item.imgSrc ? `<img src="${item.imgSrc}" alt="${_escPos(item.name)}" onerror="this.style.display='none'">` : `<span>${(item.cat || 'PRD').slice(0, 3)}</span>`}
        </div>
        <div class="pos-ci-info">
          <div class="pos-ci-name" title="${_escPos(item.name)}">${item.name}</div>
          ${item.variantLabel ? `
            <div class="pos-ci-variant">
              <span class="pos-ci-var-tag">${item.variantLabel}</span>
              <button type="button" class="pos-ci-change-btn" onclick="posOpenVariantModal('${item.productId}', '${item.id}')" title="Change selected variant">change</button>
            </div>
          ` : ''}
          <div class="pos-ci-price">&#8369;${item.price.toLocaleString('en-PH')} <span class="pos-ci-unit-label">each</span></div>
        </div>
        <div class="pos-ci-right">
          <div class="pos-ci-stepper">
            <button type="button" class="pos-step-btn" onclick="posQtyChange('${item.id}',-1)" title="Decrease">&minus;</button>
            <span class="pos-step-val">${item.qty}</span>
            <button type="button" class="pos-step-btn" onclick="posQtyChange('${item.id}',1)" title="Increase">+</button>
          </div>
          <div class="pos-ci-total">&#8369;${(item.price * item.qty).toLocaleString('en-PH')}</div>
          <button type="button" class="pos-ci-remove" onclick="posRemoveFromCart('${item.id}')" title="Remove item">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>
          </button>
        </div>`;
      container.appendChild(div);
    });
  }

  function posUpdateTotals() {
    const sub  = _posSubtotal();
    const disc = _posDiscount();
    const tot  = _posTotal();

    const subEl  = document.getElementById('posSubtotal');
    const discEl = document.getElementById('posDiscount');
    const discRow = document.getElementById('posDiscountRow');
    const totEl  = document.getElementById('posTotal');

    if (subEl)  subEl.textContent  = _pesoFmt(sub);
    if (discEl) discEl.textContent = '-' + _pesoFmt(disc);
    if (discRow) discRow.style.display = disc > 0 ? '' : 'none';
    if (totEl)  totEl.textContent  = _pesoFmt(tot);

    posUpdateChange();
  }

  function posShowReceipt(order) {
    if (!order) return;
    const modal = document.getElementById('posReceiptModal');
    const body  = document.getElementById('posReceiptBody');
    if (!modal || !body) return;

    const items = Array.isArray(order.items) ? order.items : [];
    const totalVal = Number(order.total || 0);
    const subtotalVal = Number(order.subtotal != null ? order.subtotal : totalVal);
    const discountVal = Number(order.discount || 0);

    const tenderInput = document.getElementById('posTenderAmount');
    const tenderInputVal = tenderInput ? parseFloat(tenderInput.value) : NaN;
    const tendered = (!isNaN(tenderInputVal) && tenderInputVal > 0)
      ? tenderInputVal
      : (order.tendered != null ? Number(order.tendered) : totalVal);

    const change = (order.change != null)
      ? Number(order.change)
      : Math.max(0, tendered - totalVal);

    const orderDate = order.date || order.created_at || new Date().toISOString();
    const formattedDate = (typeof formatMMDDYYYY === 'function')
      ? formatMMDDYYYY(orderDate, true)
      : new Date(orderDate).toLocaleString('en-PH');

    let pm = order.paymentMethod || order.payment || order.payment_method || (_posPayMethod ? (_posPayMethod.charAt(0).toUpperCase() + _posPayMethod.slice(1)) : 'Cash');
    if (!pm || pm.toLowerCase() === 'cod' || pm.toLowerCase().includes('cash on delivery')) {
      pm = 'Cash';
    }

    const isCash = String(pm).toLowerCase() === 'cash' || String(_posPayMethod).toLowerCase() === 'cash';

    body.innerHTML = `
      <div style="text-align:center;margin-bottom:1rem">
        <div style="font-weight:700;font-size:1.1rem;color:var(--accent)">Digispex</div>
        <div style="font-size:0.75rem;color:var(--text3)">Walk-in Sale Receipt</div>
      </div>
      <hr style="border:none;border-top:1px dashed var(--border);margin:0.75rem 0">
      <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--text2);margin-bottom:0.4rem">
        <span>Order ID:</span><span style="font-family:'JetBrains Mono',monospace">${order.id || '—'}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--text2);margin-bottom:0.4rem">
        <span>Customer:</span><span>${order.customer || 'Walk-in Customer'}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--text2);margin-bottom:0.4rem">
        <span>Date:</span><span>${formattedDate}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--text2);margin-bottom:0.75rem">
        <span>Payment:</span><span>${pm}</span>
      </div>
      <hr style="border:none;border-top:1px dashed var(--border);margin:0.75rem 0">
      <table style="width:100%;font-size:0.8rem;border-collapse:collapse;margin-bottom:0.75rem">
        <thead>
          <tr style="color:var(--text3);font-size:0.72rem">
            <th style="text-align:left;padding:2px 0">Item</th>
            <th style="text-align:center;padding:2px">Qty</th>
            <th style="text-align:right;padding:2px 0">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${items.map(it => `
            <tr>
              <td style="padding:4px 0;color:var(--text)">${it.name || 'Item'}${it.variant ? ` <div style="font-size:0.72rem;color:var(--text3);font-weight:600">Variant: ${it.variant}</div>` : ""}</td>
              <td style="text-align:center;color:var(--text2)">${it.qty || 1}</td>
              <td style="text-align:right;color:var(--text)">₱${((Number(it.price || 0)) * (Number(it.qty || 1))).toLocaleString('en-PH')}</td>
            </tr>`).join('')}
        </tbody>
      </table>
      <hr style="border:none;border-top:1px dashed var(--border);margin:0.75rem 0">
      <div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-bottom:0.3rem">
        <span style="color:var(--text2)">Subtotal</span><span>₱${subtotalVal.toLocaleString('en-PH')}</span>
      </div>
      ${discountVal > 0 ? `<div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-bottom:0.3rem;color:var(--green)">
        <span>Discount (${order.promoCode || 'Promo'})</span><span>-₱${discountVal.toLocaleString('en-PH')}</span>
      </div>` : ''}
      <div style="display:flex;justify-content:space-between;font-size:1rem;font-weight:700;margin-top:0.5rem;padding-top:0.5rem;border-top:1px solid var(--border)">
        <span>TOTAL</span><span style="color:var(--accent)">₱${totalVal.toLocaleString('en-PH')}</span>
      </div>
      ${isCash ? `
      <div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-top:0.4rem;color:var(--text2)">
        <span>Tendered</span><span>₱${tendered.toLocaleString('en-PH')}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:0.85rem;font-weight:600;color:var(--green)">
        <span>Change</span><span>₱${change.toLocaleString('en-PH')}</span>
      </div>` : ''}
      <div style="text-align:center;margin-top:1.25rem;font-size:0.72rem;color:var(--text3)">Thank you for your purchase!<br>Digispex — Your Tech Partner</div>`;

    modal.classList.add('open');
  }

  /* â•â•â•â•â•â•â•â•â•â•â•â•â•â• POS CASH DRAWER & CASH TRACKING â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
  const POS_CASH_KEY = 'ds_pos_cash_log';

  function _toDateKey(d) {
    if (!d) return '';
    const dt = d instanceof Date ? d : new Date(d);
    if (isNaN(dt.getTime())) return '';
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  window._toDateKey = _toDateKey;

  function posGetCashLog() {
    try {
      return JSON.parse(localStorage.getItem(POS_CASH_KEY) || '[]');
    } catch (e) {
      return [];
    }
  }

  function posSaveCashLog(log) {
    try {
      localStorage.setItem(POS_CASH_KEY, JSON.stringify(log));
    } catch (e) {
      console.warn('[POS Cash] Save error:', e);
    }
  }

  function posSyncOrdersToCashLog() {
    const log = posGetCashLog();
    const existingIds = new Set(log.filter(e => e.orderId).map(e => e.orderId));
    const orders = (() => { try { return JSON.parse(localStorage.getItem('ds_orders') || '[]'); } catch { return []; } })();
    let changed = false;

    orders.forEach(o => {
      if (o && (o.channel === 'pos' || o.type === 'Walk-in POS')) {
        const pay = String(o.paymentMethod || o.payment_method || o.payment || '').toLowerCase();
        if (pay === 'cash' && !existingIds.has(o.id)) {
          const ts = o.created_at || o.date || new Date().toISOString();
          const totalVal = Number(o.total) || 0;
          const changeVal = Number(o.change) || 0;

          log.push({
            id: 'cash_sale_' + o.id,
            type: 'in',
            category: 'sale',
            amount: totalVal,
            reason: `POS Sale: ${o.id} (${o.customer || 'Walk-in Customer'})`,
            notes: 'Auto-synced POS sale',
            orderId: o.id,
            timestamp: ts,
            autoSynced: true
          });

          if (changeVal > 0) {
            log.push({
              id: 'cash_chg_' + o.id,
              type: 'out',
              category: 'change',
              amount: changeVal,
              reason: `Change given for ${o.id}`,
              notes: '',
              orderId: o.id,
              timestamp: ts,
              autoSynced: true
            });
          }
          existingIds.add(o.id);
          changed = true;
        }
      }
    });

    if (changed) {
      log.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      posSaveCashLog(log);
    }
    return log;
  }

  function posRecordCashMovement(entry) {
    const log = posGetCashLog();
    const newEntry = {
      id: entry.id || ('cash_' + Date.now() + '_' + Math.floor(Math.random() * 1000)),
      type: entry.type === 'out' ? 'out' : 'in',
      category: entry.category || (entry.type === 'out' ? 'expense' : 'manual_in'),
      amount: Math.max(0, parseFloat(entry.amount) || 0),
      reason: entry.reason || (entry.type === 'out' ? 'Cash Out' : 'Cash In'),
      notes: entry.notes || '',
      orderId: entry.orderId || null,
      timestamp: entry.timestamp || new Date().toISOString(),
      admin: 'Admin'
    };
    log.unshift(newEntry);
    posSaveCashLog(log);

    // Audit log
    try {
      const audit = JSON.parse(localStorage.getItem('ds_audit_log') || '[]');
      audit.unshift({
        id: 'audit_' + Date.now(),
        ts: newEntry.timestamp,
        type: 'pos_cash_drawer',
        severity: 'info',
        actor: 'Admin (POS)',
        actorRole: 'admin',
        target: newEntry.id,
        details: `POS Cash ${newEntry.type === 'in' ? 'In' : 'Out'}: ${_pesoFmt(newEntry.amount)} (${newEntry.category}) - ${newEntry.reason}`
      });
      localStorage.setItem('ds_audit_log', JSON.stringify(audit.slice(0, 500)));
    } catch (e) {}

    return newEntry;
  }

  function posGetCashSummary(targetDateStr = null) {
    const log = posSyncOrdersToCashLog();
    const todayStr = _toDateKey(new Date());
    const filterDay = targetDateStr || todayStr;

    let cashInSales = 0;
    let cashInOther = 0;
    let cashSalesCount = 0;
    let cashInCount = 0;

    let cashOutChange = 0;
    let cashOutOther = 0;
    let changeCount = 0;
    let payoutCount = 0;

    log.forEach(item => {
      const itemDay = _toDateKey(item.timestamp);
      if (filterDay && itemDay !== filterDay) return;

      const amt = Number(item.amount) || 0;
      if (item.type === 'in') {
        cashInCount++;
        if (item.category === 'sale') {
          cashInSales += amt;
          cashSalesCount++;
        } else {
          cashInOther += amt;
        }
      } else if (item.type === 'out') {
        if (item.category === 'change') {
          cashOutChange += amt;
          changeCount++;
        } else {
          cashOutOther += amt;
          payoutCount++;
        }
      }
    });

    const totalCashIn = cashInSales + cashInOther;
    const totalCashOut = cashOutChange + cashOutOther;
    const netCashDrawer = totalCashIn - totalCashOut;

    // Total walk-in POS orders (all payment methods) today
    const orders = (() => { try { return JSON.parse(localStorage.getItem('ds_orders') || '[]'); } catch { return []; } })();
    let totalSales = 0;
    let totalOrderCount = 0;
    orders.forEach(o => {
      if (o && (o.channel === 'pos' || o.type === 'Walk-in POS')) {
        const oDay = _toDateKey(o.created_at || o.date);
        if (filterDay && oDay !== filterDay) return;
        totalSales += (Number(o.total) || 0);
        totalOrderCount++;
      }
    });

    return {
      filterDay,
      cashInSales,
      cashInOther,
      cashSalesCount,
      totalCashIn,
      cashOutChange,
      cashOutOther,
      changeCount,
      payoutCount,
      totalCashOut,
      netCashDrawer,
      totalSales,
      totalOrderCount
    };
  }

  window.posRenderCashSummary = function () {
    const summary = posGetCashSummary();

    const inEl = document.getElementById('posCashInToday');
    if (inEl) inEl.textContent = _pesoFmt(summary.totalCashIn);

    const inSub = document.getElementById('posCashInSub');
    if (inSub) {
      inSub.innerHTML = `${summary.cashSalesCount} cash sale(s) &bull; ${_pesoFmt(summary.cashInOther)} float/add`;
    }

    const outEl = document.getElementById('posCashOutToday');
    if (outEl) outEl.textContent = _pesoFmt(summary.totalCashOut);

    const outSub = document.getElementById('posCashOutSub');
    if (outSub) {
      outSub.innerHTML = `${_pesoFmt(summary.cashOutChange)} change &bull; ${_pesoFmt(summary.cashOutOther)} payouts`;
    }

    const netEl = document.getElementById('posCashDrawerNet');
    if (netEl) {
      netEl.textContent = _pesoFmt(summary.netCashDrawer);
      netEl.style.color = summary.netCashDrawer >= 0 ? 'var(--green)' : 'var(--red)';
    }

    const salesEl = document.getElementById('posTodayTotalSales');
    if (salesEl) salesEl.textContent = _pesoFmt(summary.totalSales);

    const orderSub = document.getElementById('posTodayOrderCount');
    if (orderSub) {
      orderSub.textContent = `${summary.totalOrderCount} walk-in order(s) today`;
    }
  };

  window.posOpenCashModal = function (type = 'in') {
    const modal = document.getElementById('posCashEntryModal');
    if (!modal) return;

    const typeInput = document.getElementById('posCashEntryType');
    if (typeInput) typeInput.value = type;

    const titleEl = document.getElementById('posCashModalTitle');
    const catSel = document.getElementById('posCashEntryCategory');
    const submitBtn = document.getElementById('posCashSubmitBtn');

    if (type === 'in') {
      if (titleEl) {
        titleEl.innerHTML = `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="7 10 12 15 17 10"/><line x1="12" y1="3" x2="12" y2="15"/><line x1="5" y1="21" x2="19" y2="21"/></svg>
          Record Cash In (Add to Drawer)
        `;
      }
      if (catSel) {
        catSel.innerHTML = `
          <option value="float">Starting Cash / Float (Opening Drawer)</option>
          <option value="manual_in">Cash Addition / Change Replenishment</option>
          <option value="debt_payment">Customer Debt / Account Payment</option>
          <option value="other_in">Other Cash Inflow</option>
        `;
      }
      if (submitBtn) {
        submitBtn.textContent = 'Confirm Cash In';
        submitBtn.style.background = '#10b981';
        submitBtn.style.borderColor = '#10b981';
      }
    } else {
      if (titleEl) {
        titleEl.innerHTML = `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.5"><polyline points="17 14 12 9 7 14"/><line x1="12" y1="21" x2="12" y2="9"/><line x1="5" y1="3" x2="19" y2="3"/></svg>
          Record Cash Out (Payout / Expense)
        `;
      }
      if (catSel) {
        catSel.innerHTML = `
          <option value="expense">Store Expense / Supplies</option>
          <option value="petty_cash">Petty Cash Withdrawal</option>
          <option value="supplier">Supplier / Delivery Payout</option>
          <option value="meal">Staff Allowance / Meal</option>
          <option value="withdrawal">Owner Withdrawal / Bank Deposit</option>
          <option value="refund">Customer Cash Refund</option>
          <option value="other_out">Other Cash Outflow</option>
        `;
      }
      if (submitBtn) {
        submitBtn.textContent = 'Confirm Cash Out';
        submitBtn.style.background = '#ef4444';
        submitBtn.style.borderColor = '#ef4444';
      }
    }

    const amtIn = document.getElementById('posCashEntryAmount');
    const errEl = document.getElementById('posCashEntryError');
    if (errEl) errEl.style.display = 'none';
    if (amtIn) {
      amtIn.value = '';
      amtIn.style.borderColor = '';
      amtIn.oninput = function () {
        if (errEl) errEl.style.display = 'none';
        amtIn.style.borderColor = '';
      };
      amtIn.focus();
    }
    const rIn = document.getElementById('posCashEntryReason');
    if (rIn) rIn.value = '';
    const nIn = document.getElementById('posCashEntryNotes');
    if (nIn) nIn.value = '';

    modal.classList.add('open');
  };

  window.closePosCashModal = function () {
    const modal = document.getElementById('posCashEntryModal');
    if (modal) modal.classList.remove('open');
  };

  let _pendingCashMovement = null;

  window.posSubmitCashEntry = function () {
    const type = document.getElementById('posCashEntryType')?.value || 'in';
    const amtInput = document.getElementById('posCashEntryAmount');
    const amtVal = parseFloat(amtInput?.value || '');
    const errEl = document.getElementById('posCashEntryError');

    if (isNaN(amtVal) || amtVal <= 0) {
      if (errEl) errEl.style.display = 'block';
      if (amtInput) {
        amtInput.style.borderColor = '#ef4444';
        amtInput.focus();
      }
      return;
    }
    if (errEl) errEl.style.display = 'none';
    if (amtInput) amtInput.style.borderColor = '';

    const catSel = document.getElementById('posCashEntryCategory');
    const cat = catSel?.value || (type === 'in' ? 'manual_in' : 'expense');
    const catLabel = catSel?.options?.[catSel.selectedIndex]?.text || cat;
    const reason = (document.getElementById('posCashEntryReason')?.value || '').trim() ||
      (type === 'in' ? 'Manual Cash In' : 'Manual Cash Out');
    const notes = (document.getElementById('posCashEntryNotes')?.value || '').trim();

    _pendingCashMovement = {
      type,
      category: cat,
      categoryLabel: catLabel,
      amount: amtVal,
      reason,
      notes,
      timestamp: new Date().toISOString()
    };

    // Populate Confirmation Modal
    const confirmModal = document.getElementById('posCashConfirmModal');
    const confirmTitle = document.getElementById('posCashConfirmTitle');
    const confirmSummary = document.getElementById('posCashConfirmSummary');
    const confirmExecBtn = document.getElementById('posCashConfirmExecuteBtn');
    const confirmExecText = document.getElementById('posCashConfirmExecuteText');

    if (confirmTitle) {
      if (type === 'in') {
        confirmTitle.innerHTML = `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="7 10 12 15 17 10"/><line x1="12" y1="3" x2="12" y2="15"/><line x1="5" y1="21" x2="19" y2="21"/></svg>
          Confirm Cash In
        `;
      } else {
        confirmTitle.innerHTML = `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.5"><polyline points="17 14 12 9 7 14"/><line x1="12" y1="21" x2="12" y2="9"/><line x1="5" y1="3" x2="19" y2="3"/></svg>
          Confirm Cash Out
        `;
      }
    }

    if (confirmExecBtn && confirmExecText) {
      if (type === 'in') {
        confirmExecBtn.style.background = '#10b981';
        confirmExecBtn.style.borderColor = '#10b981';
        confirmExecText.textContent = 'Yes, Confirm Cash In';
      } else {
        confirmExecBtn.style.background = '#ef4444';
        confirmExecBtn.style.borderColor = '#ef4444';
        confirmExecText.textContent = 'Yes, Confirm Cash Out';
      }
    }

    const _esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    if (confirmSummary) {
      confirmSummary.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--border)">
          <span style="color:var(--text3);font-size:0.82rem">Movement Type</span>
          <span style="font-weight:700;font-size:0.85rem;color:${type === 'in' ? '#10b981' : '#ef4444'}">
            ${type === 'in' ? 'Cash In (Deposit / Float)' : 'Cash Out (Payout / Expense)'}
          </span>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--border)">
          <span style="color:var(--text3);font-size:0.82rem">Amount</span>
          <span style="font-family:'JetBrains Mono',monospace;font-size:1.3rem;font-weight:800;color:${type === 'in' ? '#10b981' : '#ef4444'}">
            ${_pesoFmt(amtVal)}
          </span>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:8px">
          <span style="color:var(--text3);font-size:0.82rem">Category</span>
          <span style="font-weight:600;font-size:0.85rem">${_esc(catLabel)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:8px">
          <span style="color:var(--text3);font-size:0.82rem">Description</span>
          <span style="font-weight:500;font-size:0.85rem;text-align:right;max-width:230px">${_esc(reason)}</span>
        </div>
        ${notes ? `
        <div style="display:flex;justify-content:space-between">
          <span style="color:var(--text3);font-size:0.82rem">Reference / Notes</span>
          <span style="font-weight:500;font-size:0.85rem;text-align:right;max-width:230px">${_esc(notes)}</span>
        </div>` : ''}
      `;
    }

    if (confirmModal) confirmModal.classList.add('open');
  };

  window.closePosCashConfirmModal = function () {
    const modal = document.getElementById('posCashConfirmModal');
    if (modal) modal.classList.remove('open');
  };

  window.posExecuteConfirmedCashMovement = function () {
    if (!_pendingCashMovement) {
      closePosCashConfirmModal();
      return;
    }

    const { type, amount } = _pendingCashMovement;

    posRecordCashMovement(_pendingCashMovement);

    closePosCashConfirmModal();
    closePosCashModal();
    posRenderCashSummary();

    const histModal = document.getElementById('posCashHistoryModal');
    if (histModal && histModal.classList.contains('open')) {
      posRenderCashHistory();
    }

    // Open Success Modal
    const succModal = document.getElementById('posCashSuccessModal');
    const succTitle = document.getElementById('posCashSuccessTitle');
    const succMsg = document.getElementById('posCashSuccessMessage');
    const succIcon = document.getElementById('posCashSuccessIcon');

    if (succTitle) {
      succTitle.textContent = type === 'in' ? 'Cash In Recorded!' : 'Cash Out Recorded!';
    }
    if (succMsg) {
      succMsg.innerHTML = `Successfully recorded <strong>Cash ${type === 'in' ? 'In' : 'Out'} of ${_pesoFmt(amount)}</strong> in the drawer register.`;
    }
    if (succIcon) {
      if (type === 'in') {
        succIcon.style.background = 'rgba(16, 185, 129, 0.15)';
        succIcon.style.color = '#10b981';
      } else {
        succIcon.style.background = 'rgba(239, 68, 68, 0.15)';
        succIcon.style.color = '#ef4444';
      }
    }

    if (succModal) succModal.classList.add('open');
  };

  window.closePosCashSuccessModal = function () {
    const modal = document.getElementById('posCashSuccessModal');
    if (modal) modal.classList.remove('open');
    _pendingCashMovement = null;
  };

  window.posOpenCashHistoryModal = function () {
    const modal = document.getElementById('posCashHistoryModal');
    if (!modal) return;

    const dateIn = document.getElementById('posCashHistoryDate');
    if (dateIn) dateIn.value = _toDateKey(new Date());

    posRenderCashHistory();
    modal.classList.add('open');
  };

  window.closePosCashHistoryModal = function () {
    const modal = document.getElementById('posCashHistoryModal');
    if (modal) modal.classList.remove('open');
  };

  window.posFilterCashToday = function () {
    const dateIn = document.getElementById('posCashHistoryDate');
    if (dateIn) dateIn.value = _toDateKey(new Date());
    posRenderCashHistory();
  };

  window.posFilterCashAll = function () {
    const dateIn = document.getElementById('posCashHistoryDate');
    if (dateIn) dateIn.value = '';
    posRenderCashHistory();
  };

  function _catLabel(cat) {
    const map = {
      sale: 'Cash Sale',
      float: 'Opening Float',
      manual_in: 'Cash Inflow',
      debt_payment: 'Debt Payment',
      other_in: 'Other Inflow',
      change: 'Change Given',
      expense: 'Store Expense',
      petty_cash: 'Petty Cash',
      supplier: 'Supplier Payout',
      meal: 'Staff Meal',
      withdrawal: 'Withdrawal',
      refund: 'Cash Refund',
      other_out: 'Other Outflow'
    };
    return map[cat] || cat;
  }

  window.posRenderCashHistory = function () {
    const dateIn = document.getElementById('posCashHistoryDate');
    const filterDate = dateIn ? dateIn.value : '';

    const summary = posGetCashSummary(filterDate || null);

    // Update modal stat cards
    const mIn = document.getElementById('modalCashInTotal');
    if (mIn) mIn.textContent = _pesoFmt(summary.totalCashIn);
    const mInSub = document.getElementById('modalCashInSub');
    if (mInSub) mInSub.innerHTML = `${summary.cashSalesCount} sale(s) &bull; ${_pesoFmt(summary.cashInOther)} float/add`;

    const mOut = document.getElementById('modalCashOutTotal');
    if (mOut) mOut.textContent = _pesoFmt(summary.totalCashOut);
    const mOutSub = document.getElementById('modalCashOutSub');
    if (mOutSub) mOutSub.innerHTML = `${_pesoFmt(summary.cashOutChange)} change &bull; ${_pesoFmt(summary.cashOutOther)} payouts`;

    const mNet = document.getElementById('modalCashNetTotal');
    if (mNet) {
      mNet.textContent = _pesoFmt(summary.netCashDrawer);
      mNet.style.color = summary.netCashDrawer >= 0 ? 'var(--accent)' : 'var(--red)';
    }

    const tbody = document.getElementById('posCashHistoryTableBody');
    if (!tbody) return;

    const log = posSyncOrdersToCashLog();
    const rows = log.filter(e => {
      if (!filterDate) return true;
      return _toDateKey(e.timestamp) === filterDate;
    });

    if (!rows.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align:center;padding:2rem;color:var(--text3)">
            No cash movements recorded for ${filterDate || 'all time'}.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = rows.map(r => {
      const dt = new Date(r.timestamp);
      const timeStr = isNaN(dt.getTime()) ? '' : formatMMDDYYYY(r.timestamp, true);
      const isIn = r.type === 'in';
      const badgeClass = isIn ? 'style="background:rgba(16,185,129,0.15);color:#10b981;border:1px solid rgba(16,185,129,0.3);padding:2px 8px;border-radius:12px;font-weight:700;font-size:0.72rem;display:inline-block"'
                              : 'style="background:rgba(239,68,68,0.15);color:#ef4444;border:1px solid rgba(239,68,68,0.3);padding:2px 8px;border-radius:12px;font-weight:700;font-size:0.72rem;display:inline-block"';

      const amtFmt = (isIn ? '+ ' : 'âˆ’ ') + _pesoFmt(r.amount);
      const amtColor = isIn ? '#10b981' : '#ef4444';

      return `
        <tr style="border-bottom:1px solid var(--border)">
          <td style="padding:8px 12px;font-family:\'JetBrains Mono\',monospace;font-size:0.75rem;color:var(--text2)">${timeStr}</td>
          <td style="padding:8px 12px"><span ${badgeClass}>${isIn ? '+ Cash In' : 'âˆ’ Cash Out'}</span></td>
          <td style="padding:8px 12px;font-weight:600;color:var(--text)">${_catLabel(r.category)}</td>
          <td style="padding:8px 12px;color:var(--text2);font-size:0.8rem">
            <div>${r.reason || 'â€”'}</div>
            ${r.notes ? `<div style="font-size:0.72rem;color:var(--text3)">${r.notes}</div>` : ''}
          </td>
          <td style="padding:8px 12px;text-align:right;font-weight:800;font-family:\'JetBrains Mono\',monospace;color:${amtColor}">
            ${amtFmt}
          </td>
          <td style="padding:8px 12px;text-align:center">
            <button type="button" class="btn-secondary" style="padding:2px 8px;font-size:0.7rem;color:var(--red);border-color:rgba(239,68,68,0.3)" onclick="posDeleteCashEntry('${r.id}')" title="Delete entry">
              Delete
            </button>
          </td>
        </tr>
      `;
    }).join('');
  };

  window.posDeleteCashEntry = function (id) {
    if (!confirm('Are you sure you want to remove this cash movement entry?')) return;
    let log = posGetCashLog();
    log = log.filter(e => e.id !== id);
    posSaveCashLog(log);
    posRenderCashSummary();
    posRenderCashHistory();
  };

  window.posPrintShiftReport = function () {
    const dateIn = document.getElementById('posCashHistoryDate');
    const filterDate = dateIn ? dateIn.value : _toDateKey(new Date());
    const summary = posGetCashSummary(filterDate || null);
    const log = posSyncOrdersToCashLog().filter(e => {
      if (!filterDate) return true;
      return _toDateKey(e.timestamp) === filterDate;
    });

    const w = window.open('', '_blank', 'width=500,height=700');
    w.document.write(`<!DOCTYPE html><html><head><title>POS Shift Cash Report â€” Digispex</title>
      <style>
        body{font-family:'Courier New',monospace;font-size:12px;max-width:440px;margin:auto;padding:20px;color:#111}
        h2{text-align:center;margin:0 0 4px}
        .sub{text-align:center;color:#555;font-size:11px;margin-bottom:14px}
        table{width:100%;border-collapse:collapse;margin-bottom:12px}
        td{padding:3px 0}
        td:last-child{text-align:right}
        .divider{border:none;border-top:1px dashed #777;margin:10px 0}
        .bold{font-weight:bold}
        .green{color:#059669}
        .red{color:#dc2626}
        .footer{text-align:center;margin-top:16px;font-size:10px;color:#666}
      </style></head><body>
      <h2>Digispex POS</h2>
      <div class="sub">Cash Drawer &amp; Daily Shift Report<br>Date: ${filterDate || 'All Time'} | Printed: ${new Date().toLocaleString('en-PH')}</div>
      <hr class="divider">
      <table>
        <tr><td>Total Walk-in POS Orders:</td><td class="bold">${summary.totalOrderCount}</td></tr>
        <tr><td>Total POS Sales (All Methods):</td><td class="bold">${_pesoFmt(summary.totalSales)}</td></tr>
      </table>
      <hr class="divider">
      <div class="bold" style="margin-bottom:4px">CASH DRAWER RECONCILIATION</div>
      <table>
        <tr><td>Cash Sales Revenue:</td><td class="green bold">+ ${_pesoFmt(summary.cashInSales)}</td></tr>
        <tr><td>Starting Float / Additions:</td><td class="green">+ ${_pesoFmt(summary.cashInOther)}</td></tr>
        <tr class="bold"><td>TOTAL CASH IN:</td><td class="green">${_pesoFmt(summary.totalCashIn)}</td></tr>
        <tr><td colspan="2"><hr class="divider"></td></tr>
        <tr><td>Change Given to Customers:</td><td class="red bold">âˆ’ ${_pesoFmt(summary.cashOutChange)}</td></tr>
        <tr><td>Store Expenses / Payouts:</td><td class="red">âˆ’ ${_pesoFmt(summary.cashOutOther)}</td></tr>
        <tr class="bold"><td>TOTAL CASH OUT:</td><td class="red">${_pesoFmt(summary.totalCashOut)}</td></tr>
        <tr><td colspan="2"><hr class="divider"></td></tr>
        <tr class="bold" style="font-size:14px"><td>ESTIMATED CASH IN DRAWER:</td><td>${_pesoFmt(summary.netCashDrawer)}</td></tr>
      </table>
      <hr class="divider">
      <div class="bold" style="margin-bottom:6px">TRANSACTION BREAKDOWN (${log.length})</div>
      <table>
        ${log.map(r => `
          <tr>
            <td style="font-size:11px">${new Date(r.timestamp).toLocaleTimeString('en-PH', {hour:'2-digit', minute:'2-digit'})} [${r.type.toUpperCase()}] ${r.reason}</td>
            <td style="font-size:11px" class="${r.type==='in'?'green':'red'} bold">${r.type==='in'?'+':'âˆ’'}${_pesoFmt(r.amount)}</td>
          </tr>
        `).join('')}
      </table>
      <div class="footer">Certified by Admin / Cashier<br>Thank you!</div>
      <script>setTimeout(()=>{window.print();window.close();},400);<\/script>
    </body></html>`);
    w.document.close();
  };


  /* ══════════════ POS TRANSACTIONS & SALES HISTORY ══════════════ */
  function renderPosTransactions() {
    const tbody = document.getElementById('posTransactionsTableBody');
    if (!tbody) return;

    const rawOrders = (typeof _getAllOrders === 'function') ? _getAllOrders() : [];
    const posOrders = rawOrders.filter(isWalkInOrder);

    const _formatMoney = (n) => typeof _pesoFmt === 'function' ? _pesoFmt(n) : ('\u20b1' + Math.round(Number(n || 0)).toLocaleString('en-PH'));
    const _calcDateKey = (d) => typeof _toDateKey === 'function' ? _toDateKey(d) : (d ? new Date(d).toISOString().split('T')[0] : '');

    // Compute summary stats
    let totalRevenue = 0;
    let cashRevenue = 0;
    let gcashRevenue = 0;

    posOrders.forEach(o => {
      const tot = parseFloat(o.total || 0) || 0;
      totalRevenue += tot;
      const pm = (o.paymentMethod || o.payment || '').toLowerCase();
      if (pm === 'cash') cashRevenue += tot;
      else if (pm === 'gcash' || pm === 'card') gcashRevenue += tot;
    });

    if (document.getElementById('posStatTotalRevenue')) {
      document.getElementById('posStatTotalRevenue').textContent = _formatMoney(totalRevenue);
    }
    if (document.getElementById('posStatTotalCount')) {
      document.getElementById('posStatTotalCount').textContent = posOrders.length;
    }
    if (document.getElementById('posStatCashSales')) {
      document.getElementById('posStatCashSales').textContent = _formatMoney(cashRevenue);
    }
    if (document.getElementById('posStatGcashSales')) {
      document.getElementById('posStatGcashSales').textContent = _formatMoney(gcashRevenue);
    }

    // Filters
    const searchQ = (document.getElementById('posTxSearchInput')?.value || '').toLowerCase().trim();
    const payFilter = document.getElementById('posTxPayFilter')?.value || 'all';
    const dateFilter = document.getElementById('posTxDateFilter')?.value || '';

    let filtered = posOrders;

    if (searchQ) {
      filtered = filtered.filter(o => {
        const idMatch = String(o.id || '').toLowerCase().includes(searchQ);
        const custMatch = String(o.customer || '').toLowerCase().includes(searchQ);
        const itemsMatch = (o.items || []).some(it => String(it.name || '').toLowerCase().includes(searchQ));
        return idMatch || custMatch || itemsMatch;
      });
    }

    if (payFilter !== 'all') {
      filtered = filtered.filter(o => {
        const pm = (o.paymentMethod || o.payment || '').toLowerCase();
        return pm.includes(payFilter);
      });
    }

    if (dateFilter) {
      filtered = filtered.filter(o => {
        const dKey = _calcDateKey(o.date || o.created_at);
        return dKey === dateFilter;
      });
    }

    if (!filtered.length) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="7" style="text-align:center;padding:2rem;color:var(--text3)">No POS walk-in transactions found matching filters.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(o => {
      let pmDisplay = o.paymentMethod || o.payment || o.payment_method || 'Cash';
      if (!pmDisplay || pmDisplay.toLowerCase() === 'cod' || pmDisplay.toLowerCase().includes('cash on delivery')) {
        pmDisplay = 'Cash';
      }

      const itemPreview = (o.items || []).slice(0, 2)
        .map(i => i.name + (i.qty > 1 ? ' ×' + i.qty : '')).join(', ')
        + ((o.items || []).length > 2 ? ' +' + (o.items.length - 2) + ' more' : '');

      const formattedDate = (typeof formatMMDDYYYY === 'function') ? formatMMDDYYYY(o.date || o.created_at, true) : (o.date || o.created_at || '—');

      return `
        <tr id="pos-row-${o.id}">
          <td class="clickable-cell" onclick="posReprintReceipt('${o.id}')" style="cursor:pointer;white-space:nowrap">
            <div class="order-id-cell" style="color:var(--accent);font-weight:700;text-decoration:underline;text-underline-offset:2px">${o.id}</div>
            <div class="order-date-cell">${formattedDate}</div>
          </td>
          <td class="clickable-cell" onclick="posReprintReceipt('${o.id}')" style="cursor:pointer">
            <div class="order-cust-cell">${o.customer || 'Walk-in Customer'}</div>
            <div style="font-size:0.72rem;color:var(--text3);margin-top:2px">In-Store Walk-in</div>
          </td>
          <td class="clickable-cell" onclick="posReprintReceipt('${o.id}')" style="cursor:pointer">
            <div class="order-items-cell">${itemPreview || '—'}</div>
            <div class="order-count-cell">${(o.items || []).length} item(s)</div>
          </td>
          <td class="clickable-cell" onclick="posReprintReceipt('${o.id}')" style="cursor:pointer">
            <span class="order-total-cell" style="font-weight:700;color:var(--green)">&#8369;${(o.total || 0).toLocaleString('en-PH')}</span>
          </td>
          <td class="clickable-cell" onclick="posReprintReceipt('${o.id}')" style="cursor:pointer">
            <div class="order-pm-cell" style="font-family:'JetBrains Mono',monospace;font-size:0.75rem;text-transform:uppercase;color:var(--text2)">
              ${pmDisplay}
            </div>
            <div style="font-size:0.65rem;font-weight:700;margin-top:4px;color:#22c55e;background:rgba(34,197,94,0.12);padding:2px 6px;border-radius:4px;display:inline-block;">PAID</div>
          </td>
          <td class="clickable-cell" onclick="posReprintReceipt('${o.id}')" style="cursor:pointer">
            <span class="ot-status completed">COMPLETED</span>
            <div style="font-size:0.62rem;color:var(--green);margin-top:3px;font-weight:600">✓ In-Store Walk-in</div>
          </td>
          <td style="text-align:center">
            <button type="button" class="btn-action" onclick="posReprintReceipt('${o.id}')" style="background:var(--s2);color:var(--accent);border:1px solid var(--border);display:inline-flex;align-items:center;gap:5px;padding:4px 10px;font-size:0.78rem;font-weight:600;border-radius:6px;cursor:pointer" title="View &amp; Print Receipt">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
              Receipt
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }
  window.renderPosTransactions = renderPosTransactions;

  window.posTxFilterToday = function () {
    const dIn = document.getElementById('posTxDateFilter');
    if (dIn) dIn.value = typeof _toDateKey === 'function' ? _toDateKey(new Date()) : new Date().toISOString().split('T')[0];
    renderPosTransactions();
  };

  window.posTxFilterAll = function () {
    const dIn = document.getElementById('posTxDateFilter');
    if (dIn) dIn.value = '';
    const qIn = document.getElementById('posTxSearchInput');
    if (qIn) qIn.value = '';
    const pIn = document.getElementById('posTxPayFilter');
    if (pIn) pIn.value = 'all';
    renderPosTransactions();
  };

  window.posReprintReceipt = function (orderId) {
    const all = (typeof _getAllOrders === 'function') ? _getAllOrders() : [];
    const ord = all.find(o => o.id === orderId);
    if (!ord) return;
    _posPayMethod = (ord.paymentMethod || ord.payment || 'Cash').toLowerCase();
    posShowReceipt(ord);
  };

})(); // end POS IIFE

// ────────────────────────────────────────────────────────────
// PC BUILDER PART CHANGE REQUEST & SWAP MODULE
// ────────────────────────────────────────────────────────────

let _activePartChangeOrderId = null;
let _activePartChangeSlot = null;
let _activePartChangeProdId = null;
let _activePartChangeProdName = '';
let _activePartChangeProdPrice = 0;

let _activeSwapOrderId = null;
let _activeSwapCurrentPartPrice = 0;

function _mapSlotToCat(slotKey) {
  if (!slotKey) return '';
  const s = String(slotKey).trim().toLowerCase();
  if (s.includes('cpu') || s.includes('processor')) return 'CPU';
  if (s.includes('mother') || s.includes('board') || s.includes('mobo')) return 'Motherboard';
  if (s.includes('ram') || s.includes('mem')) return 'RAM';
  if (s.includes('storage') || s.includes('ssd') || s.includes('hdd') || s.includes('drive')) return 'Storage';
  if (s.includes('cool') || s.includes('fan') || s.includes('aio')) return 'Cooling';
  if (s.includes('case') || s.includes('chassis')) return 'Case';
  if (s.includes('psu') || s.includes('power')) return 'PSU';
  if (s.includes('gpu') || s.includes('graphics') || s.includes('card')) return 'GPU';
  return slotKey;
}

function _getPartPricePhp(pid, fallback) {
  if (pid && typeof getProduct === 'function') {
    const p = getProduct(pid);
    if (p && typeof getEffectivePrice === 'function') {
      const eff = getEffectivePrice(pid);
      if (eff > 0) return eff;
    }
    if (p && p.price_php) return Number(p.price_php);
    if (p && p.price) {
      const pNum = typeof p.price === 'string' ? parseFloat(p.price.replace(/,/g, '')) : Number(p.price);
      return pNum < 1000 && pNum > 0 ? Math.round(pNum * 57) : Math.round(pNum);
    }
  }
  const fbNum = typeof fallback === 'string' ? parseFloat(fallback.replace(/,/g, '')) : (Number(fallback) || 0);
  return fbNum < 1000 && fbNum > 0 ? Math.round(fbNum * 57) : Math.round(fbNum);
}

function openAdminPartChangeModal(orderId, slotEnc, productIdEnc) {
  try {
    const slot = decodeURIComponent(slotEnc || '');
    const productId = decodeURIComponent(productIdEnc || '');

    const allOrders = _getAllOrders();
    const order = allOrders.find(o => o.id === orderId);
    if (!order) {
      showToast('Order not found.', 'error');
      return;
    }

    _activePartChangeOrderId = orderId;
    _activePartChangeSlot = slot;
    _activePartChangeProdId = productId;

    // Resolve part name and price
    let partName = 'Selected Component';
    let partPrice = 0;

    const bItem = (order.items || []).find(i => (i.isBundle || i.type === 'bundle') && Array.isArray(i.bundleItems));
    if (bItem) {
      const comp = bItem.bundleItems.find(b => b.slot === slot || b.productId === productId);
      if (comp) {
        partName = comp.name || partName;
        partPrice = comp.price_php || (comp.productId ? _getPartPricePhp(comp.productId, comp.price) : comp.price);
      }
    }
    if ((!partName || partName === 'Selected Component') && productId && typeof getProduct === 'function') {
      const p = getProduct(productId);
      if (p) {
        partName = p.name;
        partPrice = _getPartPricePhp(productId);
      }
    }

    _activePartChangeProdName = partName;
    _activePartChangeProdPrice = Number(partPrice) || 0;

    const badge = document.getElementById('apcOrderBadge');
    if (badge) badge.textContent = `#${orderId}`;

    const slotLbl = document.getElementById('apcSlotLabel');
    if (slotLbl) slotLbl.textContent = slot;

    const curNameEl = document.getElementById('apcCurrentPartName');
    if (curNameEl) curNameEl.textContent = partName;

    const curPriceEl = document.getElementById('apcCurrentPartPrice');
    if (curPriceEl) curPriceEl.textContent = `Current Price: ${peso(_activePartChangeProdPrice)}`;

    // Populate alternative select
    const altSel = document.getElementById('apcAlternativeSel');
    if (altSel) {
      altSel.innerHTML = '<option value="">(None - discuss options with customer in chat)</option>';
      const cat = _mapSlotToCat(slot);
      const prods = (typeof getProductsByCategory === 'function') ? getProductsByCategory(cat) : [];
      const validProds = (prods || []).filter(p => p && p.id != null && String(p.id) !== String(productId));

      validProds.forEach(p => {
        const pPrice = _getPartPricePhp(p.id, p.price);
        const diff = pPrice - _activePartChangeProdPrice;
        const diffSign = diff > 0 ? '+' : (diff < 0 ? '-' : '±');
        const diffText = diff === 0 ? 'Same price' : `${diffSign}${peso(Math.abs(diff))}`;
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = `${p.name} — ${peso(pPrice)} (${diffText})`;
        altSel.appendChild(opt);
      });
    }

    // Reset reason and custom details
    const reasonSel = document.getElementById('apcReasonSel');
    if (reasonSel) reasonSel.value = 'Currently out of stock from distributor';

    const customGrp = document.getElementById('apcCustomReasonGroup');
    if (customGrp) customGrp.style.display = 'none';

    const customTxt = document.getElementById('apcCustomReasonText');
    if (customTxt) customTxt.value = '';

    const diffPrev = document.getElementById('apcPriceDiffPreview');
    if (diffPrev) diffPrev.textContent = '';

    // Default message template
    const msgTa = document.getElementById('apcMessageText');
    if (msgTa) {
      msgTa.value = `Hi! Regarding your custom PC build order #${orderId}: the ${slot} (${partName}) is currently out of stock from our distributor. Would you like to switch to an alternative component or discuss available in-stock options?`;
    }

    const modal = document.getElementById('adminPartChangeModal');
    if (modal) modal.classList.add('open');
  } catch (err) {
    console.error('[ADMIN] Error in openAdminPartChangeModal:', err);
    showToast('Failed to open part change modal.', 'error');
  }
}
window.openAdminPartChangeModal = openAdminPartChangeModal;

function closeAdminPartChangeModal() {
  const modal = document.getElementById('adminPartChangeModal');
  if (modal) modal.classList.remove('open');
}
window.closeAdminPartChangeModal = closeAdminPartChangeModal;

function onApcReasonChange(val) {
  const customGrp = document.getElementById('apcCustomReasonGroup');
  if (customGrp) {
    customGrp.style.display = (val === 'custom') ? 'block' : 'none';
  }

  const reasonText = (val === 'custom')
    ? (document.getElementById('apcCustomReasonText')?.value.trim() || 'requires attention')
    : val;

  const msgTa = document.getElementById('apcMessageText');
  if (msgTa) {
    const slot = _activePartChangeSlot || 'part';
    const name = _activePartChangeProdName || 'selected item';
    const orderId = _activePartChangeOrderId || '';
    msgTa.value = `Hi! Regarding your custom PC build order #${orderId}: the ${slot} (${name}) has an issue (${reasonText.toLowerCase()}). Would you like to switch to an alternative component or discuss options?`;
  }
}
window.onApcReasonChange = onApcReasonChange;

function onApcAlternativeChange() {
  const altSel = document.getElementById('apcAlternativeSel');
  const altId = altSel ? altSel.value : '';
  const diffPrev = document.getElementById('apcPriceDiffPreview');
  const msgTa = document.getElementById('apcMessageText');

  if (!altId) {
    if (diffPrev) diffPrev.textContent = '';
    return;
  }

  const altProd = typeof getProduct === 'function' ? getProduct(altId) : null;
  if (!altProd) return;

  const altPrice = _getPartPricePhp(altId, altProd.price);
  const diff = altPrice - _activePartChangeProdPrice;
  const diffStr = diff === 0
    ? 'same price'
    : (diff > 0 ? `+${peso(diff)}` : `-${peso(Math.abs(diff))}`);

  if (diffPrev) {
    diffPrev.innerHTML = `Suggested: <strong>${altProd.name}</strong> (${peso(altPrice)}) &middot; Price difference: <span style="color:${diff > 0 ? '#ef4444' : '#10b981'};font-weight:700">${diffStr}</span>`;
  }

  if (msgTa) {
    const baseReason = document.getElementById('apcReasonSel')?.value || 'Currently out of stock';
    const reasonText = (baseReason === 'custom')
      ? (document.getElementById('apcCustomReasonText')?.value.trim() || 'is unavailable')
      : baseReason;
    const slot = _activePartChangeSlot || 'part';
    const name = _activePartChangeProdName || 'selected component';
    const orderId = _activePartChangeOrderId || '';

    msgTa.value = `Hi! Regarding your custom PC build order #${orderId}: the ${slot} (${name}) is ${reasonText.toLowerCase()}. We suggest switching to "${altProd.name}" (${diffStr} vs original). Please let us know if you approve this alternative or if you prefer another option!`;
  }
}
window.onApcAlternativeChange = onApcAlternativeChange;

async function confirmAdminSendPartChangeRequest() {
  try {
    const orderId = _activePartChangeOrderId;
    const slot = _activePartChangeSlot;
    if (!orderId || !slot) {
      showToast('Missing order or slot data.', 'error');
      return;
    }

    const allOrders = _getAllOrders();
    const order = allOrders.find(o => o.id === orderId);
    if (!order) {
      showToast('Order not found.', 'error');
      return;
    }

    const reasonSel = document.getElementById('apcReasonSel');
    const reasonVal = reasonSel ? reasonSel.value : '';
    const reasonText = (reasonVal === 'custom')
      ? (document.getElementById('apcCustomReasonText')?.value.trim() || 'Store inventory adjustment')
      : reasonVal;

    const altSel = document.getElementById('apcAlternativeSel');
    const altId = altSel ? altSel.value : '';
    const altProd = altId && typeof getProduct === 'function' ? getProduct(altId) : null;
    const altPrice = altId ? _getPartPricePhp(altId, altProd?.price) : 0;

    const msgTa = document.getElementById('apcMessageText');
    const message = (msgTa?.value.trim()) || `Part change requested for ${slot}: ${reasonText}`;

    const partChangeReqData = {
      slot: slot,
      originalProductId: _activePartChangeProdId,
      originalProductName: _activePartChangeProdName,
      originalProductPrice: _activePartChangeProdPrice,
      reason: reasonText,
      suggestedProductId: altId || null,
      suggestedProductName: altProd ? altProd.name : null,
      suggestedProductPrice: altPrice,
      priceDiff: altId ? (altPrice - _activePartChangeProdPrice) : 0,
      message: message,
      status: 'pending_customer',
      createdAt: new Date().toISOString()
    };

    // Update locally
    _mutateOrder(orderId, o => {
      o.partChangeRequest = partChangeReqData;
    });

    // Send chat message
    const targetUid = order.userId || order.user_id || null;
    if (typeof CHAT !== 'undefined' && CHAT.sendAdmin) {
      CHAT.sendAdmin(orderId, `[Part Replacement Request] ${message}`, targetUid);
    }

    // Send notification
    if (typeof NOTIFY !== 'undefined' && NOTIFY.pushSellerReply) {
      NOTIFY.pushSellerReply(orderId, `⚠️ Part change request for ${slot}: ${reasonText}`, targetUid);
    }

    // Sync to Supabase
    if (typeof SB !== 'undefined' && SB.updateOrderStatus) {
      await SB.updateOrderStatus(orderId, order.status, {
        partChangeRequest: partChangeReqData
      }).catch(e => console.warn('[ADMIN] Supabase partChangeRequest update failed:', e));
    }

    pushAudit({
      type: 'part_change_requested',
      orderId,
      slot,
      reason: reasonText,
      suggestedPart: altProd?.name || 'None'
    });

    closeAdminPartChangeModal();
    renderOrders();
    openOrderDetails(orderId);
    showToast('Part change request sent to customer chat & notifications!', 'success');
  } catch (err) {
    console.error('[ADMIN] Error in confirmAdminSendPartChangeRequest:', err);
    showToast('Failed to send part change request.', 'error');
  }
}
window.confirmAdminSendPartChangeRequest = confirmAdminSendPartChangeRequest;

async function cancelAdminPartChangeRequest(orderId) {
  if (!confirm('Cancel this part change request?')) return;
  try {
    _mutateOrder(orderId, o => {
      if (o.partChangeRequest) {
        o.partChangeRequest.status = 'cancelled';
        o.partChangeRequest.cancelledAt = new Date().toISOString();
      }
    });

    if (typeof SB !== 'undefined' && SB.updateOrderStatus) {
      const allOrders = _getAllOrders();
      const order = allOrders.find(o => o.id === orderId);
      await SB.updateOrderStatus(orderId, order?.status || 'processing', {
        partChangeRequest: null
      }).catch(e => console.warn('[ADMIN] Supabase cancel partChangeRequest failed:', e));
    }

    renderOrders();
    openOrderDetails(orderId);
    showToast('Part change request cancelled.', 'info');
  } catch (err) {
    console.error('[ADMIN] Error cancelling part change request:', err);
  }
}
window.cancelAdminPartChangeRequest = cancelAdminPartChangeRequest;

// ── Direct Component Swap ──

function openAdminSwapPartModal(orderId, defaultSlot) {
  try {
    const allOrders = _getAllOrders();
    const order = allOrders.find(o => o.id === orderId);
    if (!order) {
      showToast('Order not found.', 'error');
      return;
    }

    const bItem = (order.items || []).find(i => (i.isBundle || i.type === 'bundle') && Array.isArray(i.bundleItems));
    if (!bItem || !bItem.bundleItems.length) {
      showToast('This order does not contain a custom PC build bundle.', 'error');
      return;
    }

    _activeSwapOrderId = orderId;

    const badge = document.getElementById('aspOrderBadge');
    if (badge) badge.textContent = `#${orderId}`;

    const slotSel = document.getElementById('aspSlotSel');
    if (slotSel) {
      slotSel.innerHTML = bItem.bundleItems.map(b => `
        <option value="${b.slot}" ${defaultSlot && b.slot === defaultSlot ? 'selected' : ''}>
          ${b.slot} — ${b.name}
        </option>
      `).join('');
    }

    onAspSlotChange();
    const modal = document.getElementById('adminSwapPartModal');
    if (modal) modal.classList.add('open');
  } catch (err) {
    console.error('[ADMIN] Error in openAdminSwapPartModal:', err);
    showToast('Failed to open swap modal.', 'error');
  }
}
window.openAdminSwapPartModal = openAdminSwapPartModal;

function closeAdminSwapPartModal() {
  const modal = document.getElementById('adminSwapPartModal');
  if (modal) modal.classList.remove('open');
}
window.closeAdminSwapPartModal = closeAdminSwapPartModal;

function onAspSlotChange(slotVal) {
  const slotSel = document.getElementById('aspSlotSel');
  const slot = slotVal || (slotSel ? slotSel.value : '');
  if (!slot || !_activeSwapOrderId) return;

  const allOrders = _getAllOrders();
  const order = allOrders.find(o => o.id === _activeSwapOrderId);
  if (!order) return;

  const bItem = (order.items || []).find(i => (i.isBundle || i.type === 'bundle') && Array.isArray(i.bundleItems));
  const comp = bItem ? bItem.bundleItems.find(b => b.slot === slot) : null;

  const curPrice = comp ? (comp.price_php || (comp.productId ? _getPartPricePhp(comp.productId, comp.price) : comp.price)) : 0;
  _activeSwapCurrentPartPrice = Number(curPrice) || 0;

  const curDisp = document.getElementById('aspCurrentPartDisplay');
  if (curDisp) {
    curDisp.innerHTML = comp
      ? `<strong>${comp.name}</strong> <span style="color:var(--text3);font-family:'JetBrains Mono'">(${peso(_activeSwapCurrentPartPrice)})</span>`
      : '—';
  }

  // Populate new part select with matching category products
  const newPartSel = document.getElementById('aspNewPartSel');
  if (newPartSel) {
    newPartSel.innerHTML = '';
    const cat = _mapSlotToCat(slot);
    const prods = (typeof getProductsByCategory === 'function') ? getProductsByCategory(cat) : [];
    const validProds = (prods || []).filter(p => p && p.id != null);

    if (!validProds.length) {
      newPartSel.innerHTML = '<option value="">No alternative products found in catalog</option>';
    } else {
      validProds.forEach(p => {
        const pPrice = _getPartPricePhp(p.id, p.price);
        const diff = pPrice - _activeSwapCurrentPartPrice;
        const diffSign = diff > 0 ? '+' : (diff < 0 ? '-' : '±');
        const diffText = diff === 0 ? 'Same price' : `${diffSign}${peso(Math.abs(diff))}`;
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = `${p.name} — ${peso(pPrice)} (${diffText})`;
        if (comp && String(comp.productId) === String(p.id)) {
          opt.textContent += ' [CURRENT]';
        }
        newPartSel.appendChild(opt);
      });
    }
  }

  onAspNewPartChange();
}
window.onAspSlotChange = onAspSlotChange;

function onAspNewPartChange() {
  const newPartSel = document.getElementById('aspNewPartSel');
  const newId = newPartSel ? newPartSel.value : '';
  const diffPrev = document.getElementById('aspTotalDiffPreview');
  if (!diffPrev) return;

  if (!newId || typeof getProduct !== 'function') {
    diffPrev.textContent = '';
    return;
  }

  const p = getProduct(newId);
  if (!p) {
    diffPrev.textContent = '';
    return;
  }

  const newPrice = _getPartPricePhp(newId, p.price);
  const diff = newPrice - _activeSwapCurrentPartPrice;
  const diffSign = diff > 0 ? '+' : (diff < 0 ? '-' : '±');
  const diffStr = diff === 0 ? '₱0 (No change)' : `${diffSign}${peso(Math.abs(diff))}`;
  const diffColor = diff > 0 ? '#ef4444' : (diff < 0 ? '#10b981' : 'var(--text2)');

  diffPrev.innerHTML = `New Part Price: <strong>${peso(newPrice)}</strong> &middot; Order Total Impact: <span style="color:${diffColor}">${diffStr}</span>`;
}
window.onAspNewPartChange = onAspNewPartChange;

async function confirmAdminSwapPart() {
  try {
    const orderId = _activeSwapOrderId;
    const slotSel = document.getElementById('aspSlotSel');
    const slot = slotSel ? slotSel.value : '';
    const newPartSel = document.getElementById('aspNewPartSel');
    const newId = newPartSel ? newPartSel.value : '';

    if (!orderId || !slot || !newId) {
      showToast('Please select a component slot and replacement part.', 'error');
      return;
    }

    const allOrders = _getAllOrders();
    const order = allOrders.find(o => o.id === orderId);
    if (!order) {
      showToast('Order not found.', 'error');
      return;
    }

    const newProd = typeof getProduct === 'function' ? getProduct(newId) : null;
    if (!newProd) {
      showToast('Selected replacement product not found.', 'error');
      return;
    }

    const newPrice = _getPartPricePhp(newId, newProd.price);

    let oldProductId = null;
    let oldProductName = '';

    _mutateOrder(orderId, o => {
      const bItem = (o.items || []).find(i => (i.isBundle || i.type === 'bundle') && Array.isArray(i.bundleItems));
      if (!bItem) return;

      const comp = bItem.bundleItems.find(b => b.slot === slot);
      if (comp) {
        oldProductId = comp.productId;
        oldProductName = comp.name;
        comp.productId = newId;
        comp.name = newProd.name;
        comp.price = newPrice;
        comp.price_php = newPrice;
      }

      if (bItem.slots) {
        bItem.slots[slot] = newId;
      }

      // Recalculate bundle item total price
      const bundleSum = bItem.bundleItems.reduce((acc, b) => {
        const bp = b.price_php || (b.productId ? _getPartPricePhp(b.productId, b.price) : (Number(b.price) || 0));
        return acc + bp;
      }, 0);
      bItem.price = bundleSum;
      bItem.price_php = bundleSum;

      // Recalculate order subtotal and total
      const newSubtotal = o.items.reduce((acc, it) => acc + _resolveAdminItemPhpPrice(it, o) * (it.qty || 1), 0);
      o.subtotal = newSubtotal;
      const vat = (o.vat !== undefined && o.vat !== null) ? Number(o.vat) : 0;
      const shipping = (o.shipping_fee !== undefined && o.shipping_fee !== null) ? Number(o.shipping_fee) : 0;
      o.total = newSubtotal + vat + shipping;

      // Complete any pending part change request for this slot
      if (o.partChangeRequest && o.partChangeRequest.slot === slot) {
        o.partChangeRequest.status = 'completed';
        o.partChangeRequest.completedAt = new Date().toISOString();
      }
    });

    // Update inventory deductions if stock was already deducted
    if (order.stock_deducted && typeof INVENTORY !== 'undefined') {
      if (oldProductId) {
        INVENTORY.restore(oldProductId, 1, 'admin_swap', `Swapped out ${slot} in order ${orderId}`);
      }
      INVENTORY.deduct(newId, 1, 'admin_swap', `Swapped in ${slot} in order ${orderId}`);
    }

    // Send customer chat confirmation
    const updatedOrder = _getAllOrders().find(o => o.id === orderId);
    const targetUid = order.userId || order.user_id || null;
    const swapMsg = `[Component Update] We have updated the ${slot} for your custom PC build to "${newProd.name}" (${peso(newPrice)}). Your updated order total is ${peso(updatedOrder?.total || order.total)}.`;

    if (typeof CHAT !== 'undefined' && CHAT.sendAdmin) {
      CHAT.sendAdmin(orderId, swapMsg, targetUid);
    }
    if (typeof NOTIFY !== 'undefined' && NOTIFY.pushSellerReply) {
      NOTIFY.pushSellerReply(orderId, `Custom PC build updated: ${slot} is now ${newProd.name}.`, targetUid);
    }

    // Sync to Supabase
    if (typeof SB !== 'undefined' && SB.updateOrderStatus) {
      await SB.updateOrderStatus(orderId, order.status, {
        items: updatedOrder?.items || order.items,
        subtotal: updatedOrder?.subtotal || order.subtotal,
        total: updatedOrder?.total || order.total,
        partChangeRequest: updatedOrder?.partChangeRequest || null
      }).catch(e => console.warn('[ADMIN] Supabase swap update failed:', e));
    }

    pushAudit({
      type: 'part_swapped',
      orderId,
      slot,
      oldPart: oldProductName,
      newPart: newProd.name,
      newTotal: updatedOrder?.total || order.total
    });

    closeAdminSwapPartModal();
    renderOrders();
    openOrderDetails(orderId);
    showToast(`Successfully swapped ${slot} to ${newProd.name}!`, 'success');
  } catch (err) {
    console.error('[ADMIN] Error in confirmAdminSwapPart:', err);
    showToast('Failed to swap component.', 'error');
  }
}
window.confirmAdminSwapPart = confirmAdminSwapPart;

async function adminApplyCustomerAcceptedPartChange(orderId) {
  try {
    const allOrders = _getAllOrders();
    const order = allOrders.find(o => o.id === orderId);
    if (!order || !order.partChangeRequest || !order.partChangeRequest.suggestedProductId) {
      showToast('No accepted alternative found for this order.', 'error');
      return;
    }

    const req = order.partChangeRequest;
    _activeSwapOrderId = orderId;

    // Simulate selecting the slot and alternative product
    const slotSel = document.getElementById('aspSlotSel');
    if (slotSel) slotSel.value = req.slot;
    const newPartSel = document.getElementById('aspNewPartSel');
    if (newPartSel) newPartSel.value = req.suggestedProductId;

    // Direct swap call
    await confirmAdminSwapPart();
  } catch (err) {
    console.error('[ADMIN] Error applying accepted part change:', err);
    showToast('Failed to apply accepted replacement.', 'error');
  }
}
window.adminApplyCustomerAcceptedPartChange = adminApplyCustomerAcceptedPartChange;



// Automatically refresh Admin Inventory UI when stock changes
window.addEventListener('ds:inventory:change', () => {
  if (typeof renderTable === 'function') renderTable();
  if (typeof renderStats === 'function') renderStats();
  if (typeof renderMasterlistTable === 'function') renderMasterlistTable();
  if (typeof renderInventoryLog === 'function') renderInventoryLog();
  if (typeof posRenderGrid === 'function') posRenderGrid();
});

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   PROOF OF DELIVERY (POD) MODULE
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
let _podSelectedPhotoBase64 = null;

function _compressPodImage(file, maxDimension = 1280, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;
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
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function openAdminDeliveryProofModal(orderId) {
  const orders = _getAllOrders();
  const order = orders.find(o => o.id === orderId);
  if (!order) {
    alert('Order not found: ' + orderId);
    return;
  }

  const modal = document.getElementById('adminDeliveryProofModal');
  if (!modal) {
    console.warn('[POD] adminDeliveryProofModal not in DOM');
    return;
  }

  _podSelectedPhotoBase64 = null;
  podStopWebcam();

  const idInput = document.getElementById('podTargetOrderId');
  if (idInput) idInput.value = orderId;
  const ordSpan = document.getElementById('podModalOrderId');
  if (ordSpan) ordSpan.textContent = order.id;
  const custSpan = document.getElementById('podModalCustomer');
  if (custSpan) custSpan.textContent = order.customer || 'Customer';
  const recSpan = document.getElementById('podSnapshotRecipient');
  if (recSpan) recSpan.textContent = order.customer || 'Customer';

  let trk = order.tracking_number;
  if (!trk || trk === 'â€”' || trk === 'N/A') {
    const cleanId = (order.id || '9999').replace(/[^0-9]/g, '');
    trk = 'DSPX-' + (cleanId ? cleanId.padEnd(8, '0') : '98234123') + 'PH';
  }
  const trkSpan = document.getElementById('podSnapshotTracking');
  if (trkSpan) trkSpan.textContent = trk;
  const addrSpan = document.getElementById('podSnapshotAddress');
  if (addrSpan) addrSpan.textContent = order.address || order.delivery_address || 'Customer Delivery Address';

  const recBy = document.getElementById('podReceivedByInput');
  if (recBy) recBy.value = order.receivedBy || order.customer || '';
  const notesInput = document.getElementById('podNotesInput');
  if (notesInput) notesInput.value = order.deliveryNotes || '';

  podResetPhoto();

  // If order already has proof, pre-load
  if (order.deliveryPhoto) {
    _podSelectedPhotoBase64 = order.deliveryPhoto;
    const previewImg = document.getElementById('podPreviewImg');
    if (previewImg) previewImg.src = order.deliveryPhoto;
    const dropzone = document.getElementById('podDropzone');
    if (dropzone) dropzone.style.display = 'none';
    const previewCard = document.getElementById('podPreviewCard');
    if (previewCard) previewCard.style.display = 'block';
    const meta = document.getElementById('podFileSizeMeta');
    if (meta) meta.textContent = 'Existing delivery photo loaded';
  }

  modal.classList.add('open');
}
window.openAdminDeliveryProofModal = openAdminDeliveryProofModal;

function closeAdminDeliveryProofModal() {
  podStopWebcam();
  _podSelectedPhotoBase64 = null;
  const modal = document.getElementById('adminDeliveryProofModal');
  if (modal) modal.classList.remove('open');
}
window.closeAdminDeliveryProofModal = closeAdminDeliveryProofModal;

function podTriggerCamera() {
  podStopWebcam();
  const input = document.getElementById('podCameraInput');
  if (input) {
    input.value = '';
    input.click();
  }
}
window.podTriggerCamera = podTriggerCamera;

function podTriggerFileInput() {
  podStopWebcam();
  const input = document.getElementById('podFileInput');
  if (input) {
    input.value = '';
    input.click();
  }
}
window.podTriggerFileInput = podTriggerFileInput;

async function onPodFileSelected(input) {
  if (!input || !input.files || !input.files[0]) return;
  const file = input.files[0];
  try {
    const compressed = await _compressPodImage(file, 1280, 0.82);
    _podSelectedPhotoBase64 = compressed;

    const previewImg = document.getElementById('podPreviewImg');
    if (previewImg) previewImg.src = compressed;
    const dropzone = document.getElementById('podDropzone');
    if (dropzone) dropzone.style.display = 'none';
    const previewCard = document.getElementById('podPreviewCard');
    if (previewCard) previewCard.style.display = 'block';

    const kb = Math.round((compressed.length * 3 / 4) / 1024);
    const meta = document.getElementById('podFileSizeMeta');
    if (meta) meta.textContent = `Photo captured (~${kb} KB)`;
  } catch (err) {
    console.error('[POD] Photo process error:', err);
    alert('Failed to process photo: ' + (err.message || 'Unknown error'));
  }
}
window.onPodFileSelected = onPodFileSelected;

async function onPodDrop(e) {
  const dt = e.dataTransfer;
  if (!dt || !dt.files || !dt.files[0]) return;
  const file = dt.files[0];
  if (!file.type || !file.type.startsWith('image/')) {
    alert('Please drop an image file (JPEG, PNG, etc).');
    return;
  }
  try {
    const compressed = await _compressPodImage(file, 1280, 0.82);
    _podSelectedPhotoBase64 = compressed;

    const previewImg = document.getElementById('podPreviewImg');
    if (previewImg) previewImg.src = compressed;
    const dropzone = document.getElementById('podDropzone');
    if (dropzone) dropzone.style.display = 'none';
    const previewCard = document.getElementById('podPreviewCard');
    if (previewCard) previewCard.style.display = 'block';

    const kb = Math.round((compressed.length * 3 / 4) / 1024);
    const meta = document.getElementById('podFileSizeMeta');
    if (meta) meta.textContent = `Photo ready (~${kb} KB)`;
  } catch (err) {
    console.error('[POD] Drop error:', err);
    alert('Failed to process image.');
  }
}
window.onPodDrop = onPodDrop;

function podResetPhoto() {
  _podSelectedPhotoBase64 = null;
  const camInput = document.getElementById('podCameraInput');
  if (camInput) camInput.value = '';
  const fileInput = document.getElementById('podFileInput');
  if (fileInput) fileInput.value = '';
  const previewImg = document.getElementById('podPreviewImg');
  if (previewImg) previewImg.src = '';
  const dropzone = document.getElementById('podDropzone');
  if (dropzone) dropzone.style.display = 'block';
  const previewCard = document.getElementById('podPreviewCard');
  if (previewCard) previewCard.style.display = 'none';
  const meta = document.getElementById('podFileSizeMeta');
  if (meta) meta.textContent = '';
}
window.podResetPhoto = podResetPhoto;

function podStopWebcam() {}
window.podStopWebcam = podStopWebcam;

function closePodNoPhotoModal() {
  const modal = document.getElementById('podNoPhotoConfirmModal');
  if (modal) modal.classList.remove('open');
}
window.closePodNoPhotoModal = closePodNoPhotoModal;

async function executeAdminDeliveredWithoutPhoto() {
  closePodNoPhotoModal();
  const targetInput = document.getElementById('podTargetOrderId');
  const orderId = targetInput ? targetInput.value : '';
  if (!orderId) return;
  await _executeAdminDelivered(orderId, null);
}
window.executeAdminDeliveredWithoutPhoto = executeAdminDeliveredWithoutPhoto;

async function confirmAdminDeliveredWithProof() {
  const targetInput = document.getElementById('podTargetOrderId');
  const orderId = targetInput ? targetInput.value : '';
  if (!orderId) {
    if (typeof showToast === 'function') showToast('No order selected.', 'error');
    else alert('No order selected.');
    return;
  }

  // If no photo was taken, open custom styled modal popup instead of browser confirm()
  if (!_podSelectedPhotoBase64) {
    const noPhotoModal = document.getElementById('podNoPhotoConfirmModal');
    if (noPhotoModal) {
      noPhotoModal.classList.add('open');
      return;
    }
  }

  await _executeAdminDelivered(orderId, _podSelectedPhotoBase64);
}
window.confirmAdminDeliveredWithProof = confirmAdminDeliveredWithProof;

async function _executeAdminDelivered(orderId, photoBase64) {
  const confirmBtn = document.getElementById('podConfirmBtn');
  if (confirmBtn) {
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Saving Delivery Proof...';
  }

  const receivedBy = (document.getElementById('podReceivedByInput')?.value || '').trim();
  const deliveryNotes = (document.getElementById('podNotesInput')?.value || '').trim();
  const deliveredAt = new Date().toISOString();

  try {
    await setOrderStatus(orderId, 'delivered', {
      skipProof: true,
      deliveryPhoto: photoBase64 || null,
      receivedBy: receivedBy,
      deliveryNotes: deliveryNotes,
      deliveredAt: deliveredAt
    });

    closeAdminDeliveryProofModal();

    // Show custom success modal popup instead of browser alert()
    const succModal = document.getElementById('podSuccessModal');
    const succMsg = document.getElementById('podSuccessMessage');
    if (succModal) {
      if (succMsg) {
        succMsg.innerHTML = `Order <strong style="color:var(--accent);font-family:'JetBrains Mono',monospace">#${orderId}</strong> has been successfully marked as <strong style="color:#22c55e">DELIVERED</strong>${photoBase64 ? ' with Proof of Delivery photo' : ''}.`;
      }
      succModal.classList.add('open');
    } else {
      showToast(`Order #${orderId} marked as Delivered!`, 'success');
    }
  } catch (err) {
    console.error('[POD] Delivery confirmation error:', err);
    if (typeof showToast === 'function') showToast('Failed to save delivered status: ' + err.message, 'error');
    else alert('Failed to save delivered status: ' + err.message);
  } finally {
    if (confirmBtn) {
      confirmBtn.disabled = false;
      confirmBtn.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
        Confirm &amp; Mark Delivered
      `;
    }
  }
}

function closePodSuccessModal() {
  const modal = document.getElementById('podSuccessModal');
  if (modal) modal.classList.remove('open');
}
window.closePodSuccessModal = closePodSuccessModal;

function viewDeliveryProofPhoto(orderIdOrUrl, optOrderId) {
  const modal = document.getElementById('adminProofViewerModal');
  const img = document.getElementById('podViewerImg');
  const details = document.getElementById('podViewerDetails');
  if (!modal || !img) return;

  let photoUrl = '';
  let order = null;

  if (orderIdOrUrl && (orderIdOrUrl.startsWith('data:') || orderIdOrUrl.startsWith('http') || orderIdOrUrl.startsWith('/'))) {
    photoUrl = orderIdOrUrl;
    if (optOrderId) {
      order = _getAllOrders().find(o => o.id === optOrderId);
    }
  } else if (orderIdOrUrl) {
    order = _getAllOrders().find(o => o.id === orderIdOrUrl);
    if (order) photoUrl = order.deliveryPhoto;
  }

  if (!photoUrl) {
    if (typeof showToast === 'function') showToast('No proof photo is available for this order.', 'info');
    else alert('No proof photo is available for this order.');
    return;
  }

  img.src = photoUrl;
  if (details) {
    if (order) {
      details.innerHTML = `
        <div style="display:flex;justify-content:space-between;margin-bottom:5px">
          <strong>Order ID:</strong> <span style="font-family:'JetBrains Mono',monospace;font-weight:700;color:var(--accent)">${order.id}</span>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:5px">
          <strong>Recipient:</strong> <span>${order.customer || '-'}</span>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:5px">
          <strong>Delivered Date:</strong> <span>${order.deliveredAt ? new Date(order.deliveredAt).toLocaleString('en-PH') : 'Delivered'}</span>
        </div>
        ${order.receivedBy ? `<div style="display:flex;justify-content:space-between;margin-bottom:5px"><strong>Received By:</strong> <span>${order.receivedBy}</span></div>` : ''}
        ${order.deliveryNotes ? `<div style="display:flex;justify-content:space-between;margin-bottom:5px"><strong>Delivery Notes:</strong> <span>${order.deliveryNotes}</span></div>` : ''}
        <div style="display:flex;justify-content:space-between">
          <strong>Tracking Number:</strong> <span style="font-family:'JetBrains Mono',monospace;color:var(--accent)">${order.tracking_number || '-'}</span>
        </div>
      `;
    } else {
      details.innerHTML = `<div><strong>Proof of Delivery Image</strong></div>`;
    }
  }

  modal.classList.add('open');
}
window.viewDeliveryProofPhoto = viewDeliveryProofPhoto;

function closeAdminProofViewerModal() {
  const modal = document.getElementById('adminProofViewerModal');
  if (modal) modal.classList.remove('open');
}
window.closeAdminProofViewerModal = closeAdminProofViewerModal;
