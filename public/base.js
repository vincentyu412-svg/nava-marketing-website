window.gp = (function () {
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function whenVisible(el, start, options) {
    if (!el) return;
    if (!('IntersectionObserver' in window)) { start(); return; }
    var watcher = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        watcher.unobserve(el);
        start();
      });
    }, { threshold: (options && options.threshold) || 0.3 });
    watcher.observe(el);
  }
  function countUp(el, ms) {
    var to = parseFloat(el.dataset.count);
    var from = parseFloat(el.dataset.from || '0');
    var decimals = (el.dataset.count.split('.')[1] || '').length;
    if (calm) return;
    var begin = null;
    function frame(now) {
      if (begin === null) begin = now;
      var t = Math.min(1, (now - begin) / (ms || 1500));
      el.textContent = (from + (to - from) * (1 - Math.pow(1 - t, 3))).toFixed(decimals);
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  return { calm: calm, whenVisible: whenVisible, countUp: countUp };
})();

(function () {
  var nav = document.querySelector('.nav');
  var btn = nav && nav.querySelector('.menu');
  if (!btn) return;
  function set(open) { nav.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
  window.gp.closeMenu = function () { set(false); };
  btn.addEventListener('click', function () { set(!nav.classList.contains('is-open')); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
  document.addEventListener('click', function (e) { if (!nav.contains(e.target)) set(false); });
})();

(function () {
  var nav = document.querySelector('.nav');
  if (!nav) return;
  function mark() { nav.classList.toggle('is-scrolled', window.scrollY > 40); }
  mark();
  window.addEventListener('scroll', mark, { passive: true });
})();
