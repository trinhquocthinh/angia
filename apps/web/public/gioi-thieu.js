/* global window, document */
(() => {
  const THEME_KEY = 'angia-theme';
  const TEXT_SIZE_KEY = 'angia-large-text';
  const root = document.documentElement;

  const readStored = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };

  const writeStored = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* Bỏ qua khi trình duyệt chặn lưu trữ cục bộ. */
    }
  };

  const syncThemeButton = (button) => {
    if (!button) return;
    const isDark = root.dataset.theme === 'dark';
    button.setAttribute('aria-pressed', String(isDark));
    const label = button.querySelector('[data-theme-label]');
    if (label) label.textContent = isDark ? 'Giao diện sáng' : 'Giao diện tối';
  };

  const syncTextButton = (button) => {
    if (!button) return;
    const isLarge = root.dataset.textSize === 'large';
    button.setAttribute('aria-pressed', String(isLarge));
  };

  const applyShotViewport = (viewport) => {
    const buttons = document.querySelectorAll('[data-shot-view]');
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-shot-view') === viewport));
    }
    const stages = document.querySelectorAll('[data-shot-stage]');
    for (const stage of stages) {
      stage.setAttribute('data-active-view', viewport);
    }
    const imgs = document.querySelectorAll('img[data-desktop-src][data-mobile-src]');
    for (const img of imgs) {
      const targetSrc = img.getAttribute(viewport === 'mobile' ? 'data-mobile-src' : 'data-desktop-src');
      if (targetSrc && img.getAttribute('src') !== targetSrc) {
        img.setAttribute('src', targetSrc);
        img.setAttribute('width', viewport === 'mobile' ? '390' : '1280');
        img.setAttribute('height', viewport === 'mobile' ? '844' : '800');
      }
    }
  };

  const initThemeControl = () => {
    const themeBtn = document.getElementById('toggle-theme');
    if (!root.dataset.theme) {
      const saved = readStored(THEME_KEY);
      const prefersDark =
        typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.dataset.theme =
        saved === 'dark' ? 'dark' : saved === 'system' ? (prefersDark ? 'dark' : 'light') : 'light';
    }
    syncThemeButton(themeBtn);
    themeBtn?.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      writeStored(THEME_KEY, next);
      syncThemeButton(themeBtn);
    });
  };

  const initTextSizeControl = () => {
    const textBtn = document.getElementById('toggle-text-size');
    if (!root.dataset.textSize) {
      root.dataset.textSize = readStored(TEXT_SIZE_KEY) === 'true' ? 'large' : 'standard';
    }
    syncTextButton(textBtn);
    textBtn?.addEventListener('click', () => {
      const next = root.dataset.textSize === 'large' ? 'standard' : 'large';
      root.dataset.textSize = next;
      writeStored(TEXT_SIZE_KEY, String(next === 'large'));
      syncTextButton(textBtn);
    });
  };

  const initShotSwitch = () => {
    const defaultView = window.innerWidth < 640 ? 'mobile' : 'desktop';
    applyShotViewport(defaultView);
    const buttons = document.querySelectorAll('[data-shot-view]');
    for (const button of buttons) {
      button.addEventListener('click', () => {
        const view = button.getAttribute('data-shot-view');
        if (view === 'desktop' || view === 'mobile') applyShotViewport(view);
      });
    }
  };

  initThemeControl();
  initTextSizeControl();
  initShotSwitch();
})();
