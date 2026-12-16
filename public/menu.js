(() => {
  const header = document.querySelector('header.nav');
  const btn = document.createElement('button');
  btn.className = 'burger';
  btn.type = 'button';
  btn.innerHTML = '<i></i><i></i><i></i>';
  header.appendChild(btn);
  const set = (open) => {
    header.classList.toggle('open', open);
    document.body.style.overflow = open ? 'hidden' : '';
    btn.setAttribute('aria-expanded', open);
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  set(false);
  btn.onclick = () => set(!header.classList.contains('open'));
  header.addEventListener('click', (e) => { if (e.target.closest('a, .link, .who button')) set(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  matchMedia('(min-width:641px)').addEventListener('change', () => set(false));
})();

// Keep the selected category in view after the category row is redrawn.
(() => {
  const row = document.querySelector('#chips');
  new MutationObserver(() => {
    const on = row.querySelector('.chip.on');
    if (on) row.scrollLeft += on.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - on.offsetWidth) / 2;
  }).observe(row, { childList: true });
})();