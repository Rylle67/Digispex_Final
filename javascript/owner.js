/* Owner Dashboard Logic - Sales & Performance Analytics */
'use strict';

/* Auth & Session Setup */
const SESSION = (() => {
  try { return JSON.parse(localStorage.getItem('ds_auth_session')); }
  catch { return null; }
})();

if (document.getElementById('ownerSub')) {
  document.getElementById('ownerSub').textContent =
    'Welcome, ' + (SESSION?.name || 'Owner');
}



/* Local Formatters & Helpers */
const PHP_RATE = 57;

function peso(php) {
  if (php === null || php === undefined) return '₱0';
  const val = typeof php === 'string' ? parseFloat(php.replace(/,/g, '')) : (php || 0);
  return '₱' + Math.round(val).toLocaleString('en-PH');
}

function num(v) {
  return Number(v || 0).toLocaleString();
}

function showToast(msg, type = 'info') {
  console.log('[Owner Toast]:', msg, '(' + type + ')');
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.className = `toast show ${type || 'info'}`;
  clearTimeout(window._ownerToastTimer);
  window._ownerToastTimer = setTimeout(() => {
    el.className = 'toast';
  }, 3500);
}

/* Data Fetching & Sync */
async function _getAllOrders() {
  /* Pull from Supabase first if available to ensure data parity */
  try {
    if (typeof SB !== 'undefined' && SB.pullAllOrders) {
      const remote = await SB.pullAllOrders();
      if (remote && remote.length) {
        localStorage.setItem('ds_owner_synced_orders', JSON.stringify(remote));
      }
    }
  } catch (err) {
    console.warn('[Owner] Background sync failed, using cached data:', err);
  }

  const all = [], seen = new Set();

  // 1. Sync from owner-specific cache
  try {
    const synced = JSON.parse(localStorage.getItem('ds_owner_synced_orders') || '[]');
    synced.forEach(o => { if (o && o.id && !seen.has(o.id)) { seen.add(o.id); all.push(o); } });
  } catch (e) { }

  // 2. Aggregate all other local orders
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.includes('orders') || key === 'ds_owner_synced_orders') continue;
    try {
      const arr = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(arr)) continue;
      arr.forEach(o => {
        if (o && o.id && !seen.has(o.id)) { seen.add(o.id); all.push(o); }
      });
    } catch { }
  }

  all.sort((a, b) => {
    const da = new Date(a.date || a.createdAt || 0);
    const db = new Date(b.date || b.createdAt || 0);
    return db - da;
  });
  return all;
}

/* Dashboard Global State */
let _rangeDays = 7;
let _allOrders = [];
let _chartRev = null;
let _chartSt = null;

/* Statistics Filter */
function setRange(days, btn) {
  document.querySelectorAll('.range-pill').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  _rangeDays = days;
  renderDashboard();
}

function _inRange(order) {
  if (_rangeDays === 0) return true;
  const d = new Date(order.date || order.createdAt || 0);
  return (Date.now() - d.getTime()) <= _rangeDays * 86400000;
}

/* Core Dashboard Rendering */
async function renderDashboard() {
  _allOrders = await _getAllOrders();

  const orders = _allOrders.filter(_inRange);
  const active = orders.filter(o => o.status !== 'cancelled');

  /* 1. KPI Calculation */
  const completedOrders = orders.filter(o => o.payment_status === 'paid');
  const revenue = completedOrders.reduce((s, o) => {
    const val = typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : (o.total || 0);
    return s + val;
  }, 0);

  const nProducts = (() => {
    try {
      const custom = JSON.parse(localStorage.getItem('ds_custom_products') || '[]');
      const base = typeof PRODUCTS !== 'undefined' ? PRODUCTS.length : 0;
      return base + custom.length;
    } catch { return 0; }
  })();

  let nCustomers = 0;
  try {
    if (typeof SB !== 'undefined' && SB.getCustomerCount) {
      nCustomers = await SB.getCustomerCount();
    } else {
      const users = JSON.parse(localStorage.getItem('ds_auth_users') || '[]');
      nCustomers = users.filter(u => (u.role || 'customer') === 'customer').length;
    }
  } catch (e) { console.error('Customer count fetch failed:', e); }

  const totalItemsSold = completedOrders.reduce((sum, o) => sum + (o.items || []).reduce((s, i) => s + (i.qty || 1), 0), 0);

  const kpis = [
    {
      lbl: 'Gross Revenue',
      val: peso(revenue),
      sub: 'All paid & completed orders',
      c: '#3b82f6',
      rgb: '59, 130, 246',
      icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>`
    },
    {
      lbl: 'Settled Orders',
      val: num(completedOrders.length),
      sub: 'Verified transactions',
      c: '#8b5cf6',
      rgb: '139, 92, 246',
      icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg>`
    },
    {
      lbl: 'Units Fulfilled',
      val: num(totalItemsSold),
      sub: 'Catalog items dispatched',
      c: '#f59e0b',
      rgb: '245, 158, 11',
      icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>`
    },
    {
      lbl: 'Customer Network',
      val: num(nCustomers),
      sub: 'Registered accounts',
      c: '#10b981',
      rgb: '16, 185, 129',
      icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`
    },
  ];
  const kpiEl = document.getElementById('kpiRow');
  if (kpiEl) {
    kpiEl.innerHTML = kpis.map(k =>
      `<div class="kpi-card" style="--kc:${k.c}; --kc-rgb:${k.rgb}">
        <div class="kpi-card-glow"></div>
        <div class="kpi-card-header">
          <div class="kpi-icon-wrap">${k.icon}</div>
        </div>
        <div class="kpi-lbl">${k.lbl}</div>
        <div class="kpi-val">${k.val}</div>
        <div class="kpi-sub">${k.sub}</div>
      </div>`
    ).join('');
  }

  /* 2. Status Breakdown */
  const statusDefs = [
    { key: 'pending', lbl: 'Pending', c: '#f59e0b' },      // Orange
    { key: 'confirmed', lbl: 'Confirmed', c: '#10b981' },    // Emerald
    { key: 'processing', lbl: 'Processing', c: '#3b82f6' },   // Blue
    { key: 'shipped', lbl: 'Shipped', c: '#8b5cf6' },      // Violet
    { key: 'out_delivery', lbl: 'Out Delivery', c: '#06b6d4' }, // Cyan
    { key: 'delivered', lbl: 'Delivered', c: '#22c55e' },    // Green
    { key: 'received', lbl: 'Received', c: '#ec4899' },     // Pink
    { key: 'cancelled', lbl: 'Cancelled', c: '#ef4444' },    // Red
  ];
  const statusCount = {};
  orders.forEach(o => {
    const k = o.status || 'pending';
    statusCount[k] = (statusCount[k] || 0) + 1;
  });

  const statusEl = document.getElementById('statusRow');
  if (statusEl) {
    statusEl.innerHTML = statusDefs.map(s =>
      `<div class="status-chip">
        <div class="status-dot" style="background:${s.c}"></div>
        <div class="status-info">
          <div class="s-name">${s.lbl}</div>
          <div class="s-count">${num(statusCount[s.key] || 0)}</div>
        </div>
      </div>`
    ).join('');
  }

  /* 3. Render Revenue Charts */
  _renderCharts(orders, statusDefs, statusCount);

  /* 4. Top Performing Products */
  const tally = {};
  completedOrders.forEach(o => {
    (o.items || []).forEach(item => {
      const n = item.name || item.productId || '?';
      if (!tally[n]) tally[n] = { name: n, qty: 0, rev: 0 };
      tally[n].qty += item.qty || 1;
      const unitPhp = _resolveOwnerItemPhpPrice(item, o);
      tally[n].rev += unitPhp * (item.qty || 1);
    });
  });

  const topProds = Object.values(tally).sort((a, b) => b.rev - a.rev).slice(0, 10);
  const rankClass = i => i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : '';
  const topEl = document.getElementById('topTbody');
  if (topEl) {
    topEl.innerHTML = topProds.length
      ? topProds.map((p, i) =>
        `<tr>
          <td><span class="rank ${rankClass(i)}">${i + 1}</span></td>
          <td>${p.name}</td>
          <td>${num(p.qty)}</td>
          <td style="font-family:'JetBrains Mono',monospace;font-weight:700;color:#22c55e;text-align:right">${peso(p.rev)}</td>
        </tr>`
      ).join('')
      : `<tr><td colspan="4" style="text-align:center;color:var(--text3);padding:2rem">No sales data yet</td></tr>`;
  }

  /* 5. Orders Summary Table */
  const countEl = document.getElementById('ordersCount');
  if (countEl) countEl.textContent = num(_allOrders.length) + ' total orders';
  _renderOrderRows(orders);

  /* 6. Refresh daily sales snapshot in Supabase (background) */
  if (typeof SB !== 'undefined' && typeof SB.refreshDailySales === 'function') {
    SB.refreshDailySales().catch(e => console.warn('[Owner] Daily sales refresh failed:', e));
  }
}

function _renderCharts(orders, statusDefs, statusCount) {
  if (typeof Chart === 'undefined') return;

  // Revenue chart mapping
  const dayMap = {};
  orders.filter(o => o.status === 'delivered' || o.status === 'received').forEach(o => {
    const d = (o.date || o.createdAt || '').slice(0, 10);
    if (!d) return;
    const val = typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : (o.total || 0);
    dayMap[d] = (dayMap[d] || 0) + val;
  });
  const sortedDays = Object.keys(dayMap).sort();
  const revLabels = sortedDays;
  const revData = sortedDays.map(d => Math.round(dayMap[d]));

  const ctxRev = document.getElementById('chartRevenue')?.getContext('2d');
  if (ctxRev) {
    if (_chartRev) {
      _chartRev.data.labels = revLabels;
      _chartRev.data.datasets[0].data = revData;
      _chartRev.update();
    } else {
      const gradient = ctxRev.createLinearGradient(0, 0, 0, 300);
      gradient.addColorStop(0, 'rgba(59, 130, 246, 0.35)');
      gradient.addColorStop(1, 'rgba(59, 130, 246, 0.00)');

      _chartRev = new Chart(ctxRev, {
        type: 'line',
        data: {
          labels: revLabels,
          datasets: [{
            label: 'Revenue (₱)', data: revData,
            borderColor: '#3b82f6',
            borderWidth: 2.5,
            backgroundColor: gradient,
            tension: 0.4,
            fill: true,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: '#3b82f6',
            pointBorderColor: '#ffffff',
            pointBorderWidth: 1.5,
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: 'rgba(24, 24, 27, 0.9)',
              titleFont: { family: 'Outfit', size: 12 },
              bodyFont: { family: 'JetBrains Mono', size: 12 },
              padding: 10,
              cornerRadius: 8,
              borderColor: 'rgba(255,255,255,0.1)',
              borderWidth: 1
            }
          },
          scales: {
            x: { ticks: { color: '#64748b', font: { size: 11, family: 'JetBrains Mono' } }, grid: { color: 'rgba(255,255,255,.04)' } },
            y: { ticks: { color: '#64748b', font: { size: 11, family: 'JetBrains Mono' }, callback: v => '₱' + v.toLocaleString() }, grid: { color: 'rgba(255,255,255,.04)' } },
          }
        }
      });
    }
  }

  // Status doughnut mapping
  const stLabels = statusDefs.map(s => s.lbl);
  const stData = statusDefs.map(s => statusCount[s.key] || 0);
  const stColors = statusDefs.map(s => s.c);

  const ctxSt = document.getElementById('chartStatus')?.getContext('2d');
  if (ctxSt) {
    if (_chartSt) {
      _chartSt.data.datasets[0].data = stData;
      _chartSt.data.datasets[0].backgroundColor = stColors.map(c => c + '99');
      _chartSt.data.datasets[0].borderColor = stColors;
      _chartSt.update();
    } else {
      _chartSt = new Chart(ctxSt, {
        type: 'doughnut',
        data: {
          labels: stLabels,
          datasets: [{ data: stData, backgroundColor: stColors.map(c => c + '99'), borderColor: stColors, borderWidth: 1.5 }]
        },
        options: {
          responsive: true,
          plugins: {
            legend: { position: 'right', labels: { color: '#9ca3af', font: { size: 11 }, boxWidth: 12, padding: 10 } }
          }
        }
      });
    }
  }
}

function _renderOrderRows(orders) {
  const tbody = document.getElementById('ordersTbody');
  if (!tbody) return;
  if (!orders.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="7">No orders found.</td></tr>';
    return;
  }
  const payStatusColors = { pending: '#f59e0b', paid: '#22c55e', failed: '#ef4444', refunded: '#3b82f6', cancelled: '#6b7280', void: '#6b7280', unpaid: '#6b7280' };
  tbody.innerHTML = orders.slice(0, 150).map(o => {
    const items = o.items || [];
    const preview = items.slice(0, 2).map(i => (i.name || i.productId || '?') + (i.qty > 1 ? ' ×' + i.qty : '')).join(', ')
      + (items.length > 2 ? ' +' + (items.length - 2) + ' more' : '');
    const customer = o.customer || o.userId || '—';
    const email = o.email || '';
    const isWalkIn = (customer || '').toLowerCase().includes('walk-in') || String(o.id || '').toUpperCase().startsWith('POS-') || (o.channel === 'pos') || (o.type && String(o.type).toLowerCase().includes('pos'));
    const st = o.status || (isWalkIn ? 'completed' : 'pending');
    let paySt = o.payment_status || o.paymentStatus || (isWalkIn ? 'paid' : 'pending');
    if (isWalkIn && paySt === 'pending') paySt = 'paid';
    const pmLower = (o.paymentMethod || o.payment_method || o.payment || (isWalkIn ? 'cash' : '')).toLowerCase();
    if (!isWalkIn && (pmLower.includes('pickup') || pmLower.includes('cod')) && (paySt === 'refunded' || st === 'cancelled')) {
      paySt = (st === 'cancelled' || paySt === 'refunded') ? 'cancelled' : paySt;
    }
    const payColor = payStatusColors[paySt] || '#f59e0b';
    const date = (o.date || o.createdAt || '').slice(0, 16).replace('T', ' ');
    return `<tr style="cursor:pointer" onclick="openOrderDetails('${o.id}')">
      <td><div class="oid">${o.id || '—'}</div></td>
      <td>
        <div class="ocust">${customer}</div>
        <div style="font-size:0.68rem;color:var(--text3);margin-top:2px">${email}</div>
      </td>
      <td style="max-width:200px;font-size:.78rem;color:var(--text2)">${preview || '—'}</td>
      <td class="ototal">${peso(o.total)}</td>
      <td><span style="font-size:0.7rem;padding:2px 7px;border-radius:4px;background:${payColor}22;color:${payColor};font-weight:600">${paySt}</span></td>
      <td><span class="ostatus ${st}">${(st === 'ready_for_pickup' || st === 'ready_to_pickup') ? 'Ready to Pick up' : st}</span></td>
      <td class="odate">${date || '—'}</td>
    </tr>`;
  }).join('');
}

