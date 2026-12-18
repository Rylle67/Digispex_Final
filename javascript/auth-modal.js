// Auth Modal & Supabase Logic

const AUTH_SESSION_KEY = 'ds_auth_session';

// Auth Session
let _cachedSession = null;

// Session Helpers
function _getSession() {
  if (_cachedSession) return _cachedSession;
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function _setSession(user) {
  _cachedSession = user;
  try { localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(user)); } catch { }
}
function _clearSession() {
  _cachedSession = null;
  try { localStorage.removeItem(AUTH_SESSION_KEY); } catch { }
}

// Public API
function getCurrentUser() { return _getSession(); }
function isLoggedIn() { return !!_getSession(); }

// Validators
function _validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim()); }

async function _isEmailTaken(email) {
  if (!window.SBClient) return false;
  try {
    const emailLower = email.toLowerCase().trim();

    // 1. Preferred Method: Call an RPC function that bypasses RLS
    // To make this work, the user needs to create the 'check_email_exists' function in Supabase.
    const { data: rpcData, error: rpcError } = await window.SBClient.rpc('check_email_exists', { lookup_email: emailLower });

    if (!rpcError && rpcData !== null) {
      if (rpcData === true) return true;
      return false; // If explicitly false, email is definitely free.
    }

    // 2. Fallback: Check profiles table if RPC doesn't exist
    const { data: prof, error: e1 } = await window.SBClient
      .from('profiles')
      .select('email')
      .eq('email', emailLower)
      .maybeSingle();

    if (prof && prof.email) {
      console.log('[Store] Match found in profiles');
      return true;
    }

    if (e1 && e1.code !== 'PGRST116' && e1.code !== 'PGRST204') {
      console.warn('[Store] Profiles check error or RLS blocked:', e1.message);
    }

    return false;
  } catch (err) {
    console.error('[Store] Unexpected error in duplicate check:', err);
    return false;
  }
}

// UI Helpers
function _setError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.style.display = msg ? 'block' : 'none';
}
function _clearErrors(prefix) {
  ['name', 'email', 'password', 'confirm', 'general']
    .forEach(f => _setError(prefix + '-err-' + f, ''));
}

