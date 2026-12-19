/* ==========================================================================
   SANATANI AUTOLIKES — shared frontend utilities
   ========================================================================== */

const App = (() => {
  let brandConfig = null;

  /* ---------------- Toasts ---------------- */
  function toast(message, type = 'success', duration = 4500) {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      document.body.appendChild(container);
    }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), duration);
  }

  /* ---------------- Fetch wrapper ---------------- */
  async function api(path, options = {}) {
    const res = await fetch(path, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    let data = {};
    try { data = await res.json(); } catch (e) { /* non-JSON response */ }
    if (!res.ok) {
      const err = new Error(data.error || 'Something went wrong. Please try again.');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  /* ---------------- Theme ---------------- */
  function initTheme() {
    const saved = localStorage.getItem('sal_theme');
    if (saved) document.documentElement.setAttribute('data-theme', saved);
    const toggle = document.getElementById('theme-toggle');
    if (toggle) {
      toggle.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
        const next = current === 'light' ? 'dark' : 'light';
        if (next === 'light') {
          document.documentElement.setAttribute('data-theme', 'light');
        } else {
          document.documentElement.removeAttribute('data-theme');
        }
        localStorage.setItem('sal_theme', next);
      });
    }
  }

  /* ---------------- Mobile nav ---------------- */
  function initMobileNav() {
    const btn = document.getElementById('mobile-menu-btn');
    const menu = document.getElementById('mobile-menu');
    if (!btn || !menu) return;

    const closeMenu = () => {
      menu.classList.add('hidden');
      btn.setAttribute('aria-expanded', 'false');
    };
    const openMenu = () => {
      menu.classList.remove('hidden');
      btn.setAttribute('aria-expanded', 'true');
    };

    btn.addEventListener('click', () => {
      if (menu.classList.contains('hidden')) openMenu(); else closeMenu();
    });

    // Auto-close the drawer after any navigation link inside it is clicked.
    menu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeMenu);
    });

    // Also close it if the person taps/clicks anywhere outside the menu or button.
    document.addEventListener('click', (e) => {
      if (menu.classList.contains('hidden')) return;
      if (menu.contains(e.target) || btn.contains(e.target)) return;
      closeMenu();
    });
  }

  /* ---------------- Navbar auth-aware rendering ---------------- */
  async function renderAuthNav() {
    const guestSlots = document.querySelectorAll('[data-auth="guest"]');
    const userSlots = document.querySelectorAll('[data-auth="user"]');
    const nameSlots = document.querySelectorAll('[data-user-name]');
    try {
      const session = await api('/api/session');
      if (session.authenticated) {
        guestSlots.forEach((el) => el.classList.add('hidden'));
        userSlots.forEach((el) => el.classList.remove('hidden'));
        nameSlots.forEach((el) => { el.textContent = session.user.fullName.split(' ')[0]; });
      } else {
        guestSlots.forEach((el) => el.classList.remove('hidden'));
        userSlots.forEach((el) => el.classList.add('hidden'));
      }
      return session;
    } catch (e) {
      guestSlots.forEach((el) => el.classList.remove('hidden'));
      userSlots.forEach((el) => el.classList.add('hidden'));
      return { authenticated: false };
    }
  }

  async function requireAuthOrRedirect() {
    const session = await renderAuthNav();
    if (!session.authenticated) {
      window.location.href = '/login.html?redirect=' + encodeURIComponent(window.location.pathname);
    }
    return session;
  }

  async function logout() {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch (e) { /* ignore */ }
    window.location.href = '/index.html';
  }

  function bindLogoutButtons() {
    document.querySelectorAll('[data-action="logout"]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        logout();
      });
    });
  }

  /* ---------------- Brand config (plans, contact info) ---------------- */
  async function getBrandConfig() {
    if (brandConfig) return brandConfig;
    brandConfig = await api('/api/config');
    return brandConfig;
  }

  function formatCurrency(amount) {
    return '₹' + Number(amount).toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function statusBadge(status) {
    const map = {
      pending_payment: ['badge-warning', 'Pending Payment'],
      paid: ['badge-success', 'Payment Successful'],
      failed: ['badge-danger', 'Failed'],
      refunded: ['badge-warning', 'Refunded'],
      pending: ['badge-warning', 'Pending'],
      processing: ['badge-saffron', 'Processing'],
      completed: ['badge-success', 'Completed'],
    };
    const [cls, label] = map[status] || ['badge', status];
    return `<span class="badge ${cls}">${label}</span>`;
  }

  function showFieldError(inputId, message) {
    const input = document.getElementById(inputId);
    const errorEl = document.getElementById(inputId + '-error');
    if (input) input.style.borderColor = 'var(--danger)';
    if (errorEl) { errorEl.textContent = message; errorEl.classList.add('visible'); }
  }

  function clearFieldErrors(formEl) {
    formEl.querySelectorAll('.field-error').forEach((el) => { el.textContent = ''; el.classList.remove('visible'); });
    formEl.querySelectorAll('.input-field').forEach((el) => { el.style.borderColor = ''; });
  }

  function initIcons() {
    if (window.lucide) window.lucide.createIcons();
  }

  function init() {
    initTheme();
    initMobileNav();
    bindLogoutButtons();
    initIcons();
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    toast, api, renderAuthNav, requireAuthOrRedirect, logout,
    getBrandConfig, formatCurrency, formatDate, statusBadge,
    showFieldError, clearFieldErrors, initIcons,
  };
})();
