// Compact mobile navigation: a Menu button reveals the same links and language switcher.
(() => {
  const bar = document.querySelector('.topbar .in');
  const nav = document.querySelector('.topbar .nav');
  if (!bar || !nav || bar.querySelector('.nav-toggle')) return;

  const labels = { en: 'Menu', ky: 'Меню', ru: 'Меню', es: 'Menú', as: 'মেনু', mjw: 'Menu', zh: '菜单', yue: '選單' };
  const lang = (document.documentElement.lang || 'en').split('-')[0];
  const menuLabel = labels[lang] || labels.en;

  if (!nav.id) nav.id = 'site-nav';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'nav-toggle';
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', nav.id);
  btn.innerHTML = `<span class="nav-toggle-bars" aria-hidden="true"></span><span class="nav-toggle-label">${menuLabel}</span>`;
  bar.insertBefore(btn, nav);

  const setOpen = open => {
    nav.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  };

  btn.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
  nav.addEventListener('click', e => {
    if (e.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      btn.focus();
    }
  });
  matchMedia('(min-width:981px)').addEventListener('change', e => {
    if (e.matches) setOpen(false);
  });

  document.documentElement.classList.add('js-nav');
})();