let _lastFilteredOrders = [];
let _activeSelectedOrder = null;

function filterOrders() {
  const searchEl = document.getElementById('ordersSearch');
  const sortEl = document.getElementById('ordersSort');
  if (!searchEl || !sortEl) return;

  const q = searchEl.value.toLowerCase();
  const s = sortEl.value;

  let filtered = _allOrders.filter(_inRange);

  if (q) {
    filtered = filtered.filter(o =>
      (o.id || '').toLowerCase().includes(q) ||
      (o.customer || '').toLowerCase().includes(q) ||
      (o.userId || '').toLowerCase().includes(q)
    );
  }

  if (s === 'dateDesc') filtered.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  if (s === 'dateAsc') filtered.sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
  if (s === 'totalDesc') filtered.sort((a, b) => (b.total || 0) - (a.total || 0));
  if (s === 'totalAsc') filtered.sort((a, b) => (a.total || 0) - (b.total || 0));
  if (s === 'statusPending') {
    filtered.sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (b.status === 'pending' && a.status !== 'pending') return 1;
      return new Date(b.date || 0) - new Date(a.date || 0);
    });
  }

  _lastFilteredOrders = filtered;
  _renderOrderRows(filtered);
}

function renderOrders() {
  filterOrders();
}
window.renderOrders = renderOrders;