const ICON_EYE = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0z"/><circle cx="12" cy="12" r="3"/></svg>`;
const ICON_EYE_OFF = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.52 13.52 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>`;

function togglePasswordVis(inputId, btn) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  btn.innerHTML = show ? ICON_EYE : ICON_EYE_OFF;
}
window.togglePasswordVis = togglePasswordVis;

// Modal Controls
function openLoginModal() {
  const modal = document.getElementById('loginModal');
  if (modal) {
    _clearErrors('login');
    modal.classList.add('open');
  } else {
    window.location.href = 'login.html';
  }
}
function closeLoginModal() {
  const modal = document.getElementById('loginModal');
  if (modal) modal.classList.remove('open');
}

function openRegisterModal() {
  const modal = document.getElementById('registerModal');
  if (modal) {
    _clearErrors('reg');
    const regUI = document.getElementById('registerScreen');
    const otpUI = document.getElementById('otpScreen');
    if (regUI) regUI.style.display = 'block';
    if (otpUI) otpUI.style.display = 'none';
    const sBtn = document.getElementById('registerSubmitBtn');
    if (sBtn) { sBtn.textContent = "Create Account"; sBtn.disabled = false; }
    const bar = document.getElementById('strengthBar');
    if (bar) bar.style.display = 'none';
    modal.classList.add('open');
  } else {
    window.location.href = 'register.html';
  }
}
function closeRegisterModal() {
  const modal = document.getElementById('registerModal');
  if (modal) {
    modal.classList.remove('open');
    const regUI = document.getElementById('registerScreen');
    const otpUI = document.getElementById('otpScreen');
    if (regUI) regUI.style.display = 'block';
    if (otpUI) otpUI.style.display = 'none';
    const sBtn = document.getElementById('registerSubmitBtn');
    if (sBtn) { sBtn.textContent = "Create Account"; sBtn.disabled = false; }
    const bar = document.getElementById('strengthBar');
    if (bar) bar.style.display = 'none';
  }
}

function switchToRegister() { closeLoginModal(); openRegisterModal(); }
function switchToLogin() { closeRegisterModal(); openLoginModal(); }

// UI Screen Switching (for login.html integrated screens)
function showAuthScreen(screenId) {
  const screens = document.querySelectorAll('.auth-screen');
  screens.forEach(s => s.classList.remove('active'));
  const target = document.getElementById(screenId);
  if (target) target.classList.add('active');

  // Clear any errors
  _setError('login-err-general', '');
  _setError('forgot-err-email', '');
  _setError('reset-err-otp', '');
  _setError('reset-err-password', '');
  _setError('reset-err-confirm', '');
}
window.showAuthScreen = showAuthScreen;

let currentOtp = null;
let currentRegData = null;

async function handleRegister(e) {
  e.preventDefault();
  _clearErrors('reg');

  const name = (document.getElementById('regName')?.value || '').trim();
  const email = (document.getElementById('regEmail')?.value || '').trim().toLowerCase();
  const password = (document.getElementById('regPassword')?.value || '').trim();
  const confirm = (document.getElementById('regConfirm')?.value || '').trim();

  let valid = true;
  if (!name) { _setError('reg-err-name', 'Name is required.'); valid = false; }

  if (!email) {
    _setError('reg-err-email', 'Email is required.');
    valid = false;
  } else if (!email.includes('@')) {
    _setError('reg-err-email', 'Email must contain "@" symbol.');
    valid = false;
  } else if (!_validEmail(email)) {
    _setError('reg-err-email', 'Enter a valid email address.');
    valid = false;
  } else {
    // If format is valid, check if taken
    const taken = await _isEmailTaken(email);
    if (taken) {
      _setError('reg-err-email', 'This email is already registered.');
      valid = false;
    }
  }

  if (!password) { _setError('reg-err-password', 'Password is required.'); valid = false; }
  else if (password.length < 6) { _setError('reg-err-password', 'Password must be at least 6 characters.'); valid = false; }
  if (!confirm) { _setError('reg-err-confirm', 'Please confirm your password.'); valid = false; }
  else if (password !== confirm) { _setError('reg-err-confirm', 'Passwords do not match.'); valid = false; }
  if (!valid) return;

  currentOtp = Math.floor(10000000 + Math.random() * 90000000).toString();
  currentRegData = { name, email, password };

  const submitBtn = document.getElementById('registerSubmitBtn');
  if (submitBtn) { submitBtn.textContent = "Sending Code..."; submitBtn.disabled = true; }

  try {
    if (typeof emailjs === 'undefined') throw new Error("EmailJS CDN is not loaded.");

    emailjs.init("z96xC0z0PS53uJLqG");

    await emailjs.send("service_cjgc94l", "template_qo3b0dd", {
      to_email: email,
      email: email,
      user_email: email,
      recipient: email,
      to_name: name,
      name: name,
      user_name: name,
      otp_code: currentOtp,
      code: currentOtp,
      otp: currentOtp
    });

    const regUI = document.getElementById('registerScreen');
    const otpUI = document.getElementById('otpScreen');
    if (regUI && otpUI) {
      regUI.style.display = 'none';
      otpUI.style.display = 'block';
      const dEmail = document.getElementById('displayOtpEmail');
      if (dEmail) dEmail.textContent = email;
      const otpInputs = document.querySelectorAll('.reg-otp');
      otpInputs.forEach(inp => { inp.value = ''; inp.classList.remove('otp-filled'); });
      if (otpInputs[0]) otpInputs[0].focus();
    } else {
      const code = prompt("An 8-digit code was sent to " + email + ". Enter it here:");
      if (code) {
        window._mockOtp = code;
        verifyOTP();
      } else {
        if (submitBtn) { submitBtn.textContent = "Create Account"; submitBtn.disabled = false; }
      }
    }
  } catch (err) {
    if (submitBtn) { submitBtn.textContent = "Create Account"; submitBtn.disabled = false; }
    alert("Failed to send OTP via EmailJS. Please ensure your Public Key is correct inside auth-modal.js. Error: " + (err.message || JSON.stringify(err)));
    console.error(err);
  }
}
window.handleRegister = handleRegister;

async function verifyOTP(e) {
  if (e && e.preventDefault) e.preventDefault();
  const inputs = document.querySelectorAll('.reg-otp');
  const token = Array.from(inputs).map(i => i.value).join('');
  _setError('reg-err-otp', '');

  if (token.length < 8) {
    _setError('reg-err-otp', 'Please enter the full 8-digit code.');
    return;
  }

  const code = token || (window._mockOtp || "");

  if (code !== currentOtp) {
    _setError('reg-err-otp', 'Invalid or incorrect code.');
    return;
  }

  if (!currentRegData || !currentRegData.email) {
    _setError('reg-err-otp', 'Registration details missing. Please refresh and try again.');
    return;
  }

  const vBtn = document.getElementById('verifyOtpBtn');
  if (vBtn) { vBtn.textContent = "Verifying..."; vBtn.disabled = true; }

  try {
    if (!window.SBClient) {
      throw new Error("Supabase client is not available. Please refresh.");
    }

    // Generate a highly randomized simulated hash
    const getSimulatedHash = () => {
      const salt = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 11);
      const hash = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 5);
      return `$2a$12$${salt.slice(0, 22)}${hash.slice(0, 31)}`;
    };
    const simulatedHash = getSimulatedHash();

    const { data, error } = await window.SBClient.auth.signUp({
      email: currentRegData.email,
      password: currentRegData.password,
      options: {
        data: {
          name: currentRegData.name,
          email: currentRegData.email,
          role: 'customer',
          password_hash: simulatedHash,
        }
      }
    });

    if (error) {
      if (vBtn) { vBtn.textContent = "Verify & Create Account"; vBtn.disabled = false; }
      _setError('reg-err-otp', error.message || "Registration failed.");
      alert("Registration Error: " + error.message);
      return;
    }

    let user = data?.user;
    if (!user) {
      if (vBtn) { vBtn.textContent = "Verify & Create Account"; vBtn.disabled = false; }
      _setError('reg-err-otp', "Registration failed: Unable to create user.");
      alert("Registration failed: Unable to create user.");
      return;
    }

    // Check if user already exists in auth (identities is empty array when email confirmations enabled)
    if (Array.isArray(user.identities) && user.identities.length === 0) {
      if (vBtn) { vBtn.textContent = "Verify & Create Account"; vBtn.disabled = false; }
      _setError('reg-err-otp', 'This email is already registered. Please sign in instead.');
      alert('This email is already registered. Please sign in instead.');
      return;
    }

    // If Supabase did not return an active session, sign in directly to establish active session
    if (!data.session) {
      try {
        const { data: signInData, error: signInErr } = await window.SBClient.auth.signInWithPassword({
          email: currentRegData.email,
          password: currentRegData.password
        });
        if (!signInErr && signInData?.user) {
          user = signInData.user;
        }
      } catch (signInErr) {
        console.warn("[verifyOTP] Auto sign-in notice:", signInErr);
      }
    }

    // Upsert or update profile record in database to ensure full profile is ready
    try {
      await window.SBClient.from('profiles').upsert({
        id: user.id,
        name: currentRegData.name,
        username: (currentRegData.name || currentRegData.email).split('@')[0],
        email: currentRegData.email,
        role: 'customer',
        password_hash: simulatedHash,
        updated_at: new Date().toISOString()
      });
    } catch (profErr) {
      console.warn("[verifyOTP] Profile upsert notice:", profErr);
    }

    const sessionUser = {
      id: user.id,
      name: currentRegData.name,
      username: (currentRegData.name || currentRegData.email).split('@')[0],
      email: currentRegData.email,
      role: 'customer'
    };

    _setSession(sessionUser);
    localStorage.setItem('user_id', sessionUser.id);
    localStorage.setItem('user_role', sessionUser.role || 'customer');

    if (typeof window.pushAudit === 'function') {
      window.pushAudit({
        type: 'security_account_registered',
        severity: 'info',
        actor: sessionUser.name,
        actorRole: 'customer',
        actorEmail: sessionUser.email,
        target: 'Customer Registration',
        details: `New customer account registered: ${sessionUser.email}`
      });
    }

    if (typeof DB !== 'undefined' && DB.mergeGuestCart) {
      try { DB.mergeGuestCart(); } catch (e) {}
    }

    closeRegisterModal();
    _onAuthChange(sessionUser, 'registered');

    // Check if we are on standalone register/login page or if in modal
    const isModal = !!document.getElementById('registerModal');
    const path = (window.location.pathname || '').toLowerCase();
    const href = (window.location.href || '').toLowerCase();
    const isStandaloneAuthPage = !isModal || path.includes('register') || path.includes('login') || href.includes('register') || href.includes('login');

    if (isStandaloneAuthPage) {
      if (vBtn) vBtn.textContent = "Redirecting...";
      setTimeout(() => {
        window.location.href = 'index.html';
      }, 300);
    } else {
      if (vBtn) { vBtn.textContent = "Verify & Create Account"; vBtn.disabled = false; }
      if (typeof showToast === 'function') showToast('Account created successfully!', 'success');
      if (typeof openCheckout === 'function' && typeof DB !== 'undefined' && DB.getCartCount && DB.getCartCount() > 0) {
        setTimeout(() => { openCheckout(); }, 300);
      }
    }
  } catch (err) {
    if (vBtn) { vBtn.textContent = "Verify & Create Account"; vBtn.disabled = false; }
    _setError('reg-err-otp', err.message || "An unexpected error occurred.");
    alert("An unexpected error occurred during Supabase registration: " + err.message);
    console.error(err);
  }
}
window.verifyOTP = verifyOTP;

function cancelOTP(e) {
  if (e) e.preventDefault();
  const regUI = document.getElementById('registerScreen');
  const otpUI = document.getElementById('otpScreen');
  if (regUI && otpUI) {
    regUI.style.display = 'block';
    otpUI.style.display = 'none';
    const sBtn = document.getElementById('registerSubmitBtn');
    if (sBtn) { sBtn.textContent = "Create Account"; sBtn.disabled = false; }
  }
}
window.cancelOTP = cancelOTP;

// Reset Password Logic
async function handleForgotPassword(e) {
  e.preventDefault();
  const email = (document.getElementById('forgotEmail')?.value || '').trim().toLowerCase();
  _setError('forgot-err-email', '');

  if (!email || !_validEmail(email)) {
    _setError('forgot-err-email', 'Please enter a valid email address.');
    return;
  }

  const btn = document.getElementById('forgotSubmitBtn');
  if (btn) { btn.textContent = 'Sending Code...'; btn.disabled = true; }

  try {
    const { error } = await window.SBClient.auth.resetPasswordForEmail(email);
    if (error) throw error;

    if (typeof window.pushAudit === 'function') {
      window.pushAudit({
        type: 'security_password_reset_request',
        severity: 'info',
        actor: email,
        actorRole: 'guest',
        actorEmail: email,
        target: 'Password Recovery',
        details: `Password reset verification code requested for ${email}`
      });
    }

    showToast('Verification code sent!', 'success');

    // Switch to OTP screen
    const dEmail = document.getElementById('resetOtpDisplayEmail');
    if (dEmail) dEmail.textContent = email;
    showAuthScreen('otpResetScreen');

    // Focus first OTP box
    setTimeout(() => {
      const first = document.querySelector('.reset-otp[data-index="0"]');
      if (first) first.focus();
    }, 100);
  } catch (err) {
    _setError('forgot-err-email', 'Reset failed: ' + (err.message || 'Check your internet connection.'));
  } finally {
    if (btn) { btn.textContent = 'Send Code'; btn.disabled = false; }
  }
}
window.handleForgotPassword = handleForgotPassword;

async function handleVerifyResetOtp() {
  const email = document.getElementById('forgotEmail')?.value.trim().toLowerCase();
  const inputs = document.querySelectorAll('.reset-otp');
  const token = Array.from(inputs).map(i => i.value).join('');
  _setError('reset-err-otp', '');

  if (token.length < 8) {
    _setError('reset-err-otp', 'Please enter the full 8-digit code.');
    return;
  }

  const btn = document.getElementById('verifyResetOtpBtn');
  if (btn) { btn.textContent = 'Verifying...'; btn.disabled = true; }

  try {
    const { error } = await window.SBClient.auth.verifyOtp({
      email,
      token,
      type: 'recovery'
    });

    if (error) throw error;

    showToast('Code verified!', 'success');
    if (typeof window.pushAudit === 'function') {
      window.pushAudit({
        type: 'security_otp_success',
        severity: 'info',
        actor: email,
        actorRole: 'guest',
        actorEmail: email,
        target: 'Password Recovery OTP',
        details: `Password reset OTP code verified successfully for ${email}`
      });
    }
    showAuthScreen('resetPasswordScreen');
  } catch (err) {
    if (typeof window.pushAudit === 'function') {
      window.pushAudit({
        type: 'security_otp_failed',
        severity: 'security',
        actor: email,
        actorRole: 'guest',
        actorEmail: email,
        target: 'Password Recovery OTP',
        details: `Failed OTP recovery attempt for ${email}`
      });
    }
    _setError('reset-err-otp', 'Invalid or expired code. Please try again.');
  } finally {
    if (btn) { btn.textContent = 'Verify & Continue'; btn.disabled = false; }
  }
}
window.handleVerifyResetOtp = handleVerifyResetOtp;

async function handleUpdatePassword(e) {
  e.preventDefault();
  const password = (document.getElementById('resetPassword')?.value || '').trim();
  const confirm = (document.getElementById('resetConfirm')?.value || '').trim();
  _setError('reset-err-password', '');
  _setError('reset-err-confirm', '');

  if (!password || password.length < 6) {
    _setError('reset-err-password', 'Password must be at least 6 characters.');
    return;
  }
  if (password !== confirm) {
    _setError('reset-err-confirm', 'Passwords do not match.');
    return;
  }

  const btn = document.getElementById('resetSubmitBtn');
  if (btn) { btn.textContent = 'Updating...'; btn.disabled = true; }

  try {
    const { error } = await window.SBClient.auth.updateUser({ password });
    if (error) throw error;

    showToast('Password updated successfully! Redirecting to login...', 'success');

    if (typeof window.pushAudit === 'function') {
      window.pushAudit({
        type: 'security_password_updated',
        severity: 'security',
        actor: 'User',
        actorRole: 'customer',
        target: 'Password Recovery',
        details: 'Password was updated successfully via password recovery'
      });
    }

    // Wait briefly and logout then redirect to login screen
    setTimeout(async () => {
      await handleLogout();
      showAuthScreen('loginScreen');
      if (btn) { btn.textContent = 'Update Password'; btn.disabled = false; }
    }, 2000);
  } catch (err) {
    _setError('reset-err-password', 'Failed to update password: ' + err.message);
    if (btn) { btn.textContent = 'Update Password'; btn.disabled = false; }
  }
}
window.handleUpdatePassword = handleUpdatePassword;

// Login Logic
async function handleLogin(e) {
  e.preventDefault();
  _clearErrors('login');

  const email = (document.getElementById('loginEmail')?.value || '').trim().toLowerCase();
  const password = (document.getElementById('loginPassword')?.value || '').trim();

  let valid = true;
  if (!email) {
    _setError('login-err-email', 'Email is required.');
    valid = false;
  } else if (!email.includes('@')) {
    _setError('login-err-email', 'Email must contain "@" symbol.');
    valid = false;
  } else if (!_validEmail(email)) {
    _setError('login-err-email', 'Enter a valid email address.');
    valid = false;
  }
  if (!password) { _setError('login-err-password', 'Password is required.'); valid = false; }
  if (!valid) return;

  try {
    const { data, error } = await window.SBClient.auth.signInWithPassword({ email, password });

    if (error) {
      if (typeof window.pushAudit === 'function') {
        window.pushAudit({
          type: 'security_login_failed',
          severity: 'security',
          actor: email,
          actorRole: 'guest',
          actorEmail: email,
          target: 'Authentication Portal',
          details: 'Failed sign-in attempt: ' + (error.message || 'Incorrect credentials')
        });
      }
      let errorMsg = error.message || 'Incorrect email or password.';
      if (errorMsg.toLowerCase().includes('invalid login credentials')) {
        errorMsg += ' If you recently updated your account email, please ensure you confirmed the verification link sent to your inbox.';
      }
      if (document.getElementById('login-err-general')) {
        _setError('login-err-general', errorMsg);
      } else {
        alert("Login Error: " + errorMsg);
      }
      return;
    }

    const user = data?.user;
    if (!user) {
      alert("Login failed: Unable to retrieve user info. Check your email verification.");
      return;
    }

    let role = 'customer';
    let name = user.user_metadata?.name || '';
    let username = '';
    if (typeof getSupabaseProfile === 'function') {
      let profile = null;
      try {
        profile = await getSupabaseProfile();
      } catch (profErr) {
        console.warn("[Login] Error retrieving profile:", profErr);
      }

      if (!profile) {
        try {
          await window.SBClient.from('profiles').upsert({
            id: user.id,
            name: name || user.email?.split('@')[0] || 'Customer',
            username: (name || user.email || 'user').split('@')[0],
            email: user.email,
            role: role,
            updated_at: new Date().toISOString()
          });
          profile = await getSupabaseProfile();
        } catch (upsertErr) {
          console.warn("[Login] Auto-create profile notice:", upsertErr);
        }
      }

      if (profile) {
        role = profile.role || role;
        name = profile.name || name;
        username = profile.username || '';
      }
    }

    if (!username) {
      username = (name || user.email || 'user').split('@')[0];
    }
    if (!name) {
      name = user.user_metadata?.name || username;
    }

    const sessionUser = {
      id: user.id,
      name: name,
      username: username,
      email: user.email,
      role: role
    };

    // Save to localStorage for external components (Realtime sync, etc.)
    localStorage.setItem('user_id', user.id);
    localStorage.setItem('user_role', role);
    _setSession(sessionUser); // Ensure session is persisted to localStorage

    if (typeof window.pushAudit === 'function') {
      window.pushAudit({
        type: 'security_login_success',
        severity: 'info',
        actor: sessionUser.name,
        actorRole: sessionUser.role,
        actorEmail: sessionUser.email,
        target: 'Authentication Portal',
        details: `Successful sign-in as [${sessionUser.role.toUpperCase()}]`
      });
    }

    if (typeof DB !== 'undefined' && DB.mergeGuestCart) DB.mergeGuestCart();

    _onAuthChange(sessionUser, 'loggedin');

    // Close modal immediately for instant feedback
    closeLoginModal();

    // Pull data in background so UI updates now
    if (typeof SB !== 'undefined') SB.pull().then(_fullReRender);

    // If on auth pages, redirect to home.
    const path = (window.location.pathname || '').toLowerCase();
    const href = (window.location.href || '').toLowerCase();
    const isAuthPage = path.includes('login') || path.includes('register') || href.includes('login') || href.includes('register');

    if (isAuthPage) {
      setTimeout(() => { window.location.href = 'index.html'; }, 300);
    }
  } catch (err) {
    alert("An unexpected error occurred during login: " + err.message);
    console.error(err);
  }
}
window.handleLogin = handleLogin;

// Logout Logic
async function handleLogout() {
  const currentSess = _getSession();
  if (typeof window.pushAudit === 'function') {
    window.pushAudit({
      type: 'security_logout',
      severity: 'info',
      actor: currentSess?.name || currentSess?.email || 'User',
      actorRole: currentSess?.role || 'customer',
      actorEmail: currentSess?.email || '',
      target: 'Authentication Portal',
      details: 'User signed out from application'
    });
  }

  if (window.SBClient) {
    await window.SBClient.auth.signOut();
  }
  _clearSession();

  // Always redirect to login page upon logout
  window.location.href = 'login.html';
}
window.handleLogout = handleLogout;

// Auth Change Handler
function _onAuthChange(user, action) {
  _updateAuthNav(user);
  if (action === 'loggedin' || action === 'registered') {
    const welcomeMsg = action === 'registered' ? ('Welcome to Digispex, ' + user.name + '!') : ('Welcome back, ' + user.name + '!');
    if (typeof showToast === 'function') showToast(welcomeMsg, 'success');
    if (typeof NOTIFY !== 'undefined' && NOTIFY.initRealtimeSync) {
      NOTIFY.initRealtimeSync(
        () => {
          if (typeof renderOrders === 'function') renderOrders();
          if (typeof renderNav === 'function') renderNav();
        },
        (order) => {
          if (typeof handleRealtimeOrderUpdate === 'function') {
            handleRealtimeOrderUpdate(order);
          } else {
            window.dispatchEvent(new CustomEvent('ds_order_updated', { detail: order }));
          }
        },
        (msg) => {
          if (typeof handleIncomingRealtimeMessage === 'function') {
            handleIncomingRealtimeMessage(msg);
          }
        }
      );
    }
  }
  if (action === 'loggedout') {
    if (typeof showToast === 'function') showToast('You have been logged out.', 'success');
  }
}

// UI Sync
function _updateAuthNav(user) {
  const guestArea = document.getElementById('navAuthGuest');
  const userArea = document.getElementById('navAuthUser');
  const userLabel = document.getElementById('navUserLabel');
  const bellWrap = document.getElementById('notifBellWrap');
  const msgBtn = document.getElementById('navMsgBtn');
  const ordersTab = document.getElementById('navOrdersTab');
  const wishlistTab = document.getElementById('navWishlistTab');

  if (!guestArea || !userArea) return;

  // Always clean up admin panel button
  const existingPanelBtn = document.getElementById('navPanelBtn');
  if (existingPanelBtn) existingPanelBtn.remove();

  if (user) {
    guestArea.style.display = 'none';
    userArea.style.display = 'flex';
    if (userLabel) userLabel.textContent = user.username || user.name;
    
    const sideLabel = document.getElementById('sidebarUserLabel');
    if (sideLabel) sideLabel.textContent = user.username || user.name;

    const navAvatar = document.getElementById('navUserAvatar');
    const sideAvatar = document.getElementById('sidebarUserAvatar');
    const localAvatar = localStorage.getItem('ds_avatar_' + user.id);
    if (navAvatar) navAvatar.src = localAvatar || 'assets/default-avatar.png';
    if (sideAvatar) sideAvatar.src = localAvatar || 'assets/default-avatar.png';

    if (user.role === 'admin' || user.role === 'owner') {
      const panelBtn = document.createElement('a');
      panelBtn.id = 'navPanelBtn';
      panelBtn.className = 'nav-auth-btn nav-login-btn';
      panelBtn.style.cssText = 'background:rgba(124,58,237,0.18);color:#a78bfa;border-color:rgba(124,58,237,0.4);';
      panelBtn.href = user.role === 'admin' ? 'admin.html' : 'owner.html';
      panelBtn.textContent = user.role === 'admin' ? 'Admin Panel' : 'Owner Panel';
      userArea.insertBefore(panelBtn, userArea.firstChild);
    }
    if (bellWrap) bellWrap.style.display = '';
    if (msgBtn) msgBtn.style.display = 'flex';
    if (ordersTab) ordersTab.style.display = '';
    if (wishlistTab) wishlistTab.style.display = '';
    const cartBtnIn = document.getElementById('navCartBtn');
    if (cartBtnIn) cartBtnIn.style.display = '';

    if (typeof DB !== 'undefined') DB.init();
    if (typeof _renderMsgBadge === 'function') _renderMsgBadge();
    if (typeof _refreshBell === 'function') _refreshBell();
    if (typeof _reloadWishlist === 'function') _reloadWishlist();
    if (typeof _updateWishlistBadge === 'function') _updateWishlistBadge();
  } else {
    guestArea.style.display = 'flex';
    userArea.style.display = 'none';
    if (bellWrap) bellWrap.style.display = 'none';
    if (msgBtn) msgBtn.style.display = 'none';
    if (ordersTab) ordersTab.style.display = 'none';
    if (wishlistTab) wishlistTab.style.display = '';
    const cartBtn = document.getElementById('navCartBtn');
    if (cartBtn) cartBtn.style.display = 'none';
    const wlOpt = document.getElementById('sortWishlistOption');
    if (wlOpt) wlOpt.style.display = 'none';
    if (typeof _reloadWishlist === 'function') _reloadWishlist();
    const cartCountEl = document.getElementById('cartCount');
    if (cartCountEl) cartCountEl.textContent = '0';

    const activePage = document.querySelector('.page.active');
    if (activePage && (activePage.id === 'page-orders' || activePage.id === 'page-wishlist' || activePage.id === 'page-cart') && typeof showPage === 'function') {
      showPage('home');
    }
  }

  // Ensure all UI components sync with the new state immediately
  if (typeof renderNav === 'function') renderNav();
  if (typeof renderCart === 'function') renderCart();
  if (typeof renderOrders === 'function') renderOrders();
  if (typeof renderStore === 'function') renderStore();
}


// Full UI Re-render (called after Supabase data pull completes)
function _fullReRender() {
  if (typeof renderDeals === 'function') {
    try { renderDeals(); } catch (e) { }
  }
  if (typeof renderStore === 'function') renderStore();
  if (typeof renderNav === 'function') renderNav();
  if (typeof renderCart === 'function') renderCart();
  if (typeof renderFeaturedPackages === 'function') renderFeaturedPackages();
  if (typeof renderAllPackages === 'function') {
    const pkgPage = document.getElementById('page-packages');
    if (pkgPage && pkgPage.classList.contains('active')) renderAllPackages();
  }
  if (typeof renderLaptops === 'function') {
    const laptopPage = document.getElementById('page-laptops');
    if (laptopPage && laptopPage.classList.contains('active')) renderLaptops();
  }
  if (typeof renderBuilder === 'function') {
    const builderPage = document.getElementById('page-builder');
    if (builderPage && builderPage.classList.contains('active')) renderBuilder();
  }
  if (typeof renderOrders === 'function') {
    const ordersPage = document.getElementById('page-orders');
    if (ordersPage && ordersPage.classList.contains('active')) renderOrders();
  }
  if (typeof renderWishlistPage === 'function') {
    const wlPage = document.getElementById('page-wishlist');
    if (wlPage && wlPage.classList.contains('active')) renderWishlistPage();
  }
}

// Initialize Auth (Runs on load)
async function initAuth() {
  try {
    /* Check Supabase session */
    if (!window.SBClient) throw new Error("Supabase is not initialized.");
    const { data: { session }, error } = await window.SBClient.auth.getSession();
    if (error) throw error;

    if (session && session.user) {
      const user = session.user;

      let role = 'customer';
      let name = user.user_metadata?.name || '';
      let username = '';
      if (typeof getSupabaseProfile === 'function') {
        let profile = null;
        try {
          profile = await getSupabaseProfile();
        } catch (profErr) {
          console.warn("[Auth] Profile fetch exception:", profErr);
        }

        if (profile) {
          role = profile.role || role;
          name = profile.name || name;
          username = profile.username || '';
        } else {
          // If profile row doesn't exist yet, auto-create it with metadata
          try {
            await window.SBClient.from('profiles').upsert({
              id: user.id,
              name: name || user.email?.split('@')[0] || 'Customer',
              username: (name || user.email || 'user').split('@')[0],
              email: user.email,
              role: role,
              updated_at: new Date().toISOString()
            });
          } catch (e) {
            console.warn('[Auth] Profile creation notice:', e);
          }
        }
      }

      if (!username) {
        username = (name || user.email || 'user').split('@')[0];
      }
      if (!name) {
        name = user.user_metadata?.name || username;
      }

      const sessionUser = {
        id: user.id,
        name: name,
        username: username,
        email: user.email,
        role: role
      };
      _setSession(sessionUser);

      // Sync data (Background pull if cache exists)
      const hasCache = !!localStorage.getItem('ds_custom_products');
      if (typeof SB !== 'undefined') {
        if (hasCache) {
          SB.pull().then(_fullReRender).catch(e => { console.warn('[Auth] Background pull failed:', e); _fullReRender(); });
        } else {
          try { await SB.pull(); } catch (e) { console.warn('[Auth] Blocking pull failed:', e); }
        }
      }

      _updateAuthNav(sessionUser);
    } else {
      const cached = _getSession();
      if (cached && cached.id) {
        _updateAuthNav(cached);
      } else {
        _clearSession();
        _updateAuthNav(null);
      }

      // Public data sync
      const hasCache = !!localStorage.getItem('ds_custom_products');
      if (typeof SB !== 'undefined') {
        if (hasCache) {
          SB.pull().then(_fullReRender).catch(e => { console.warn('[Auth] Background pull failed:', e); _fullReRender(); });
        } else {
          try { await SB.pull(); } catch (e) { console.warn('[Auth] Blocking pull failed:', e); }
        }
      }
    }
  } catch (err) {
    console.error("Auth Session Check Failed:", err);
    _clearSession();
    if (typeof window !== "undefined" && window.location.href.indexOf('file://') === 0 && !window.location.href.includes('index.html')) {
      console.warn("Local file test detected. Ignored auth fetch failure.");
    }
  }

  if (typeof renderNav === 'function') renderNav();

  // Full re-render after data is available
  _fullReRender();

  // REAL-TIME AUTH LISTENER (Fixes 'deployed' sync issues)
  if (window.SBClient) {
    window.SBClient.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        _clearSession();
        _updateAuthNav(null);
        _fullReRender();
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        if (session && session.user) {
          const prev = _getSession() || {};
          const user = session.user;
          // Preserve existing session profile details (username, name, role)
          const sessionUser = {
            id: user.id,
            name: prev.name || user.user_metadata?.name || '',
            username: prev.username || (prev.name || user.user_metadata?.name || user.email || 'user').split('@')[0],
            email: user.email || prev.email || '',
            role: prev.role || 'customer'
          };
          if (user.new_email) {
            sessionUser.pending_email = user.new_email;
          } else if (prev.pending_email && user.email === prev.pending_email) {
            delete sessionUser.pending_email;
          } else if (prev.pending_email) {
            sessionUser.pending_email = prev.pending_email;
          }
          _setSession(sessionUser);
          _updateAuthNav(sessionUser);
        }
      }
    });
  }

  // Redirect admin/owner away from store pages
  const user = getCurrentUser();
  if (user && (user.role === 'admin' || user.role === 'owner')) {
    const path = window.location.pathname;
    const page = path.split('/').pop() || 'index.html';
    const isStorePage = ['index.html', 'login.html', 'register.html'].includes(page) || path === '/';

    if (isStorePage) {
      if (user.role === 'admin') window.location.href = 'admin.html';
      else if (user.role === 'owner') window.location.href = 'owner.html';
    }
  }

  // Event Listeners
  ['loginModal', 'registerModal'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('click', ev => {
      if (ev.target === el) el.classList.remove('open');
    });
  });

  // Keyboard Shortcuts
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape') return;
    closeLoginModal();
    closeRegisterModal();
  });

  // Strict Numeric-Only OTP Input Handling (Reset & Registration)
  function setupOtpInputs(selector) {
    const inputs = document.querySelectorAll(selector);
    if (!inputs.length) return;

    inputs.forEach((input, idx) => {
      // 1. Block letters, symbols, spaces on keydown
      input.addEventListener('keydown', (e) => {
        // Allow navigation and modifier combinations (Ctrl/Cmd/Alt)
        const allowedKeys = [
          'Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
          'Home', 'End', 'Enter', 'Escape'
        ];
        if (allowedKeys.includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) {
          if (e.key === 'Backspace' && !e.target.value && idx > 0) {
            inputs[idx - 1].focus();
          }
          if (e.key === 'Enter') {
            e.preventDefault();
            if (selector.includes('reg-otp')) {
              verifyOTP();
            } else if (selector.includes('reset-otp')) {
              handleVerifyResetOtp();
            }
          }
          return;
        }

        // Only allow digits 0-9; completely block letters and special characters
        if (!/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          return;
        }
      });

      // 2. Prevent non-numeric beforeinput (for virtual keyboards & autofill)
      input.addEventListener('beforeinput', (e) => {
        if (e.data && !/^\d+$/.test(e.data)) {
          e.preventDefault();
        }
      });

      // 3. Clean up input and auto-advance
      input.addEventListener('input', (e) => {
        const cleaned = e.target.value.replace(/\D/g, '').slice(0, 1);
        if (e.target.value !== cleaned) {
          e.target.value = cleaned;
        }

        if (e.target.value) {
          e.target.classList.add('otp-filled');
          if (idx < inputs.length - 1) {
            inputs[idx + 1].focus();
          } else {
            const allFilled = Array.from(inputs).every(inp => (inp.value || '').trim().length === 1);
            if (allFilled) {
              if (selector.includes('reg-otp')) {
                verifyOTP();
              } else if (selector.includes('reset-otp')) {
                handleVerifyResetOtp();
              }
            }
          }
        } else {
          e.target.classList.remove('otp-filled');
        }
      });

      // 4. Handle paste with numeric-only filtering
      input.addEventListener('paste', (e) => {
        e.preventDefault();
        const clipboardData = e.clipboardData || window.clipboardData;
        const text = clipboardData ? clipboardData.getData('text') : '';
        const digits = text.replace(/\D/g, '').slice(0, inputs.length);
        if (!digits) return;

        [...digits].forEach((char, i) => {
          if (inputs[i]) {
            inputs[i].value = char;
            inputs[i].classList.add('otp-filled');
          }
        });

        const focusIndex = Math.min(digits.length, inputs.length - 1);
        if (inputs[focusIndex]) {
          inputs[focusIndex].focus();
        }

        if (digits.length === inputs.length) {
          if (selector.includes('reg-otp')) {
            verifyOTP();
          } else if (selector.includes('reset-otp')) {
            handleVerifyResetOtp();
          }
        }
      });
    });
  }

  setupOtpInputs('.reset-otp');
  setupOtpInputs('.reg-otp');
  setupOtpInputs('.otp-input');

  // Password Strength Meter Listener
  document.querySelectorAll('#regPassword').forEach(inp => {
    inp.addEventListener('input', function () {
      const val = this.value;
      const bar = document.getElementById('strengthBar');
      const fill = document.getElementById('strengthFill');
      const lbl = document.getElementById('strengthLabel');
      if (!bar || !fill || !lbl) return;
      if (!val) { bar.style.display = 'none'; return; }
      bar.style.display = 'block';

      let score = 0;
      if (val.length >= 6) score++;
      if (val.length >= 10) score++;
      if (/[A-Z]/.test(val)) score++;
      if (/[0-9]/.test(val)) score++;
      if (/[^A-Za-z0-9]/.test(val)) score++;

      const levels = [
        { w: '20%', color: '#ef4444', text: 'Very weak' },
        { w: '40%', color: '#f97316', text: 'Weak' },
        { w: '60%', color: '#eab308', text: 'Fair' },
        { w: '80%', color: '#22c55e', text: 'Strong' },
        { w: '100%', color: '#10b981', text: 'Very strong' },
      ];
      const lvl = levels[Math.min(score, 4)];
      fill.style.width = lvl.w;
      fill.style.background = lvl.color;
      lbl.textContent = lvl.text;
      lbl.style.color = lvl.color;
    });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => setTimeout(initAuth, 0));
} else {
  setTimeout(initAuth, 0);
}