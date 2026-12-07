(function () {
  var BOOKING_CONFIG = {
    leadWebhookUrl: 'https://services.leadconnectorhq.com/hooks/nVhSHqctd2GUZqYd8AVQ/webhook-trigger/EXW6TiSKuP7lK2G7a2Es',
    scheduleWebhookUrl: 'https://services.leadconnectorhq.com/hooks/nVhSHqctd2GUZqYd8AVQ/webhook-trigger/lxdUf6eyYJrpRZwQI6Rl',
    busyUrl: '/api/busy',
    busyFallbackAppsScriptUrl: 'https://script.google.com/macros/s/AKfycbzl5dD_3WOxEBxjp9naQoxvSxSTSdMZ3jo8Eu2XllRKKzM1xwobGnqd8rEoy9OKZNHj/exec',
    confirmationPath: '/booking-confirmation',
    productionHosts: ['gympropel.com', 'www.gympropel.com'],
    pixelContentName: 'Scale Booking Widget',
    calendarTimeZone: 'America/New_York',
    firstSlotHour: 1,
    lastSlotHour: 23,
    slotMinutes: 30,
    daysAhead: 4,
    leadTimeMs: 60 * 60 * 1000,
    busyTimeoutMs: 5000,
    busyFallbackTimeoutMs: 15000,
    busyStaleAfterSeconds: 60,
    busyRefreshDelayMs: 4000,
    busyRefreshTimeoutMs: 10000,
    busyRefreshTries: 4,
    redirectCapMs: 3300,
    timeZones: [
      { value: 'Pacific/Honolulu', label: 'Hawaii (HT)' },
      { value: 'America/Anchorage', label: 'Alaska (AKT)' },
      { value: 'America/Los_Angeles', label: 'Pacific (PT)' },
      { value: 'America/Phoenix', label: 'Arizona (MST)' },
      { value: 'America/Denver', label: 'Mountain (MT)' },
      { value: 'America/Chicago', label: 'Central (CT)' },
      { value: 'America/New_York', label: 'Eastern (ET)' },
      { value: 'America/Halifax', label: 'Atlantic (AT)' },
      { value: 'Europe/London', label: 'London (GMT/BST)' },
      { value: 'Europe/Paris', label: 'Central Europe (CET)' },
      { value: 'Asia/Dubai', label: 'Dubai (GST)' },
      { value: 'Asia/Kolkata', label: 'India (IST)' },
      { value: 'Asia/Shanghai', label: 'China (CST)' },
      { value: 'Asia/Tokyo', label: 'Japan (JST)' },
      { value: 'Australia/Sydney', label: 'Sydney (AEST)' }
    ]
  };

  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function createWidget(root, scrollHost) {
    var CFG = BOOKING_CONFIG;
    var LIVE = CFG.productionHosts.indexOf(window.location.hostname) !== -1;
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    function q(sel) { return root.querySelector(sel); }
    var form = q('[data-book-form]');
    var pick = q('[data-book-pick]');
    var done = q('[data-book-done]');
    var statusEl = q('[data-book-status]');
    var phone = q('#book-phone');
    var daysEl = q('[data-book-days]');
    var timesEl = q('[data-book-times]');
    var timesLabel = q('[data-book-times-label]');
    var tzSelect = q('#book-tz');
    var confirmBtn = q('[data-book-confirm]');
    var confirmLabel = q('[data-book-confirm-label]');
    var summaryEl = q('[data-book-summary]');
    var whoEl = q('[data-book-who]');
    var fnameEl = q('[data-book-fname]');
    var inputs = Array.prototype.slice.call(form.querySelectorAll('.bk-input'));

    var slotTimes = [];
    for (var h = CFG.firstSlotHour; h <= CFG.lastSlotHour; h++) {
      for (var m = 0; m < 60; m += CFG.slotMinutes) {
        if (h === CFG.lastSlotHour && m > 0) break;
        slotTimes.push((h < 10 ? '0' : '') + h + ':' + (m || '00'));
      }
    }

    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var lastDay = new Date(today);
    lastDay.setDate(lastDay.getDate() + CFG.daysAhead);

    var lead = null;
    var selectedDay = null;
    var selectedTime = null;
    var busy = [];
    var busyLoaded = false;
    var busyLoading = false;
    var busyFailed = false;
    var confirmed = false;
    var tzTimer = 0;

    function pad(n) { return n < 10 ? '0' + n : '' + n; }
    function say(text) { statusEl.textContent = text; }
    function newEventId() {
      return window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : 'evt-' + Date.now() + '-' + Math.random().toString(16).slice(2);
    }
    function formatPhone(raw) {
      var d = raw.replace(/\D/g, '');
      if (d.length > 10 && d.charAt(0) === '1') d = d.substring(1);
      d = d.substring(0, 10);
      if (d.length === 0) return '';
      if (d.length <= 3) return '(' + d;
      if (d.length <= 6) return '(' + d.substring(0, 3) + ') ' + d.substring(3);
      return '(' + d.substring(0, 3) + ') ' + d.substring(3, 6) + '-' + d.substring(6);
    }
    function twelveHour(time) {
      var parts = time.split(':');
      var hour = parseInt(parts[0], 10);
      var suffix = hour >= 12 ? 'PM' : 'AM';
      if (hour === 0) hour = 12; else if (hour > 12) hour -= 12;
      return pad(hour) + ':' + parts[1] + ' ' + suffix;
    }
    function slotInstant(day, time) {
      var parts = time.split(':');
      var asUtc = new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), parseInt(parts[0], 10), parseInt(parts[1], 10), 0));
      var inCalendarZone = asUtc.toLocaleString('en-US', { timeZone: CFG.calendarTimeZone });
      var inUtc = asUtc.toLocaleString('en-US', { timeZone: 'UTC' });
      var offset = new Date(inUtc).getTime() - new Date(inCalendarZone).getTime();
      return new Date(asUtc.getTime() + offset);
    }
    function dateKey(day) { return day.getFullYear() + '-' + pad(day.getMonth() + 1) + '-' + pad(day.getDate()); }
    function longDay(day) { return day.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); }
    function clock(instant, zone) { return instant.toLocaleString('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit', hour12: true }); }

    var visitorZone = CFG.calendarTimeZone;
    try { visitorZone = Intl.DateTimeFormat().resolvedOptions().timeZone || CFG.calendarTimeZone; } catch (e) {}
    var zones = CFG.timeZones.slice();
    if (!zones.some(function (z) { return z.value === visitorZone; })) zones.push({ value: visitorZone, label: visitorZone.replace(/_/g, ' ') });
    function zoneOptionText(zone) { return zone.label + ' · ' + clock(new Date(), zone.value); }
    zones.forEach(function (zone) {
      var opt = document.createElement('option');
      opt.value = zone.value;
      opt.textContent = zoneOptionText(zone);
      if (zone.value === visitorZone) opt.selected = true;
      tzSelect.appendChild(opt);
    });
    function refreshZoneClocks() {
      zones.forEach(function (zone, i) { tzSelect.options[i].textContent = zoneOptionText(zone); });
    }
    function zoneShort(instant, zone) {
      var known = CFG.timeZones.filter(function (z) { return z.value === zone; })[0];
      var match = known && known.label.match(/\(([^)/]+)\)/);
      if (match) return match[1];
      try {
        var part = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' }).formatToParts(instant).filter(function (p) { return p.type === 'timeZoneName'; })[0];
        return part ? part.value : '';
      } catch (e) { return ''; }
    }

    function tooSoon(day, time) { return slotInstant(day, time).getTime() <= Date.now() + CFG.leadTimeMs; }
    function isBusy(day, time) {
      var start = slotInstant(day, time);
      var end = new Date(start.getTime() + CFG.slotMinutes * 60 * 1000);
      return busy.some(function (b) { return start < b.end && end > b.start; });
    }
    function isHeldBack(day, time) {
      var n = day.getFullYear() * 10000 + (day.getMonth() + 1) * 100 + day.getDate();
      var parts = time.split(':');
      n = n * 31 + parseInt(parts[0], 10) * 2 + Math.floor(parseInt(parts[1], 10) / 30);
      return n % 10 === 0;
    }
    function openTimes(day) {
      return slotTimes.filter(function (time) { return !(tooSoon(day, time) || isBusy(day, time) || isHeldBack(day, time)); });
    }

    function applyBusy(data) {
      busy = data.busy.map(function (b) { return { start: new Date(b.start), end: new Date(b.end) }; })
        .filter(function (b) { return b.end.getTime() - b.start.getTime() < 24 * 60 * 60 * 1000; });
      busyLoaded = true;
      var changed = false;
      if (selectedDay && selectedTime && !(openTimes(selectedDay).indexOf(selectedTime) !== -1)) { selectedTime = null; changed = true; }
      if (selectedDay && !openTimes(selectedDay).length) { selectedDay = null; selectedTime = null; changed = true; }
      return changed;
    }
    function repaint(selectionChanged) {
      renderDays();
      if (selectedDay && busyLoaded) renderTimes(); else renderTimesNote();
      if (selectionChanged) renderConfirm();
    }
    function getBusy(url, timeoutMs) {
      var ctl = new AbortController();
      var timer = setTimeout(function () { ctl.abort(); }, timeoutMs);
      return fetch(url, { redirect: 'follow', signal: ctl.signal }).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        var age = +res.headers.get('x-busy-age') || 0;
        return res.json().then(function (data) { return { data: data, age: age }; });
      }).then(function (out) {
        if (!out.data || !Array.isArray(out.data.busy)) throw new Error('bad availability');
        return out;
      }).finally(function () { clearTimeout(timer); });
    }
    function refreshStaleBusy(attempt) {
      setTimeout(function () {
        getBusy(CFG.busyUrl, CFG.busyRefreshTimeoutMs).then(function (out) {
          if (out.age > CFG.busyStaleAfterSeconds) {
            if (attempt < CFG.busyRefreshTries) refreshStaleBusy(attempt + 1);
            return;
          }
          if (!confirmed) repaint(applyBusy(out.data));
        }).catch(function () {});
      }, CFG.busyRefreshDelayMs);
    }
    function sampleBusy() {
      var blocks = [['00:00', '10:00'], ['12:00', '13:00'], ['14:30', '15:30'], ['17:00', '23:30']];
      var out = [];
      for (var i = 0; i <= CFG.daysAhead; i++) {
        var day = new Date(today);
        day.setDate(day.getDate() + i);
        blocks.forEach(function (b, n) {
          if (n === 1 && i % 2) return;
          out.push({ start: slotInstant(day, b[0]).toISOString(), end: slotInstant(day, b[1]).toISOString() });
        });
        out.push({ start: slotInstant(day, '23:30').toISOString(), end: new Date(slotInstant(day, '23:30').getTime() + 30 * 60 * 1000).toISOString() });
      }
      return { busy: out };
    }
    function loadBusy() {
      if (busyLoading) return;
      busyLoading = true;
      busyLoaded = false;
      busyFailed = false;
      if (!LIVE) {
        applyBusy(sampleBusy());
        repaint(false);
        return;
      }
      var fallback = function () { return getBusy(CFG.busyFallbackAppsScriptUrl, CFG.busyFallbackTimeoutMs); };
      getBusy(CFG.busyUrl, CFG.busyTimeoutMs).catch(fallback).catch(fallback).then(function (out) {
        applyBusy(out.data);
        if (out.age > CFG.busyStaleAfterSeconds) refreshStaleBusy(1);
      }).catch(function () {
        busyFailed = true;
        busyLoading = false;
      }).finally(function () { repaint(false); });
    }

    function renderDays() {
      var hadFocus = daysEl.contains(document.activeElement) ? document.activeElement.dataset.date : null;
      daysEl.textContent = '';
      for (var cursor = new Date(today); cursor <= lastDay; cursor.setDate(cursor.getDate() + 1)) {
        var day = new Date(cursor);
        var count = busyLoaded ? openTimes(day).length : -1;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'bk-day';
        var top = document.createElement('span');
        top.textContent = day.getTime() === today.getTime() ? 'Today' : DAYS[day.getDay()].slice(0, 3);
        var num = document.createElement('b');
        num.textContent = day.getDate();
        var mon = document.createElement('small');
        mon.textContent = MONTHS[day.getMonth()].slice(0, 3);
        btn.appendChild(top);
        btn.appendChild(num);
        btn.appendChild(mon);
        if (count <= 0) {
          btn.disabled = true;
          btn.setAttribute('aria-label', longDay(day) + (count < 0 ? ', loading times' : ', no times available'));
        } else {
          btn.dataset.date = dateKey(day);
          btn.setAttribute('aria-label', longDay(day) + ', ' + count + ' times available');
        }
        var on = !!selectedDay && day.getTime() === selectedDay.getTime();
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        daysEl.appendChild(btn);
      }
      if (hadFocus) {
        var again = daysEl.querySelector('[data-date="' + hadFocus + '"]');
        if (again) again.focus({ preventScroll: true });
      }
      if (!selectedDay) renderTimesNote();
    }
    function note(text, cls) {
      var p = document.createElement('p');
      p.className = 'bk-note' + (cls ? ' ' + cls : '');
      p.textContent = text;
      timesEl.textContent = '';
      timesEl.appendChild(p);
      return p;
    }
    function renderTimesNote() {
      if (busyLoaded) { note('Choose a day above to see open times.'); return; }
      if (busyFailed) {
        var p = note('Couldn’t load Vincent’s calendar. ', 'is-fail');
        p.setAttribute('role', 'alert');
        var retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'bk-retry';
        retry.setAttribute('data-book-retry', '');
        retry.textContent = 'Try again';
        p.appendChild(retry);
        return;
      }
      note('Checking Vincent’s calendar…', 'is-loading');
    }
    function renderTimes() {
      if (!busyLoaded) { renderTimesNote(); return; }
      var times = openTimes(selectedDay);
      if (!times.length) { note('No available times on this day. Please pick another date.'); return; }
      var label = longDay(selectedDay);
      var group = document.createElement('div');
      group.className = 'bk-slots';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', 'Open times on ' + label);
      times.forEach(function (time) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'bk-slot';
        var text = clock(slotInstant(selectedDay, time), tzSelect.value);
        btn.textContent = text;
        btn.dataset.time = time;
        btn.setAttribute('aria-label', text + ' on ' + label);
        var on = selectedTime === time;
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        group.appendChild(btn);
      });
      timesEl.textContent = '';
      timesEl.appendChild(group);
    }
    function renderConfirm() {
      var ready = !!(selectedDay && selectedTime);
      confirmBtn.disabled = !ready;
      var summary = '';
      if (ready) {
        var instant = slotInstant(selectedDay, selectedTime);
        var at = clock(instant, tzSelect.value);
        summary = DAYS[selectedDay.getDay()] + ', ' + MONTHS[selectedDay.getMonth()] + ' ' + selectedDay.getDate() + ' at ' + at + ' ' + zoneShort(instant, tzSelect.value);
        confirmBtn.setAttribute('aria-label', 'Confirm my call, ' + DAYS[selectedDay.getDay()] + ' ' + MONTHS[selectedDay.getMonth()] + ' ' + selectedDay.getDate() + ' at ' + at);
      } else {
        confirmBtn.removeAttribute('aria-label');
        if (selectedDay) summary = DAYS[selectedDay.getDay()] + ', ' + MONTHS[selectedDay.getMonth()] + ' ' + selectedDay.getDate() + ': pick a time';
      }
      confirmLabel.textContent = ready ? 'Confirm my call' : 'Pick a time first';
      summaryEl.textContent = summary;
    }

    function setStep(n) {
      Array.prototype.forEach.call(root.querySelectorAll('[data-book-step]'), function (el) {
        var step = +el.getAttribute('data-book-step');
        el.classList.toggle('is-on', step <= n);
        el.classList.toggle('is-done', step < n);
        if (step === n) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current');
      });
      form.hidden = n !== 1;
      pick.hidden = n !== 2;
      done.hidden = n !== 3;
    }

    function fieldError(input) {
      var value = input.value.trim();
      if (input.required && !value) return 'Required';
      if (input.type === 'email' && value && !EMAIL.test(value)) return 'Check the email';
      if (input.type === 'tel' && value && value.replace(/\D/g, '').length < 10) return 'Enter a 10-digit number';
      return '';
    }
    function showError(input, message) {
      var wrap = input.closest('.bk-f');
      wrap.classList.toggle('is-error', !!message);
      wrap.querySelector('.bk-err').textContent = message;
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
    }
    function consentText(box) {
      if (!box) return '';
      var label = box.closest('label') || root.querySelector('label[for="' + box.id + '"]');
      return label ? label.textContent.replace(/\s+/g, ' ').trim() : '';
    }
    function postJson(url, payload, onEnd) {
      if (!LIVE || !url) { if (onEnd) setTimeout(onEnd, LIVE ? 0 : 600); return; }
      try {
        var xhr = new XMLHttpRequest();
        xhr.open('POST', url, true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        if (onEnd) xhr.onloadend = onEnd;
        xhr.send(JSON.stringify(payload));
      } catch (e) { if (onEnd) onEnd(); }
    }
    function pixel(name, eventId) {
      if (LIVE && typeof window.fbq === 'function') window.fbq('track', name, { content_name: CFG.pixelContentName }, { eventID: eventId });
    }

    phone.addEventListener('input', function () {
      var caret = phone.selectionStart;
      var before = phone.value;
      phone.value = formatPhone(before);
      var shift = phone.value.length - before.length;
      try { phone.setSelectionRange(caret + shift, caret + shift); } catch (e) {}
    });
    inputs.forEach(function (input) {
      input.addEventListener('input', function () {
        if (input.closest('.bk-f').classList.contains('is-error')) showError(input, fieldError(input));
      });
      input.addEventListener('blur', function () {
        if (input.value.trim()) showError(input, fieldError(input));
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.hidden || confirmed) return;
      var bad = [];
      inputs.forEach(function (input) {
        var message = fieldError(input);
        showError(input, message);
        if (message) bad.push(input);
      });
      if (bad.length) {
        bad[0].focus();
        say('');
        say('Please fix the highlighted fields.');
        return;
      }
      var lname = form.querySelector('#book-lname');
      lead = {
        first_name: form.querySelector('#book-fname').value.trim(),
        last_name: lname ? lname.value.trim() : '',
        company_name: form.querySelector('#book-company').value.trim(),
        email: form.querySelector('#book-email').value.trim(),
        phone: '+1' + phone.value.replace(/\D/g, ''),
        submitted_at: new Date().toISOString(),
        event_id: newEventId()
      };
      var transactional = form.querySelector('[name="consent_transactional"]');
      var marketing = form.querySelector('[name="consent_marketing"]');
      lead.consent_transactional = !!(transactional && transactional.checked);
      lead.consent_marketing = !!(marketing && marketing.checked);
      lead.consent_text_transactional = consentText(transactional);
      lead.consent_text_marketing = consentText(marketing);
      lead.consent_captured_at = lead.submitted_at;
      lead.consent_page = window.location.href;
      postJson(CFG.leadWebhookUrl, lead);
      pixel('Lead', lead.event_id);
      loadBusy();
      whoEl.textContent = [lead.first_name + (lead.last_name ? ' ' + lead.last_name : ''), lead.company_name].filter(Boolean).join(' · ');
      fnameEl.textContent = lead.first_name;
      selectedDay = null;
      selectedTime = null;
      timesLabel.textContent = 'Choose a day to see open times';
      setStep(2);
      renderDays();
      renderConfirm();
      refreshZoneClocks();
      clearInterval(tzTimer);
      tzTimer = setInterval(refreshZoneClocks, 60000);
      say('Details saved. Pick a day and time.');
      (daysEl.querySelector('.bk-day:not(:disabled)') || q('[data-book-pick-title]')).focus({ preventScroll: true });
      if (scrollHost) { scrollHost.scrollTop = 0; return; }
      var top = root.getBoundingClientRect().top;
      if (top < 90 || top > window.innerHeight * 0.5) window.scrollTo({ top: window.scrollY + top - 96 });
    });

    q('[data-book-edit]').addEventListener('click', function () {
      if (confirmed) return;
      selectedDay = null;
      selectedTime = null;
      clearInterval(tzTimer);
      setStep(1);
      renderDays();
      renderConfirm();
      form.querySelector('#book-fname').focus({ preventScroll: true });
      say('Step 1: edit your details.');
    });

    tzSelect.addEventListener('change', function () {
      if (selectedDay) renderTimes();
      renderConfirm();
    });

    daysEl.addEventListener('click', function (e) {
      if (!lead || confirmed) return;
      var btn = e.target.closest('.bk-day[data-date]');
      if (!btn) return;
      var parts = btn.dataset.date.split('-');
      selectedDay = new Date(+parts[0], +parts[1] - 1, +parts[2]);
      selectedTime = null;
      renderDays();
      timesLabel.textContent = DAYS[selectedDay.getDay()] + ', ' + MONTHS[selectedDay.getMonth()] + ' ' + selectedDay.getDate();
      renderTimes();
      renderConfirm();
      timesEl.scrollTop = 0;
      say(MONTHS[selectedDay.getMonth()] + ' ' + selectedDay.getDate() + ', ' + selectedDay.getFullYear() + ' selected. Now pick a time.');
    });

    timesEl.addEventListener('click', function (e) {
      if (confirmed) return;
      if (e.target.closest('[data-book-retry]')) {
        loadBusy();
        renderTimesNote();
        return;
      }
      var btn = e.target.closest('.bk-slot');
      if (!btn) return;
      selectedTime = btn.dataset.time;
      Array.prototype.forEach.call(timesEl.querySelectorAll('.bk-slot'), function (other) {
        var on = other === btn;
        other.classList.toggle('is-on', on);
        other.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      renderConfirm();
      say(btn.textContent + ' selected. Confirm your call below.');
    });

    confirmBtn.addEventListener('click', function () {
      if (confirmed || !selectedDay || !selectedTime || !lead) return;
      confirmed = true;
      var date = dateKey(selectedDay);
      var booking = {
        first_name: lead.first_name,
        last_name: lead.last_name,
        company_name: lead.company_name,
        email: lead.email,
        phone: lead.phone,
        date: date,
        time: selectedTime,
        appointment_time: pad(selectedDay.getMonth() + 1) + '-' + pad(selectedDay.getDate()) + '-' + selectedDay.getFullYear() + ' ' + twelveHour(selectedTime),
        selected_slot: date + 'T' + selectedTime + ':00',
        timezone: CFG.calendarTimeZone,
        visitor_timezone: tzSelect.value,
        booked_at: new Date().toISOString(),
        event_id: newEventId()
      };
      confirmBtn.disabled = true;
      confirmBtn.setAttribute('aria-busy', 'true');
      confirmBtn.classList.add('is-busy');
      confirmLabel.textContent = 'Booking your call…';
      pick.classList.add('is-sending');
      Array.prototype.forEach.call(pick.querySelectorAll('button, select'), function (el) { el.disabled = true; });
      say('Booking your call.');
      var target = CFG.confirmationPath + '?date=' + encodeURIComponent(date) + '&time=' + encodeURIComponent(selectedTime) + '&fname=' + encodeURIComponent(lead.first_name) + '&lname=' + encodeURIComponent(lead.last_name) + '&tz=' + encodeURIComponent(tzSelect.value);
      var left = false;
      function finish() {
        if (left) return;
        left = true;
        if (LIVE) { window.location.href = target; return; }
        var instant = slotInstant(selectedDay, selectedTime);
        q('[data-book-done-when]').textContent = DAYS[selectedDay.getDay()] + ', ' + MONTHS[selectedDay.getMonth()] + ' ' + selectedDay.getDate() + ' at ' + clock(instant, tzSelect.value) + ' ' + zoneShort(instant, tzSelect.value);
        q('[data-book-done-name]').textContent = lead.first_name;
        clearInterval(tzTimer);
        setStep(3);
        done.focus({ preventScroll: true });
        say('Preview only. Nothing was sent.');
      }
      postJson(CFG.scheduleWebhookUrl, booking, finish);
      pixel('Schedule', booking.event_id);
      if (LIVE) setTimeout(finish, CFG.redirectCapMs);
    });

    q('[data-book-again]').addEventListener('click', function () {
      confirmed = false;
      lead = null;
      selectedDay = null;
      selectedTime = null;
      pick.classList.remove('is-sending');
      Array.prototype.forEach.call(pick.querySelectorAll('button, select'), function (el) { el.disabled = false; });
      confirmBtn.removeAttribute('aria-busy');
      confirmBtn.classList.remove('is-busy');
      setStep(1);
      renderDays();
      renderConfirm();
      form.querySelector('#book-fname').focus({ preventScroll: true });
    });

    var params = new URLSearchParams(window.location.search);
    var prefill = {
      'book-fname': ['first_name', 'fname', 'firstName', 'full_name', 'name'],
      'book-lname': ['last_name', 'lname', 'lastName'],
      'book-email': ['email'],
      'book-phone': ['phone', 'phone_number', 'phoneNumber'],
      'book-company': ['company_name', 'company', 'companyName', 'gym_name', 'gymName']
    };
    Object.keys(prefill).forEach(function (id) {
      var input = root.querySelector('#' + id);
      var key = prefill[id].filter(function (k) { return params.get(k); })[0];
      if (input && key) {
        input.value = params.get(key);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });

    root.classList.toggle('is-preview', !LIVE);
    q('[data-book-demo]').hidden = LIVE;
    root.hidden = false;
    setStep(1);
    renderDays();
    renderConfirm();

    form.addEventListener('focusin', loadBusy, { once: true });

    function focusStart() {
      var target = done;
      if (!form.hidden) target = inputs.filter(function (input) { return !input.value.trim(); })[0] || inputs[0];
      else if (!pick.hidden) target = daysEl.querySelector('.bk-day:not(:disabled)') || q('[data-book-pick-title]');
      target.focus({ preventScroll: true });
    }
    return { prime: loadBusy, focusStart: focusStart };
  }

  function mountWidget(host, scrollHost) {
    var template = document.getElementById('bk-widget-tpl');
    if (!template || !template.content) return null;
    host.appendChild(template.content.cloneNode(true));
    return createWidget(host.querySelector('[data-book]'), scrollHost);
  }

  function isBookLink(link) {
    var url;
    try { url = new URL(link.href); } catch (e) { return false; }
    if (url.protocol !== window.location.protocol || url.host !== window.location.host) return false;
    return /\/book(\/(index\.html)?)?$/.test(url.pathname);
  }
  function isShown(el) {
    return !!el && document.contains(el) && el.getClientRects().length > 0 && window.getComputedStyle(el).visibility !== 'hidden';
  }
  function closeMenu() {
    if (window.gp && window.gp.closeMenu) window.gp.closeMenu();
  }

  var inlineHost = document.querySelector('[data-bk-inline]');
  var inlineWidget = inlineHost ? mountWidget(inlineHost, null) : null;

  var modal = null;
  var panel = null;
  var modalWidget = null;
  var trigger = null;
  var closing = false;
  var pressedOutside = false;

  function focusable() {
    return Array.prototype.filter.call(modal.querySelectorAll('button, input, select, a[href], [tabindex="0"]'), function (el) {
      return !el.disabled && isShown(el);
    });
  }
  function keepFocusInside(e) {
    if (e.key !== 'Tab') return;
    var list = focusable();
    if (!list.length) { e.preventDefault(); return; }
    var first = list[0];
    var last = list[list.length - 1];
    var at = document.activeElement;
    var inside = list.indexOf(at) !== -1;
    if (e.shiftKey && (at === first || !inside)) { e.preventDefault(); last.focus(); return; }
    if (!e.shiftKey && (at === last || (!inside && !modal.contains(at)))) { e.preventDefault(); first.focus(); }
  }
  function lockPage(on) {
    var html = document.documentElement;
    if (on) html.style.setProperty('--bk-sbw', (window.innerWidth - html.clientWidth) + 'px');
    html.classList.toggle('bk-lock', on);
    if (!on) html.style.removeProperty('--bk-sbw');
  }
  function buildModal() {
    var template = document.getElementById('bk-modal-tpl');
    if (!template || !template.content || !window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return false;
    document.body.appendChild(template.content.cloneNode(true));
    modal = document.body.querySelector('dialog.bk-modal');
    panel = modal.querySelector('.bk-panel');
    modalWidget = mountWidget(modal.querySelector('[data-bk-mount]'), modal.querySelector('[data-bk-scroll]'));
    if (!modalWidget) { modal.remove(); modal = null; return false; }
    modal.querySelector('[data-bk-close]').addEventListener('click', closeModal);
    modal.addEventListener('cancel', function (e) { e.preventDefault(); closeModal(); });
    modal.addEventListener('keydown', keepFocusInside);
    modal.addEventListener('pointerdown', function (e) { pressedOutside = e.target === modal; });
    modal.addEventListener('click', function (e) { if (e.target === modal && pressedOutside) closeModal(); });
    return true;
  }
  function openModal(from) {
    if (!modal && !buildModal()) return false;
    if (modal.open) return true;
    trigger = from;
    closeMenu();
    lockPage(true);
    modal.showModal();
    modal.querySelector('[data-bk-scroll]').scrollTop = 0;
    modalWidget.prime();
    if (window.matchMedia('(pointer: coarse)').matches) modal.querySelector('.bk-title').focus({ preventScroll: true });
    else modalWidget.focusStart();
    return true;
  }
  function closeModal() {
    if (!modal || !modal.open || closing) return;
    closing = true;
    function end(e) {
      if (!closing || (e && e.target !== panel)) return;
      closing = false;
      panel.removeEventListener('animationend', end);
      modal.classList.remove('is-closing');
      modal.close();
      lockPage(false);
      var back = isShown(trigger) ? trigger : [document.querySelector('.nav .menu'), document.querySelector('.nav .buy')].filter(isShown)[0];
      if (back) back.focus({ preventScroll: true });
      trigger = null;
    }
    if (calm) { end(); return; }
    modal.classList.add('is-closing');
    panel.addEventListener('animationend', end);
    setTimeout(end, 360);
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var link = e.target.closest ? e.target.closest('a[href]') : null;
    if (!link || link.target === '_blank' || link.hasAttribute('download') || !isBookLink(link)) return;
    if (inlineWidget) {
      e.preventDefault();
      closeMenu();
      var top = inlineHost.getBoundingClientRect().top + window.scrollY - 110;
      window.scrollTo({ top: Math.max(0, top), behavior: calm ? 'auto' : 'smooth' });
      inlineWidget.focusStart();
      return;
    }
    if (inlineHost) return;
    if (openModal(link)) e.preventDefault();
  });
})();
