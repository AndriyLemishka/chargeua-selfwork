/**
 * ChargeUA — Модуль динамічного рендерингу таймлайну та FAQ з data.json
 * Використовується на сторінках about.html та contacts.html.
 * Безпечне створення вузлів DOM через createElement та textContent.
 */
(function () {
  'use strict';

  const DATA_URL = 'assets/data/data.json';

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function renderTimeline(container, milestones) {
    if (!container || !Array.isArray(milestones)) return;
    container.textContent = '';

    milestones.forEach((item) => {
      const card = el(
        'article',
        'relative rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm'
      );
      const yearBadge = el(
        'span',
        'inline-block px-3 py-1 rounded-full text-xs font-extrabold bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-sky-300 mb-3',
        item.year
      );
      const title = el('h3', 'text-base font-bold text-slate-900 dark:text-white mb-2', item.title);
      const desc = el('p', 'text-sm text-slate-600 dark:text-slate-300 leading-relaxed', item.description);

      card.appendChild(yearBadge);
      card.appendChild(title);
      card.appendChild(desc);
      container.appendChild(card);
    });
  }

  function renderFaq(container, faqItems, categoryFilter) {
    if (!container || !Array.isArray(faqItems)) return;
    container.textContent = '';

    const items = categoryFilter
      ? faqItems.filter((f) => categoryFilter.includes(f.category))
      : faqItems;

    items.forEach((item, idx) => {
      const panelId = `faq-panel-${item.id || idx}`;
      const wrapper = el(
        'article',
        'rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden transition-colors'
      );

      const trigger = el(
        'button',
        'w-full min-h-[52px] px-5 py-4 text-left flex items-center justify-between gap-4 font-semibold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600'
      );
      trigger.type = 'button';
      trigger.setAttribute('aria-expanded', idx === 0 ? 'true' : 'false');
      trigger.setAttribute('aria-controls', panelId);

      const leftWrap = el('span', 'flex items-center gap-3 min-w-0');
      const catTag = el(
        'span',
        'inline-block shrink-0 px-2 py-1 rounded-md text-[11px] font-bold text-center bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-sky-300',
        item.category
      );
      catTag.style.minWidth = '96px';
      const qText = el('span', 'text-sm sm:text-base leading-snug', item.question);
      leftWrap.appendChild(catTag);
      leftWrap.appendChild(qText);

      const chevron = el(
        'i',
        idx === 0
          ? 'fa-solid fa-chevron-down shrink-0 text-xs text-slate-500 dark:text-slate-400 transition-transform rotate-180'
          : 'fa-solid fa-chevron-down shrink-0 text-xs text-slate-500 dark:text-slate-400 transition-transform'
      );
      chevron.setAttribute('aria-hidden', 'true');

      trigger.appendChild(leftWrap);
      trigger.appendChild(chevron);

      const answerPanel = el(
        'div',
        idx === 0
          ? 'px-5 pb-4 pt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800'
          : 'hidden px-5 pb-4 pt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800',
        item.answer
      );
      answerPanel.id = panelId;

      trigger.addEventListener('click', () => {
        const expanded = trigger.getAttribute('aria-expanded') === 'true';
        trigger.setAttribute('aria-expanded', expanded ? 'false' : 'true');
        answerPanel.classList.toggle('hidden', expanded);
        chevron.classList.toggle('rotate-180', !expanded);
      });

      wrapper.appendChild(trigger);
      wrapper.appendChild(answerPanel);
      container.appendChild(wrapper);
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const timelineEl = document.getElementById('about-timeline');
    const faqEl = document.getElementById('faq-list');
    if (!timelineEl && !faqEl) return;

    try {
      const response = await fetch(DATA_URL, { cache: 'no-cache' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      if (timelineEl) {
        renderTimeline(timelineEl, data.milestones);
      }
      if (faqEl) {
        const filterAttr = faqEl.getAttribute('data-faq-categories');
        const filterList = filterAttr ? filterAttr.split(',').map((s) => s.trim()) : null;
        renderFaq(faqEl, data.faq, filterList);
      }
    } catch (err) {
      if (faqEl) {
        faqEl.textContent = '';
        faqEl.appendChild(
          el(
            'p',
            'text-sm text-rose-600 dark:text-rose-400 p-4 rounded-xl border border-rose-200 dark:border-rose-800',
            `Не вдалося завантажити дані FAQ із data.json (${err.message}).`
          )
        );
      }
    }
  });
})();
