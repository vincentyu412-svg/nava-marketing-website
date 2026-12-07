
;

;

;(function () {
  var root = document.querySelector('.gp-proof--d');
  if (!root) return;
  var cards = Array.prototype.slice.call(root.querySelectorAll('.card'));
  cards.forEach(function (card) {
    var video = card.querySelector('video');
    var button = card.querySelector('button');
    var label = button.getAttribute('aria-label');
    button.addEventListener('click', function () {
      if (video.paused) {
        cards.forEach(function (other) { if (other !== card) other.querySelector('video').pause(); });
        var started = video.play();
        if (started && started.catch) started.catch(function () {});
      } else {
        video.pause();
      }
    });
    video.addEventListener('play', function () { card.classList.add('is-playing'); button.setAttribute('aria-label', label.replace('Play', 'Pause')); });
    video.addEventListener('pause', function () { card.classList.remove('is-playing'); button.setAttribute('aria-label', label); });
    video.addEventListener('ended', function () { card.classList.remove('is-playing'); video.load(); });
  });
  var nums = root.querySelector('.nums');
  var claim = root.querySelector('.claim');
  if (!window.gp || gp.calm || !nums) return;
  nums.classList.add('wait');
  claim.classList.add('wait');
  gp.whenVisible(nums, function () {
    nums.classList.remove('wait');
    Array.prototype.forEach.call(nums.querySelectorAll('[data-count]'), function (el) { gp.countUp(el, 1700); });
  }, { threshold: 0.35 });
  gp.whenVisible(claim, function () { claim.classList.remove('wait'); }, { threshold: 0.4 });
})();


;

;

;(function () {
  var root = document.querySelector('.gp-flow--c');
  if (!root || !window.gp) return;
  var parts = Array.prototype.slice.call(root.querySelectorAll('[data-step]'));
  var count = 5;
  var step = 0;
  var hold = 4600;
  var timer = null;
  var seen = false;
  function paint() {
    parts.forEach(function (el) { el.classList.toggle('is-on', Number(el.getAttribute('data-step')) === step); });
    root.setAttribute('data-at', step);
    var live = root.querySelector('.reel .is-on');
    if (live && seen) {
      var strip = live.parentNode;
      if (strip.scrollWidth > strip.clientWidth + 4) strip.scrollTo({ left: live.offsetLeft - (strip.clientWidth - live.offsetWidth) / 2, behavior: 'smooth' });
    }
  }
  function next() { step = (step + 1) % count; paint(); queue(hold); }
  function queue(ms) { clearTimeout(timer); if (!gp.calm) timer = setTimeout(function () { if (document.hidden) { queue(hold); } else { next(); } }, ms); }
  Array.prototype.forEach.call(root.querySelectorAll('[data-go]'), function (b) {
    b.addEventListener('click', function () { step = Number(b.getAttribute('data-go')); paint(); queue(hold * 2); });
  });
  root.classList.add('is-live');
  paint();
  gp.whenVisible(root, function () { seen = true; queue(hold); }, { threshold: 0.3 });
})();


;

;

