// İlk boyamadan önce çalışır. Depolama engellense de açık sayfada tema değişebilir.
(() => {
  const root = document.documentElement;
  const key = 'sonlokma-theme';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let button;
  let timer;

  function read() {
    try { return localStorage.getItem(key) === 'dark' ? 'dark' : 'light'; }
    catch { return root.dataset.theme || 'light'; }
  }

  function apply(theme, animate = false) {
    const dark = theme === 'dark';
    const changed = root.dataset.theme !== theme;
    if (animate && changed) {
      root.classList.add('theme-changing');
      clearTimeout(timer);
      timer = setTimeout(() => root.classList.remove('theme-changing'), reducedMotion.matches ? 50 : 270);
    }
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    if (button) {
      button.setAttribute('aria-pressed', String(dark));
      button.title = dark ? 'Gündüz moduna geç' : 'Gece moduna geç';
    }
    if (changed) window.dispatchEvent(new Event('sonlokma:theme'));
  }

  apply(read());
  document.addEventListener('DOMContentLoaded', () => {
    button = document.querySelector('[data-theme-toggle]');
    if (!button) return;
    button.innerHTML = `
      <svg class="nav-icon theme-moon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20.8 14.3A9 9 0 0 1 9.7 3.2a9 9 0 1 0 11.1 11.1Z"/>
        <path d="M17 3v6m-3-3h6m-8 4v2m-1-1h2"/>
      </svg>
      <svg class="nav-icon theme-sun" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4.5"/>
        <path d="M12 1.5v3m0 15v3M1.5 12h3m15 0h3M4.6 4.6l2.1 2.1m10.6 10.6 2.1 2.1m0-14.8-2.1 2.1M6.7 17.3l-2.1 2.1"/>
      </svg>`;
    apply(read());
    button.hidden = false;
    button.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, next); } catch { /* Yalnız bu sayfada uygula. */ }
      apply(next, true);
    });
  });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(read(), true);
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) apply(read());
  });
})();
