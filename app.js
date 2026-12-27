(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var CITIES = [
    ['Muscat, Oman', 23.588, 58.3829, 4, 'UmmAlQura'], ['Sohar, Oman', 24.3643, 56.7465, 4, 'UmmAlQura'], ['Salalah, Oman', 17.0151, 54.0924, 4, 'UmmAlQura'],
    ['Nizwa, Oman', 22.9333, 57.5333, 4, 'UmmAlQura'], ['Sur, Oman', 22.5667, 59.5289, 4, 'UmmAlQura'],
    ['Dubai, UAE', 25.2048, 55.2708, 4, 'Dubai'], ['Abu Dhabi, UAE', 24.4539, 54.3773, 4, 'Dubai'], ['Sharjah, UAE', 25.3463, 55.4209, 4, 'Dubai'],
    ['Al Ain, UAE', 24.2075, 55.7447, 4, 'Dubai'], ['Riyadh, Saudi Arabia', 24.7136, 46.6753, 3, 'UmmAlQura'], ['Makkah, Saudi Arabia', 21.3891, 39.8579, 3, 'UmmAlQura'],
    ['Doha, Qatar', 25.2854, 51.531, 3, 'Qatar'], ['Manama, Bahrain', 26.2285, 50.586, 3, 'UmmAlQura'], ['Kuwait City, Kuwait', 29.3759, 47.9774, 3, 'Kuwait'],
    ['Kozhikode, India', 11.2588, 75.7804, 5.5, 'Karachi'], ['Kochi, India', 9.9312, 76.2673, 5.5, 'Karachi']
  ];
  var NAMES = [['fajr', 'Fajr', 'الفجر'], ['sunrise', 'Sunrise', 'الشروق'], ['dhuhr', 'Dhuhr', 'الظهر'], ['asr', 'Asr', 'العصر'], ['maghrib', 'Maghrib', 'المغرب'], ['isha', 'Isha', 'العشاء']];
  var place = null;
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem('pto') || '{}'); } catch (_) {}

  function el(tag, text, cls) { var e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }
  CITIES.forEach(function (c, i) { var o = el('option', c[0]); o.value = i; $('city').appendChild(o); });
  var gpsOpt = el('option', 'My location'); gpsOpt.value = 'gps'; gpsOpt.hidden = true; $('city').appendChild(gpsOpt);
  Object.keys(Prayer.METHODS).forEach(function (k) { var o = el('option', Prayer.METHODS[k].name); o.value = k; $('method').appendChild(o); });

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  $('date').value = todayStr();

  function setCity(i) {
    var c = CITIES[i];
    place = { name: c[0], lat: c[1], lng: c[2], tz: c[3] };
    $('city').value = i; $('method').value = saved.method || c[4];
  }
  if (saved.gps) { place = saved.gps; $('city').value = 'gps'; gpsOpt.hidden = false; $('method').value = saved.method || 'MWL'; }
  else setCity(saved.city != null ? saved.city : 0);
  if (saved.asr) $('asr').value = saved.asr;

  var offsets = {}; try { offsets = JSON.parse(localStorage.getItem('pto-offsets') || '{}'); } catch (_) {}
  function placeKey() { return place ? place.lat.toFixed(2) + ',' + place.lng.toFixed(2) : ''; }
  function myOffsets() { return offsets[placeKey()] || {}; }
  function drawOffsets() {
    var box = $('offsets'); box.innerHTML = ''; var o = myOffsets();
    NAMES.forEach(function (n) { var lab = el('label', null, 'field'), sp = el('span', n[1]), inp = el('input'); inp.type = 'number'; inp.min = -30; inp.max = 30; inp.value = o[n[0]] || 0; inp.setAttribute('aria-label', n[1] + ' minutes');
      inp.oninput = function () { var cur = myOffsets(); cur[n[0]] = +inp.value || 0; offsets[placeKey()] = cur; try { localStorage.setItem('pto-offsets', JSON.stringify(offsets)); } catch (_) {} render(true); };
      lab.appendChild(sp); lab.appendChild(inp); box.appendChild(lab); });
  }
  function times(d) { return Prayer.adjust(Prayer.compute(d, place.lat, place.lng, place.tz, opts()), myOffsets()); }
  function opts() { return { method: $('method').value, asr: $('asr').value, ramadan: $('ramadan').checked }; }
  function parseDate(s) { var p = s.split('-'); return { y: +p[0], m: +p[1], d: +p[2] }; }

  var lastRows = [];
  function render(keepOffsets) {
    if (!keepOffsets) drawOffsets();
    var d = parseDate($('date').value || todayStr()), twelve = $('h12').checked;
    var t = times(d);
    $('hijri').textContent = Prayer.hijri(d.y, d.m, d.d) + ' · ' + Prayer.hijri(d.y, d.m, d.d, 'ar');
    var nd = new Date(Date.UTC(d.y, d.m - 1, d.d + 1)), tn = times({ y: nd.getUTCFullYear(), m: nd.getUTCMonth() + 1, d: nd.getUTCDate() }), ni = Prayer.night(t, tn);
    $('nightLine').textContent = 'Imsak ' + Prayer.format(ni.imsak, twelve) + ' · Midnight ' + Prayer.format(ni.midnight, twelve) + ' · Last third of the night from ' + Prayer.format(ni.lastThird, twelve);
    var cb = $('compare').tBodies[0]; cb.innerHTML = '';
    Object.keys(Prayer.METHODS).forEach(function (k) { var tt = Prayer.compute(d, place.lat, place.lng, place.tz, { method: k, asr: $('asr').value, ramadan: $('ramadan').checked }), tr = el('tr', null, k === $('method').value ? 'today' : ''); [Prayer.METHODS[k].name, Prayer.format(tt.fajr, twelve), Prayer.format(tt.isha, twelve)].forEach(function (v) { tr.appendChild(el('td', v)); }); cb.appendChild(tr); });
    $('where').textContent = place.name + ' · ' + place.lat.toFixed(3) + ', ' + place.lng.toFixed(3) + ' · UTC' + (place.tz >= 0 ? '+' : '') + place.tz;
    $('dayTitle').textContent = new Date(d.y, d.m - 1, d.d).toDateString();
    var box = $('times'); box.innerHTML = '';
    var isToday = $('date').value === todayStr();
    var now = new Date(), nowH = isToday ? (now.getUTCHours() + now.getUTCMinutes() / 60 + place.tz + 24) % 24 : -1;
    var next = null;
    NAMES.forEach(function (n) { if (n[0] !== 'sunrise' && next === null && t[n[0]] > nowH && isToday) next = n; });
    NAMES.forEach(function (n) {
      var c = el('div', null, 'time' + (next && next[0] === n[0] ? ' next' : ''));
      c.appendChild(el('span', n[1] + ' · ' + n[2])); c.appendChild(el('b', Prayer.format(t[n[0]], twelve)));
      box.appendChild(c);
    });
    if (next) { var mins = Math.round((t[next[0]] - nowH) * 60); $('nextLine').textContent = next[1] + ' in ' + Math.floor(mins / 60) + ' h ' + (mins % 60) + ' min'; }
    else $('nextLine').textContent = '';
    var q = Prayer.qibla(place.lat, place.lng);
    $('needle').style.transform = 'rotate(' + q + 'deg)';
    $('qibla').textContent = q.toFixed(1) + '° from north · ' + Math.round(Prayer.distanceKm(place.lat, place.lng)).toLocaleString('en-US') + ' km to the Kaaba';
    var tb = $('month').tBodies[0]; tb.innerHTML = '';
    var days = new Date(d.y, d.m, 0).getDate();
    $('monthTitle').textContent = new Date(d.y, d.m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' }) + ' · ' + place.name;
    lastRows = [];
    for (var i = 1; i <= days; i++) {
      var tt = times({ y: d.y, m: d.m, d: i }); lastRows.push({ day: i, times: tt });
      var tr = el('tr', null, i === d.d ? 'today' : ''); tr.appendChild(el('td', String(i)));
      NAMES.forEach(function (n) { tr.appendChild(el('td', Prayer.format(tt[n[0]], twelve))); });
      tb.appendChild(tr);
    }
    localStorage.setItem('pto', JSON.stringify({ city: $('city').value === 'gps' ? null : +$('city').value, gps: $('city').value === 'gps' ? place : null, method: $('method').value, asr: $('asr').value }));
  }

  $('city').addEventListener('change', function () { if ($('city').value !== 'gps') { saved.method = null; setCity(+$('city').value); } render(); });
  ['date', 'method', 'asr', 'ramadan', 'h12'].forEach(function (id) { $(id).addEventListener('change', render); });
  $('print').addEventListener('click', function () { window.print(); });
  function dl(text, name, type) { var a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; a.click(); }
  function slug() { return place.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  $('dlCsv').addEventListener('click', function () { var d = parseDate($('date').value || todayStr()); dl(Prayer.csv(lastRows, $('h12').checked), 'prayer-times-' + slug() + '-' + d.y + '-' + pad(d.m) + '.csv', 'text/csv'); });
  $('dlIcs').addEventListener('click', function () { var d = parseDate($('date').value || todayStr()); dl(Prayer.ics(lastRows, d.y, d.m, place.tz, place.name), 'prayer-times-' + slug() + '-' + d.y + '-' + pad(d.m) + '.ics', 'text/calendar'); });
  $('cGo').addEventListener('click', function () {
    var la = parseFloat($('cLat').value), ln = parseFloat($('cLng').value), tz = parseFloat($('cTz').value);
    if (!(Math.abs(la) <= 90 && Math.abs(ln) <= 180 && Math.abs(tz) <= 14)) { $('where').textContent = 'Check the numbers: latitude −90 to 90, longitude −180 to 180, UTC offset −12 to 14.'; return; }
    place = { name: la.toFixed(3) + ', ' + ln.toFixed(3), lat: la, lng: ln, tz: tz }; gpsOpt.hidden = false; gpsOpt.textContent = 'Custom place'; $('city').value = 'gps'; render();
  });
  var beeped = '';
  function beep() { try { var ac = new (window.AudioContext || window.webkitAudioContext)(), o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 660; g.gain.setValueAtTime(0.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.3, ac.currentTime + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 1.2); o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 1.3); } catch (_) {} }
  $('alert').addEventListener('change', function () { if ($('alert').checked && window.Notification && Notification.permission === 'default') Notification.requestPermission(); });
  setInterval(function () {
    if ($('date').value !== todayStr()) return;
    var now = new Date(), nowH = (now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600 + place.tz + 24) % 24, t = times(parseDate(todayStr()));
    NAMES.forEach(function (n) { if (n[0] === 'sunrise') return; var diff = (nowH - t[n[0]]) * 60, tag = todayStr() + n[0];
      if ($('alert').checked && diff >= 0 && diff < 1 && beeped !== tag) { beeped = tag; beep(); if (window.Notification && Notification.permission === 'granted') try { new Notification(n[1] + ' · ' + n[2], { body: place.name }); } catch (_) {} } });
    var nx = Prayer.next(t, nowH); $('nextLine').textContent = nx ? NAMES.filter(function (n) { return n[0] === nx.key; })[0][1] + ' in ' + Math.floor(nx.inMinutes / 60) + ' h ' + (nx.inMinutes % 60) + ' min' : '';
  }, 20000);
  $('gps').addEventListener('click', function () {
    if (!navigator.geolocation) { $('where').textContent = 'Location is not available in this browser.'; return; }
    $('where').textContent = 'Finding your location…';
    navigator.geolocation.getCurrentPosition(function (p) {
      place = { name: 'My location', lat: p.coords.latitude, lng: p.coords.longitude, tz: -new Date().getTimezoneOffset() / 60 };
      gpsOpt.hidden = false; $('city').value = 'gps'; render();
    }, function () { $('where').textContent = 'Location permission was not given. Pick a city instead.'; }, { timeout: 10000 });
  });
  render();
})();
