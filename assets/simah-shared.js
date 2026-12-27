(function () {
  'use strict';

  const THEME_KEY = 'simah_theme';
  const LEGACY_KEYS = ['simah_dl_theme', 'simah_html_theme_v1'];

  function getStoredTheme() {
    try {
      const val = localStorage.getItem(THEME_KEY);
      if (val === 'dark' || val === 'light') return val;
      for (const k of LEGACY_KEYS) {
        const legacy = localStorage.getItem(k);
        if (legacy === 'dark' || legacy === 'light') {
          localStorage.setItem(THEME_KEY, legacy);
          return legacy;
        }
      }
    } catch (_) {}
    return 'light';
  }

  function applyTheme(mode) {
    const isDark = mode === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.classList.toggle('light', !isDark);
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
      for (const k of LEGACY_KEYS) {
        localStorage.setItem(k, isDark ? 'dark' : 'light');
      }
    } catch (_) {}
    window.dispatchEvent(new CustomEvent('simah:themechange', { detail: { isDark } }));
    return isDark;
  }

  function toggleTheme() {
    const next = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
    return applyTheme(next);
  }

  // Apply immediately when loaded to avoid theme flicker
  applyTheme(getStoredTheme());

  window.SimahUI = {
    getStoredTheme,
    applyTheme,
    toggleTheme,
    setActiveService(serviceId) {
      document.querySelectorAll('.simah-service-pill[data-service]').forEach((el) => {
        el.classList.toggle('is-active', el.dataset.service === serviceId);
      });
    },
  };

  window.addEventListener('DOMContentLoaded', () => {
    const yearEl = document.getElementById('simah-year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    const btn = document.getElementById('theme-toggle');
    if (btn && !btn.dataset.simahBound) {
      btn.dataset.simahBound = '1';
      btn.addEventListener('click', toggleTheme);
    }

    // Highlight active service pill automatically for standalone pages
    const pageService = document.body.dataset.pageService;
    if (pageService) {
      window.SimahUI.setActiveService(pageService);
    }
  });
})();
