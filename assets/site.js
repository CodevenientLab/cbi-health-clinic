/* CBI Health Clinic: site behaviour
   No dependencies. All clinic facts live in CONFIG, SERVICES and HOURS below so they are easy to update. */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Configuration                                                       */
  /* ------------------------------------------------------------------ */
  var CONFIG = {
    clinicName: 'CBI Health Clinic',
    phoneTel: '+27683972865',
    phoneDisplay: '068 397 2865',
    whatsapp: '27683972865',
    email: 'admin@cbihealth.org.za',
    address: '50021 Block F, Dihatshwane, Mahikeng, 2745',
    tz: 'Africa/Johannesburg',
    /* Lead delivery. Leave empty to use the WhatsApp / email handoff.
       To receive requests straight into the inbox, paste a form endpoint here, for example a
       Formspree or Web3Forms URL that forwards to admin@cbihealth.org.za. */
    endpoint: ''
  };

  /* Opening hours as shown on the clinic signage: day index (0 = Sunday) -> [open hour, close hour] */
  var HOURS = { 1: [8, 17], 2: [8, 17], 3: [8, 17], 4: [8, 17], 5: [8, 17], 6: [8, 13] };

  var WINDOWS = [
    { id: 'morning', label: 'Morning', start: 8, end: 11 },
    { id: 'midday', label: 'Midday', start: 11, end: 14 },
    { id: 'afternoon', label: 'Afternoon', start: 14, end: 17 }
  ];

  var COLORS = { everyday: '#1b86c6', family: '#4a9e3f', screening: '#e8873a', other: '#c9292c' };
  var CAT_NAMES = { everyday: 'Everyday care', family: 'Mother & child', screening: 'Screening & testing' };

  /* Services exactly as listed on the clinic signage. `msg` is the neutral wording used in messages. */
  var SERVICES = [
    { id: 'minor', label: 'Minor ailments', cat: 'everyday', desc: 'Assessment and treatment for everyday illnesses and minor complaints.', msg: 'Minor ailments', bring: ['Any clinic card or medicine you already use'] },
    { id: 'fp', label: 'Family planning', cat: 'family', desc: 'Confidential family planning advice and services.', msg: 'Family planning', bring: [] },
    { id: 'anc', label: 'Antenatal care & sonar', cat: 'family', desc: 'Check-ups during pregnancy, including sonar.', msg: 'Antenatal care and sonar', bring: ['Your antenatal or clinic card, if you have one'] },
    { id: 'baby', label: 'Sick baby clinic & immunisation', cat: 'family', desc: 'Care for unwell babies and children, and childhood immunisation.', msg: 'Sick baby clinic and immunisation', bring: ['The child\u2019s Road to Health card'] },
    { id: 'hiv', label: 'HIV testing & counselling', cat: 'screening', desc: 'Confidential HIV testing with counselling.', msg: 'Confidential testing and counselling', bring: [] },
    { id: 'wellness', label: 'Wellness assessment', sub: 'BP, glucose & cholesterol', cat: 'screening', desc: 'A wellness assessment with blood pressure, blood glucose and cholesterol testing.', msg: 'Wellness assessment (BP, glucose, cholesterol)', bring: ['Any clinic card or medicine you already use'] },
    { id: 'hb', label: 'HB testing', sub: 'Haemoglobin', cat: 'screening', desc: 'A haemoglobin (HB) blood test.', msg: 'HB (haemoglobin) testing', bring: [] },
    { id: 'wound', label: 'Wound care', cat: 'everyday', desc: 'Cleaning, dressing and follow-up care for wounds.', msg: 'Wound care', bring: [] }
  ];
  var OTHER = { id: 'other', label: 'Something else', sub: 'Not sure yet', cat: 'other', msg: 'General enquiry', bring: [] };

  var WHO = [
    { id: 'me', label: 'Me', msg: 'Myself' },
    { id: 'child', label: 'My child', msg: 'My child' },
    { id: 'family', label: 'A family member', msg: 'A family member' },
    { id: 'other', label: 'Someone else', msg: 'Someone else' }
  ];

  var METHODS = [
    { id: 'whatsapp', label: 'WhatsApp' },
    { id: 'call', label: 'Phone call' },
    { id: 'sms', label: 'SMS' }
  ];

  var ETA = ['About 40 seconds', 'About 30 seconds', 'About 20 seconds', 'About 10 seconds', 'Last step'];

  /* ------------------------------------------------------------------ */
  /* Helpers                                                             */
  /* ------------------------------------------------------------------ */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function byId(list, id) { for (var i = 0; i < list.length; i++) { if (list[i].id === id) return list[i]; } return null; }

  var WD_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var WD_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* Current time in South Africa regardless of the visitor's device time zone */
  function sastNow() {
    var parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: CONFIG.tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(new Date());
    var g = function (t) { return parseInt(parts.filter(function (p) { return p.type === t; })[0].value, 10); };
    var o = { y: g('year'), m: g('month'), d: g('day'), h: g('hour') % 24, min: g('minute') };
    o.minutes = o.h * 60 + o.min;
    o.dow = new Date(Date.UTC(o.y, o.m - 1, o.d)).getUTCDay();
    return o;
  }

  function addDays(base, n) {
    var t = new Date(Date.UTC(base.y, base.m - 1, base.d + n));
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), dow: t.getUTCDay() };
  }
  function iso(o) { return o.y + '-' + pad(o.m) + '-' + pad(o.d); }

  /* South African public holidays (national, with the Sunday-to-Monday rule) */
  var holidayCache = {};
  function easter(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
      f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
      i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7,
      m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31),
      da = ((h + l - 7 * m + 114) % 31) + 1;
    return { y: y, m: mo, d: da };
  }
  function holidaysFor(y) {
    if (holidayCache[y]) return holidayCache[y];
    var set = {};
    var add = function (m, d) {
      var base = { y: y, m: m, d: d };
      set[iso(base)] = true;
      if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0) set[iso(addDays(base, 1))] = true;
    };
    [[1, 1], [3, 21], [4, 27], [5, 1], [6, 16], [8, 9], [9, 24], [12, 16], [12, 25], [12, 26]].forEach(function (x) { add(x[0], x[1]); });
    var e = easter(y);
    set[iso(addDays(e, -2))] = true; /* Good Friday */
    set[iso(addDays(e, 1))] = true;  /* Family Day */
    holidayCache[y] = set;
    return set;
  }
  function isHoliday(o) { return !!holidaysFor(o.y)[iso(o)]; }
  function isOpenDay(o) { return !!HOURS[o.dow] && !isHoliday(o); }

  function windowsFor(dow) {
    var h = HOURS[dow];
    if (!h) return [];
    return WINDOWS.filter(function (w) { return w.start < h[1]; }).map(function (w) {
      var end = Math.min(w.end, h[1]);
      return { id: w.id, label: w.label, start: w.start, end: end, range: pad(w.start) + ':00 to ' + pad(end) + ':00' };
    });
  }

  /* ------------------------------------------------------------------ */
  /* Privacy dialog and section focus rail                               */
  /* ------------------------------------------------------------------ */
  var dlg = $('#privacy');
  if (dlg && typeof dlg.showModal === 'function') {
    $$('[data-open-privacy]').forEach(function (b) { b.addEventListener('click', function () { dlg.showModal(); }); });
    $('#privacyClose').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  } else {
    $$('[data-open-privacy]').forEach(function (b) { b.hidden = true; });
  }

  var focusRail = $('.focus-rail');
  if (focusRail) {
    var focusLinks = $$('a[href^="#"]', focusRail);
    var focusTargets = focusLinks.map(function (link) { return $(link.getAttribute('href')); }).filter(Boolean);
    var focusUpdatePending = false;
    var updateFocusRail = function () {
      focusUpdatePending = false;
      var current = focusTargets[0];
      var threshold = Math.min(window.innerHeight * 0.42, 320);
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        current = focusTargets[focusTargets.length - 1];
      } else {
        focusTargets.forEach(function (target) {
          if (target.getBoundingClientRect().top <= threshold) current = target;
        });
      }
      focusLinks.forEach(function (link) {
        if (link.getAttribute('href') === '#' + current.id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    };
    var scheduleFocusUpdate = function () {
      if (!focusUpdatePending) {
        focusUpdatePending = true;
        window.requestAnimationFrame(updateFocusRail);
      }
    };
    updateFocusRail();
    window.addEventListener('scroll', scheduleFocusUpdate, { passive: true });
    window.addEventListener('resize', scheduleFocusUpdate);
  }

  var yr = $('#year');
  if (yr) yr.textContent = String(sastNow().y);

  /* ------------------------------------------------------------------ */
  /* Live status and hours table                                         */
  /* ------------------------------------------------------------------ */
  function nextOpenLabel(now) {
    var h = HOURS[now.dow];
    if (isOpenDay(now) && h && now.minutes < h[0] * 60) return 'today at ' + pad(h[0]) + ':00';
    for (var i = 1; i <= 10; i++) {
      var d = addDays(now, i);
      if (isOpenDay(d)) return (i === 1 ? 'tomorrow' : WD_LONG[d.dow]) + ' at ' + pad(HOURS[d.dow][0]) + ':00';
    }
    return 'soon';
  }

  function updateStatus() {
    var now = sastNow(), h = HOURS[now.dow], hol = isHoliday(now);
    var open = !!h && !hol && now.minutes >= h[0] * 60 && now.minutes < h[1] * 60;
    var badge = $('#statusBadge'), text = $('#statusText'), sub = $('#statusSub');
    if (!badge) return;
    badge.classList.toggle('open', open);
    badge.classList.toggle('closed', !open);
    if (open) {
      var left = h[1] * 60 - now.minutes;
      text.textContent = left <= 60 ? 'Closing soon' : 'Currently open';
      sub.textContent = left <= 60 ? 'Closes at ' + pad(h[1]) + ':00 today. Call before you travel.' : 'Open until ' + pad(h[1]) + ':00 today';
    } else {
      text.textContent = hol ? 'Closed today' : 'Closed now';
      sub.textContent = (hol ? 'Public holiday. ' : '') + 'Opens ' + nextOpenLabel(now);
    }
    var clock = $('#clock');
    if (clock) clock.textContent = WD_SHORT[now.dow] + ' ' + pad(now.h) + ':' + pad(now.min) + ' SAST';
    $$('.hours tr').forEach(function (tr) {
      var isToday = parseInt(tr.getAttribute('data-day'), 10) === now.dow;
      tr.classList.toggle('today', isToday);
      var label = $('.hours-today', tr);
      if (label) label.hidden = !isToday;
    });
  }
  updateStatus();
  setInterval(updateStatus, 60000);

  /* ------------------------------------------------------------------ */
  /* Services list and filters                                           */
  /* ------------------------------------------------------------------ */
  var svcList = $('#svcList');
  SERVICES.forEach(function (s, i) {
    var li = document.createElement('li');
    li.className = 'svc';
    li.setAttribute('data-cat', s.cat);
    li.innerHTML =
      '<span class="svc-n">' + pad(i + 1) + '</span>' +
      '<div class="svc-body">' +
      '<span class="svc-cat"><i style="background:' + COLORS[s.cat] + '"></i>' + CAT_NAMES[s.cat] + '</span>' +
      '<h3>' + s.label.replace('&', '&amp;') + '</h3>' +
      '<p>' + s.desc + '</p>' +
      '<button type="button" class="linkbtn" data-svc="' + s.id + '">Request this service</button>' +
      '</div>';
    svcList.appendChild(li);
  });

  $$('.chip[data-filter]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      var f = chip.getAttribute('data-filter');
      $$('.chip[data-filter]').forEach(function (c) {
        var on = c === chip;
        c.classList.toggle('is-on', on);
        c.setAttribute('aria-pressed', String(on));
      });
      $$('.svc', svcList).forEach(function (li) { li.hidden = !(f === 'all' || li.getAttribute('data-cat') === f); });
    });
  });

  /* ------------------------------------------------------------------ */
  /* Visit request wizard                                                */
  /* ------------------------------------------------------------------ */
  var form = $('#wForm'), wizard = $('#wizard');
  var steps = $$('.step', form);
  var doneBox = $('#done');
  var state = newState();

  function newState() {
    return { step: 1, service: null, who: null, day: null, win: null, name: '', phone: '', method: 'whatsapp', consent: false, ref: makeRef(), partialSent: false, sending: false };
  }
  function makeRef() {
    var chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', s = 'CBI-';
    var buf = new Uint32Array(4);
    (window.crypto || window.msCrypto).getRandomValues(buf);
    for (var i = 0; i < 4; i++) s += chars[buf[i] % chars.length];
    return s;
  }

  function optHTML(o) {
    return '<label class="opt ' + (o.cls || '') + '"' + (o.style ? ' style="' + o.style + '"' : '') + '>' +
      '<input type="radio" name="' + o.name + '" value="' + o.value + '"' + (o.checked ? ' checked' : '') + '>' +
      '<span>' + o.title + (o.sub ? '<small>' + o.sub + '</small>' : '') + '</span></label>';
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function renderService() {
    var all = SERVICES.concat([OTHER]);
    $('#optsService').innerHTML = all.map(function (s) {
      return optHTML({ name: 'service', value: s.id, title: esc(s.label), sub: s.sub ? esc(s.sub) : '', checked: state.service === s.id, cls: 'opt-svc', style: '--dot:' + COLORS[s.cat] });
    }).join('');
  }
  function renderWho() {
    $('#optsWho').innerHTML = WHO.map(function (w) {
      return optHTML({ name: 'who', value: w.id, title: esc(w.label), checked: state.who === w.id });
    }).join('');
  }
  function renderMethods() {
    $('#optsMethod').innerHTML = METHODS.map(function (m) {
      return optHTML({ name: 'method', value: m.id, title: m.label, checked: state.method === m.id });
    }).join('');
  }

  /* Day options: only open days with at least one usable window */
  var dayOptions = [];
  function buildDays() {
    var now = sastNow(), out = [];
    for (var i = 0; i < 28 && out.length < 6; i++) {
      var d = addDays(now, i);
      if (!isOpenDay(d)) continue;
      var wins = windowsFor(d.dow).filter(function (w) { return i > 0 || w.end * 60 > now.minutes + 30; });
      if (!wins.length) continue;
      var dateTxt = d.d + ' ' + MONTHS[d.m - 1];
      out.push({
        key: iso(d), dow: d.dow, wins: wins,
        head: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : WD_SHORT[d.dow],
        date: dateTxt,
        text: i === 0 ? 'Today, ' + dateTxt : i === 1 ? 'Tomorrow, ' + dateTxt : WD_SHORT[d.dow] + ' ' + dateTxt
      });
    }
    dayOptions = out;
  }
  function renderDays() {
    buildDays();
    if (state.day && state.day !== 'asap' && !byKey(state.day.key)) { state.day = null; state.win = null; }
    var html = optHTML({ name: 'day', value: 'asap', title: 'As soon as possible', sub: 'We will call you first', checked: state.day === 'asap' });
    html += dayOptions.map(function (d) {
      return optHTML({ name: 'day', value: d.key, title: d.head, sub: d.date, checked: state.day && state.day.key === d.key });
    }).join('');
    $('#optsDay').innerHTML = html;
    renderTimes();
    syncNext3();
  }
  function byKey(k) { for (var i = 0; i < dayOptions.length; i++) { if (dayOptions[i].key === k) return dayOptions[i]; } return null; }
  function renderTimes() {
    var wrap = $('#timeWrap');
    if (!state.day || state.day === 'asap') { wrap.hidden = true; return; }
    var d = byKey(state.day.key);
    var html = d.wins.map(function (w) {
      return optHTML({ name: 'win', value: w.id, title: w.label, sub: w.range, checked: state.win && state.win.id === w.id });
    }).join('');
    html += optHTML({ name: 'win', value: 'any', title: 'Any time that day', sub: 'Whatever is free', checked: state.win && state.win.id === 'any' });
    $('#optsTime').innerHTML = html;
    $('#timeLabel').textContent = 'Which part of ' + (d.head === 'Today' || d.head === 'Tomorrow' ? d.head.toLowerCase() : WD_LONG[d.dow]) + '?';
    wrap.hidden = false;
  }
  function syncNext3() {
    $('#next3').disabled = !(state.day === 'asap' || (state.day && state.win));
  }

  /* Text helpers */
  function whenText() {
    if (!state.day) return '';
    if (state.day === 'asap') return 'As soon as possible';
    var t = state.day.text;
    if (state.win) t += ', ' + (state.win.id === 'any' ? 'any time' : state.win.label.toLowerCase() + ' (' + state.win.range + ')');
    return t;
  }
  function methodLabel() { return byId(METHODS, state.method).label; }
  function methodPhrase() { return { whatsapp: 'WhatsApp', call: 'phone call', sms: 'SMS' }[state.method]; }
  function serviceObj() { return state.service ? (byId(SERVICES, state.service) || OTHER) : null; }
  function serviceDisplay() { var s = serviceObj(); return s ? s.label + (s.sub ? ' (' + s.sub + ')' : '') : ''; }

  /* Visit pass preview (desktop) */
  function setRow(key, text, fallback) {
    var row = $('.pass-rows [data-row="' + key + '"]');
    if (!row) return;
    var dd = $('dd', row);
    var has = !!text;
    row.classList.toggle('filled', has);
    var next = has ? text : fallback;
    if (dd.textContent !== next) {
      dd.textContent = next;
      if (has) { dd.style.animation = 'none'; void dd.offsetWidth; dd.style.animation = ''; }
    }
  }
  function updatePass(finished) {
    var contactOk = state.step >= 5 || finished;
    setRow('service', serviceObj() ? serviceObj().label : '', 'Not chosen yet');
    setRow('who', state.who ? byId(WHO, state.who).label : '', 'Not chosen yet');
    setRow('when', whenText(), 'Not chosen yet');
    setRow('contact', contactOk && state.name ? state.name + ', ' + methodLabel() : '', 'Not added yet');
    var done = (serviceObj() ? 1 : 0) + (state.who ? 1 : 0) + (state.day ? 1 : 0) + (contactOk && state.name ? 1 : 0) + (state.step >= 5 || finished ? 1 : 0);
    var pct = Math.round(done / 5 * 100);
    $('#passPct').textContent = pct + '%';
    $('#passMeter').style.width = pct + '%';
  }

  /* Navigation */
  function goTo(n, opts) {
    opts = opts || {};
    state.step = n;
    $('#wTop').hidden = false;
    $('#wBar').hidden = false;
    form.hidden = false;
    doneBox.hidden = true;
    steps.forEach(function (s) { s.hidden = Number(s.getAttribute('data-step')) !== n; });
    $$('#wBar i').forEach(function (b, i) { b.classList.toggle('on', i < n - 1); });
    $('#wCount').textContent = 'Step ' + n + ' of 5';
    $('#wEta').textContent = ETA[n - 1];
    $('#wBack').hidden = n === 1;
    if (n === 1) renderService();
    if (n === 2) renderWho();
    if (n === 3) renderDays();
    if (n === 4) { renderMethods(); $('#inName').value = state.name; $('#inPhone').value = state.phone; $('#inConsent').checked = state.consent; checkPhoneLive(); }
    if (n === 5) { renderReview(); renderSend(); $('#sendError').hidden = true; }
    syncStepButtons();
    updatePass();
    if (opts.focus !== false) {
      var h = $('.step[data-step="' + n + '"] h3', form);
      if (h) h.focus({ preventScroll: true });
      var r = wizard.getBoundingClientRect();
      if (opts.scroll !== false && (r.top < 0 || r.top > window.innerHeight * 0.5)) wizard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  function syncStepButtons() {
    $('#next1').disabled = !state.service;
    $('#next2').disabled = !state.who;
  }

  var advanceTimer = null;
  function advanceSoon(from) {
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(function () { if (state.step === from) goTo(from + 1); }, 360);
  }

  /* Option events. Pointer taps auto-advance; keyboard users use the Continue button. */
  $('#optsService').addEventListener('click', function (e) {
    var i = e.target.closest('input[type="radio"]'); if (!i) return;
    state.service = i.value; syncStepButtons(); updatePass();
    if (e.pointerType) advanceSoon(1);
  });
  $('#optsWho').addEventListener('click', function (e) {
    var i = e.target.closest('input[type="radio"]'); if (!i) return;
    state.who = i.value; syncStepButtons(); updatePass();
    if (e.pointerType) advanceSoon(2);
  });
  $('#optsDay').addEventListener('change', function (e) {
    var v = e.target.value;
    if (v === 'asap') { state.day = 'asap'; state.win = null; }
    else { var d = byKey(v); if (state.day && state.day.key !== v) state.win = null; state.day = d; }
    renderTimes(); syncNext3(); updatePass();
  });
  $('#optsTime').addEventListener('change', function (e) {
    var v = e.target.value;
    var d = byKey(state.day.key);
    state.win = v === 'any' ? { id: 'any', label: 'Any time', range: '' } : d.wins.filter(function (w) { return w.id === v; })[0];
    syncNext3(); updatePass();
  });
  $('#optsMethod').addEventListener('change', function (e) { state.method = e.target.value; });

  $('#next1').addEventListener('click', function () { if (state.service) goTo(2); });
  $('#next2').addEventListener('click', function () { if (state.who) goTo(3); });
  $('#next3').addEventListener('click', function () { if (!$('#next3').disabled) goTo(4); });
  $('#wBack').addEventListener('click', function () { clearTimeout(advanceTimer); if (state.step > 1) goTo(state.step - 1); });

  /* Phone handling */
  function normPhone(raw) {
    var s = raw.replace(/[\s\-().]/g, '');
    if (/^0[1-8]\d{8}$/.test(s)) return '+27' + s.slice(1);
    if (/^\+27[1-8]\d{8}$/.test(s)) return s;
    if (/^27[1-8]\d{8}$/.test(s)) return '+' + s;
    return null;
  }
  function checkPhoneLive() {
    var f = $('#fPhone'), v = $('#inPhone').value;
    var ok = !!normPhone(v);
    f.classList.toggle('good', ok);
    if (ok) f.classList.remove('bad');
  }
  $('#inPhone').addEventListener('input', checkPhoneLive);
  $('#inName').addEventListener('input', function () { if (this.value.trim().length >= 2) $('#fName').classList.remove('bad'); });
  $('#inConsent').addEventListener('change', function () { if (this.checked) $('#fConsent').classList.remove('bad'); });

  $('#next4').addEventListener('click', function () {
    var name = $('#inName').value.trim().replace(/\s+/g, ' ');
    var phoneRaw = $('#inPhone').value.trim();
    var phone = normPhone(phoneRaw);
    var consent = $('#inConsent').checked;
    var ok = true, firstBad = null;
    var flag = function (id, bad, el) { $(id).classList.toggle('bad', bad); if (bad) { ok = false; if (!firstBad) firstBad = el; } };
    flag('#fName', name.length < 2, $('#inName'));
    flag('#fPhone', !phone, $('#inPhone'));
    flag('#fConsent', !consent, $('#inConsent'));
    if (!ok) { firstBad.focus(); return; }
    state.name = name; state.phone = phone; state.consent = true;
    $('#inPhone').value = phoneRaw;
    if (CONFIG.endpoint && !state.partialSent) { state.partialSent = true; postLead('partial'); }
    goTo(5);
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); });

  /* Review and send */
  function reviewRows() {
    return [
      ['Service', serviceDisplay(), 1],
      ['For', byId(WHO, state.who).label, 2],
      ['When', whenText(), 3],
      ['Contact', state.name + ', ' + state.phone.replace('+27', '0').replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3') + ', by ' + methodPhrase(), 4]
    ];
  }
  function fillReview(dl, editable) {
    var rows = reviewRows();
    dl.innerHTML = '';
    rows.forEach(function (r) {
      var row = document.createElement('div');
      var dt = document.createElement('dt'); dt.textContent = r[0];
      var dd = document.createElement('dd'); dd.textContent = r[1];
      row.appendChild(dt); row.appendChild(dd);
      if (editable) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'linkbtn edit'; b.textContent = 'Change'; b.setAttribute('data-goto', r[2]);
        b.setAttribute('aria-label', 'Change ' + r[0].toLowerCase());
        row.appendChild(b);
      } else { row.appendChild(document.createElement('span')); }
      dl.appendChild(row);
    });
  }
  function renderReview() { fillReview($('#review'), true); }
  $('#review').addEventListener('click', function (e) {
    var b = e.target.closest('[data-goto]'); if (b) goTo(parseInt(b.getAttribute('data-goto'), 10));
  });

  function messageText() {
    var lines = [
      'Hello ' + CONFIG.clinicName + ', I would like to request a visit.',
      'Service: ' + serviceObj().msg,
      'For: ' + byId(WHO, state.who).msg,
      'Preferred time: ' + whenText(),
      'Name: ' + state.name,
      'Phone: ' + state.phone,
      'Please contact me by: ' + methodLabel(),
      'Request code: ' + state.ref
    ];
    return lines.join('\n');
  }
  function waLink() { return 'https://wa.me/' + CONFIG.whatsapp + '?text=' + encodeURIComponent(messageText()); }
  function mailLink() {
    return 'mailto:' + CONFIG.email + '?subject=' + encodeURIComponent('Visit request ' + state.ref) + '&body=' + encodeURIComponent(messageText());
  }

  function renderSend() {
    var box = $('#sendBox');
    if (CONFIG.endpoint) {
      box.innerHTML =
        '<button type="button" class="btn btn-red" id="sendMain">Send my request</button>' +
        '<p class="send-note">Reception will contact you by ' + methodPhrase() + ' to confirm.</p>';
      $('#sendMain').addEventListener('click', sendViaEndpoint);
    } else {
      box.innerHTML =
        '<a class="btn btn-wa" id="sendWa" href="' + waLink() + '" target="_blank" rel="noopener noreferrer">Send on WhatsApp</a>' +
        '<div class="send-alt">' +
        '<a class="btn btn-ink" id="sendMail" href="' + mailLink() + '">Send by email</a>' +
        '<a class="btn btn-ghost" href="tel:' + CONFIG.phoneTel + '">Call instead</a>' +
        '</div>' +
        '<p class="send-note">Your message is ready to go. It reaches reception when you press Send in WhatsApp or your email app.</p>';
      $('#sendWa').addEventListener('click', function () { setTimeout(function () { showDone('whatsapp'); }, 500); });
      $('#sendMail').addEventListener('click', function () { setTimeout(function () { showDone('email'); }, 500); });
    }
  }

  function payload(stage) {
    return {
      stage: stage,
      requestCode: state.ref,
      service: serviceObj().msg,
      visitFor: byId(WHO, state.who).msg,
      preferredTime: whenText(),
      name: state.name,
      phone: state.phone,
      contactMethod: methodLabel(),
      consentToContact: true,
      page: location.href,
      submittedAt: new Date().toISOString()
    };
  }
  function postLead(stage) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    return fetch(CONFIG.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload(stage)),
      signal: ctrl ? ctrl.signal : undefined,
      keepalive: stage === 'partial'
    }).then(function (r) { clearTimeout(t); return r.ok; }).catch(function () { clearTimeout(t); return false; });
  }
  function sendViaEndpoint() {
    if (state.sending) return;
    var btn = $('#sendMain'), err = $('#sendError');
    if ($('#inHp').value) { showDone('sent'); return; } /* honeypot: quietly drop bot submissions */
    state.sending = true; btn.disabled = true; btn.textContent = 'Sending...'; err.hidden = true;
    postLead('complete').then(function (ok) {
      state.sending = false;
      if (ok) { showDone('sent'); return; }
      btn.disabled = false; btn.textContent = 'Try sending again';
      err.hidden = false;
      err.innerHTML = '';
      err.append('We could not send that just now, and nothing was lost. Try again, or reach reception directly: ');
      var a1 = document.createElement('a'); a1.href = waLink(); a1.target = '_blank'; a1.rel = 'noopener noreferrer'; a1.textContent = 'WhatsApp';
      var a2 = document.createElement('a'); a2.href = 'tel:' + CONFIG.phoneTel; a2.textContent = 'call ' + CONFIG.phoneDisplay;
      err.append(a1, ' or ', a2, '.');
    });
  }

  /* Done screen */
  function bringItems() {
    var items = ['Your ID document'];
    if (state.who === 'child' && state.service !== 'baby') items.push('The child\u2019s Road to Health card');
    var s = serviceObj();
    (s ? s.bring : []).forEach(function (b) { if (items.indexOf(b) === -1) items.push(b); });
    items.push('Your phone, switched on, so reception can reach you');
    return items;
  }
  function updateBringCount() {
    var all = $$('#bringList input'), n = all.filter(function (i) { return i.checked; }).length;
    $('#bringCount').textContent = n === all.length ? 'All packed' : n + ' of ' + all.length + ' ready';
  }
  function icsDate(dt) {
    return dt.getUTCFullYear() + pad(dt.getUTCMonth() + 1) + pad(dt.getUTCDate()) + 'T' + pad(dt.getUTCHours()) + pad(dt.getUTCMinutes()) + '00Z';
  }
  function downloadIcs() {
    var p = state.day.key.split('-').map(Number);
    var startH = state.win && state.win.id !== 'any' ? state.win.start : HOURS[state.day.dow][0];
    var start = new Date(Date.UTC(p[0], p[1] - 1, p[2], startH - 2, 0)); /* SAST is UTC+2, no daylight saving */
    var end = new Date(start.getTime() + 60 * 60 * 1000);
    var ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CBI Health Clinic//Visit request//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + state.ref + '@cbihealth.org.za', 'DTSTAMP:' + icsDate(new Date()),
      'DTSTART:' + icsDate(start), 'DTEND:' + icsDate(end),
      'SUMMARY:CBI Health Clinic visit (requested, not yet confirmed)',
      'LOCATION:50021 Block F\\, Dihatshwane\\, Mahikeng\\, 2745',
      'DESCRIPTION:Request code ' + state.ref + '. Reception will confirm the time with you.',
      'END:VEVENT', 'END:VCALENDAR'
    ].join('\r\n');
    var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = 'cbi-clinic-visit.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function btn(cls, text, attrs) {
    var el = document.createElement(attrs && attrs.href ? 'a' : 'button');
    el.className = 'btn ' + cls; el.textContent = text;
    if (!attrs || !attrs.href) el.type = 'button';
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    return el;
  }

  function showDone(mode) {
    if (!doneBox.hidden) return;
    state.step = 6;
    form.hidden = true; doneBox.hidden = false;
    $('#wBack').hidden = true;
    $('#wCount').textContent = 'All done';
    $('#wEta').textContent = 'Pass complete';
    $$('#wBar i').forEach(function (b) { b.classList.add('on'); });
    updatePass(true);

    var title = $('#doneTitle'), lead = $('#doneLead'), stamp = $('.stamp span', doneBox);
    var first = state.name;
    if (mode === 'sent') {
      title.textContent = 'Request sent';
      lead.textContent = 'Thank you, ' + first + '. Reception will contact you by ' + methodPhrase() + ' to confirm your visit.';
      stamp.innerHTML = 'Sent';
    } else if (mode === 'whatsapp') {
      title.textContent = 'One last tap';
      lead.textContent = 'Your WhatsApp message is ready. Press Send in WhatsApp so it reaches reception.';
      stamp.innerHTML = 'Pass<br>ready';
    } else {
      title.textContent = 'One last tap';
      lead.textContent = 'Your email is ready. Press Send in your email app so it reaches reception.';
      stamp.innerHTML = 'Pass<br>ready';
    }
    $('#doneCode').textContent = state.ref;
    fillReview($('#doneReview'), false);

    var list = $('#bringList'); list.innerHTML = '';
    bringItems().forEach(function (t, i) {
      var li = document.createElement('li'), lab = document.createElement('label'), cb = document.createElement('input'), sp = document.createElement('span');
      cb.type = 'checkbox'; cb.id = 'bring' + i; sp.textContent = t;
      cb.addEventListener('change', updateBringCount);
      lab.append(cb, sp); li.appendChild(lab); list.appendChild(li);
    });
    updateBringCount();

    var acts = $('#doneActions'); acts.innerHTML = '';
    if (mode === 'whatsapp') acts.appendChild(btn('btn-wa', 'Open WhatsApp again', { href: waLink(), target: '_blank', rel: 'noopener noreferrer' }));
    if (mode === 'email') acts.appendChild(btn('btn-ink', 'Open email again', { href: mailLink() }));
    if (mode === 'sent') acts.appendChild(btn('btn-wa', 'Message us on WhatsApp', { href: waLink(), target: '_blank', rel: 'noopener noreferrer' }));
    if (state.day && state.day !== 'asap') {
      var cal = btn('btn-ink', 'Add to my calendar'); cal.addEventListener('click', downloadIcs); acts.appendChild(cal);
    }
    acts.appendChild(btn('btn-ghost', 'Get directions', { href: 'https://www.google.com/maps/search/?api=1&query=CBI+Health+Clinic+Block+F+Dihatshwane+Mahikeng+2745', target: '_blank', rel: 'noopener noreferrer' }));
    acts.appendChild(btn('btn-ghost', 'Call ' + CONFIG.phoneDisplay, { href: 'tel:' + CONFIG.phoneTel }));

    title.focus({ preventScroll: true });
    var r = wizard.getBoundingClientRect();
    if (r.top < 0) wizard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  $('#again').addEventListener('click', function () {
    var keepName = state.name, keepPhone = state.phone;
    state = newState();
    state.name = keepName; state.phone = keepPhone;
    $('#sendError').hidden = true;
    goTo(1);
  });

  /* Entry points: "Request this service" buttons and other Book links */
  function startFresh() {
    if (state.step !== 6) return;
    var n = state.name, p = state.phone;
    state = newState(); state.name = n; state.phone = p;
    $('#sendError').hidden = true;
    goTo(1, { focus: false, scroll: false });
  }
  $('#svcList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-svc]'); if (!b) return;
    startFresh();
    state.service = b.getAttribute('data-svc');
    goTo(2, { focus: false, scroll: false });
    document.getElementById('book').scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(function () { var h = $('.step[data-step="2"] h3', form); if (h) h.focus({ preventScroll: true }); }, 500);
  });
  $$('[data-open-wizard]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      startFresh();
      if (window.innerWidth < 960) { /* on phones, land directly on the first question */
        e.preventDefault();
        wizard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  goTo(1, { focus: false, scroll: false });

  /* Progressive motion: reveal content as it enters view, without hiding it
     for visitors who have JavaScript disabled or request reduced motion. */
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduceMotion && 'IntersectionObserver' in window) {
    document.body.classList.add('motion-ready');
    var revealObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' });
    $$('.hero-copy, .clinic-card, .section-head, .filters, .svc, .hours-card, .map-card, .book-intro, .wizard, .foot-grid > div').forEach(function (el, i) {
      el.classList.add('will-reveal');
      if (i % 4) el.setAttribute('data-delay', String(i % 4));
      revealObserver.observe(el);
    });
  }

})();
