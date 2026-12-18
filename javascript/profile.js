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


