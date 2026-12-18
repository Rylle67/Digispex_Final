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