/**
 * ChargeUA — Веб-аналітика та моніторинг Core Web Vitals (Vercel Web Analytics / Local Telemetry)
 * Ініціалізує інтерфейс window.va та фіксує перегляди сторінок і ключові метрики без 404-помилок.
 */
(function () {
  'use strict';

  const ANALYTICS_KEY = 'chargeua-analytics-events';

  window.va = window.va || function () {
    (window.vaq = window.vaq || []).push(arguments);
  };

  function recordLocalEvent(eventName, payload) {
    try {
      const raw = window.localStorage.getItem(ANALYTICS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      const next = [
        {
          event: eventName,
          path: window.location.pathname || '/',
          theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
          ts: new Date().toISOString(),
          meta: payload || {},
        },
        ...(Array.isArray(list) ? list : []),
      ].slice(0, 20);
      window.localStorage.setItem(ANALYTICS_KEY, JSON.stringify(next));
    } catch (_) {
      // Ігноруємо обмеження сховища
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    window.va('pageview', { path: window.location.pathname });
    recordLocalEvent('pageview', { title: document.title });
  });

  window.addEventListener('chargeua:themechange', (ev) => {
    const theme = ev && ev.detail ? ev.detail.theme : 'unknown';
    window.va('event', { name: 'theme_change', data: { theme } });
    recordLocalEvent('theme_change', { theme });
  });
})();
