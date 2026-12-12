(() => {
  'use strict';

  // A taller sidebar scrolls with the page until its last line is visible.
  const profile = document.querySelector('.profile');
  if ('ResizeObserver' in window) {
    new ResizeObserver(([entry]) => {
      profile.style.setProperty('--profile-height', `${entry.contentRect.height}px`);
    }).observe(profile);
  }

  const wechatCode = document.getElementById('wechat-code');
  const wechatButton = document.querySelector('[aria-controls="wechat-code"]');
  wechatButton.addEventListener('click', () => {
    wechatCode.hidden = !wechatCode.hidden;
    wechatButton.setAttribute('aria-expanded', String(!wechatCode.hidden));
    if (!wechatCode.hidden) wechatCode.scrollIntoView({ block: 'nearest' });
  });

  const root = document.documentElement;
  const themeButton = document.querySelector('#theme-toggle');
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  let followsSystem = !['light', 'dark'].includes(readPreference('theme'));
  const languageButton = document.querySelector('#language');
  const languageMenu = document.querySelector('#language-menu');
  const languageOptions = [...languageMenu.querySelectorAll('[data-language]')];
  const translations = document.querySelectorAll('[data-en][data-zh]');
  const navToggle = document.querySelector('#nav-toggle');
  const navigationLinks = [...document.querySelectorAll('nav a')];
  let language = 'en';
  let refreshNavigation = () => {};

  // Storage can be unavailable when opening the page locally or in private mode.
  function readPreference(key) {
    try {
      return localStorage.getItem(`homepage-${key}`);
    } catch {
      return null;
    }
  }

  function savePreference(key, value) {
    try {
      localStorage.setItem(`homepage-${key}`, value);
    } catch {
      // The controls still work without persistent storage.
    }
  }

  function updateThemeLabel() {
    const dark = root.dataset.theme === 'dark';
    const label = language === 'zh'
      ? (dark ? '切换到日间模式' : '切换到夜间模式')
      : (dark ? 'Switch to light mode' : 'Switch to dark mode');
    themeButton.setAttribute('aria-label', label);
    themeButton.title = label;
  }

  function setTheme(theme) {
    root.dataset.theme = theme;
    updateThemeLabel();
  }

  systemTheme.addEventListener('change', (event) => {
    if (followsSystem) setTheme(event.matches ? 'dark' : 'light');
  });

  themeButton.addEventListener('click', () => {
    const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    followsSystem = false;
    savePreference('theme', theme);
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(() => setTheme(theme));
    } else {
      setTheme(theme);
    }
  });

  function setLanguage(value) {
    language = value === 'zh' ? 'zh' : 'en';
    root.lang = language === 'zh' ? 'zh-CN' : 'en';
    updateThemeLabel();

    translations.forEach((element) => {
      // These translations are trusted, locally authored HTML (em, strong, span).
      element.innerHTML = element.dataset[language];
    });

    languageOptions.forEach((option) => {
      option.setAttribute('aria-current', String(option.dataset.language === language));
    });
    languageButton.setAttribute('aria-label', language === 'en' ? 'Language: English' : '语言：中文');
    navToggle.setAttribute('aria-label', language === 'en' ? 'Menu' : '菜单');
    document.querySelector('nav').setAttribute('aria-label', language === 'en' ? 'Main navigation' : '主导航');
  }

  function setMenuOpen(open) {
    languageMenu.hidden = !open;
    languageButton.setAttribute('aria-expanded', String(open));
  }

  function initializeLanguageMenu() {
    languageButton.addEventListener('click', () => {
      const open = languageMenu.hidden;
      setMenuOpen(open);
      if (open) languageMenu.querySelector('[aria-current="true"]').focus();
    });

    languageOptions.forEach((option) => {
      option.addEventListener('click', () => {
        setLanguage(option.dataset.language);
        savePreference('language', language);
        setMenuOpen(false);
        languageButton.focus();
        refreshNavigation();
      });
    });

    document.addEventListener('click', (event) => {
      if (!event.target.closest('.language')) setMenuOpen(false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !languageMenu.hidden) {
        setMenuOpen(false);
        languageButton.focus();
      }
    });
  }

  function setActiveSection(id) {
    navigationLinks.forEach((link) => {
      const active = link.hash === `#${id}`;
      link.classList.toggle('active', active);
      if (active) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function initializeNavigation() {
    const closeNav = () => navToggle.setAttribute('aria-expanded', 'false');
    navToggle.addEventListener('click', () => {
      navToggle.setAttribute('aria-expanded', String(navToggle.getAttribute('aria-expanded') !== 'true'));
    });

    document.addEventListener('click', (event) => {
      if (!navToggle.contains(event.target)) closeNav();
    });
    document.addEventListener('focusin', (event) => {
      if (!event.target.closest('#nav-toggle, nav')) closeNav();
      if (!event.target.closest('.language')) setMenuOpen(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
        closeNav();
        navToggle.focus();
      }
    });

    const sections = navigationLinks
      .map((link) => document.querySelector(link.hash))
      .filter(Boolean);
    let pending = false;

    function update() {
      const marker = window.innerHeight * 0.3;
      let activeSection = sections[0];
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= marker) activeSection = section;
      }
      // Several short sections can share the same final scroll position.
      if (root.scrollHeight > window.innerHeight &&
          window.scrollY + window.innerHeight >= root.scrollHeight - 2) {
        const target = sections.find(section => '#' + section.id === location.hash);
        activeSection = target && target.getBoundingClientRect().top >= 0
          ? target : sections[sections.length - 1];
      }
      if (activeSection) setActiveSection(activeSection.id);
      pending = false;
    }

    function scheduleUpdate() {
      if (pending) return;
      pending = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    window.addEventListener('hashchange', scheduleUpdate);
    refreshNavigation = scheduleUpdate;
    update();
  }

  setLanguage(readPreference('language'));
  document.querySelector('#year').textContent = new Date().getFullYear();

  initializeLanguageMenu();
  initializeNavigation();
})();