function openOrderDetails(id) {
  const o = _allOrders.find(x => x.id === id);
  if (!o) return;
  _activeSelectedOrder = o;

  document.getElementById('mdlOrderId').textContent = o.id;
  document.getElementById('mdlCust').textContent = o.customer || o.userId || '—';
  document.getElementById('mdlEmail').textContent = o.email || '—';
  document.getElementById('mdlDate').textContent = (o.date || o.createdAt || '').slice(0, 16).replace('T', ' ');

  const stEl = document.getElementById('mdlStatus');
  stEl.textContent = (o.status === 'ready_for_pickup' || o.status === 'ready_to_pickup') ? 'Ready to Pick up' : (o.status || 'pending');
  stEl.className = 'ostatus ' + (o.status || 'pending');

  document.getElementById('mdlTotal').textContent = peso(o.total);

  // Payment & Delivery details
  const isWalkIn = (o.customer || '').toLowerCase().includes('walk-in') || String(o.id || '').toUpperCase().startsWith('POS-') || (o.channel === 'pos') || (o.type && String(o.type).toLowerCase().includes('pos'));
  const paymentMethodLabels = { cod: 'Cash on Delivery', cash: 'Cash', card: 'Card', gcash: 'GCash', paymaya: 'Maya', maya: 'Maya', bank_transfer: 'Bank Transfer', pickup: 'Pay-on-pickup', pay_on_pickup: 'Pay-on-pickup' };
  const paymentStatusColors = { pending: '#f59e0b', paid: '#22c55e', failed: '#ef4444', refunded: '#3b82f6', cancelled: '#6b7280', void: '#6b7280', unpaid: '#6b7280' };
  let payMethod = o.paymentMethod || o.payment_method || o.payment || (isWalkIn ? 'Cash' : 'cod');
  if (isWalkIn && (String(payMethod).toLowerCase() === 'cod' || String(payMethod).toLowerCase().includes('cash on delivery'))) {
    payMethod = 'Cash';
  }
  let paySt = o.payment_status || o.paymentStatus || (isWalkIn ? 'paid' : 'pending');
  if (isWalkIn && paySt === 'pending') paySt = 'paid';
  const pmLower = String(payMethod).toLowerCase();
  if (!isWalkIn && (pmLower.includes('pickup') || pmLower.includes('cod')) && (paySt === 'refunded' || o.status === 'cancelled')) {
    paySt = (o.status === 'cancelled' || paySt === 'refunded') ? 'cancelled' : paySt;
  }
  const payColor = paymentStatusColors[paySt] || '#f59e0b';

  const mdlPayEl = document.getElementById('mdlPayment');
  if (mdlPayEl) {
    mdlPayEl.textContent = paymentMethodLabels[String(payMethod).toLowerCase()] || payMethod;
  }

  const extraInfoHtml = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;margin-bottom:1rem;padding:0.75rem;background:rgba(255,255,255,0.03);border-radius:8px;border:1px solid var(--border)">
      <div>
        <div style="font-size:0.68rem;color:var(--text3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Payment</div>
        <div style="font-size:0.82rem;font-weight:600">${paymentMethodLabels[String(payMethod).toLowerCase()] || payMethod}</div>
        <div style="font-size:0.72rem;padding:2px 7px;border-radius:4px;display:inline-block;margin-top:3px;background:${payColor}22;color:${payColor};font-weight:600">${paySt.toUpperCase()}</div>
      </div>
      <div>
        <div style="font-size:0.68rem;color:var(--text3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Delivery</div>
        <div style="font-size:0.82rem;font-weight:600">${o.delivery_method || 'Standard'}</div>
        ${o.tracking_number ? `<div style="font-size:0.72rem;color:var(--accent);margin-top:2px">📦 ${o.tracking_number}</div>` : ''}
      </div>
      ${o.phone || o.customer_phone ? `
      <div>
        <div style="font-size:0.68rem;color:var(--text3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Phone</div>
        <div style="font-size:0.82rem">${o.phone || o.customer_phone || '—'}</div>
      </div>` : ''}
      ${o.address || o.delivery_address ? `
      <div style="grid-column:span 2">
        <div style="font-size:0.68rem;color:var(--text3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Delivery Address</div>
        <div style="font-size:0.82rem">${o.address || o.delivery_address || '—'}</div>
      </div>` : ''}
      ${o.notes || o.additionalInfo ? `
      <div style="grid-column:span 2">
        <div style="font-size:0.68rem;color:var(--text3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Customer Note</div>
        <div style="font-size:0.82rem;color:var(--accent)">${o.notes || o.additionalInfo}</div>
      </div>` : ''}
    </div>`;

  const items = o.items || [];
  let subtotal = 0;

  const itemsHtml = items.length ? items.map(i => {
    const finalPrice = _resolveOwnerItemPhpPrice(i, o);
    const lineTotal = finalPrice * (i.qty || 1);
    subtotal += lineTotal;

    const bundlePartsList = ((i.isBundle || i.type === 'bundle') && i.bundleItems && i.bundleItems.length)
      ? `<div style="font-size:0.72rem;color:var(--text3);margin-top:4px;padding-left:8px;border-left:2px solid var(--accent);display:flex;flex-direction:column;gap:2px">
          ${i.bundleItems.map(b => {
            const bp = b.price_php || (b.productId && typeof getProduct === 'function' && getProduct(b.productId) ? getEffectivePrice(b.productId) : (b.price < 1000 && b.price > 0 ? b.price * 57 : b.price));
            return `<span><strong>${b.slot}:</strong> ${b.name} <span style="color:var(--text3)">(${peso(bp)})</span></span>`;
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
  const shippingThreshold = 500 * 57; // 28,500
  const shipping = o.shipping_fee !== undefined ? Number(o.shipping_fee) : (isPickupOrder ? 0 : (hasBundleOrder ? (30 * 57) : (orderSubtotal > shippingThreshold ? 0 : (30 * 57))));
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
  if (mdlTotalEl) mdlTotalEl.innerHTML = peso(finalOrderTotal);

  const mdlExtraEl = document.getElementById('mdlExtra');
  if (mdlExtraEl) mdlExtraEl.innerHTML = extraInfoHtml + `<div style="font-weight:700;margin-bottom:0.5rem;font-size:0.9rem">Order Summary</div>` + breakdownHtml;

  document.getElementById('orderDetailModal').classList.add('open');
}

function _resolveOwnerItemPhpPrice(i, order) {
  if (!i) return 0;
  if (i.price_php !== undefined && i.price_php !== null && !isNaN(Number(i.price_php)) && Number(i.price_php) > 0) {
    return Number(i.price_php);
  }
  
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

  if (i.productId && typeof getProduct === 'function') {
    const p = getProduct(i.productId);
    if (p && typeof getEffectivePrice === 'function') {
      const eff = getEffectivePrice(i.productId);
      if (eff > 0) return eff;
    }
  }

  const pPrice = typeof i.price === 'string' ? parseFloat(i.price.replace(/,/g, '')) : (Number(i.price) || 0);
  const ordTotal = typeof order?.total === 'string' ? parseFloat(order.total.replace(/,/g, '')) : (Number(order?.total) || 0);

  if (ordTotal > 500 && pPrice > 0 && (pPrice * (i.qty || 1)) < (ordTotal * 0.45)) {
    return Math.round(pPrice * 57);
  }

  if (ordTotal > 500 && pPrice > 0 && Math.abs(pPrice - (ordTotal / 1.12)) < Math.abs((pPrice * 57) - (ordTotal / 1.12))) {
    return Math.round(pPrice);
  }

  return pPrice < 2500 && pPrice > 0 ? Math.round(pPrice * 57) : Math.round(pPrice);
}

/* Admin Registration Logic */
async function handleRegisterAdmin(e) {
  e.preventDefault();
  const name = document.getElementById('adminRegName').value.trim();
  const email = document.getElementById('adminRegEmail').value.trim();
  const password = document.getElementById('adminRegPassword').value;
  const btn = document.getElementById('adminRegBtn');
  const errEl = document.getElementById('adminRegError');

  errEl.style.display = 'none';
  errEl.textContent = '';

  if (password.length < 6) {
    errEl.textContent = 'Password must be at least 6 characters.';
    errEl.style.display = 'block';
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Creating...';

  try {
    // 1. Create a secondary Supabase client that does NOT persist session
    // This prevents the Owner from being logged out when the new Admin is created.
    if (typeof SUPABASE_URL === 'undefined' || typeof SUPABASE_ANON === 'undefined') {
      throw new Error("Supabase credentials not found globally.");
    }
    
    const tempClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });

    // Generate a highly randomized simulated hash for compatibility with local mocks
    const getSimulatedHash = () => {
      const salt = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 11);
      const hash = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      return `$2a$12$${salt.slice(0, 22)}${hash.slice(0, 31)}`;
    };

    // 2. Register the user with the 'admin' role
    const { data, error } = await tempClient.auth.signUp({
      email: email,
      password: password,
      options: {
        data: {
          name: name,
          email: email,
          role: 'admin',
          password_hash: getSimulatedHash()
        }
      }
    });

    if (error) throw error;

    if (typeof window.pushAudit === 'function') {
      let ownerSess = null;
      try { ownerSess = JSON.parse(localStorage.getItem('ds_auth_session') || '{}'); } catch(e){}
      window.pushAudit({
        type: 'admin_created',
        severity: 'warn',
        actor: ownerSess?.name || 'Business Owner',
        actorRole: 'owner',
        actorEmail: ownerSess?.email || '',
        target: email,
        details: `New Administrator account created for '${name}' (${email})`
      });
    }

    showToast('Admin account created successfully!', 'success');
    document.getElementById('registerAdminForm').reset();
    document.getElementById('settingsModal').classList.remove('open');

  } catch (err) {
    console.error('[Owner] Register Admin Error:', err);
    errEl.textContent = err.message || 'Failed to create admin account.';
    errEl.style.display = 'block';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Create Admin Account';
  }
}

/* Account Settings Logic */
function openOwnerSettingsModal() {
  const modal = document.getElementById('settingsModal');
  if (!modal) return;
  modal.classList.add('open');

  const errEl = document.getElementById('accSetError');
  if (errEl) {
    errEl.style.display = 'none';
    errEl.textContent = '';
  }
}
window.openOwnerSettingsModal = openOwnerSettingsModal;

async function handleUpdateAccount(e) {
  e.preventDefault();
  const emailInput = document.getElementById('accSetEmail');
  const passwordInput = document.getElementById('accSetPassword');
  const newEmail = emailInput ? emailInput.value.trim().toLowerCase() : '';
  const newPassword = passwordInput ? passwordInput.value : '';
  const btn = document.getElementById('accSetBtn');
  const errEl = document.getElementById('accSetError');

  if (errEl) {
    errEl.style.display = 'none';
    errEl.textContent = '';
  }

  if (!newEmail && !newPassword) {
    if (errEl) {
      errEl.textContent = 'Please fill out at least one field to update.';
      errEl.style.display = 'block';
    }
    return;
  }

  if (newPassword && newPassword.length < 6) {
    if (errEl) {
      errEl.textContent = 'Password must be at least 6 characters.';
      errEl.style.display = 'block';
    }
    return;
  }

  // Get current active session
  let session = null;
  try { session = JSON.parse(localStorage.getItem('ds_auth_session') || '{}'); } catch(e){}
  let currentEmail = (session?.email || '').toLowerCase();

  let authUser = null;
  if (window.SBClient?.auth?.getUser) {
    try {
      const { data } = await window.SBClient.auth.getUser();
      if (data?.user) {
        authUser = data.user;
        if (authUser.email) currentEmail = authUser.email.toLowerCase();
      }
    } catch(e) {}
  }

  const isEmailChanging = newEmail && newEmail !== currentEmail;

  if (newEmail && !isEmailChanging && !newPassword) {
    if (errEl) {
      errEl.textContent = 'The entered email is already your current email address.';
      errEl.style.display = 'block';
    }
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Updating...';

  try {
    let passwordUpdated = false;
    let emailUpdatedDirectly = false;
    let emailPendingConfirmation = false;

    // 1. Update Password first if provided
    if (newPassword) {
      const { error: passErr } = await window.SBClient.auth.updateUser({ password: newPassword });
      if (passErr) throw new Error('Password update failed: ' + (passErr.message || passErr));
      passwordUpdated = true;
    }

    // 2. Update Email if provided and differs from current
    if (isEmailChanging) {
      // First attempt: try direct PostgreSQL RPC update if configured in Supabase
      let rpcSucceeded = false;
      try {
        const { data: rpcData, error: rpcErr } = await window.SBClient.rpc('update_owner_email', { new_email: newEmail });
        if (!rpcErr) {
          rpcSucceeded = true;
          emailUpdatedDirectly = true;
        }
      } catch(rpcEx) {
        // RPC function not found or failed, fall back to standard GoTrue flow
      }

      // Second attempt: standard Supabase auth.updateUser
      if (!rpcSucceeded) {
        const { data: updateData, error: emailErr } = await window.SBClient.auth.updateUser({ email: newEmail });
        if (emailErr) throw new Error('Email update failed: ' + (emailErr.message || emailErr));

        const updatedUser = updateData?.user;
        if (updatedUser?.email && updatedUser.email.toLowerCase() === newEmail) {
          // Instant change (Confirm email change toggle is disabled in Supabase)
          emailUpdatedDirectly = true;
        } else if (updatedUser?.new_email) {
          // Supabase has queued confirmation email
          emailPendingConfirmation = true;
        } else {
          // Standard Supabase GoTrue secure email change
          emailPendingConfirmation = true;
        }
      }

      // Sync to profiles table
      try {
        const targetId = authUser?.id || session?.id;
        if (targetId) {
          await window.SBClient.from('profiles').update({ 
            email: emailUpdatedDirectly ? newEmail : currentEmail,
            updated_at: new Date().toISOString() 
          }).eq('id', targetId);
        }
      } catch(syncErr) {
        console.warn('[Owner] Profile email sync note:', syncErr);
      }

      // Update session storage
      if (session) {
        if (emailUpdatedDirectly) {
          session.email = newEmail;
          delete session.pending_email;
        } else if (emailPendingConfirmation) {
          session.pending_email = newEmail;
        }
        localStorage.setItem('ds_auth_session', JSON.stringify(session));
      }
    }

    // Prepare Feedback Message
    let toastMsg = 'Account updated successfully!';
    if (passwordUpdated && emailUpdatedDirectly) {
      toastMsg = `Password and email updated to ${newEmail}!`;
    } else if (passwordUpdated && emailPendingConfirmation) {
      toastMsg = `Password updated! Verification link sent to ${newEmail}.`;
    } else if (passwordUpdated) {
      toastMsg = 'Password updated successfully!';
    } else if (emailUpdatedDirectly) {
      toastMsg = `Email updated to ${newEmail}!`;
    } else if (emailPendingConfirmation) {
      toastMsg = `Verification email sent to ${newEmail}. Please confirm in your inbox.`;
    }

    showToast(toastMsg, 'success');

    // Audit Logging
    if (typeof window.pushAudit === 'function') {
      window.pushAudit({
        type: 'security_account_updated',
        severity: 'security',
        actor: session?.name || 'Business Owner',
        actorRole: 'owner',
        actorEmail: session?.email || currentEmail,
        target: 'Owner Credentials',
        details: `Credentials updated: ${passwordUpdated ? 'Password changed. ' : ''}${emailUpdatedDirectly ? 'Email updated directly to ' + newEmail : (emailPendingConfirmation ? 'Email change pending verification for ' + newEmail : '')}`
      });
    }

    const form = document.getElementById('accountSettingsForm');
    if (form) form.reset();
    const modal = document.getElementById('settingsModal');
    if (modal) modal.classList.remove('open');

  } catch (err) {
    console.error('[Owner] Update Account Error:', err);
    if (errEl) {
      errEl.textContent = err.message || 'Failed to update account.';
      errEl.style.display = 'block';
    }
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save Changes';
  }
}
window.handleUpdateAccount = handleUpdateAccount;

function toggleOwnerSidebar(forceState) {
  const sb = document.querySelector('.owner-sidebar');
  const bd = document.getElementById('ownerSidebarBackdrop');
  if (!sb) return;
  const isOpen = typeof forceState === 'boolean' ? forceState : !sb.classList.contains('open');
  sb.classList.toggle('open', isOpen);
  if (bd) bd.classList.toggle('active', isOpen);
  document.body.classList.toggle('owner-drawer-open', isOpen);
}
window.toggleOwnerSidebar = toggleOwnerSidebar;

/* Tab Switching Logic */
function switchOwnerTab(tabId) {
  // Auto-close sidebar drawer on mobile
  if (window.innerWidth <= 900) {
    toggleOwnerSidebar(false);
  }

  // Hide all tabs
  document.querySelectorAll('.owner-tab-content').forEach(t => t.classList.remove('active'));
  // Deactivate all buttons
  document.querySelectorAll('.owner-nav-btn').forEach(b => b.classList.remove('active'));

  // Show selected tab
  const target = document.getElementById(`tab-${tabId}`);
  if (target) {
    target.classList.add('active');
    const btn = document.getElementById(`btn-tab-${tabId}`);
    if (btn) btn.classList.add('active');
  }

  // Special data loading for tabs
  if (tabId === 'orders') {
    if (typeof _markOrdersSeen === 'function') _markOrdersSeen();
    renderOrders();
  }
  if (tabId === 'customers') renderCustomers();
  if (tabId === 'messages') renderMessagesTab();
  if (tabId === 'reports') renderReports();
  if (tabId === 'logs') renderOwnerAudit();
}
window.switchOwnerTab = switchOwnerTab;

function renderOwnerAudit() {
  const el = document.getElementById('auditListOwner');
  if (!el) return;

  const log = (function() {
    try { return JSON.parse(localStorage.getItem('ds_audit_log') || '[]'); } catch(e) { return []; }
  })();

  const q = (document.getElementById('auditSearchInputOwner')?.value || '').toLowerCase().trim();
  const category = document.getElementById('auditTypeFilterOwner')?.value || 'all';
  const severity = document.getElementById('auditSeverityFilterOwner')?.value || 'all';

  // Compute live KPI counters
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

  const kpiTotalEl = document.getElementById('auditKpiTotalOwner');
  const kpiSecEl = document.getElementById('auditKpiSecurityOwner');
  const kpiAdminEl = document.getElementById('auditKpiAdminOwner');
  const kpiInvEl = document.getElementById('auditKpiInventoryOwner');

  if (kpiTotalEl) kpiTotalEl.textContent = log.length.toLocaleString();
  if (kpiSecEl) kpiSecEl.textContent = secCount.toLocaleString();
  if (kpiAdminEl) kpiAdminEl.textContent = adminCount.toLocaleString();
  if (kpiInvEl) kpiInvEl.textContent = invCount.toLocaleString();

  const filtered = log.filter(entry => {
    const t = (entry.type || '').toLowerCase();
    const sev = (entry.severity || 'info').toLowerCase();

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

    if (severity !== 'all' && sev !== severity) return false;

    if (q) {
      const actor = (entry.actor || '').toLowerCase();
      const role = (entry.actorRole || '').toLowerCase();
      const email = (entry.actorEmail || '').toLowerCase();
      const target = (entry.target || entry.productName || entry.productId || entry.orderId || '').toLowerCase();
      const details = (entry.details || entry.notes || entry.reason || '').toLowerCase();
      if (!actor.includes(q) && !role.includes(q) && !email.includes(q) && !target.includes(q) && !details.includes(q) && !t.includes(q)) {
        return false;
      }
    }

    return true;
  });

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

    const actorName = entry.actor || 'System';
    const actorRole = (entry.actorRole || 'system').toUpperCase();
    const actorEmailStr = entry.actorEmail ? ` (${entry.actorEmail})` : '';
    const actorTag = `<div class="audit-actor-tag">
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
      <span>By: <strong>${actorName}</strong> [${actorRole}]${actorEmailStr}</span>
    </div>`;

    const t = entry.type || '';

    if (t === 'security_login_failed') {
      iconClass = 'icon-security'; iconChar = '🛡️';
      actionHtml = `Failed Login Attempt <span class="audit-type-badge badge-security">SECURITY</span>${sevPill}`;
      detailHtml = `Target Account: <strong>${entry.target || entry.actorEmail || 'Unknown'}</strong> &nbsp;&#8212;&nbsp; ${entry.details || 'Incorrect credentials provided'}`;
    } else if (t === 'security_login_success') {
      iconClass = 'icon-order'; iconChar = '🔑';
      actionHtml = `Successful User Sign-In <span class="audit-type-badge badge-order">AUTH</span>${sevPill}`;
      detailHtml = `User: <strong>${actorName}</strong> authenticated into the system.`;
    } else if (t === 'security_logout') {
      iconClass = 'icon-product'; iconChar = '🚪';
      actionHtml = `User Signed Out <span class="audit-type-badge badge-product">AUTH</span>${sevPill}`;
      detailHtml = `User: <strong>${actorName}</strong> terminated their active session.`;
    } else if (t === 'security_unauthorized_access') {
      iconClass = 'icon-security'; iconChar = '🚫';
      actionHtml = `Unauthorized Access Blocked <span class="audit-type-badge badge-security">ACCESS VIOLATION</span>${sevPill}`;
      detailHtml = `${entry.details || 'Restricted page access attempt intercepted by security guard.'} Target: <strong>${entry.target || 'Protected Resource'}</strong>`;
    } else if (t === 'security_password_reset_request') {
      iconClass = 'icon-admin'; iconChar = '✉️';
      actionHtml = `Password Reset Requested <span class="audit-type-badge badge-admin">SECURITY</span>${sevPill}`;
      detailHtml = `Verification code OTP sent to target: <strong>${entry.target || 'User Email'}</strong>`;
    } else if (t === 'security_otp_failed') {
      iconClass = 'icon-security'; iconChar = '⚠️';
      actionHtml = `Recovery OTP Verification Failed <span class="audit-type-badge badge-security">SECURITY</span>${sevPill}`;
      detailHtml = `Invalid or expired password reset OTP submitted for target: <strong>${entry.target || 'User'}</strong>`;
    } else if (t === 'security_otp_success') {
      iconClass = 'icon-order'; iconChar = '✓';
      actionHtml = `Recovery OTP Verified <span class="audit-type-badge badge-order">SECURITY</span>${sevPill}`;
      detailHtml = `Password reset verification code confirmed for target: <strong>${entry.target || 'User'}</strong>`;
    } else if (t === 'security_password_updated') {
      iconClass = 'icon-security'; iconChar = '🔒';
      actionHtml = `Account Password Changed <span class="audit-type-badge badge-security">CREDENTIALS</span>${sevPill}`;
      detailHtml = `Password successfully updated. Target: <strong>${entry.target || 'Account'}</strong>`;
    } else if (t === 'security_account_updated') {
      iconClass = 'icon-admin'; iconChar = '🛡️';
      actionHtml = `Account Security Settings Updated <span class="audit-type-badge badge-admin">CREDENTIALS</span>${sevPill}`;
      detailHtml = `${entry.details || 'Credentials or email modified.'} Target: <strong>${entry.target || 'Account'}</strong>`;
    } else if (t === 'security_account_registered') {
      iconClass = 'icon-order'; iconChar = '👤';
      actionHtml = `New Customer Registered <span class="audit-type-badge badge-order">REGISTRATION</span>${sevPill}`;
      detailHtml = `Account created for: <strong>${entry.target || actorName}</strong>`;
    } else if (t === 'admin_created') {
      iconClass = 'icon-admin'; iconChar = '👑';
      actionHtml = `New Administrator Account Created <span class="audit-type-badge badge-admin">ADMIN MGMT</span>${sevPill}`;
      detailHtml = `Target Admin Email: <strong>${entry.target || '—'}</strong> &nbsp;&#8212;&nbsp; ${entry.details || 'Provisioned with administrative privileges'}`;
    } else if (t === 'order_placed') {
      iconClass = 'icon-order'; iconChar = '📦';
      actionHtml = `Order Placed <span class="audit-type-badge badge-order">ORDER</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> &nbsp;&#8212;&nbsp; Customer: ${entry.customer || 'Guest'} &nbsp;&#8212;&nbsp; Amount: ₱${Number(entry.total || 0).toLocaleString()} &nbsp;(${entry.itemCount || 0} items)`;
    } else if (t === 'order_verified') {
      iconClass = 'icon-order'; iconChar = '✓';
      actionHtml = `Order Verified & Confirmed <span class="audit-type-badge badge-order">ORDER</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> &nbsp;&#8212;&nbsp; Customer: ${entry.customer || '—'}`;
    } else if (t === 'order_rejected') {
      iconClass = 'icon-del'; iconChar = '✕';
      actionHtml = `Order Rejected <span class="audit-type-badge badge-del">ORDER</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> &nbsp;&#8212;&nbsp; Reason: <em>${entry.reason || 'None provided'}</em>`;
    } else if (t === 'order_status_change') {
      iconClass = 'icon-order'; iconChar = '⇄';
      const sColor = { processing: 'var(--orange)', shipped: 'var(--accent)', delivered: 'var(--green)', cancelled: 'var(--red)' }[entry.newStatus] || 'var(--text3)';
      actionHtml = `Order Status Updated <span class="audit-type-badge badge-order">ORDER</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> &nbsp;&#8212;&nbsp; New Status: <span style="color:${sColor};font-weight:700">${entry.newStatus || '?'}</span>`;
    } else if (t === 'order_deleted') {
      iconClass = 'icon-del'; iconChar = '🗑️';
      actionHtml = `Order Deleted <span class="audit-type-badge badge-del">ORDER</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> permanently removed from records.`;
    } else if (t === 'cancel_approved') {
      iconClass = 'icon-del'; iconChar = '✕';
      actionHtml = `Order Cancellation Approved <span class="audit-type-badge badge-del">ORDER</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> cancellation request accepted.`;
    } else if (t === 'cancel_rejected') {
      iconClass = 'icon-order'; iconChar = '⇄';
      actionHtml = `Order Cancellation Rejected <span class="audit-type-badge badge-order">ORDER</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> cancellation request rejected; order resumed.`;
    } else if (t === 'shipment_dispatched') {
      iconClass = 'icon-order'; iconChar = '🚚';
      actionHtml = `Shipment Dispatched <span class="audit-type-badge badge-order">FULFILLMENT</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> &nbsp;&#8212;&nbsp; Courier: <strong>${entry.courier || 'Standard'}</strong> &nbsp;&#8212;&nbsp; Tracking: <strong>${entry.trackingNumber || 'N/A'}</strong>`;
    } else if (t === 'payment_status_updated') {
      iconClass = 'icon-order'; iconChar = '💳';
      actionHtml = `Payment Status Updated <span class="audit-type-badge badge-order">PAYMENT</span>${sevPill}`;
      detailHtml = `Order ID: <strong>${entry.orderId || '—'}</strong> &nbsp;&#8212;&nbsp; Payment status set to: <strong>${entry.newStatus || 'unknown'}</strong>`;
    } else if (t === 'status_change') {
      iconClass = 'icon-status'; iconChar = '⇄';
      actionHtml = `Stock Status Changed <span class="audit-type-badge badge-status">INVENTORY</span>${sevPill}`;
      detailHtml = `Product: <strong>${entry.productName || entry.productId}</strong> &nbsp;&#8212;&nbsp; Status updated: <strong>${entry.newStatus || '?'}</strong>`;
    } else if (t === 'stock_in') {
      iconClass = 'icon-adjust'; iconChar = '📥';
      actionHtml = `Stock Received (Stock In) <span class="audit-type-badge badge-adjust" style="background:rgba(16,185,129,0.15);color:#10b981;border-color:rgba(16,185,129,0.3)">STOCK IN</span>${sevPill}`;
      detailHtml = `Product: <strong>${entry.productName || entry.productId}</strong> &nbsp;&#8212;&nbsp; Qty: ${entry.oldQty} <span class="status-arrow">&#8594;</span> ${entry.newQty} (<strong style="color:var(--green)">+${entry.quantityAdded}</strong>)<br><span style="color:var(--text3);font-size:0.75rem;margin-top:2px;display:inline-block">${entry.receivedBy ? 'Received by: <strong>' + entry.receivedBy + '</strong>' : ''}${entry.notes ? ' &bull; ' + entry.notes : ''}</span>`;
    } else if (t === 'stock_adjustment') {
      iconClass = 'icon-adjust'; iconChar = '⚙';
      const varSign = (entry.variance > 0 ? '+' : '');
      actionHtml = `Stock Level Adjusted <span class="audit-type-badge badge-adjust">INVENTORY</span>${sevPill}`;
      detailHtml = `Product: <strong>${entry.productName || entry.productId}</strong> &nbsp;&#8212;&nbsp; Variance: <strong>${varSign}${entry.variance}</strong> (Reason: ${entry.reason || 'Manual'})`;
    } else if (t === 'product_added' || t === 'product_updated' || t === 'product_deleted') {
      iconClass = t === 'product_deleted' ? 'icon-del' : 'icon-product'; iconChar = t === 'product_deleted' ? '✕' : '+';
      actionHtml = `Product ${t === 'product_deleted' ? 'Deleted' : (t === 'product_updated' ? 'Updated' : 'Added')} <span class="audit-type-badge badge-product">CATALOG</span>${sevPill}`;
      detailHtml = `Product: <strong>${entry.productName || entry.productId}</strong>`;
    } else {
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

function exportAuditLogsCSV() {
  const log = window._lastFilteredAudit || (function() {
    try { return JSON.parse(localStorage.getItem('ds_audit_log') || '[]'); } catch(e) { return []; }
  })();

  if (!log.length) {
    if (typeof showToast === 'function') showToast('No audit entries to export.', 'info');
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
  if (typeof showToast === 'function') showToast('Audit Log exported successfully as CSV!', 'success');
}

function clearAuditLog() {
  if (!confirm('Are you sure you want to clear the audit log buffer? This action cannot be undone.')) return;
  localStorage.setItem('ds_audit_log', '[]');
  renderOwnerAudit();
  if (typeof renderAudit === 'function') renderAudit();
  if (typeof showToast === 'function') showToast('Audit log buffer cleared', 'info');
}

window.renderOwnerAudit = renderOwnerAudit;
window.exportAuditLogsCSV = exportAuditLogsCSV;
window.clearAuditLog = clearAuditLog;

/* Reports Logic */
async function renderReports() {
  const allOrders = await _getAllOrders();
  
  // 1. Sales Report
  const period = document.getElementById('reportsSalesFilter').value;
  const now = new Date();
  let salesOrders = [];
  
  if (period === 'daily') {
    salesOrders = allOrders.filter(o => new Date(o.date || o.createdAt || 0).toDateString() === now.toDateString());
  } else if (period === 'weekly') {
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    salesOrders = allOrders.filter(o => new Date(o.date || o.createdAt || 0) >= oneWeekAgo);
  } else {
    // Monthly
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    salesOrders = allOrders.filter(o => new Date(o.date || o.createdAt || 0) >= firstDay);
  }

  const completedSales = salesOrders.filter(o => o.payment_status === 'paid' || o.status === 'delivered' || o.status === 'received');
  
  const totalRev = completedSales.reduce((s, o) => {
    const val = typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : (o.total || 0);
    return s + val;
  }, 0);
  
  document.getElementById('repSalesRevenue').textContent = peso(totalRev);
  document.getElementById('repSalesOrders').textContent = completedSales.length;
  document.getElementById('repSalesAvg').textContent = completedSales.length ? peso(totalRev / completedSales.length) : '₱0';
  
  const tally = {};
  completedSales.forEach(o => {
    (o.items || []).forEach(item => {
      const n = item.name || item.productId || '?';
      if (!tally[n]) tally[n] = { name: n, qty: 0, rev: 0 };
      tally[n].qty += item.qty || 1;
      const unitPhp = _resolveOwnerItemPhpPrice(item, o);
      tally[n].rev += unitPhp * (item.qty || 1);
    });
  });

  const topProds = Object.values(tally).sort((a, b) => b.rev - a.rev).slice(0, 5);
  const repSalesTbody = document.getElementById('repSalesTbody');
  if (repSalesTbody) {
    repSalesTbody.innerHTML = topProds.length
      ? topProds.map(p => `<tr><td>${p.name}</td><td>${num(p.qty)}</td><td style="text-align:right; font-weight:bold; color:var(--accent)">${peso(p.rev)}</td></tr>`).join('')
      : `<tr><td colspan="3" style="text-align:center; color:var(--text3);">No sales data for this period</td></tr>`;
  }

  // 2. Inventory Report
  let stockData = {};
  try { stockData = JSON.parse(localStorage.getItem('ds_stock') || '{}'); } catch {}
  
  let invData = {};
  try { invData = JSON.parse(localStorage.getItem('ds_inv') || '{}'); } catch {}
  
  let productsArr = typeof PRODUCTS !== 'undefined' ? PRODUCTS : [];
  try {
    const custom = JSON.parse(localStorage.getItem('ds_custom_products') || '[]');
    const hidden = JSON.parse(localStorage.getItem('ds_hidden_products') || '[]');
    const base = hidden.length ? productsArr.filter(p => !hidden.includes(p.id)) : productsArr;
    productsArr = [...base, ...custom];
  } catch {}

  let totalProducts = productsArr.length;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  
  const invRows = productsArr.map(p => {
    const id = p.id || p.productId;
    
    // Quantity tracking from ds_inv
    const invItem = invData[id];
    let qty = 50; // default fallback
    if (invItem !== undefined) {
      qty = typeof invItem === 'number' ? invItem : invItem.qty;
    }
    
    // Status tracking mirroring Admin Panel
    let explicitStatus = stockData[id] || 'normal';
    let effectiveStatus = explicitStatus;
    
    if (explicitStatus === 'sale') {
      const saleCfg = (() => { try { return JSON.parse(localStorage.getItem('ds_sale_config') || '{}'); } catch { return {}; } })();
      const cfg = saleCfg[id];
      if (cfg) {
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        if (cfg.startDate && cfg.startDate > todayStr) effectiveStatus = 'normal';
        if (cfg.endDate && cfg.endDate < todayStr) effectiveStatus = 'normal';
      }
    }
    
    if (effectiveStatus !== 'sale') {
      if (qty <= 0) {
        effectiveStatus = 'outofstock';
      } else if (qty <= 10) {
        effectiveStatus = 'lowstock';
      }
    }
    
    let statusText = 'In Stock';
    let statusColor = '#10b981'; // Green
    
    if (effectiveStatus === 'outofstock') {
      outOfStockCount++;
      statusText = 'Out of Stock';
      statusColor = '#ef4444'; // Red
    } else if (effectiveStatus === 'lowstock') {
      lowStockCount++;
      statusText = 'Low Stock';
      statusColor = '#f59e0b'; // Orange
    } else if (effectiveStatus === 'sale') {
      statusText = 'On Sale';
      statusColor = '#3b82f6'; // Blue
    }
    
    return `<tr>
      <td>${p.name || id}</td>
      <td>${qty}</td>
      <td><span style="background:${statusColor}22; color:${statusColor}; padding:2px 8px; border-radius:4px; font-size:0.8rem; font-weight:600;">${statusText}</span></td>
    </tr>`;
  });

  document.getElementById('repInvTotal').textContent = totalProducts;
  document.getElementById('repInvLow').textContent = lowStockCount;
  document.getElementById('repInvOut').textContent = outOfStockCount;
  
  const repInvTbody = document.getElementById('repInvTbody');
  if (repInvTbody) {
    repInvTbody.innerHTML = invRows.length ? invRows.join('') : '<tr><td colspan="3" style="text-align:center;">No products found</td></tr>';
  }

  // 3. Transaction Report
  const statusFilter = document.getElementById('repTransStatus').value;
  let transOrders = allOrders;
  
  if (statusFilter !== 'all') {
    transOrders = transOrders.filter(o => {
      const st = o.status || 'pending';
      if (statusFilter === 'completed') return st === 'delivered' || st === 'received' || o.payment_status === 'paid';
      if (statusFilter === 'pending') return st === 'pending' || st === 'processing';
      if (statusFilter === 'cancelled') return st === 'cancelled';
      return true;
    });
  }

  const repTransTbody = document.getElementById('repTransTbody');
  if (repTransTbody) {
    repTransTbody.innerHTML = transOrders.length ? transOrders.slice(0, 100).map(o => {
      const items = o.items || [];
      const itemsStr = items.map(i => `${i.name || i.productId} (x${i.qty || 1})`).join(', ');
      const dt = (o.date || o.createdAt || '').slice(0, 10);
      const st = o.status || 'pending';
      return `<tr>
        <td>${o.id || '—'}</td>
        <td>${o.customer || o.userId || '—'}</td>
        <td>${dt}</td>
        <td style="max-width:200px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${itemsStr}">${itemsStr || '—'}</td>
        <td style="font-weight:bold; color:var(--text1)">${peso(o.total)}</td>
        <td><span class="ostatus ${st}">${st}</span></td>
      </tr>`;
    }).join('') : '<tr><td colspan="6" style="text-align:center;">No transactions found</td></tr>';
  }
}
window.renderReports = renderReports;

/* ========================================================
   BUSINESS REPORTS EXPORT SYSTEM (PDF, EXCEL, PRINT, CSV)
   ======================================================== */

// Gather all structured data for reports
async function _getOwnerReportsPayload(allOrders = null) {
  if (!allOrders) allOrders = await _getAllOrders();
  
  // 1. Sales Data
  const period = document.getElementById('reportsSalesFilter')?.value || 'monthly';
  const now = new Date();
  let salesOrders = [];
  if (period === 'daily') {
    salesOrders = allOrders.filter(o => new Date(o.date || o.createdAt || 0).toDateString() === now.toDateString());
  } else if (period === 'weekly') {
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    salesOrders = allOrders.filter(o => new Date(o.date || o.createdAt || 0) >= oneWeekAgo);
  } else {
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    salesOrders = allOrders.filter(o => new Date(o.date || o.createdAt || 0) >= firstDay);
  }
  const completedSales = salesOrders.filter(o => o.payment_status === 'paid' || o.status === 'delivered' || o.status === 'received');

  let totalRev = 0;
  const tally = {};
  const salesLineItems = [];

  completedSales.forEach(o => {
    const orderTotal = typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : (Number(o.total) || 0);
    totalRev += orderTotal;
    (o.items || []).forEach(item => {
      const n = item.name || item.productId || 'Component';
      const q = Number(item.qty) || 1;
      const unitPhp = _resolveOwnerItemPhpPrice(item, o);
      const lineTotal = unitPhp * q;
      salesLineItems.push({
        orderId: o.id || '—',
        date: (o.date || o.createdAt || '').slice(0, 10),
        customer: o.customer || o.customerName || o.userId || 'Walk-in',
        productName: n,
        qty: q,
        unitPrice: unitPhp,
        total: lineTotal,
        payment: o.payment || o.payment_method || 'Online',
        status: o.status || 'delivered'
      });

      if (!tally[n]) tally[n] = { name: n, qty: 0, rev: 0 };
      tally[n].qty += q;
      tally[n].rev += lineTotal;
    });
  });

  const topSellingProducts = Object.values(tally).sort((a, b) => b.rev - a.rev).slice(0, 15);

  // 2. Inventory Data
  let stockData = {}; try { stockData = JSON.parse(localStorage.getItem('ds_stock') || '{}'); } catch {}
  let invData = {}; try { invData = JSON.parse(localStorage.getItem('ds_inv') || '{}'); } catch {}
  let productsArr = typeof PRODUCTS !== 'undefined' ? PRODUCTS : [];
  try {
    const custom = JSON.parse(localStorage.getItem('ds_custom_products') || '[]');
    const hidden = JSON.parse(localStorage.getItem('ds_hidden_products') || '[]');
    const base = hidden.length ? productsArr.filter(p => !hidden.includes(p.id)) : productsArr;
    productsArr = [...base, ...custom];
  } catch {}

  let totalUnits = 0;
  let totalVal = 0;
  let lowCount = 0;
  let outCount = 0;

  const inventoryRows = productsArr.map(p => {
    const id = p.id || p.productId;
    const invItem = invData[id];
    let qty = 50;
    if (invItem !== undefined) qty = typeof invItem === 'number' ? invItem : (invItem.qty !== undefined ? invItem.qty : 50);
    const price = p.price_php || (p.price ? Math.round(p.price * 57) : 0);
    const valuation = price * qty;
    totalUnits += qty;
    totalVal += valuation;

    let explicitStatus = stockData[id] || 'normal';
    let effectiveStatus = explicitStatus;
    if (qty <= 0) { effectiveStatus = 'outofstock'; outCount++; }
    else if (qty <= 10) { effectiveStatus = 'lowstock'; lowCount++; }

    let statusText = 'In Stock';
    if (effectiveStatus === 'outofstock') statusText = 'Out of Stock';
    else if (effectiveStatus === 'lowstock') statusText = 'Low Stock';
    else if (effectiveStatus === 'sale') statusText = 'On Sale';

    return {
      id: id,
      name: p.name || id,
      cat: p.cat || p.category || 'General',
      qty: qty,
      status: statusText,
      price: price,
      valuation: valuation
    };
  });

  // 3. Transactions Data
  const statusFilter = document.getElementById('repTransStatus')?.value || 'all';
  let transOrders = allOrders;
  if (statusFilter !== 'all') {
    transOrders = transOrders.filter(o => {
      const st = o.status || 'pending';
      if (statusFilter === 'completed') return st === 'delivered' || st === 'received' || o.payment_status === 'paid';
      if (statusFilter === 'pending') return st === 'pending' || st === 'processing';
      if (statusFilter === 'cancelled') return st === 'cancelled';
      return true;
    });
  }

  const transactionRows = transOrders.map(o => {
    const items = Array.isArray(o.items) ? o.items : [];
    const itemsStr = items.map(i => `${i.name || i.productId} (x${i.qty || 1})`).join('; ');
    const totalNum = typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : (Number(o.total) || 0);
    return {
      id: o.id || '—',
      date: (o.date || o.createdAt || '').slice(0, 10),
      customer: o.customer || o.customerName || o.userId || 'Walk-in',
      itemsStr: itemsStr || '—',
      total: totalNum,
      payment: o.payment || o.payment_method || 'Online',
      paymentStatus: o.payment_status || 'pending',
      status: o.status || 'pending'
    };
  });

  return {
    dateStr: new Date().toISOString().split('T')[0],
    nowFormatted: new Date().toLocaleString('en-PH', { month: 'long', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    sales: {
      period,
      periodLabel: period === 'daily' ? 'Daily' : period === 'weekly' ? 'Weekly (Last 7 Days)' : 'Monthly (This Month)',
      totalRev,
      ordersCount: completedSales.length,
      aov: completedSales.length ? Math.round(totalRev / completedSales.length) : 0,
      topSelling: topSellingProducts,
      lineItems: salesLineItems
    },
    inventory: {
      totalProducts: productsArr.length,
      totalUnits,
      totalVal,
      lowCount,
      outCount,
      rows: inventoryRows
    },
    transactions: {
      statusFilter,
      filterLabel: statusFilter === 'all' ? 'All Statuses' : statusFilter === 'completed' ? 'Completed Orders' : statusFilter === 'pending' ? 'Pending Orders' : 'Cancelled Orders',
      totalCount: transOrders.length,
      rows: transactionRows
    }
  };
}

async function exportOwnerReportExcel(type = 'all') {
  if (typeof XLSX === 'undefined') {
    if (typeof showToast === 'function') showToast('Excel export library is loading, please try again.', 'error');
    return;
  }

  if (typeof showToast === 'function') showToast('Generating Excel report...', 'info');
  const data = await _getOwnerReportsPayload();
  const wb = XLSX.utils.book_new();

  if (type === 'all' || type === 'sales') {
    // Sheet 1: Sales Orders
    const salesExport = data.sales.lineItems.length ? data.sales.lineItems.map(i => ({
      'Order ID': i.orderId,
      'Date': i.date,
      'Customer': i.customer,
      'Product Name': i.productName,
      'Quantity': i.qty,
      'Unit Price (PHP)': i.unitPrice,
      'Line Total (PHP)': i.total,
      'Payment Method': i.payment,
      'Status': i.status
    })) : [{ 'Notice': 'No completed sales found' }];
    const wsSales = XLSX.utils.json_to_sheet(salesExport);
    XLSX.utils.book_append_sheet(wb, wsSales, 'Sales Orders');

    // Top Selling Sheet
    const topExport = data.sales.topSelling.length ? data.sales.topSelling.map((p, idx) => ({
      'Rank': idx + 1,
      'Product Name': p.name,
      'Units Sold': p.qty,
      'Total Revenue (PHP)': p.rev
    })) : [{ 'Notice': 'No top products found' }];
    const wsTop = XLSX.utils.json_to_sheet(topExport);
    XLSX.utils.book_append_sheet(wb, wsTop, 'Top Selling');
  }

  if (type === 'all' || type === 'inventory') {
    // Sheet 2: Inventory
    const invExport = data.inventory.rows.length ? data.inventory.rows.map(r => ({
      'Product ID / SKU': r.id,
      'Product Name': r.name,
      'Category': r.cat,
      'Stock Quantity': r.qty,
      'Stock Status': r.status,
      'Unit Price (PHP)': r.price,
      'Asset Valuation (PHP)': r.valuation
    })) : [{ 'Notice': 'No inventory items found' }];
    const wsInv = XLSX.utils.json_to_sheet(invExport);
    XLSX.utils.book_append_sheet(wb, wsInv, 'Inventory Valuation');
  }

  if (type === 'all' || type === 'transactions') {
    // Sheet 3: Transactions
    const transExport = data.transactions.rows.length ? data.transactions.rows.map(t => ({
      'Order ID': t.id,
      'Date': t.date,
      'Customer': t.customer,
      'Items': t.itemsStr,
      'Payment Method': t.payment,
      'Payment Status': t.paymentStatus,
      'Order Status': t.status,
      'Total Amount (PHP)': t.total
    })) : [{ 'Notice': 'No transactions found' }];
    const wsTrans = XLSX.utils.json_to_sheet(transExport);
    XLSX.utils.book_append_sheet(wb, wsTrans, 'Transactions Ledger');
  }

  const filename = type === 'all'
    ? `Digispex_Owner_Business_Report_${data.dateStr}.xlsx`
    : `Digispex_${type.charAt(0).toUpperCase() + type.slice(1)}_Report_${data.dateStr}.xlsx`;

  XLSX.writeFile(wb, filename);
  if (typeof showToast === 'function') showToast(`Excel downloaded: ${filename}`, 'success');
}
window.exportOwnerReportExcel = exportOwnerReportExcel;

function _buildOwnerReportDocument(type, data) {
  const isAll = type === 'all';
  const isSales = type === 'sales' || isAll;
  const isInv = type === 'inventory' || isAll;
  const isTrans = type === 'transactions' || isAll;

  let docTitle = 'Executive Business Performance Report';
  if (type === 'sales') docTitle = 'Sales Analytics & Revenue Performance Report';
  else if (type === 'inventory') docTitle = 'Inventory Status & Asset Valuation Report';
  else if (type === 'transactions') docTitle = 'Transaction Ledger & Settlement Report';

  let html = `
    <div style="font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color:#0f172a; background:#ffffff; padding:24px; line-height:1.45;">
      <!-- Header -->
      <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #2563eb; padding-bottom:14px; margin-bottom:20px;">
        <div>
          <div style="font-size:24px; font-weight:800; color:#2563eb; letter-spacing:-0.5px;">DIGISPEX</div>
          <div style="font-size:10px; color:#64748b; margin-top:2px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px;">Computer Hardware &amp; Custom Systems · General Santos City</div>
          <div style="font-size:17px; font-weight:700; color:#0f172a; margin-top:6px;">${docTitle}</div>
        </div>
        <div style="text-align:right; font-size:11px; color:#64748b; line-height:1.5;">
          <div><strong>Report Scope:</strong> ${isAll ? 'Full Business Suite' : type.toUpperCase()}</div>
          <div><strong>Date:</strong> ${data.nowFormatted}</div>
          <div><strong>Sales Period:</strong> ${data.sales.periodLabel}</div>
          <div style="margin-top:3px;"><span style="background:#fef2f2; color:#ef4444; padding:2px 6px; border-radius:4px; font-weight:700; font-size:9px; border:1px solid #fecaca;">CONFIDENTIAL · OWNER ONLY</span></div>
        </div>
      </div>
  `;

  if (isSales) {
    html += `
      <div style="margin-bottom:24px;">
        <div style="font-size:13px; font-weight:700; color:#2563eb; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:8px; border-bottom:1px solid #e2e8f0; padding-bottom:4px;">1. Sales Performance &amp; Revenue Overview (${data.sales.periodLabel})</div>
        <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:12px; margin-bottom:14px;">
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 14px;">
            <div style="font-size:9px; text-transform:uppercase; color:#64748b; font-weight:700;">Gross Sales Revenue</div>
            <div style="font-size:18px; font-weight:800; color:#2563eb; margin-top:3px;">${peso(data.sales.totalRev)}</div>
          </div>
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 14px;">
            <div style="font-size:9px; text-transform:uppercase; color:#64748b; font-weight:700;">Completed Orders</div>
            <div style="font-size:18px; font-weight:800; color:#0f172a; margin-top:3px;">${data.sales.ordersCount}</div>
          </div>
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 14px;">
            <div style="font-size:9px; text-transform:uppercase; color:#64748b; font-weight:700;">Average Order Value</div>
            <div style="font-size:18px; font-weight:800; color:#10b981; margin-top:3px;">${peso(data.sales.aov)}</div>
          </div>
        </div>
        <div style="font-size:11px; font-weight:700; color:#475569; margin-bottom:6px;">Top Performing Products:</div>
        <table style="width:100%; border-collapse:collapse; font-size:10.5px; margin-bottom:10px;">
          <thead>
            <tr style="background:#f1f5f9; color:#475569; text-align:left;">
              <th style="padding:6px 10px; border:1px solid #cbd5e1; width:35px;">#</th>
              <th style="padding:6px 10px; border:1px solid #cbd5e1;">Product Name</th>
              <th style="padding:6px 10px; border:1px solid #cbd5e1; width:90px; text-align:center;">Units Sold</th>
              <th style="padding:6px 10px; border:1px solid #cbd5e1; width:120px; text-align:right;">Revenue</th>
            </tr>
          </thead>
          <tbody>
            ${data.sales.topSelling.length ? data.sales.topSelling.map((p, i) => `
              <tr style="${i % 2 === 1 ? 'background:#f8fafc;' : ''}">
                <td style="padding:5px 10px; border:1px solid #e2e8f0; color:#64748b;">${i + 1}</td>
                <td style="padding:5px 10px; border:1px solid #e2e8f0; font-weight:600; color:#1e293b;">${p.name}</td>
                <td style="padding:5px 10px; border:1px solid #e2e8f0; text-align:center;">${num(p.qty)}</td>
                <td style="padding:5px 10px; border:1px solid #e2e8f0; text-align:right; font-weight:700; color:#2563eb;">${peso(p.rev)}</td>
              </tr>
            `).join('') : `<tr><td colspan="4" style="padding:10px; text-align:center; color:#94a3b8; border:1px solid #e2e8f0;">No sales recorded for this period</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  }

  if (isInv) {
    html += `
      <div style="margin-bottom:24px;">
        <div style="font-size:13px; font-weight:700; color:#2563eb; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:8px; border-bottom:1px solid #e2e8f0; padding-bottom:4px;">2. Inventory Status &amp; Asset Valuation</div>
        <div style="display:grid; grid-template-columns:repeat(5, 1fr); gap:10px; margin-bottom:14px;">
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:8px 10px;">
            <div style="font-size:8.5px; text-transform:uppercase; color:#64748b; font-weight:700;">Catalog SKUs</div>
            <div style="font-size:16px; font-weight:800; color:#0f172a; margin-top:2px;">${data.inventory.totalProducts}</div>
          </div>
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:8px 10px;">
            <div style="font-size:8.5px; text-transform:uppercase; color:#64748b; font-weight:700;">Stock Units</div>
            <div style="font-size:16px; font-weight:800; color:#0f172a; margin-top:2px;">${data.inventory.totalUnits}</div>
          </div>
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:8px 10px;">
            <div style="font-size:8.5px; text-transform:uppercase; color:#64748b; font-weight:700;">Asset Valuation</div>
            <div style="font-size:16px; font-weight:800; color:#2563eb; margin-top:2px;">${peso(data.inventory.totalVal)}</div>
          </div>
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:8px 10px;">
            <div style="font-size:8.5px; text-transform:uppercase; color:#64748b; font-weight:700;">Low Stock (<10)</div>
            <div style="font-size:16px; font-weight:800; color:#f59e0b; margin-top:2px;">${data.inventory.lowCount}</div>
          </div>
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:8px 10px;">
            <div style="font-size:8.5px; text-transform:uppercase; color:#64748b; font-weight:700;">Out of Stock</div>
            <div style="font-size:16px; font-weight:800; color:#ef4444; margin-top:2px;">${data.inventory.outCount}</div>
          </div>
        </div>
        <div style="font-size:11px; font-weight:700; color:#475569; margin-bottom:6px;">Inventory Snapshot:</div>
        <table style="width:100%; border-collapse:collapse; font-size:10px; margin-bottom:10px;">
          <thead>
            <tr style="background:#f1f5f9; color:#475569; text-align:left;">
              <th style="padding:5px 8px; border:1px solid #cbd5e1;">Product Name</th>
              <th style="padding:5px 8px; border:1px solid #cbd5e1; width:80px;">Category</th>
              <th style="padding:5px 8px; border:1px solid #cbd5e1; width:50px; text-align:center;">Stock</th>
              <th style="padding:5px 8px; border:1px solid #cbd5e1; width:75px; text-align:center;">Status</th>
              <th style="padding:5px 8px; border:1px solid #cbd5e1; width:80px; text-align:right;">Unit Price</th>
              <th style="padding:5px 8px; border:1px solid #cbd5e1; width:90px; text-align:right;">Valuation</th>
            </tr>
          </thead>
          <tbody>
            ${data.inventory.rows.slice(0, 35).map((p, i) => `
              <tr style="${i % 2 === 1 ? 'background:#f8fafc;' : ''}">
                <td style="padding:4px 8px; border:1px solid #e2e8f0; font-weight:600; color:#1e293b;">${p.name}</td>
                <td style="padding:4px 8px; border:1px solid #e2e8f0; color:#64748b;">${p.cat}</td>
                <td style="padding:4px 8px; border:1px solid #e2e8f0; text-align:center; font-weight:700;">${p.qty}</td>
                <td style="padding:4px 8px; border:1px solid #e2e8f0; text-align:center;">
                  <span style="font-size:8.5px; font-weight:700; color:${p.status === 'Out of Stock' ? '#ef4444' : p.status === 'Low Stock' ? '#d97706' : '#16a34a'}">${p.status}</span>
                </td>
                <td style="padding:4px 8px; border:1px solid #e2e8f0; text-align:right;">${peso(p.price)}</td>
                <td style="padding:4px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:700; color:#0f172a;">${peso(p.valuation)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        ${data.inventory.rows.length > 35 ? `<div style="font-size:9.5px; color:#64748b; font-style:italic;">Showing top 35 inventory items in PDF summary (full inventory available in Excel export).</div>` : ''}
      </div>
    `;
  }

  if (isTrans) {
    html += `
      <div style="margin-bottom:24px;">
        <div style="font-size:13px; font-weight:700; color:#2563eb; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:8px; border-bottom:1px solid #e2e8f0; padding-bottom:4px;">3. Customer Transactions &amp; Orders (${data.transactions.filterLabel})</div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <div style="font-size:11px; font-weight:700; color:#475569;">Recorded Transactions: ${data.transactions.totalCount} orders</div>
        </div>
        <table style="width:100%; border-collapse:collapse; font-size:10px; margin-bottom:10px;">
          <thead>
            <tr style="background:#f1f5f9; color:#475569; text-align:left;">
              <th style="padding:5px 8px; border:1px solid #cbd5e1; width:75px;">Order ID</th>
              <th style="padding:5px 8px; border:1px solid #cbd5e1; width:70px;">Date</th>
              <th style="padding:5px 8px; border:1px solid #cbd5e1; width:90px;">Customer</th>
              <th style="padding:5px 8px; border:1px solid #cbd5e1;">Purchased Items</th>
              <th style="padding:5px 8px; border:1px solid #cbd5e1; width:65px; text-align:center;">Status</th>
              <th style="padding:5px 8px; border:1px solid #cbd5e1; width:85px; text-align:right;">Total Amount</th>
            </tr>
          </thead>
          <tbody>
            ${data.transactions.rows.length ? data.transactions.rows.slice(0, 30).map((t, i) => `
              <tr style="${i % 2 === 1 ? 'background:#f8fafc;' : ''}">
                <td style="padding:4px 8px; border:1px solid #e2e8f0; font-family:monospace; font-weight:700;">${t.id}</td>
                <td style="padding:4px 8px; border:1px solid #e2e8f0; color:#64748b;">${t.date}</td>
                <td style="padding:4px 8px; border:1px solid #e2e8f0; font-weight:600;">${t.customer}</td>
                <td style="padding:4px 8px; border:1px solid #e2e8f0; color:#475569;">${t.itemsStr}</td>
                <td style="padding:4px 8px; border:1px solid #e2e8f0; text-align:center;">
                  <span style="font-size:8.5px; font-weight:700; color:${t.status === 'delivered' || t.status === 'received' ? '#16a34a' : t.status === 'cancelled' ? '#ef4444' : '#d97706'}">${t.status}</span>
                </td>
                <td style="padding:4px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:700; color:#2563eb;">${peso(t.total)}</td>
              </tr>
            `).join('') : `<tr><td colspan="6" style="padding:10px; text-align:center; color:#94a3b8; border:1px solid #e2e8f0;">No transactions found</td></tr>`}
          </tbody>
        </table>
        ${data.transactions.rows.length > 30 ? `<div style="font-size:9.5px; color:#64748b; font-style:italic;">Showing latest 30 transactions in PDF overview (complete ledger available in Excel export).</div>` : ''}
      </div>
    `;
  }

  // Footer & Signatures
  html += `
      <div style="margin-top:24px; padding-top:12px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:flex-end; font-size:9.5px; color:#64748b;">
        <div>
          <div>Digispex Electronic Store • Internal Management Report</div>
          <div style="margin-top:2px; font-size:8.5px; color:#94a3b8;">Generated automatically by Digispex Owner Portal</div>
        </div>
        <div style="text-align:right;">
          <div style="border-bottom:1px solid #94a3b8; width:150px; margin-bottom:4px;"></div>
          <div style="font-weight:700; color:#0f172a;">Store Owner Signature</div>
        </div>
      </div>
    </div>
  `;

  return html;
}

async function exportOwnerReportPDF(type = 'all') {
  if (typeof showToast === 'function') {
    showToast('Preparing PDF document... Select "Save as PDF" to save file.', 'info');
  }
  const data = await _getOwnerReportsPayload();
  const filename = type === 'all'
    ? `Digispex_Owner_Business_Report_${data.dateStr}`
    : `Digispex_${type.charAt(0).toUpperCase() + type.slice(1)}_Report_${data.dateStr}`;

  const reportHtml = _buildOwnerReportDocument(type, data);
  _printOrSaveReportPDF(reportHtml, filename);
}
window.exportOwnerReportPDF = exportOwnerReportPDF;

async function printOwnerReport(type = 'all', preloadedData = null) {
  const data = preloadedData || await _getOwnerReportsPayload();
  const filename = type === 'all'
    ? `Digispex_Owner_Business_Report_${data.dateStr}`
    : `Digispex_${type.charAt(0).toUpperCase() + type.slice(1)}_Report_${data.dateStr}`;

  const reportHtml = _buildOwnerReportDocument(type, data);
  _printOrSaveReportPDF(reportHtml, filename);
}
window.printOwnerReport = printOwnerReport;

function _printOrSaveReportPDF(reportHtml, docTitle) {
  // Remove existing print frame if present
  let iframe = document.getElementById('_digispexPrintFrame');
  if (iframe) iframe.remove();

  iframe = document.createElement('iframe');
  iframe.id = '_digispexPrintFrame';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>${docTitle}</title>
      <meta charset="utf-8">
      <style>
        @page { size: A4 portrait; margin: 12mm 10mm; }
        body { margin: 0; padding: 0; background: #ffffff; color: #0f172a; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }
        * { box-sizing: border-box; }
        @media print {
          body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .no-print { display: none !important; }
        }
      </style>
    </head>
    <body>
      ${reportHtml}
    </body>
    </html>
  `);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch (err) {
      console.warn('[Owner Report] Iframe print fallback:', err);
      const printWin = window.open('', '_blank');
      if (printWin) {
        printWin.document.write(doc.documentElement.outerHTML);
        printWin.document.close();
        printWin.print();
      }
    }
  }, 350);
}

async function exportOwnerReportCSV(type = 'all') {
  const data = await _getOwnerReportsPayload();
  let csvContent = "data:text/csv;charset=utf-8,";
  let filename = `Digispex_${type}_Report_${data.dateStr}.csv`;

  if (type === 'sales') {
    csvContent += "Order ID,Date,Customer,Product Name,Quantity,Unit Price,Line Total,Payment Method,Status\n";
    data.sales.lineItems.forEach(i => {
      csvContent += `"${i.orderId}","${i.date}","${i.customer.replace(/"/g, '""')}","${i.productName.replace(/"/g, '""')}",${i.qty},${i.unitPrice},${i.total},"${i.payment}","${i.status}"\n`;
    });
  } else if (type === 'inventory') {
    csvContent += "Product ID,Product Name,Category,Stock Quantity,Stock Status,Unit Price,Valuation\n";
    data.inventory.rows.forEach(r => {
      csvContent += `"${r.id}","${r.name.replace(/"/g, '""')}","${r.cat}",${r.qty},"${r.status}",${r.price},${r.valuation}\n`;
    });
  } else {
    // transactions / all
    csvContent += "Order ID,Date,Customer Name,Items,Total,Payment Method,Payment Status,Order Status\n";
    data.transactions.rows.forEach(t => {
      csvContent += `"${t.id}","${t.date}","${t.customer.replace(/"/g, '""')}","${t.itemsStr.replace(/"/g, '""')}",${t.total},"${t.payment}","${t.paymentStatus}","${t.status}"\n`;
    });
  }

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (typeof showToast === 'function') showToast(`CSV exported: ${filename}`, 'success');
}
window.exportOwnerReportCSV = exportOwnerReportCSV;

function exportTransactionsCSV() {
  const statusFilter = document.getElementById('repTransStatus').value;
  const tbody = document.getElementById('repTransTbody');
  
  let csvContent = "data:text/csv;charset=utf-8,";
  csvContent += "Order ID,Customer Name,Date,Items,Total,Status\n";
  
  const rows = tbody.querySelectorAll('tr');
  rows.forEach(row => {
    const cols = row.querySelectorAll('td');
    if (cols.length === 6) {
      const data = Array.from(cols).map(c => `"${c.innerText.replace(/"/g, '""')}"`);
      csvContent += data.join(',') + "\n";
    }
  });
  
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `transactions_${statusFilter}_${new Date().toISOString().slice(0,10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
window.exportTransactionsCSV = exportTransactionsCSV;

/* ========================================================
   ORDERS TAB & RECEIPT PRINTING SYSTEM
   ======================================================== */

async function printOrdersLedger() {
  if (typeof showToast === 'function') {
    showToast('Preparing Orders Ledger... Select "Save as PDF" to save file.', 'info');
  }

  const orders = (_lastFilteredOrders && _lastFilteredOrders.length)
    ? _lastFilteredOrders
    : (_allOrders.length ? _allOrders.filter(_inRange) : await _getAllOrders());

  const dateStr = new Date().toISOString().split('T')[0];
  const nowFormatted = new Date().toLocaleString('en-PH', { month: 'long', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  const totalRev = orders.reduce((sum, o) => {
    const val = typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : (Number(o.total) || 0);
    return sum + val;
  }, 0);

  const completedCount = orders.filter(o => o.status === 'delivered' || o.status === 'received' || o.payment_status === 'paid').length;
  const pendingCount = orders.filter(o => (o.status || 'pending') === 'pending' || (o.status || '') === 'processing').length;

  let rowsHtml = '';
  if (!orders.length) {
    rowsHtml = `<tr><td colspan="7" style="padding:16px; text-align:center; color:#94a3b8; border:1px solid #e2e8f0;">No orders found.</td></tr>`;
  } else {
    rowsHtml = orders.map((o, idx) => {
      const items = o.items || [];
      const preview = items.map(i => `${i.name || i.productId || '?'} (x${i.qty || 1})`).join(', ');
      const customer = o.customer || o.userId || '—';
      const email = o.email ? ` <span style="color:#64748b; font-size:9px;">(${o.email})</span>` : '';
      const st = o.status || 'pending';
      const paySt = o.payment_status || 'pending';
      const date = (o.date || o.createdAt || '').slice(0, 16).replace('T', ' ');
      const totalNum = typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : (Number(o.total) || 0);

      const payBg = paySt === 'paid' ? '#dcfce7' : paySt === 'failed' ? '#fee2e2' : '#fef3c7';
      const payColor = paySt === 'paid' ? '#15803d' : paySt === 'failed' ? '#b91c1c' : '#b45309';

      const stBg = (st === 'delivered' || st === 'received') ? '#dcfce7' : st === 'cancelled' ? '#fee2e2' : '#e0f2fe';
      const stColor = (st === 'delivered' || st === 'received') ? '#15803d' : st === 'cancelled' ? '#b91c1c' : '#0369a1';

      return `
        <tr style="${idx % 2 === 1 ? 'background:#f8fafc;' : ''}">
          <td style="padding:6px 8px; border:1px solid #e2e8f0; font-family:monospace; font-weight:700;">${o.id || '—'}</td>
          <td style="padding:6px 8px; border:1px solid #e2e8f0;"><strong>${customer}</strong>${email}</td>
          <td style="padding:6px 8px; border:1px solid #e2e8f0; color:#334155; font-size:9.5px;">${preview || '—'}</td>
          <td style="padding:6px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:700; color:#2563eb; font-family:monospace;">${peso(totalNum)}</td>
          <td style="padding:6px 8px; border:1px solid #e2e8f0; text-align:center;">
            <span style="background:${payBg}; color:${payColor}; padding:2px 6px; border-radius:4px; font-weight:700; font-size:8.5px; text-transform:uppercase;">${paySt}</span>
          </td>
          <td style="padding:6px 8px; border:1px solid #e2e8f0; text-align:center;">
            <span style="background:${stBg}; color:${stColor}; padding:2px 6px; border-radius:4px; font-weight:700; font-size:8.5px; text-transform:uppercase;">${st}</span>
          </td>
          <td style="padding:6px 8px; border:1px solid #e2e8f0; font-size:9.5px; color:#64748b; white-space:nowrap;">${date || '—'}</td>
        </tr>
      `;
    }).join('');
  }

  const html = `
    <div style="font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color:#0f172a; background:#ffffff; padding:24px; line-height:1.45;">
      <!-- Header -->
      <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #2563eb; padding-bottom:14px; margin-bottom:18px;">
        <div>
          <div style="font-size:24px; font-weight:800; color:#2563eb; letter-spacing:-0.5px;">DIGISPEX</div>
          <div style="font-size:10px; color:#64748b; margin-top:2px; font-weight:600; text-transform:uppercase;">Computer Hardware &amp; Custom Systems · General Santos City</div>
          <div style="font-size:17px; font-weight:700; color:#0f172a; margin-top:6px;">Master Customer Orders Ledger</div>
        </div>
        <div style="text-align:right; font-size:11px; color:#64748b; line-height:1.5;">
          <div><strong>Report Scope:</strong> Orders Log (${orders.length} orders)</div>
          <div><strong>Generated On:</strong> ${nowFormatted}</div>
          <div style="margin-top:3px;"><span style="background:#fef2f2; color:#ef4444; padding:2px 6px; border-radius:4px; font-weight:700; font-size:9px; border:1px solid #fecaca;">CONFIDENTIAL · OWNER ONLY</span></div>
        </div>
      </div>

      <!-- KPI Summary Cards -->
      <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:12px; margin-bottom:18px;">
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px;">
          <div style="font-size:9px; text-transform:uppercase; color:#64748b; font-weight:700;">Total Orders</div>
          <div style="font-size:18px; font-weight:800; color:#0f172a; margin-top:2px;">${orders.length}</div>
        </div>
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px;">
          <div style="font-size:9px; text-transform:uppercase; color:#64748b; font-weight:700;">Completed / Paid</div>
          <div style="font-size:18px; font-weight:800; color:#10b981; margin-top:2px;">${completedCount}</div>
        </div>
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px;">
          <div style="font-size:9px; text-transform:uppercase; color:#64748b; font-weight:700;">Pending Fulfillment</div>
          <div style="font-size:18px; font-weight:800; color:#f59e0b; margin-top:2px;">${pendingCount}</div>
        </div>
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px;">
          <div style="font-size:9px; text-transform:uppercase; color:#64748b; font-weight:700;">Total Ledger Volume</div>
          <div style="font-size:18px; font-weight:800; color:#2563eb; margin-top:2px;">${peso(totalRev)}</div>
        </div>
      </div>

      <!-- Orders Table -->
      <table style="width:100%; border-collapse:collapse; font-size:10px; margin-bottom:16px;">
        <thead>
          <tr style="background:#f1f5f9; color:#475569; text-align:left;">
            <th style="padding:6px 8px; border:1px solid #cbd5e1; width:75px;">Order ID</th>
            <th style="padding:6px 8px; border:1px solid #cbd5e1; width:120px;">Customer</th>
            <th style="padding:6px 8px; border:1px solid #cbd5e1;">Purchased Items</th>
            <th style="padding:6px 8px; border:1px solid #cbd5e1; width:85px; text-align:right;">Total (₱)</th>
            <th style="padding:6px 8px; border:1px solid #cbd5e1; width:70px; text-align:center;">Payment</th>
            <th style="padding:6px 8px; border:1px solid #cbd5e1; width:75px; text-align:center;">Status</th>
            <th style="padding:6px 8px; border:1px solid #cbd5e1; width:85px;">Date</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
        <tfoot>
          <tr style="background:#f1f5f9; font-weight:700;">
            <td colspan="3" style="padding:8px; border:1px solid #cbd5e1; text-align:right;">Grand Total:</td>
            <td style="padding:8px; border:1px solid #cbd5e1; text-align:right; color:#2563eb; font-size:11px; font-family:monospace;">${peso(totalRev)}</td>
            <td colspan="3" style="padding:8px; border:1px solid #cbd5e1;"></td>
          </tr>
        </tfoot>
      </table>

      <!-- Footer & Signature -->
      <div style="margin-top:24px; padding-top:14px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:flex-end; font-size:9.5px; color:#64748b;">
        <div>
          <div>Digispex Electronic Store • Internal Orders Ledger</div>
          <div style="margin-top:2px; font-size:8.5px; color:#94a3b8;">Generated automatically by Digispex Owner Portal</div>
        </div>
        <div style="text-align:right;">
          <div style="border-bottom:1px solid #94a3b8; width:160px; margin-bottom:4px;"></div>
          <div style="font-weight:700; color:#0f172a;">Store Owner Signature</div>
        </div>
      </div>
    </div>
  `;

  _printOrSaveReportPDF(html, 'Digispex_Orders_Ledger_' + dateStr);
}
window.printOrdersLedger = printOrdersLedger;

async function exportOrdersExcel() {
  if (typeof XLSX === 'undefined') {
    if (typeof showToast === 'function') showToast('Excel library loading, please try again.', 'error');
    return;
  }
  if (typeof showToast === 'function') showToast('Exporting Orders to Excel...', 'info');

  const orders = (_lastFilteredOrders && _lastFilteredOrders.length)
    ? _lastFilteredOrders
    : (_allOrders.length ? _allOrders.filter(_inRange) : await _getAllOrders());

  const dateStr = new Date().toISOString().split('T')[0];
  const wb = XLSX.utils.book_new();

  const ordersExport = orders.length ? orders.map(o => {
    const items = o.items || [];
    const itemsStr = items.map(i => `${i.name || i.productId || '?'} (x${i.qty || 1})`).join('; ');
    const totalNum = typeof o.total === 'string' ? parseFloat(o.total.replace(/,/g, '')) : (Number(o.total) || 0);

    return {
      'Order ID': o.id || '—',
      'Date': (o.date || o.createdAt || '').slice(0, 16).replace('T', ' '),
      'Customer Name': o.customer || o.userId || '—',
      'Customer Email': o.email || '',
      'Phone': o.phone || o.customer_phone || '',
      'Delivery Address': o.address || o.delivery_address || '',
      'Purchased Items': itemsStr || '—',
      'Payment Method': o.payment_method || o.payment || 'Online',
      'Payment Status': o.payment_status || 'pending',
      'Fulfillment Status': o.status || 'pending',
      'Total Amount (PHP)': totalNum
    };
  }) : [{ 'Notice': 'No orders found' }];

  const ws = XLSX.utils.json_to_sheet(ordersExport);
  XLSX.utils.book_append_sheet(wb, ws, 'Customer Orders');

  const filename = `Digispex_Orders_Ledger_${dateStr}.xlsx`;
  XLSX.writeFile(wb, filename);
  if (typeof showToast === 'function') showToast(`Excel downloaded: ${filename}`, 'success');
}
window.exportOrdersExcel = exportOrdersExcel;

function printSingleOrderInvoice() {
  if (!_activeSelectedOrder) {
    if (typeof showToast === 'function') showToast('No order selected to print.', 'error');
    return;
  }

  const o = _activeSelectedOrder;
  if (typeof showToast === 'function') showToast(`Preparing receipt for Order #${o.id}...`, 'info');

  const customer = o.customer || o.userId || 'Customer';
  const email = o.email || '';
  const phone = o.phone || o.customer_phone || '';
  const address = o.address || o.delivery_address || '';
  const dateStr = (o.date || o.createdAt || '').slice(0, 16).replace('T', ' ');
  const payMethod = o.payment_method || o.payment || 'cod';
  const paySt = o.payment_status || 'pending';
  const st = o.status || 'pending';

  const items = o.items || [];
  let subtotal = 0;

  const itemsRowsHtml = items.length ? items.map((i, idx) => {
    const finalPrice = _resolveOwnerItemPhpPrice(i, o);
    const lineTotal = finalPrice * (i.qty || 1);
    subtotal += lineTotal;

    const bundleParts = ((i.isBundle || i.type === 'bundle') && i.bundleItems && i.bundleItems.length)
      ? `<div style="font-size:9.5px; color:#64748b; margin-top:2px; padding-left:6px; border-left:2px solid #2563eb;">
          ${i.bundleItems.map(b => `• ${b.slot || 'Part'}: ${b.name}`).join('<br>')}
         </div>`
      : '';

    return `
      <tr style="${idx % 2 === 1 ? 'background:#f8fafc;' : ''}">
        <td style="padding:6px 10px; border:1px solid #e2e8f0; color:#64748b;">${idx + 1}</td>
        <td style="padding:6px 10px; border:1px solid #e2e8f0;">
          <div style="font-weight:600; color:#0f172a;">${i.name || i.productId || '?'}</div>
          ${bundleParts}
        </td>
        <td style="padding:6px 10px; border:1px solid #e2e8f0; text-align:center; font-weight:700;">${i.qty || 1}</td>
        <td style="padding:6px 10px; border:1px solid #e2e8f0; text-align:right;">${peso(finalPrice)}</td>
        <td style="padding:6px 10px; border:1px solid #e2e8f0; text-align:right; font-weight:700; color:#0f172a;">${peso(lineTotal)}</td>
      </tr>
    `;
  }).join('') : `<tr><td colspan="5" style="padding:12px; text-align:center; color:#94a3b8; border:1px solid #e2e8f0;">No items found</td></tr>`;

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
  const shippingThreshold = 500 * 57;
  const shipping = o.shipping_fee !== undefined ? Number(o.shipping_fee) : (isPickupOrder ? 0 : (hasBundleOrder ? (30 * 57) : (orderSubtotal > shippingThreshold ? 0 : (30 * 57))));
  const finalOrderTotal = ordTotal > 0 ? ordTotal : (orderSubtotal + vat + shipping);

  const html = `
    <div style="font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color:#0f172a; background:#ffffff; padding:24px; line-height:1.45;">
      <!-- Header -->
      <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #2563eb; padding-bottom:14px; margin-bottom:20px;">
        <div>
          <div style="font-size:24px; font-weight:800; color:#2563eb; letter-spacing:-0.5px;">DIGISPEX</div>
          <div style="font-size:10px; color:#64748b; margin-top:2px; font-weight:600; text-transform:uppercase;">Computer Hardware &amp; Custom Systems · General Santos City</div>
          <div style="font-size:16px; font-weight:700; color:#0f172a; margin-top:6px;">Official Order Invoice &amp; Receipt</div>
        </div>
        <div style="text-align:right; font-size:11px; color:#64748b; line-height:1.5;">
          <div><strong>Order #:</strong> <span style="font-family:monospace; font-weight:700; color:#2563eb; font-size:12px;">${o.id}</span></div>
          <div><strong>Order Date:</strong> ${dateStr}</div>
          <div><strong>Payment Method:</strong> ${payMethod.toUpperCase()}</div>
          <div style="margin-top:2px;"><span style="background:${paySt === 'paid' ? '#dcfce7' : '#fef3c7'}; color:${paySt === 'paid' ? '#15803d' : '#b45309'}; padding:2px 6px; border-radius:4px; font-weight:700; font-size:9px; text-transform:uppercase;">Payment: ${paySt}</span></div>
          <div style="margin-top:2px;"><span style="background:#e0f2fe; color:#0369a1; padding:2px 6px; border-radius:4px; font-weight:700; font-size:9px; text-transform:uppercase;">Status: ${st}</span></div>
        </div>
      </div>

      <!-- Customer & Fulfillment Information -->
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:20px; background:#f8fafc; padding:12px 14px; border:1px solid #e2e8f0; border-radius:8px; font-size:11px;">
        <div>
          <div style="font-size:9.5px; text-transform:uppercase; color:#64748b; font-weight:700; margin-bottom:4px;">Customer Information</div>
          <div style="font-size:13px; font-weight:700; color:#0f172a;">${customer}</div>
          ${email ? `<div style="color:#475569; margin-top:2px;">Email: ${email}</div>` : ''}
          ${phone ? `<div style="color:#475569; margin-top:2px;">Contact: ${phone}</div>` : ''}
        </div>
        <div>
          <div style="font-size:9.5px; text-transform:uppercase; color:#64748b; font-weight:700; margin-bottom:4px;">Delivery &amp; Fulfillment</div>
          <div><strong>Fulfillment Method:</strong> ${o.delivery_method || 'Standard Delivery'}</div>
          ${o.tracking_number ? `<div style="color:#2563eb; margin-top:2px;"><strong>Tracking Number:</strong> ${o.tracking_number}</div>` : ''}
          <div style="color:#475569; margin-top:2px;"><strong>Delivery Address:</strong> ${address || 'Store Pickup (Walk-in)'}</div>
          ${o.notes || o.additionalInfo ? `<div style="color:#64748b; margin-top:2px; font-style:italic;">Note: ${o.notes || o.additionalInfo}</div>` : ''}
        </div>
      </div>

      <!-- Order Items Table -->
      <table style="width:100%; border-collapse:collapse; font-size:11px; margin-bottom:16px;">
        <thead>
          <tr style="background:#f1f5f9; color:#475569; text-align:left;">
            <th style="padding:7px 10px; border:1px solid #cbd5e1; width:35px;">#</th>
            <th style="padding:7px 10px; border:1px solid #cbd5e1;">Item Description</th>
            <th style="padding:7px 10px; border:1px solid #cbd5e1; width:60px; text-align:center;">Qty</th>
            <th style="padding:7px 10px; border:1px solid #cbd5e1; width:100px; text-align:right;">Unit Price</th>
            <th style="padding:7px 10px; border:1px solid #cbd5e1; width:110px; text-align:right;">Line Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRowsHtml}
        </tbody>
      </table>

      <!-- Order Financial Totals -->
      <div style="display:flex; justify-content:flex-end; margin-bottom:24px;">
        <div style="width:260px; font-size:11.5px; line-height:1.8; background:#f8fafc; padding:12px; border:1px solid #e2e8f0; border-radius:8px;">
          <div style="display:flex; justify-content:space-between;"><span style="color:#64748b;">Subtotal:</span> <strong>${peso(orderSubtotal)}</strong></div>
          ${vat > 0 ? `<div style="display:flex; justify-content:space-between;"><span style="color:#64748b;">VAT:</span> <strong>${peso(vat)}</strong></div>` : ''}
          <div style="display:flex; justify-content:space-between;"><span style="color:#64748b;">Shipping Fee:</span> <strong>${shipping === 0 ? 'FREE' : peso(shipping)}</strong></div>
          <div style="display:flex; justify-content:space-between; font-size:15px; font-weight:800; color:#2563eb; border-top:2px solid #cbd5e1; padding-top:6px; margin-top:6px;">
            <span>Grand Total:</span> <span>${peso(finalOrderTotal)}</span>
          </div>
        </div>
      </div>

      <!-- Footer & Signature -->
      <div style="margin-top:24px; padding-top:14px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:flex-end; font-size:9.5px; color:#64748b;">
        <div>
          <div>Thank you for choosing Digispex! Official electronic invoice receipt.</div>
          <div style="margin-top:2px; font-size:8.5px; color:#94a3b8;">For inquiries, contact support@digispex.com • General Santos City</div>
        </div>
        <div style="text-align:right;">
          <div style="border-bottom:1px solid #94a3b8; width:160px; margin-bottom:4px;"></div>
          <div style="font-weight:700; color:#0f172a;">Store Representative Signature</div>
        </div>
      </div>
    </div>
  `;

  _printOrSaveReportPDF(html, 'Digispex_Receipt_' + o.id);
}
window.printSingleOrderInvoice = printSingleOrderInvoice;


/* Message Center Logic */
let _activeChatOrderId = null;

async function renderMessagesTab() {
  const listEl = document.getElementById('msgChatList');
  if (!listEl) return;

  try {
    if (typeof SB === 'undefined' || !window.SBClient) {
      listEl.innerHTML = '<div style="padding:2rem;text-align:center;color:#ef4444">Messaging system offline</div>';
      return;
    }

    // 1. Fetch all messages to find active conversations
    const { data: allMsgs, error } = await window.SBClient
      .from('messages')
      .select('order_id, created_at')
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Unique order IDs
    const uniqueOrderIds = [...new Set((allMsgs || []).map(m => m.order_id))];

    if (uniqueOrderIds.length === 0) {
      listEl.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--text3);font-size:0.85rem;">No active chats</div>';
      return;
    }

    // 2. Fetch order details to get customer names
    const { data: orders } = await window.SBClient
      .from('orders')
      .select('id, customer_name, customer_email')
      .in('id', uniqueOrderIds);

    listEl.innerHTML = (orders || []).map(o => `
      <div class="msg-chat-item ${_activeChatOrderId === o.id ? 'active' : ''}" onclick="selectChat('${o.id}', '${o.customer_name || 'Customer'}')">
        <div class="cust-name">${o.customer_name || 'Unknown Customer'}</div>
        <div class="order-id">${o.id}</div>
      </div>
    `).join('');

  } catch (err) {
    console.error('[Owner] Message Center Error:', err);
    listEl.innerHTML = '<div style="padding:1rem;text-align:center;color:#ef4444;font-size:0.8rem;">Failed to load chats</div>';
  }
}

async function selectChat(orderId, name) {
  _activeChatOrderId = orderId;
  
  // UI Updates
  document.querySelectorAll('.msg-chat-item').forEach(i => i.classList.remove('active'));
  const activeItem = [...document.querySelectorAll('.msg-chat-item')].find(i => i.textContent.includes(orderId));
  if (activeItem) activeItem.classList.add('active');

  document.getElementById('msgChatHeader').textContent = `Chat with ${name}`;
  document.getElementById('msgInputArea').style.display = 'flex';
  
  const bodyEl = document.getElementById('msgChatBody');
  bodyEl.innerHTML = '<div class="msg-placeholder">Loading messages...</div>';

  try {
    const msgs = await SB.getMessages(orderId);
    
    if (msgs.length === 0) {
       bodyEl.innerHTML = '<div class="msg-placeholder">No messages yet. Start the conversation!</div>';
       return;
    }

    bodyEl.innerHTML = msgs.map(m => `
      <div class="msg-bubble ${m.sender === 'owner' ? 'owner' : 'customer'}">
        ${m.body}
        <div style="font-size:0.65rem; opacity:0.6; margin-top:4px; text-align:${m.sender === 'owner' ? 'right' : 'left'}">
          ${new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
    `).join('');
    
    // Auto Scroll
    bodyEl.scrollTop = bodyEl.scrollHeight;

  } catch (err) {
    console.error('[Owner] Select Chat Error:', err);
    bodyEl.innerHTML = '<div class="msg-placeholder" style="color:#ef4444">Error loading messages.</div>';
  }
}
window.selectChat = selectChat;

async function sendOwnerMessage() {
  const input = document.getElementById('msgInput');
  const body = input.value.trim();
  if (!body || !_activeChatOrderId) return;

  input.value = '';
  input.disabled = true;

  try {
    await SB.pushMessage(_activeChatOrderId, 'owner', body);
    // Reload chat
    const headerText = document.getElementById('msgChatHeader').textContent;
    const name = headerText.replace('Chat with ', '');
    await selectChat(_activeChatOrderId, name);
    
    // Also notify customer if possible (this would usually be a DB trigger or separate push)
    
  } catch (err) {
    console.error('[Owner] Send Message Error:', err);
    showToast('Failed to send message.', 'error');
  } finally {
    input.disabled = false;
    input.focus();
  }
}
window.sendOwnerMessage = sendOwnerMessage;

/* Registered Customers Logic */
async function renderCustomers() {
  const tbody = document.getElementById('customersTbody');
  if (!tbody) return;

  try {
    let users = [];
    if (typeof SB !== 'undefined' && SB.getCustomers) {
       users = await SB.getCustomers();
    } else {
       // LocalStorage Fallback
       users = JSON.parse(localStorage.getItem('ds_auth_users') || '[]');
    }

    if (users.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:2rem; color:var(--text3)">No customers found.</td></tr>';
      return;
    }

    tbody.innerHTML = users.map(u => `
      <tr>
        <td style="font-weight:600">${u.full_name || u.name || 'N/A'}</td>
        <td style="color:var(--text2)">${u.email}</td>
        <td><span style="font-size:0.75rem; text-transform:uppercase; background:var(--s2); padding:4px 8px; border-radius:4px; color:var(--accent-light)">${u.role || 'customer'}</span></td>
        <td style="color:var(--text2); max-width:200px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${u.address || 'N/A'}">${u.address || '<span style="color:var(--text3); font-style:italic">Not provided</span>'}</td>
        <td><span class="ostatus status-delivered">Active</span></td>
      </tr>
    `).join('');

  } catch (err) {
    console.error('[Owner] Render Customers Error:', err);
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:2rem; color:#ef4444">Error loading customers: ${err.message}</td></tr>`;
  }
}

/* Global Search Logic */
function handleGlobalSearch(query) {
  const q = query.toLowerCase().trim();
  if (!q) return;

  // Auto-switch to relevant tab if it looks like an order ID
  if (q.startsWith('ds-') || q.length > 5) {
     switchOwnerTab('orders');
     const searchInput = document.getElementById('ordersSearch');
     if (searchInput) {
        searchInput.value = query;
        filterOrders();
     }
  }
}
window.handleGlobalSearch = handleGlobalSearch;

/* Initialize on Load */
document.addEventListener('DOMContentLoaded', () => {
  renderDashboard();
  
  // Optional: Auto-load customers in background
  if (document.getElementById('customersTbody')) renderCustomers();

  // ── Realtime Setup ──
  if (typeof SB !== 'undefined' && SESSION?.id) {
    console.log('[Owner] Initializing realtime for ID:', SESSION.id);
    SB.initRealtime(SESSION.id);
    
    // Listen for order updates from Supabase Realtime
    window.addEventListener('ds_order_updated', (e) => {
      const order = e.detail;
      console.log('[Owner] Realtime order update received:', order.id);
      
      // Update local storage if possible to ensure immediate consistency
      try {
        const synced = JSON.parse(localStorage.getItem('ds_owner_synced_orders') || '[]');
        const idx = synced.findIndex(o => o.id === order.id);
        
        const mapped = {
            ...order,
            customer: order.customer_name || order.customer || '—',
            email: order.customer_email || order.email || '',
            phone: order.customer_phone || '',
            payment: order.payment_method || order.payment || 'cod',
            payment_method: order.payment_method || 'cod',
            payment_status: order.payment_status || 'pending',
            delivery_method: order.delivery_method || 'standard',
            address: order.delivery_address || order.address || '',
            delivery_address: order.delivery_address || '',
            tracking_number: order.tracking_number || '',
            notes: order.notes || '',
            shippedAt: order.shipped_at || null,
            deliveredAt: order.delivered_at || null,
            receivedAt: order.received_at || null,
            cancelledAt: order.cancelled_at || null,
            date: order.created_at || order.date || null,
            userId: order.user_id || null
        };

        if (idx !== -1) {
          synced[idx] = { ...synced[idx], ...mapped };
        } else {
          synced.unshift(mapped);
        }
        localStorage.setItem('ds_owner_synced_orders', JSON.stringify(synced));
      } catch(err) {}

      // Refresh Dashboard UI
      renderDashboard();
    });

    // Listen for new orders
    window.addEventListener('ds_new_order', async (e) => {
      console.log('[OWNER] New order arrived:', e.detail ? e.detail.id : '');
      const newOrder = e.detail;
      if (newOrder && newOrder.id && typeof _recordUnseenOrder === 'function') {
        _recordUnseenOrder(newOrder.id);
      }
      if (typeof playNotificationChime === 'function') {
        playNotificationChime();
      }
      try {
        const synced = JSON.parse(localStorage.getItem('ds_owner_synced_orders') || '[]');
        const idx = synced.findIndex(o => o.id === newOrder.id);
        const mapped = {
          id: newOrder.id,
          customer: newOrder.customer || newOrder.customer_name || 'Customer',
          total: Number(newOrder.total || 0),
          status: newOrder.status || 'processing',
          payment: newOrder.payment || newOrder.payment_method || 'cod',
          date: newOrder.created_at || newOrder.date || null,
          userId: newOrder.user_id || null
        };
        if (idx !== -1) {
          synced[idx] = { ...synced[idx], ...mapped };
        } else {
          synced.unshift(mapped);
        }
        localStorage.setItem('ds_owner_synced_orders', JSON.stringify(synced));
      } catch (err) { }

      renderDashboard();
      if (document.getElementById('tab-orders') && document.getElementById('tab-orders').classList.contains('active')) {
        renderOrders();
      }
      if (typeof _refreshOrdersTabBadge === 'function') _refreshOrdersTabBadge();
      if (typeof _refreshBell === 'function') _refreshBell();
    });

    // Listen for new messages
    window.addEventListener('ds_message_received', (e) => {
      const tabMsg = document.getElementById('tab-messages');
      if (tabMsg && tabMsg.classList.contains('active')) {
        renderMessagesTab();
        if (_activeChatOrderId === e.detail.order_id) {
           const headerText = document.getElementById('msgChatHeader')?.textContent || '';
           const name = headerText.replace('Chat with ', '');
           selectChat(_activeChatOrderId, name);
        }
      }
      showToast('New message received!', 'info');
    });
  }
});