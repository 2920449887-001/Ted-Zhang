(() => {
  const body = document.body;
  const menuButton = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.primary-nav');
  const progressBar = document.querySelector('.scroll-progress span');
  const navLinks = [...document.querySelectorAll('.primary-nav a[data-nav]')];
  const trackedSections = [...document.querySelectorAll('[data-section]')];

  // Day / night theme switch
  const root = document.documentElement;
  const themeButton = document.querySelector('[data-theme-toggle]');
  const themeLabel = themeButton?.querySelector('[data-theme-label]');

  const applyTheme = (theme, persist = false) => {
    const nextTheme = theme === 'dark' ? 'dark' : 'light';
    const isDark = nextTheme === 'dark';
    root.dataset.theme = nextTheme;
    root.style.colorScheme = isDark ? 'dark' : 'light';

    if (themeButton) {
      const label = isDark ? '切换至白天模式' : '切换至黑夜模式';
      themeButton.setAttribute('aria-pressed', String(isDark));
      themeButton.setAttribute('aria-label', label);
      themeButton.setAttribute('title', label);
      if (themeLabel) themeLabel.textContent = label;
    }

    if (persist) {
      try {
        localStorage.setItem('ted-studio-theme', nextTheme);
      } catch (error) {
        // The switch still works when storage is unavailable.
      }
    }
  };

  applyTheme(root.dataset.theme || 'light');
  themeButton?.addEventListener('click', () => {
    applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
  });

  // Mobile navigation
  if (menuButton && nav) {
    menuButton.addEventListener('click', () => {
      const open = body.classList.toggle('menu-open');
      menuButton.setAttribute('aria-expanded', String(open));
    });
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
      body.classList.remove('menu-open');
      menuButton.setAttribute('aria-expanded', 'false');
    }));
  }

  // Scroll progress
  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const value = max > 0 ? (window.scrollY / max) * 100 : 0;
    progressBar.style.width = `${Math.min(100, Math.max(0, value))}%`;
  };
  updateProgress();
  window.addEventListener('scroll', updateProgress, { passive: true });

  // Unified navigation active state
  const setActiveNav = (id) => {
    if (!id) return;
    navLinks.forEach(link => {
      const active = link.getAttribute('href') === `#${id}`;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  };

  const syncActiveNavByScroll = () => {
    if (!trackedSections.length) return;
    const navOffset = (document.querySelector('.topbar')?.offsetHeight || 78) + 42;
    const marker = window.scrollY + navOffset;
    let current = trackedSections[0];
    trackedSections.forEach(section => {
      if (section.offsetTop <= marker) current = section;
    });
    setActiveNav(current?.id);
  };

  syncActiveNavByScroll();
  window.addEventListener('scroll', syncActiveNavByScroll, { passive: true });
  window.addEventListener('resize', syncActiveNavByScroll);

  // Reveal-on-scroll
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { threshold: .12, rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));



  // Portrait carousel: auto-play, arrows, keyboard and drag/swipe support
  document.querySelectorAll('[data-portrait-carousel]').forEach((carousel) => {
    const rail = carousel.querySelector('.portrait-rail');
    const slides = [...carousel.querySelectorAll('.portrait')];
    const previousButton = carousel.querySelector('[data-carousel-prev]');
    const nextButton = carousel.querySelector('[data-carousel-next]');
    const progress = carousel.querySelector('.portrait-carousel-progress span');
    const status = carousel.querySelector('[data-carousel-status]');
    if (!rail || slides.length < 2) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let activeIndex = 0;
    let autoplayTimer = null;
    let scrollFrame = null;
    let isVisible = true;
    let isHovered = false;
    let hasFocus = false;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartScroll = 0;
    let dragPointerId = null;

    const getMaxScroll = () => Math.max(0, rail.scrollWidth - rail.clientWidth);
    const getPadding = () => parseFloat(getComputedStyle(rail).paddingLeft) || 0;

    const getClosestIndex = () => {
      const maxScroll = getMaxScroll();
      if (rail.scrollLeft >= maxScroll - 3) return slides.length - 1;
      const marker = rail.scrollLeft + getPadding();
      let closest = 0;
      let distance = Number.POSITIVE_INFINITY;
      slides.forEach((slide, index) => {
        const nextDistance = Math.abs(slide.offsetLeft - marker);
        if (nextDistance < distance) {
          distance = nextDistance;
          closest = index;
        }
      });
      return closest;
    };

    const updateProgress = () => {
      if (!progress) return;
      const maxScroll = getMaxScroll();
      const scrollRatio = maxScroll > 0 ? rail.scrollLeft / maxScroll : 0;
      progress.style.width = `${25 + (Math.min(1, Math.max(0, scrollRatio)) * 75)}%`;
    };

    const updateActiveIndex = (announce = false) => {
      activeIndex = getClosestIndex();
      if (announce && status) status.textContent = `第 ${activeIndex + 1} 张，共 ${slides.length} 张`;
      updateProgress();
    };

    const stopAutoplay = () => {
      if (!autoplayTimer) return;
      window.clearInterval(autoplayTimer);
      autoplayTimer = null;
    };

    const canAutoplay = () => !reducedMotion && isVisible && !isHovered && !hasFocus && !isDragging && !document.hidden;

    const startAutoplay = () => {
      stopAutoplay();
      if (!canAutoplay()) return;
      autoplayTimer = window.setInterval(() => {
        const nextIndex = activeIndex >= slides.length - 1 ? 0 : activeIndex + 1;
        goTo(nextIndex, true);
      }, 4300);
    };

    const goTo = (index, announce = false, behavior = 'smooth') => {
      const normalizedIndex = (index + slides.length) % slides.length;
      const maxScroll = getMaxScroll();
      const target = normalizedIndex === slides.length - 1
        ? maxScroll
        : Math.max(0, Math.min(maxScroll, slides[normalizedIndex].offsetLeft - getPadding()));
      activeIndex = normalizedIndex;
      rail.scrollTo({ left: target, behavior: reducedMotion ? 'auto' : behavior });
      if (announce && status) status.textContent = `第 ${activeIndex + 1} 张，共 ${slides.length} 张`;
      startAutoplay();
    };

    previousButton?.addEventListener('click', () => goTo(activeIndex - 1, true));
    nextButton?.addEventListener('click', () => goTo(activeIndex + 1, true));

    rail.addEventListener('scroll', () => {
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      scrollFrame = requestAnimationFrame(() => updateActiveIndex(false));
    }, { passive: true });

    rail.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goTo(activeIndex - 1, true);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goTo(activeIndex + 1, true);
      } else if (event.key === 'Home') {
        event.preventDefault();
        goTo(0, true);
      } else if (event.key === 'End') {
        event.preventDefault();
        goTo(slides.length - 1, true);
      }
    });

    carousel.addEventListener('mouseenter', () => {
      isHovered = true;
      stopAutoplay();
    });
    carousel.addEventListener('mouseleave', () => {
      isHovered = false;
      startAutoplay();
    });
    carousel.addEventListener('focusin', () => {
      hasFocus = true;
      stopAutoplay();
    });
    carousel.addEventListener('focusout', () => {
      window.setTimeout(() => {
        hasFocus = carousel.contains(document.activeElement);
        startAutoplay();
      }, 0);
    });

    rail.addEventListener('pointerdown', (event) => {
      stopAutoplay();
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      isDragging = true;
      dragPointerId = event.pointerId;
      dragStartX = event.clientX;
      dragStartScroll = rail.scrollLeft;
      rail.classList.add('is-dragging');
      rail.setPointerCapture(event.pointerId);
      event.preventDefault();
    });

    rail.addEventListener('pointermove', (event) => {
      if (!isDragging || event.pointerId !== dragPointerId) return;
      rail.scrollLeft = dragStartScroll - (event.clientX - dragStartX);
    });

    const endDrag = (event) => {
      if (isDragging && event.pointerId === dragPointerId) {
        isDragging = false;
        rail.classList.remove('is-dragging');
        if (rail.hasPointerCapture(event.pointerId)) rail.releasePointerCapture(event.pointerId);
        dragPointerId = null;
        updateActiveIndex(false);
        goTo(activeIndex, false);
      }
      window.setTimeout(startAutoplay, 900);
    };
    rail.addEventListener('pointerup', endDrag);
    rail.addEventListener('pointercancel', endDrag);
    rail.addEventListener('wheel', () => {
      stopAutoplay();
      window.setTimeout(startAutoplay, 1200);
    }, { passive: true });
    rail.addEventListener('touchstart', stopAutoplay, { passive: true });
    rail.addEventListener('touchend', () => window.setTimeout(startAutoplay, 1200), { passive: true });

    if ('IntersectionObserver' in window) {
      const carouselObserver = new IntersectionObserver((entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (isVisible) startAutoplay();
        else stopAutoplay();
      }, { threshold: .25 });
      carouselObserver.observe(carousel);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopAutoplay();
      else startAutoplay();
    });

    window.addEventListener('resize', () => {
      window.requestAnimationFrame(() => goTo(activeIndex, false, 'auto'));
    });

    updateActiveIndex(false);
    startAutoplay();
  });

  // Service accordion
  document.querySelectorAll('.service-item button').forEach(button => {
    button.addEventListener('click', () => {
      const item = button.closest('.service-item');
      const alreadyOpen = item.classList.contains('is-open');
      document.querySelectorAll('.service-item').forEach(row => {
        row.classList.remove('is-open');
        row.querySelector('button').setAttribute('aria-expanded', 'false');
        row.querySelector('.service-toggle').textContent = '＋';
      });
      if (!alreadyOpen) {
        item.classList.add('is-open');
        button.setAttribute('aria-expanded', 'true');
        item.querySelector('.service-toggle').textContent = '−';
      }
    });
  });

  // Demo form interaction
  const form = document.querySelector('#project-form');
  if (form) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const requiredFields = [...form.querySelectorAll('[required]')];
      let valid = true;
      requiredFields.forEach(field => {
        const ok = Boolean(field.value.trim());
        field.classList.toggle('is-invalid', !ok);
        if (!ok) valid = false;
      });
      if (!valid) {
        const first = form.querySelector('.is-invalid');
        first?.focus();
        return;
      }
      form.querySelector('.form-success').classList.add('is-visible');
      form.querySelector('.submit-btn').textContent = '已完成演示提交 ✓';
    });
    form.querySelectorAll('input, select, textarea').forEach(field => {
      field.addEventListener('input', () => field.classList.remove('is-invalid'));
    });
  }
})();
