/**
 * ChargeUA — Модуль керування темою оформлення (Dark / Light Mode)
 * Зберігає вибір користувача в localStorage ('chargeua-theme') та синхронізує UI.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'chargeua-theme';
  const DARK_CLASS = 'dark';
  const LIGHT_THEME_COLOR = '#005EC9';
  const DARK_THEME_COLOR = '#0B132B';

  function getStoredTheme() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
    } catch (_) {
      // localStorage може бути заблокований у приватному режимі
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  function saveTheme(theme) {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch (_) {
      // Ігноруємо помилку квоти або доступу до сховища
    }
  }

  function updateToggleButtons(isDark) {
    const buttons = document.querySelectorAll('[data-theme-toggle], #theme-toggle');
    buttons.forEach((btn) => {
      btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
      btn.setAttribute(
        'aria-label',
        isDark ? 'Увімкнути світлу тему' : 'Увімкнути темну тему'
      );
      btn.setAttribute(
        'title',
        isDark ? 'Світла тема' : 'Темна тема'
      );

      const iconEl = btn.querySelector('[data-theme-icon]');
      if (iconEl) {
        iconEl.className = isDark
          ? 'fa-solid fa-sun'
          : 'fa-solid fa-moon';
      }

      const labelEl = btn.querySelector('[data-theme-label]');
      if (labelEl) {
        labelEl.textContent = isDark ? 'Світла' : 'Темна';
      }
    });
  }

  function applyTheme(theme) {
    const isDark = theme === 'dark';
    const root = document.documentElement;
    if (isDark) {
      root.classList.add(DARK_CLASS);
      root.setAttribute('data-theme', 'dark');
    } else {
      root.classList.remove(DARK_CLASS);
      root.setAttribute('data-theme', 'light');
    }

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isDark ? DARK_THEME_COLOR : LIGHT_THEME_COLOR);
    }

    updateToggleButtons(isDark);

    try {
      window.dispatchEvent(new CustomEvent('chargeua:themechange', { detail: { theme } }));
    } catch (_) {
      // Fallback для старих рушіїв
    }
  }

  // Застосовуємо тему одразу при завантаженні модуля
  applyTheme(getStoredTheme());

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(getStoredTheme());

    const buttons = document.querySelectorAll('[data-theme-toggle], #theme-toggle');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTheme = document.documentElement.classList.contains(DARK_CLASS)
          ? 'light'
          : 'dark';
        saveTheme(nextTheme);
        applyTheme(nextTheme);
      });
    });
  });

  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY && (event.newValue === 'dark' || event.newValue === 'light')) {
      applyTheme(event.newValue);
    }
  });
})();
