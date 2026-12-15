(function () {
  const all = (s, r = document) => [...r.querySelectorAll(s)];
  const has = (el, t) => el.textContent.toLowerCase().includes(t);
  function apply() {
    all('h1').filter(h => has(h, 'worth showing')).forEach(h => {
      let box = h.closest('section, header');
      if (!box) { box = h; while (box.parentElement && box.offsetHeight < 400) box = box.parentElement; }
      box.classList.add('gx-hero');
      all('img', box).filter(i => i.offsetWidth > box.offsetWidth * .8).forEach(i => i.classList.add('gx-hide'));
    });
    all('h1,h2,h3').forEach(h => {
      const t = h.textContent.trim().toLowerCase();
      if (/^(education|professional experience|areas of focus|contributions)/.test(t)) {
        h.parentElement.classList.add('gx-row');
        h.parentElement.parentElement.style.display = 'block';
      }
      if (t.startsWith('events by')) h.classList.add('gx-events');
    });
    all('body *:not(script):not(style)').filter(e => !e.children.length).forEach(e => {
      const t = e.textContent.trim().toLowerCase();
      if (/^0\d\s*\//.test(t)) e.classList.add('gx-hide');
      if (t === 'meet the organizer') {
        e.classList.add('gx-hide');
        let box = e.parentElement;
        while (box.parentElement && !box.querySelector('img')) box = box.parentElement;
        box.classList.add('gx-org');
      }
    });
    const foot = document.querySelector('footer');
    if (foot) {
      foot.classList.add('gx-foot');
      let glass = all('*', foot).find(e => has(e, 'bringing people') && has(e, 'all rights'));
      if (glass) glass.classList.add('gx-glass');
      all(':scope > *', foot).filter(e => !e.textContent.trim()).forEach(e => e.classList.add('gx-blob'));
    }
  }
  new MutationObserver(apply).observe(document.body, { childList: true, subtree: true });
  apply();
})();
