/**
 * Модуль інтеграції зовнішніх Vanilla JS медіабібліотек (ЛР №10)
 * та оптимізації завантаження фонового відео (ЛР №12)
 */
document.addEventListener('DOMContentLoaded', () => {
  // 1. Typed.js — динамічний ефект друкування переваг у Hero-секції (не блокує TBT)
  const initTyped = () => {
    const typedTarget = document.querySelector('#typed-text');
    if (typedTarget && typeof window.Typed !== 'undefined') {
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
    }
  };
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(initTyped, { timeout: 1000 });
  } else {
    setTimeout(initTyped, 200);
  }

  // 2. Swiper.js v11 та Fancybox v5 — відкладена ініціалізація для нижчих секцій (знижує TBT)
  function initBelowFoldPlugins() {
    const reviewsEl = document.querySelector('.reviews-swiper');
    if (reviewsEl && typeof window.Swiper !== 'undefined') {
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
    }

    // 3. Fancybox v5 — інтерактивна галерея зарядних хабів (CSS Grid + Zoom + Fade)
    if (typeof window.Fancybox !== 'undefined') {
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

    const footerQrEl = document.getElementById('footer-qrcode');
    if (footerQrEl) {
      const qrIo = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          qrIo.disconnect();
          const s = document.createElement('script');
          s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
          s.defer = true;
          s.onload = () => {
            if (typeof window.QRCode !== 'undefined') {
              new window.QRCode(footerQrEl, {
                text: window.location.href,
                width: 82,
                height: 82,
                colorDark: '#0F172A',
                colorLight: '#FFFFFF',
                correctLevel: window.QRCode.CorrectLevel.H
              });
            }
          };
          document.body.appendChild(s);
        }
      }, { rootMargin: '400px 0px' });
      qrIo.observe(footerQrEl);
    }
  } else {
    initBelowFoldPlugins();
  }
});
