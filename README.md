# ChargeUA

Повноцінний 4-сторінковий MVP національної мережі швидкісних електрозарядок України (**ChargeUA**), розроблений у межах курсу «Технології веброзробки та дизайну» (НУ «Львівська політехніка», кафедра САПР, гр. ПП-24).

## Архітектура сторінок

* `index.html` — головний лендинг із калькулятором вартості/часу зарядки, Live-картою 40+ хабів (Leaflet), відеослайдером, галереєю Fancybox v5, відгуками Swiper.js v11 та формою зворотного зв'язку;
* `catalog.html` — інтерактивний каталог станцій із динамічним завантаженням `assets/data/data.json`, фільтрами (місто, тип порту, генератор, потужність), планувальником маршруту (Route Planner із захистом від Edge Cases) та порівняльною діаграмою тарифів на Chart.js;
* `about.html` — історія розвитку мережі, показники енергонезалежності (резервні генератори), таймлайн та FAQ-акордеон із `data.json`, правові положення та SLA;
* `contacts.html` — цілодобові канали підтримки, форма зворотного зв'язку з клієнтською валідацією RegEx і журналом демо-звернень у `localStorage`;
* `selfwork-report.html` — підсумковий інтерактивний веб-звіт із QR-кодом для мобільної перевірки та відповідями на контрольні питання.

## Інженерні практики та технології

* **HTML5 + Tailwind CSS v3 (`darkMode: 'class'`)**: семантична розмітка, компіляція утиліт через `tailwind.config.js` і власна система тем;
* **Dark / Light Mode (`js/theme.js`)**: миттєвий перемикач тем без FOUC із збереженням вибору в `localStorage`;
* **Mock-дані (`assets/data/data.json`)**: асинхронне завантаження (`fetch` + `async/await`), skeleton-стан, обробка мережевих помилок і безпечний DOM-рендеринг без `innerHTML`;
* **ШІ-медіаактиви**: фірмові зображення `og-chargeua.jpg`, `ai-catalog-hero.webp`, `ai-hub-night.webp` без стокових картинок;
* **CI/CD (`GitHub Actions`)**: автоматична перевірка синтаксису JS (`node --check`), валідності JSON, наявності Open Graph / SEO метатегів та безпеки коду при кожному `git push` у `main`;
* **SEO та Аналітика**: `sitemap.xml`, `robots.txt`, `canonical`, Open Graph + Twitter Cards, умовне підключення Vercel Web Analytics (`js/analytics.js`).

## Локальне розгортання та збірка стилів

```bash
# Локальний сервер для перевірки fetch('assets/data/data.json')
python -m http.server 4173

# Перекомпіляція Tailwind CSS після змін у HTML/JS
npx tailwindcss@3 -i css/tailwind-input.css -o css/tailwind.min.css --minify
```

## Посилання

* **Production (Vercel):** [https://chargeua-selfwork.vercel.app/](https://chargeua-selfwork.vercel.app/)
* **Каталог і планувальник:** [https://chargeua-selfwork.vercel.app/catalog.html](https://chargeua-selfwork.vercel.app/catalog.html)
* **Про мережу та FAQ:** [https://chargeua-selfwork.vercel.app/about.html](https://chargeua-selfwork.vercel.app/about.html)
* **Контакти та форма:** [https://chargeua-selfwork.vercel.app/contacts.html](https://chargeua-selfwork.vercel.app/contacts.html)
* **GitHub Repository:** [https://github.com/AndriyLemishka/chargeua-selfwork](https://github.com/AndriyLemishka/chargeua-selfwork)

## Автор

Лемішка Андрій, група ПП-24 (НУ «Львівська політехніка»).
