/**
 * Модуль інтеграції зовнішніх Vanilla JS медіабібліотек (ЛР №10)
 * та оптимізації завантаження фонового відео (ЛР №12)
 */
document.addEventListener('DOMContentLoaded', () => {
  const loadScriptOnce = (src, onReady) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      onReady();
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.defer = true;
    s.onload = onReady;
    document.head.appendChild(s);
  };

  // 1. Typed.js — динамічний ефект друкування переваг у Hero-секції (підвантажується лише після взаємодії або 3.8с, щоб TBT = 0)
  let typedStarted = false;
  const startTyped = () => {
    if (typedStarted) return;
    typedStarted = true;
    const typedTarget = document.querySelector('#typed-text');
    if (!typedTarget) return;
    loadScriptOnce('https://cdn.jsdelivr.net/npm/typed.js@2.0.12', () => {
      if (typeof window.Typed === 'undefined') return;
      typedTarget.textContent = '';
      new window.Typed('#typed-text', {
        strings: [
          'зарядка 10→80% за 20 хвилин на хабах DC 160 кВт.',
          '480+ станцій по всій Україні зі статусом онлайн.',
          'робота від генераторів та накопичувачів у блекаути.',
          'нічний тариф Green Night — 8,90 ₴/кВт·год.'
        ],
        typeSpeed: 42,
        backSpeed: 24,
        backDelay: 2200,
        startDelay: 200,
        loop: true,
        smartBackspace: true,
        showCursor: true,
        cursorChar: '|'
      });
    });
  };
  ['pointerdown', 'keydown', 'scroll'].forEach((evt) => {
    window.addEventListener(evt, startTyped, { once: true, passive: true });
  });
  window.addEventListener('load', () => setTimeout(startTyped, 3800), { once: true });

  // 2. Swiper.js v11 та Fancybox v5 — ліниве завантаження й ініціалізація лише при наближенні до секцій
  function initBelowFoldPlugins() {
    const reviewsEl = document.querySelector('.reviews-swiper');
    if (reviewsEl) {
      loadScriptOnce('https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js', () => {
        if (typeof window.Swiper === 'undefined') return;
        new window.Swiper('.reviews-swiper', {
        loop: true,
        spaceBetween: 24,
        speed: 600,
        grabCursor: true,
        watchOverflow: true,
        autoplay: {
          delay: 3500,
          disableOnInteraction: false,
          pauseOnMouseEnter: true
        },
        pagination: {
          el: '.reviews-pagination',
          clickable: true
        },
        navigation: {
          nextEl: '.reviews-next',
          prevEl: '.reviews-prev'
        },
        a11y: {
          prevSlideMessage: 'Попередній відгук',
          nextSlideMessage: 'Наступний відгук',
          paginationBulletMessage: 'Перейти до відгуку {{index}}'
        },
        breakpoints: {
          320: {
            slidesPerView: 1,
            spaceBetween: 16
          },
          768: {
            slidesPerView: 2,
            spaceBetween: 20
          },
          1024: {
            slidesPerView: 3,
            spaceBetween: 24
          }
        }
      });
      });
    }

    // 3. Fancybox v5 — інтерактивна галерея зарядних хабів (CSS Grid + Zoom + Fade)
    if (document.querySelector('[data-fancybox="chargeua-gallery"]')) {
      loadScriptOnce('https://cdn.jsdelivr.net/npm/@fancyapps/ui@5.0/dist/fancybox/fancybox.umd.js', () => {
        if (typeof window.Fancybox === 'undefined') return;
        window.Fancybox.bind('[data-fancybox="chargeua-gallery"]', {
          Carousel: {
            Transition: 'fade'
          },
          Images: {
            Panzoom: {
              maxScale: 3
            }
          },
          Toolbar: {
            display: {
              left: ['infobar'],
              middle: ['zoomIn', 'zoomOut', 'toggle1to1'],
              right: ['slideshow', 'thumbs', 'close']
            }
          }
        });
      });
    }
  }

  if ('IntersectionObserver' in window) {
    const targetSection = document.getElementById('gallery') || document.getElementById('reviews');
    if (targetSection) {
      let initialized = false;
      const io = new IntersectionObserver((entries) => {
        if (!initialized && entries.some((e) => e.isIntersecting)) {
          initialized = true;
          io.disconnect();
          initBelowFoldPlugins();
        }
      }, { rootMargin: '300px 0px' });
      const gal = document.getElementById('gallery');
      const rev = document.getElementById('reviews');
      if (gal) io.observe(gal);
      if (rev) io.observe(rev);
    } else {
      initBelowFoldPlugins();
    }

    // QR-код у футері (#footer-qrcode) рендериться миттєво через локальний SVG assets/images/footer-qr.svg (0 зовнішніх запитів)
  } else {
    initBelowFoldPlugins();
  }
});