;(function () {
  var root = document.querySelector('.gp-offer--d');
  if (!root || !window.gp) return;
  var scene = root.querySelector('.scene');
  var flip = root.querySelector('.flip');
  var button = root.querySelector('.turn');
  root.classList.add('is-js');
  function turn() {
    var flipped = root.classList.toggle('is-flipped');
    button.setAttribute('aria-pressed', flipped ? 'true' : 'false');
    button.textContent = flipped ? 'Back to the front' : 'Turn the card over';
  }
  button.addEventListener('click', turn);
  flip.addEventListener('click', turn);
  if (gp.calm) return;
  root.classList.add('is-armed');
  var REST_X = -0.62;
  var REST_Y = -0.62;
  var SETTLE_MS = 150;
  var DONE = 0.0015;
  var curX = REST_X;
  var curY = REST_Y;
  var toX = REST_X;
  var toY = REST_Y;
  var running = false;
  var last = 0;
  function clamp(n) {
    return Math.max(-1, Math.min(1, n));
  }
  function paint() {
    scene.style.setProperty('--x', curX.toFixed(4));
    scene.style.setProperty('--y', curY.toFixed(4));
  }
  function frame(now) {
    var k = 1 - Math.exp(-Math.min(64, now - last) / SETTLE_MS);
    last = now;
    curX += (toX - curX) * k;
    curY += (toY - curY) * k;
    if (Math.abs(toX - curX) < DONE && Math.abs(toY - curY) < DONE) {
      curX = toX;
      curY = toY;
      running = false;
      paint();
      return;
    }
    paint();
    requestAnimationFrame(frame);
  }
  function chase() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }
  function follow(e) {
    if (e.pointerType === 'touch') return;
    var r = scene.getBoundingClientRect();
    toX = clamp((e.clientX - (r.left + r.width / 2)) / (r.width * 0.8));
    toY = clamp((e.clientY - (r.top + r.height / 2)) / (r.height * 0.9));
    chase();
  }
  function rest() {
    toX = REST_X;
    toY = REST_Y;
    chase();
  }
  gp.whenVisible(scene, function () {
    root.classList.add('is-on');
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    root.addEventListener('pointermove', follow);
    root.addEventListener('pointerleave', rest);
  });
})();


