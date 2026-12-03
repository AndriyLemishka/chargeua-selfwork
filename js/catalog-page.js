/**
 * ChargeUA — Модуль сторінки каталогу станцій, тарифів та планувальника маршруту
 * Асинхронне завантаження assets/data/data.json (fetch/async-await),
 * безпечний DOM-рендеринг через createElement/textContent, захист від Edge Cases і Chart.js.
 */
(function () {
  'use strict';

  const ROUTE_STORAGE_KEY = 'chargeua-route-stops';
  const DATA_URL = 'assets/data/data.json';

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function loadStoredRouteIds() {
    try {
      const raw = window.localStorage.getItem(ROUTE_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch (_) {
      return [];
    }
  }

  function saveStoredRouteIds(ids) {
    try {
      window.localStorage.setItem(ROUTE_STORAGE_KEY, JSON.stringify(ids));
    } catch (_) {
      // Ігноруємо обмеження сховища
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const catalogGrid = document.getElementById('catalog-grid');
    if (!catalogGrid) return;

    const skeletonEl = document.getElementById('catalog-skeleton');
    const errorBox = document.getElementById('catalog-error');
    const retryBtn = document.getElementById('catalog-retry-btn');
    const emptyState = document.getElementById('catalog-empty');
    const countBadge = document.getElementById('catalog-count');
    const totalBadge = document.getElementById('catalog-total');

    const searchInput = document.getElementById('catalog-search');
    const citySelect = document.getElementById('filter-city');
    const sortSelect = document.getElementById('catalog-sort');
    const freeCheckbox = document.getElementById('filter-free');
    const genCheckbox = document.getElementById('filter-generator');
    const resetBtn = document.getElementById('catalog-reset-btn');
    const emptyResetBtn = document.getElementById('catalog-empty-reset');
    const catButtons = document.querySelectorAll('[data-cat-filter]');
    const connButtons = document.querySelectorAll('[data-conn-filter]');

    const tariffsGrid = document.getElementById('tariffs-grid');
    const chartCanvas = document.getElementById('costComparisonChart');

    // Елементи планувальника маршруту
    const rpEvSelect = document.getElementById('rp-ev-select');
    const rpDistance = document.getElementById('rp-distance');
    const rpSoc = document.getElementById('rp-soc');
    const rpBattery = document.getElementById('rp-battery');
    const rpConsumption = document.getElementById('rp-consumption');
    const rpNight = document.getElementById('rp-night');
    const rpWeather = document.getElementById('rp-weather');
    const rpWeatherCity = document.getElementById('rp-weather-city');
    const rpWeatherBadge = document.getElementById('rp-weather-badge');
    const nbuRateBadge = document.getElementById('nbu-rate-badge');
    const spotPriceBadge = document.getElementById('spot-price-badge');
    const btnLoadOsm = document.getElementById('btn-load-osm');
    const rpError = document.getElementById('rp-error');
    const rpOutKwh = document.getElementById('rp-out-kwh');
    const rpOutCost = document.getElementById('rp-out-cost');
    const rpOutTime = document.getElementById('rp-out-time');
    const rpOutStops = document.getElementById('rp-out-stops');
    const rpOutRange = document.getElementById('rp-out-range');
    const rpStopsList = document.getElementById('rp-stops-list');
    const rpClearStopsBtn = document.getElementById('rp-clear-stops');

    let allStations = [];
    let allTariffs = [];
    let costComparisonData = null;
    let costChartInstance = null;
    let selectedRouteIds = loadStoredRouteIds();
    let liveEurRate = null;
    let liveSpotEurMwh = null;
    let liveTempC = null;
    let openEvModels = [];

    const filters = {
      search: '',
      city: 'all',
      category: 'all',
      connector: 'all',
      onlyFree: false,
      onlyGen: false,
      sort: 'power-desc',
    };

    function getSelectedStations() {
      const map = new Map(allStations.map((s) => [s.id, s]));
      return selectedRouteIds.map((id) => map.get(id)).filter(Boolean);
    }

    function toggleRouteStop(stationId) {
      if (selectedRouteIds.includes(stationId)) {
        selectedRouteIds = selectedRouteIds.filter((id) => id !== stationId);
      } else {
        if (selectedRouteIds.length >= 6) {
          selectedRouteIds = [...selectedRouteIds.slice(1), stationId];
        } else {
          selectedRouteIds = [...selectedRouteIds, stationId];
        }
      }
      saveStoredRouteIds(selectedRouteIds);
      renderStations();
      renderRouteStops();
      recalculateRoute();
    }

    function renderRouteStops() {
      if (!rpStopsList) return;
      rpStopsList.textContent = '';

      const stops = getSelectedStations();
      if (stops.length === 0) {
        const hint = el(
          'p',
          'text-xs text-slate-500 dark:text-slate-400 py-2',
          'Зупинки ще не обрано — натисніть «+ У маршрут» на будь-якій станції каталогу, щоб порахувати її тариф та потужність.'
        );
        rpStopsList.appendChild(hint);
        return;
      }

      stops.forEach((st) => {
        const row = el(
          'div',
          'flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs'
        );

        const info = el('div', 'min-w-0');
        const nameEl = el('div', 'font-semibold text-slate-900 dark:text-white truncate', st.name);
        const metaEl = el(
          'div',
          'text-slate-500 dark:text-slate-400',
          `${st.city} • ${st.max_kw} кВт • ${st.price_kwh}`
        );
        info.appendChild(nameEl);
        info.appendChild(metaEl);

        const rmBtn = el(
          'button',
          'shrink-0 px-2.5 py-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 font-semibold transition-colors',
          'Прибрати'
        );
        rmBtn.type = 'button';
        rmBtn.setAttribute('aria-label', `Прибрати ${st.name} з маршруту`);
        rmBtn.addEventListener('click', () => toggleRouteStop(st.id));

        row.appendChild(info);
        row.appendChild(rmBtn);
        rpStopsList.appendChild(row);
      });
    }

    function showPlannerError(msg) {
      if (!rpError) return;
      rpError.textContent = msg;
      rpError.classList.remove('hidden');
      if (rpOutKwh) rpOutKwh.textContent = '—';
      if (rpOutCost) rpOutCost.textContent = '—';
      if (rpOutTime) rpOutTime.textContent = '—';
      if (rpOutStops) rpOutStops.textContent = 'Помилка вводу';
      if (rpOutRange) rpOutRange.textContent = 'Перевірте параметри';
    }

    function clearPlannerError() {
      if (!rpError) return;
      rpError.textContent = '';
      rpError.classList.add('hidden');
    }

    function recalculateRoute() {
      if (!rpDistance || !rpSoc || !rpBattery || !rpConsumption) return;

      const distRaw = rpDistance.value.trim();
      const socRaw = rpSoc.value.trim();
      const batRaw = rpBattery.value.trim();
      const consRaw = rpConsumption.value.trim();

      if (!distRaw || !socRaw || !batRaw || !consRaw) {
        showPlannerError('Заповніть усі числові поля маршруту (дистанція, заряд, батарея, витрата).');
        return;
      }

      const distance = Number(distRaw);
      const soc = Number(socRaw);
      const battery = Number(batRaw);
      const consumption = Number(consRaw);

      if ([distance, soc, battery, consumption].some((n) => !Number.isFinite(n))) {
        showPlannerError('Виявлено некоректні символи. Вводьте лише додатні числа.');
        return;
      }
      if (distance <= 0 || distance > 5000) {
        showPlannerError('Дистанція поїздки має бути в межах від 1 до 5000 км.');
        return;
      }
      if (soc < 0 || soc > 100) {
        showPlannerError('Поточний заряд батареї має бути від 0% до 100%.');
        return;
      }
      if (battery <= 0 || battery > 250) {
        showPlannerError('Ємність батареї повинна бути більшою за 0 та не перевищувати 250 кВт·год.');
        return;
      }
      if (consumption <= 0 || consumption > 80) {
        showPlannerError('Середня витрата має бути від 1 до 80 кВт·год/100 км (захист від ділення на нуль).');
        return;
      }

      clearPlannerError();

      const weatherFactor = (() => {
        if (!rpWeather || !rpWeather.checked || liveTempC === null) return 1.0;
        if (liveTempC <= 0) return 1.18;
        if (liveTempC <= 10) return 1.08;
        return 1.0;
      })();
      const adjustedConsumption = consumption * weatherFactor;

      const currentEnergy = battery * (soc / 100);
      const currentRangeKm = (currentEnergy / adjustedConsumption) * 100;
      const totalTripEnergy = (distance * adjustedConsumption) / 100;
      const safeReserveEnergy = battery * 0.10;
      const energyToCharge = Math.max(0, totalTripEnergy + safeReserveEnergy - currentEnergy);

      const safeLegKm = Math.max(40, ((battery * 0.70) / adjustedConsumption) * 100);
      const recommendedStops =
        currentRangeKm * 0.88 >= distance
          ? 0
          : Math.max(1, Math.ceil((distance - currentRangeKm * 0.85) / safeLegKm));

      const stops = getSelectedStations();
      const avgPrice =
        stops.length > 0
          ? stops.reduce((acc, s) => acc + (s.price_num || 13.9), 0) / stops.length
          : 13.9;
      const avgPowerKw =
        stops.length > 0
          ? stops.reduce((acc, s) => acc + (s.max_kw || 120), 0) / stops.length
          : 120;

      const isNight = Boolean(rpNight && rpNight.checked);
      const effectivePrice = isNight ? avgPrice * 0.75 : avgPrice;
      const totalCost = energyToCharge * effectivePrice;

      // Враховуємо реальну криву зарядки (коефіцієнт 0.85)
      const chargeMinutes = energyToCharge > 0 ? Math.round((energyToCharge / (avgPowerKw * 0.85)) * 60) : 0;

      if (rpOutKwh) rpOutKwh.textContent = `${energyToCharge.toFixed(1)} кВт·год`;
      if (rpOutCost) rpOutCost.textContent = `${Math.round(totalCost).toLocaleString('uk-UA')} ₴`;
      if (rpOutTime) {
        if (chargeMinutes === 0) {
          rpOutTime.textContent = '0 хв (доїдете без дозарядки)';
        } else if (chargeMinutes >= 60) {
          const h = Math.floor(chargeMinutes / 60);
          const m = chargeMinutes % 60;
          rpOutTime.textContent = `${h} год ${m} хв`;
        } else {
          rpOutTime.textContent = `~${chargeMinutes} хв`;
        }
      }
      if (rpOutStops) {
        rpOutStops.textContent =
          recommendedStops === 0
            ? '0 зупинок (запасу вистачає)'
            : `${recommendedStops} зуп. (обрано: ${stops.length})`;
      }
      if (rpOutRange) {
        rpOutRange.textContent = `Поточний запас: ~${Math.round(currentRangeKm)} км • Тариф: ${effectivePrice.toFixed(2)} ₴/кВт·год (${Math.round(avgPowerKw)} кВт)`;
      }
    }

    function getFilteredStations() {
      const q = filters.search.trim().toLowerCase();
      const filtered = allStations.filter((st) => {
        if (filters.city !== 'all') {
          if (filters.city === 'Траси') {
            if (!st.city.startsWith('Траса')) return false;
          } else if (st.city !== filters.city) {
            return false;
          }
        }
        if (filters.category !== 'all' && st.category !== filters.category) return false;
        if (filters.connector !== 'all' && !(st.connectors || []).includes(filters.connector)) return false;
        if (filters.onlyFree && st.status !== 'free') return false;
        if (filters.onlyGen && !st.has_generator) return false;
        if (q) {
          const hay = `${st.name} ${st.city} ${st.address} ${(st.connectors || []).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      filtered.sort((a, b) => {
        if (filters.sort === 'price-asc') return (a.price_num || 0) - (b.price_num || 0);
        if (filters.sort === 'rating-desc') return (b.rating || 0) - (a.rating || 0);
        if (filters.sort === 'free-desc') return (b.free_ports || 0) - (a.free_ports || 0);
        return (b.max_kw || 0) - (a.max_kw || 0);
      });

      return filtered;
    }

    function renderStations() {
      const items = getFilteredStations();
      catalogGrid.textContent = '';

      if (countBadge) countBadge.textContent = String(items.length);
      if (totalBadge) totalBadge.textContent = String(allStations.length);

      if (items.length === 0) {
        if (emptyState) emptyState.classList.remove('hidden');
        return;
      }
      if (emptyState) emptyState.classList.add('hidden');

      items.forEach((st) => {
        const isFree = st.status === 'free';
        const isInRoute = selectedRouteIds.includes(st.id);

        const card = el(
          'article',
          'flex flex-col justify-between rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm hover:shadow-md hover:border-blue-300 dark:hover:border-blue-600 transition-all'
        );

        const topWrap = el('div');

        // Верхній рядок: статус + рейтинг
        const headerRow = el('div', 'flex items-center justify-between gap-2 mb-3');
        const statusBadge = el(
          'span',
          isFree
            ? 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
            : 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800',
          isFree
            ? `Вільні порти: ${st.free_ports}/${st.total_ports}`
            : `Зайнята (0/${st.total_ports})`
        );
        const ratingBadge = el(
          'span',
          'inline-flex items-center gap-1 text-xs font-bold text-amber-800 dark:text-amber-400',
          `★ ${Number(st.rating || 4.8).toFixed(1)}`
        );
        headerRow.appendChild(statusBadge);
        headerRow.appendChild(ratingBadge);
        topWrap.appendChild(headerRow);

        // Теги міста і генератора
        const metaTags = el('div', 'flex flex-wrap items-center gap-1.5 mb-2');
        metaTags.appendChild(
          el(
            'span',
            'px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300',
            st.city
          )
        );
        metaTags.appendChild(
          el(
            'span',
            'px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
            st.power
          )
        );
        if (st.has_generator) {
          metaTags.appendChild(
            el(
              'span',
              'px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300',
              '⚡ Генератор'
            )
          );
        }
        topWrap.appendChild(metaTags);

        // Назва та адреса
        topWrap.appendChild(
          el('h3', 'text-base font-bold text-slate-900 dark:text-white leading-snug mb-1', st.name)
        );
        topWrap.appendChild(
          el('p', 'text-xs text-slate-600 dark:text-slate-400 mb-3', `${st.address} • ${st.schedule}`)
        );

        // Конектори
        const connRow = el('div', 'flex flex-wrap gap-1.5 mb-3');
        (st.connectors || []).forEach((conn) => {
          connRow.appendChild(
            el(
              'span',
              'px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-[11px] font-semibold text-slate-700 dark:text-slate-200',
              conn
            )
          );
        });
        topWrap.appendChild(connRow);

        // Зручності
        if (Array.isArray(st.amenities) && st.amenities.length > 0) {
          topWrap.appendChild(
            el(
              'p',
              'text-[11px] text-slate-500 dark:text-slate-400 mb-4',
              st.amenities.slice(0, 3).join(' • ')
            )
          );
        }

        card.appendChild(topWrap);

        // Нижня панель: ціна + кнопки
        const footer = el(
          'div',
          'pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2'
        );
        const priceBox = el('div');
        priceBox.appendChild(
          el('span', 'block text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400', 'Тариф')
        );
        priceBox.appendChild(
          el('span', 'text-base font-extrabold text-blue-700 dark:text-sky-400', `${st.price_kwh}/кВт·год`)
        );

        const actions = el('div', 'flex items-center gap-2');
        const routeBtn = el(
          'button',
          isInRoute
            ? 'min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors'
            : 'min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition-colors',
          isInRoute ? '✓ У маршруті' : '+ У маршрут'
        );
        routeBtn.type = 'button';
        routeBtn.addEventListener('click', () => toggleRouteStop(st.id));

        const mapLink = el(
          'a',
          'min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center transition-colors',
          'На мапі'
        );
        mapLink.href = 'index.html#map';

        actions.appendChild(routeBtn);
        actions.appendChild(mapLink);
        footer.appendChild(priceBox);
        footer.appendChild(actions);
        card.appendChild(footer);

        catalogGrid.appendChild(card);
      });
    }

    function renderTariffs(tariffs) {
      if (!tariffsGrid || !Array.isArray(tariffs)) return;
      tariffsGrid.textContent = '';

      tariffs.forEach((t) => {
        const card = el(
          'article',
          'flex flex-col justify-between rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm'
        );

        const top = el('div');
        const badge = el(
          'span',
          'inline-block px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-sky-300 mb-3',
          t.badge
        );
        top.appendChild(badge);
        top.appendChild(el('h3', 'text-lg font-extrabold text-slate-900 dark:text-white mb-1', t.name));
        top.appendChild(
          el('p', 'text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3', t.powerRange)
        );

        const priceRow = el('div', 'flex items-baseline gap-2 mb-1');
        priceRow.appendChild(
          el('span', 'text-3xl font-extrabold text-blue-700 dark:text-sky-400', `${t.priceKwh.toFixed(2)} ₴`)
        );
        priceRow.appendChild(el('span', 'text-xs text-slate-500 dark:text-slate-400', '/ кВт·год'));
        top.appendChild(priceRow);

        if (liveEurRate) {
          top.appendChild(
            el(
              'p',
              'text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2',
              `≈ ${(t.priceKwh / liveEurRate).toFixed(2)} €/кВт·год (за курсом НБУ)`
            )
          );
        }

        top.appendChild(
          el(
            'p',
            'text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-3',
            `Нічний тариф (23:00–07:00): ${t.nightPriceKwh.toFixed(2)} ₴`
          )
        );
        top.appendChild(el('p', 'text-sm text-slate-600 dark:text-slate-300 mb-4 leading-relaxed', t.description));

        const ul = el('ul', 'space-y-2 mb-4');
        (t.features || []).forEach((feat) => {
          const li = el('li', 'flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300');
          li.appendChild(el('span', 'text-emerald-600 dark:text-emerald-400 font-bold', '✓'));
          li.appendChild(el('span', '', feat));
          ul.appendChild(li);
        });
        top.appendChild(ul);
        card.appendChild(top);

        const foot = el(
          'div',
          'pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400',
          `Простій: ${t.idleFee}`
        );
        card.appendChild(foot);

        tariffsGrid.appendChild(card);
      });
    }

    function renderCostChart(costData) {
      if (!chartCanvas || !costData || typeof window.Chart !== 'function') return;

      const isDark = document.documentElement.classList.contains('dark');
      const textColor = isDark ? '#CBD5E1' : '#334155';
      const gridColor = isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.08)';

      if (costChartInstance) {
        costChartInstance.destroy();
      }

      costChartInstance = new window.Chart(chartCanvas, {
        type: 'bar',
        data: {
          labels: costData.labels,
          datasets: [
            {
              label: 'Вартість 100 км пробігу (₴)',
              data: costData.valuesUahPer100Km,
              backgroundColor: [
                'rgba(16, 185, 129, 0.85)',
                'rgba(0, 94, 201, 0.85)',
                'rgba(245, 158, 11, 0.80)',
                'rgba(239, 68, 68, 0.80)',
                'rgba(100, 116, 139, 0.80)',
              ],
              borderRadius: 8,
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => `${ctx.parsed.y} ₴ / 100 км`,
              },
            },
          },
          scales: {
            x: {
              ticks: { color: textColor, font: { size: 11, weight: '600' } },
              grid: { display: false },
            },
            y: {
              beginAtZero: true,
              ticks: {
                color: textColor,
                callback: (val) => `${val} ₴`,
              },
              grid: { color: gridColor },
            },
          },
        },
      });
    }

    function resetAllFilters() {
      filters.search = '';
      filters.city = 'all';
      filters.category = 'all';
      filters.connector = 'all';
      filters.onlyFree = false;
      filters.onlyGen = false;
      filters.sort = 'power-desc';

      if (searchInput) searchInput.value = '';
      if (citySelect) citySelect.value = 'all';
      if (sortSelect) sortSelect.value = 'power-desc';
      if (freeCheckbox) freeCheckbox.checked = false;
      if (genCheckbox) genCheckbox.checked = false;

      catButtons.forEach((btn) => {
        const active = btn.dataset.catFilter === 'all';
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.classList.toggle('bg-blue-600', active);
        btn.classList.toggle('text-white', active);
        btn.classList.toggle('border-blue-600', active);
      });

      connButtons.forEach((btn) => {
        const active = btn.dataset.connFilter === 'all';
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.classList.toggle('bg-blue-600', active);
        btn.classList.toggle('text-white', active);
        btn.classList.toggle('border-blue-600', active);
      });

      renderStations();
    }

    async function loadCatalogData() {
      if (skeletonEl) skeletonEl.classList.remove('hidden');
      if (errorBox) errorBox.classList.add('hidden');
      catalogGrid.textContent = '';

      try {
        const response = await fetch(DATA_URL, { cache: 'no-cache' });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const payload = await response.json();
        if (!payload || !Array.isArray(payload.stations)) {
          throw new Error('Некоректний формат data.json');
        }

        allStations = payload.stations;
        allTariffs = payload.tariffs || [];
        costComparisonData = payload.costComparison || null;

        if (skeletonEl) skeletonEl.classList.add('hidden');
        renderStations();
        renderRouteStops();
        recalculateRoute();
        renderTariffs(allTariffs);
        renderCostChart(costComparisonData);
      } catch (err) {
        if (skeletonEl) skeletonEl.classList.add('hidden');
        if (errorBox) {
          errorBox.classList.remove('hidden');
          const msgEl = document.getElementById('catalog-error-msg');
          if (msgEl) {
            msgEl.textContent = `Не вдалося завантажити каталог із data.json (${err.message}). Запустіть сайт через локальний або віддалений HTTP-сервер.`;
          }
        }
      }
    }

    // Прив'язка обробників фільтрів
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        filters.search = searchInput.value;
        renderStations();
      });
    }
    if (citySelect) {
      citySelect.addEventListener('change', () => {
        filters.city = citySelect.value;
        renderStations();
      });
    }
    if (sortSelect) {
      sortSelect.addEventListener('change', () => {
        filters.sort = sortSelect.value;
        renderStations();
      });
    }
    if (freeCheckbox) {
      freeCheckbox.addEventListener('change', () => {
        filters.onlyFree = freeCheckbox.checked;
        renderStations();
      });
    }
    if (genCheckbox) {
      genCheckbox.addEventListener('change', () => {
        filters.onlyGen = genCheckbox.checked;
        renderStations();
      });
    }

    catButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        filters.category = btn.dataset.catFilter || 'all';
        catButtons.forEach((b) => {
          const active = b === btn;
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
          b.classList.toggle('bg-blue-600', active);
          b.classList.toggle('text-white', active);
          b.classList.toggle('border-blue-600', active);
        });
        renderStations();
      });
    });

    connButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        filters.connector = btn.dataset.connFilter || 'all';
        connButtons.forEach((b) => {
          const active = b === btn;
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
          b.classList.toggle('bg-blue-600', active);
          b.classList.toggle('text-white', active);
          b.classList.toggle('border-blue-600', active);
        });
        renderStations();
      });
    });

    if (resetBtn) resetBtn.addEventListener('click', resetAllFilters);
    if (emptyResetBtn) emptyResetBtn.addEventListener('click', resetAllFilters);
    if (retryBtn) retryBtn.addEventListener('click', loadCatalogData);

    // Події планувальника маршруту
    [rpDistance, rpSoc, rpBattery, rpConsumption].forEach((input) => {
      if (input) input.addEventListener('input', recalculateRoute);
    });
    if (rpNight) {
      rpNight.addEventListener('change', recalculateRoute);
    }
    if (rpWeather) {
      rpWeather.addEventListener('change', recalculateRoute);
    }

    async function fetchLiveWeather() {
      if (!rpWeatherCity || !rpWeatherBadge) return;
      const parts = (rpWeatherCity.value || '49.84,24.03').split(',');
      const lat = parts[0];
      const lon = parts[1];
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      try {
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m`,
          { signal: ctrl.signal }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const t = json && json.current ? json.current.temperature_2m : null;
        if (typeof t === 'number') {
          liveTempC = t;
          const pct = t <= 0 ? '+18%' : t <= 10 ? '+8%' : '0%';
          rpWeatherBadge.textContent = `Зараз ${t > 0 ? '+' : ''}${t.toFixed(1)}°C (поправка витрати: ${pct})`;
          recalculateRoute();
        }
      } catch (_) {
        liveTempC = null;
        rpWeatherBadge.textContent = 'Погода недоступна (базова витрата)';
      } finally {
        clearTimeout(timer);
      }
    }

    function updateSpotPriceBadge() {
      if (!spotPriceBadge || liveSpotEurMwh === null) return;
      const eurKwh = liveSpotEurMwh / 1000;
      if (liveEurRate) {
        const uahKwh = eurKwh * liveEurRate;
        spotPriceBadge.textContent = `Біржа ЄС (Awattar): ${eurKwh.toFixed(3)} €/кВт·год (≈ ${uahKwh.toFixed(2)} ₴)`;
      } else {
        spotPriceBadge.textContent = `Біржа ЄС (Awattar): ${eurKwh.toFixed(3)} €/кВт·год`;
      }
    }

    async function fetchNbuEurRate() {
      if (!nbuRateBadge) return;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      try {
        const res = await fetch(
          'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=EUR&json',
          { signal: ctrl.signal }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const list = await res.json();
        const item = Array.isArray(list) ? list[0] : null;
        if (item && typeof item.rate === 'number') {
          liveEurRate = item.rate;
          nbuRateBadge.textContent = `НБУ EUR/UAH: ${item.rate.toFixed(2)} ₴ (${item.exchangedate || 'сьогодні'})`;
          updateSpotPriceBadge();
          if (allTariffs.length > 0) {
            renderTariffs(allTariffs);
          }
        }
      } catch (_) {
        nbuRateBadge.textContent = 'Тарифи у гривні (НБУ API недоступний)';
      } finally {
        clearTimeout(timer);
      }
    }

    async function fetchAwattarSpotPrice() {
      if (!spotPriceBadge) return;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4500);
      try {
        const res = await fetch('https://api.awattar.at/v1/marketdata', { signal: ctrl.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const list = json && Array.isArray(json.data) ? json.data : [];
        const now = Date.now();
        const currentSlot = list.find((s) => s.start_timestamp <= now && s.end_timestamp > now) || list[0];
        if (currentSlot && typeof currentSlot.marketprice === 'number') {
          liveSpotEurMwh = currentSlot.marketprice;
          updateSpotPriceBadge();
        }
      } catch (_) {
        spotPriceBadge.textContent = 'Біржа електроенергії (Awattar) тимчасово недоступна';
      } finally {
        clearTimeout(timer);
      }
    }

    async function fetchOpenEvDatabase() {
      if (!rpEvSelect) return;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 7000);
      try {
        const res = await fetch(
          'https://cdn.jsdelivr.net/gh/KilowattApp/open-ev-data@master/data/ev-data.json',
          { signal: ctrl.signal }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const rawList = json && Array.isArray(json.data) ? json.data : [];
        const popularBrands = new Set([
          'Tesla', 'Volkswagen', 'Hyundai', 'Kia', 'Nissan', 'BMW',
          'Audi', 'Mercedes-Benz', 'Porsche', 'BYD', 'Volvo', 'Skoda', 'Renault', 'MG'
        ]);
        const filtered = rawList.filter((v) =>
          v &&
          v.brand &&
          v.model &&
          typeof v.usable_battery_size === 'number' &&
          v.energy_consumption &&
          typeof v.energy_consumption.average_consumption === 'number' &&
          popularBrands.has(v.brand)
        );
        openEvModels = filtered.slice(0, 150);

        rpEvSelect.textContent = '';
        const placeholder = el('option', '', `Оберіть авто з OpenEVData (${rawList.length} моделей у базі)...`);
        placeholder.value = '';
        rpEvSelect.appendChild(placeholder);

        openEvModels.forEach((car, idx) => {
          const opt = el(
            'option',
            '',
            `${car.brand} ${car.model}${car.variant ? ' ' + car.variant : ''} (${car.usable_battery_size} кВт·год • ${car.energy_consumption.average_consumption} кВт·год/100 км)`
          );
          opt.value = String(idx);
          rpEvSelect.appendChild(opt);
        });
      } catch (_) {
        rpEvSelect.textContent = '';
        const fallbackOpt = el('option', '', 'Власні параметри (OpenEVData офлайн)');
        fallbackOpt.value = '';
        rpEvSelect.appendChild(fallbackOpt);
      } finally {
        clearTimeout(timer);
      }
    }

    if (rpEvSelect) {
      rpEvSelect.addEventListener('change', () => {
        const idx = Number(rpEvSelect.value);
        const car = Number.isInteger(idx) ? openEvModels[idx] : null;
        if (!car) return;
        if (rpBattery) rpBattery.value = String(car.usable_battery_size);
        if (rpConsumption) rpConsumption.value = String(car.energy_consumption.average_consumption);
        recalculateRoute();
      });
    }

    if (btnLoadOsm) {
      btnLoadOsm.addEventListener('click', async () => {
        const targetCity = filters.city === 'all' || filters.city === 'Траси' ? 'Kyiv' : filters.city;
        btnLoadOsm.disabled = true;
        btnLoadOsm.textContent = 'Завантаження з OSM…';
        try {
          const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent('charging station ' + targetCity)}&format=json&limit=8&extratags=1&addressdetails=1`;
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const places = await res.json();
          const existingIds = new Set(allStations.map((s) => s.id));
          let added = 0;
          places.forEach((p) => {
            const osmId = `osm-${p.place_id}`;
            if (existingIds.has(osmId)) return;
            const tags = p.extratags || {};
            const addr = p.address || {};
            const conns = [];
            if (tags['socket:type2_combo'] || tags['socket:ccs']) conns.push('CCS2');
            if (tags['socket:chademo']) conns.push('CHAdeMO');
            if (tags['socket:type2']) conns.push('Type 2');
            if (conns.length === 0) conns.push('Type 2', 'CCS2');
            const kw = parseInt(tags['socket:type2_combo:output'] || tags.max_power || '50', 10) || 50;
            allStations.unshift({
              id: osmId,
              name: `${p.name || 'Зарядна станція OSM'} (OpenStreetMap)`,
              city: addr.city || addr.town || targetCity,
              address: (addr.road ? `${addr.road}${addr.house_number ? ', ' + addr.house_number : ''}` : p.display_name.split(',').slice(0, 2).join(',')),
              coords: [parseFloat(p.lat), parseFloat(p.lon)],
              type: kw >= 50 ? 'dc' : 'ac',
              power: `${kw >= 50 ? 'DC' : 'AC'} ${kw} кВт`,
              max_kw: kw,
              connectors: conns,
              has_generator: false,
              schedule: tags.opening_hours || '24/7',
              total_ports: parseInt(tags.capacity || '2', 10) || 2,
              free_ports: 1,
              status: 'free',
              price_kwh: '13.50 ₴',
              price_num: 13.5,
              operator: tags.operator || 'OpenStreetMap Live',
              rating: 4.7,
              category: kw >= 160 ? 'ultra' : kw <= 22 ? 'ac' : 'dc',
              amenities: ['Дані OpenStreetMap Nominatim', 'ODbL 1.0'],
            });
            added++;
          });
          renderStations();
          btnLoadOsm.textContent = added > 0 ? `✓ Додано ${added} із OSM` : '✓ Точки OSM вже в каталозі';
        } catch (_) {
          btnLoadOsm.textContent = 'OSM тимчасово недоступний';
        } finally {
          btnLoadOsm.disabled = false;
        }
      });
    }

    if (rpWeatherCity) {
      rpWeatherCity.addEventListener('change', fetchLiveWeather);
    }
    if (rpClearStopsBtn) {
      rpClearStopsBtn.addEventListener('click', () => {
        selectedRouteIds = [];
        saveStoredRouteIds([]);
        renderStations();
        renderRouteStops();
        recalculateRoute();
      });
    }

    // Оновлення кольорів графіка Chart.js при зміні Dark/Light Mode
    window.addEventListener('chargeua:themechange', () => {
      if (costComparisonData) {
        renderCostChart(costComparisonData);
      }
    });

    loadCatalogData();
    fetchLiveWeather();
    fetchNbuEurRate();
    fetchAwattarSpotPrice();
    fetchOpenEvDatabase();
  });
})();
