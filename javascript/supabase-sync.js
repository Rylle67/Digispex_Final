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