;(function () {
  var root = document.querySelector('.gp-how--a');
  if (!root || !window.gp) return;
  var cover = root.querySelector('.cover');
  var cap = root.querySelector('.cap');
  var ping = root.querySelector('.ping');
  var num = root.querySelector('.num');
  var ticks = root.querySelectorAll('.tick');
  var numerals = root.querySelectorAll('.numeral');
  var items = root.querySelectorAll('.steps li');
  var readouts = root.querySelectorAll('.now span');
  var buttons = [];
  var STEP_DAY = [1, 1, 5, 15];
  var AFTER_STEP = [1, 2, 4, 6];
  var LOOP = [
    { step: 0, from: 1, to: 1, ms: 900 },
    { step: 1, from: 1, to: 1, ms: 1300, ping: true },
    { step: 1, from: 1, to: 5, ms: 1100 },
    { step: 2, from: 5, to: 5, ms: 1700, ping: true },
    { step: 2, from: 5, to: 15, ms: 1600 },
    { step: 3, from: 15, to: 15, ms: 2600, ping: true },
    { step: 0, from: 15, to: 1, ms: 800 }
  ];
  var USER_HOLD = 6500;
  var phase = LOOP[0];
  var nextIndex = 1;
  var queued = null;
  var elapsed = 0;
  var last = null;
  var pos = 15;
  var step = -1;
  var shownDay = -1;
  var flip = false;
  var onScreen = false;
  var started = false;
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function setStep(index) {
    var i;
    if (index === step) return;
    step = index;
    for (i = 0; i < items.length; i++) {
      items[i].classList.toggle('on', i <= index || i === 0);
      items[i].classList.toggle('act', i === index);
      items[i].classList.toggle('past', i < index);
    }
    for (i = 0; i < readouts.length; i++) readouts[i].classList.toggle('act', i === index);
    root.classList.toggle('is-idle', index === 0);
  }
  function draw(at, tickUp) {
    var i;
    var t = (at - 1) / 14;
    var day = Math.floor(at + 0.0001);
    var armed = step > 0 || at > 1.001;
    pos = at;
    cover.style.strokeDashoffset = (-300 * t).toFixed(2);
    cap.setAttribute('transform', 'rotate(' + (120 + 300 * t).toFixed(2) + ')');
    for (i = 0; i < ticks.length; i++) ticks[i].classList.toggle('on', armed && i + 1 <= at + 0.0001);
    for (i = 0; i < numerals.length; i++) numerals[i].classList.toggle('on', armed && parseFloat(numerals[i].getAttribute('data-day')) <= at + 0.0001);
    if (day === shownDay) return;
    num.textContent = day;
    num.classList.remove('ta', 'tb');
    if (tickUp && shownDay !== -1 && day > shownDay && !gp.calm) {
      flip = !flip;
      num.classList.add(flip ? 'ta' : 'tb');
    }
    shownDay = day;
  }
  function pulse() {
    if (gp.calm) return;
    flip = !flip;
    ping.classList.remove('pa', 'pb');
    ping.classList.add(flip ? 'pa' : 'pb');
  }
  function enter(next) {
    phase = next;
    elapsed = 0;
    setStep(phase.step);
    draw(phase.from, false);
    if (phase.ping) pulse();
  }
  function advance() {
    var i;
    if (queued) {
      i = queued;
      queued = null;
      enter(i);
      return;
    }
    for (i = 0; i < buttons.length; i++) buttons[i].removeAttribute('aria-pressed');
    i = nextIndex;
    nextIndex = (nextIndex + 1) % LOOP.length;
    enter(LOOP[i]);
  }
  function frame(now) {
    if (!onScreen) { last = null; return; }
    if (last !== null) elapsed += Math.min(now - last, 120);
    last = now;
    if (elapsed >= phase.ms) {
      draw(phase.to, phase.to > phase.from);
      advance();
    } else if (phase.to !== phase.from) {
      draw(phase.from + (phase.to - phase.from) * ease(elapsed / phase.ms), phase.to > phase.from);
    }
    requestAnimationFrame(frame);
  }
  function jump(index) {
    var i;
    var day = STEP_DAY[index];
    for (i = 0; i < buttons.length; i++) {
      if (i === index) buttons[i].setAttribute('aria-pressed', 'true');
      else buttons[i].removeAttribute('aria-pressed');
    }
    if (gp.calm) {
      setStep(index);
      draw(day, false);
      return;
    }
    nextIndex = AFTER_STEP[index];
    queued = { step: index, from: day, to: day, ms: USER_HOLD, ping: index > 0 };
    phase = { step: index, from: pos, to: day, ms: Math.min(1200, 420 + 60 * Math.abs(day - pos)) };
    elapsed = 0;
    setStep(index);
  }
  function makeButtons() {
    var i;
    function wire(index) {
      var heading = items[index].querySelector('h3');
      var button = document.createElement('button');
      button.type = 'button';
      while (heading.firstChild) button.appendChild(heading.firstChild);
      heading.appendChild(button);
      button.addEventListener('click', function () { jump(index); });
      button.addEventListener('focus', function () {
        if (button.matches(':focus-visible')) jump(index);
      });
      buttons.push(button);
    }
    for (i = 0; i < items.length; i++) wire(i);
  }
  function watch() {
    if (!('IntersectionObserver' in window)) { onScreen = true; requestAnimationFrame(frame); return; }
    new IntersectionObserver(function (entries) {
      var seen = entries[entries.length - 1].isIntersecting;
      if (seen === onScreen) return;
      onScreen = seen;
      if (seen) requestAnimationFrame(frame);
    }).observe(root);
  }
  makeButtons();
  if (gp.calm) {
    root.classList.add('is-live');
    setStep(3);
    draw(15, false);
    return;
  }
  gp.whenVisible(root.querySelector('.dial'), function () {
    if (started) return;
    started = true;
    root.classList.add('is-live');
    enter(LOOP[0]);
    watch();
  }, { threshold: 0.35 });
})();


;(function () {
  var root = document.querySelector('.gp-close--c');
  if (!root || !window.gp || gp.calm) return;
  var card = root.querySelector('.card');
  gp.whenVisible(root, function () {
    root.classList.add('is-on');
  }, { threshold: 0.01 });
  if (!card || !window.matchMedia('(hover: hover)').matches) return;
  card.addEventListener('pointermove', function (event) {
    var box = card.getBoundingClientRect();
    card.style.setProperty('--gx', (event.clientX - box.left) + 'px');
    card.style.setProperty('--gy', (event.clientY - box.top) + 'px');
    card.classList.add('is-lit');
  });
  card.addEventListener('pointerleave', function () {
    card.classList.remove('is-lit');
  });
})();

