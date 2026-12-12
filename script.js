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
  const themeOptions = document.querySelector('#theme-options');
  const modes = [...document.querySelectorAll('#theme-menu [data-mode]')];
  let themeTimer;
  const languageButton = document.querySelector('#language');
  const languageMenu = document.querySelector('#language-menu');
  const languageOptions = [...languageMenu.querySelectorAll('[data-language]')];
  const translations = document.querySelectorAll('[data-en][data-zh]');
  const navToggle = document.querySelector('#nav-toggle');
  const navigationLinks = [...document.querySelectorAll('nav a')];
  let language = root.lang === 'zh-CN' ? 'zh' : 'en';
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

  function refreshTheme(animate = false) {
    clearTimeout(themeTimer);
    if (homepageTheme.mode === 'auto' && !document.hidden) {
      // Check at the next minute boundary, including after a clock or time zone change.
      themeTimer = setTimeout(() => refreshTheme(true), 60000 - Date.now() % 60000);
    }
    const theme = homepageTheme.resolve(homepageTheme.mode);
    if (root.dataset.theme === theme) return;

    function apply() {
      root.dataset.theme = theme;
      updateThemeLabel();
    }
    if (animate && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(apply);
    } else {
      apply();
    }
  }

  function selectTheme(mode) {
    homepageTheme.mode = mode;
    savePreference('theme', mode);
    refreshTheme(true);
  }

  themeButton.addEventListener('click', () => {
    selectTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
  });
  homepageTheme.system.addEventListener('change', () => {
    if (homepageTheme.mode === 'system') refreshTheme(true);
  });
  document.addEventListener('visibilitychange', () => refreshTheme());
  window.addEventListener('pageshow', () => refreshTheme());
  window.addEventListener('focus', () => refreshTheme());

  function setLanguage(value) {
    if (value !== language) {
      // Both localized pages are in the same directory, so anchors and assets stay valid.
      const target = languageMenu.querySelector(`[data-language="${value}"]`);
      if (location.protocol !== 'file:' && location.pathname !== target.pathname) {
        history.replaceState(history.state, '', target.href + location.search + location.hash);
      }
      document.head.querySelectorAll('[data-alternate]').forEach((element) => {
        const attribute = element.tagName === 'LINK' ? 'href' : 'content';
        const current = element.getAttribute(attribute);
        element.setAttribute(attribute, element.dataset.alternate);
        element.dataset.alternate = current;
      });
    }
    language = value;
    root.lang = language === 'zh' ? 'zh-CN' : 'en';
    updateThemeLabel();

    translations.forEach((element) => {
      // These translations are trusted, locally authored HTML (em, strong, span).
      element.innerHTML = element.dataset[language];
    });

    const themeLabel = language === 'zh' ? '主题设置' : 'Theme settings';
    themeOptions.setAttribute('aria-label', themeLabel);
    themeOptions.title = themeLabel;
    languageButton.setAttribute('aria-label', language === 'en' ? 'Language: English' : '语言：中文');
    navToggle.setAttribute('aria-label', language === 'en' ? 'Menu' : '菜单');
    document.querySelector('nav').setAttribute('aria-label', language === 'en' ? 'Main navigation' : '主导航');
  }

  function selectLanguage(value) {
    setLanguage(value);
    savePreference('language', language);
    refreshNavigation();
  }

  function initializePicker(button, options, isCurrent, onSelect) {
    const menu = document.getElementById(button.getAttribute('aria-controls'));
    const container = button.parentElement;
    function setOpen(open) {
      menu.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
      if (open) {
        options.forEach((option) => option.setAttribute('aria-current', String(isCurrent(option))));
        options.find(isCurrent).focus();
      }
    }

    button.addEventListener('click', () => setOpen(menu.hidden));
    options.forEach((option) => {
      option.addEventListener('click', (event) => {
        if (option.tagName === 'A') {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
        }
        setOpen(false);
        button.focus();
        onSelect(option);
      });
    });

    function closeOutside(event) {
      if (!menu.hidden && !container.contains(event.target)) setOpen(false);
    }
    document.addEventListener('click', closeOutside);
    document.addEventListener('focusin', closeOutside);
    container.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !menu.hidden) {
        setOpen(false);
        button.focus();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (menu.hidden) return setOpen(true);
        const step = event.key === 'ArrowDown' ? 1 : -1;
        const index = options.indexOf(document.activeElement);
        options[(index + step + options.length) % options.length].focus();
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

  setLanguage(language === 'zh' || readPreference('language') === 'zh' ? 'zh' : 'en');
  document.querySelector('#year').textContent = new Date().getFullYear();

  refreshTheme();
  initializePicker(themeOptions, modes, option => option.dataset.mode === homepageTheme.mode,
    option => selectTheme(option.dataset.mode));
  initializePicker(languageButton, languageOptions, option => option.dataset.language === language,
    option => selectLanguage(option.dataset.language));
  window.addEventListener('popstate', () => {
    if (location.protocol === 'file:') return;
    const zh = languageMenu.querySelector('[data-language="zh"]');
    const next = location.pathname === zh.pathname ? 'zh' : 'en';
    if (next !== language) selectLanguage(next);
  });
  initializeNavigation();
})();
