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

  function opts() { return { method: $('method').value, asr: $('asr').value, ramadan: $('ramadan').checked }; }
  function parseDate(s) { var p = s.split('-'); return { y: +p[0], m: +p[1], d: +p[2] }; }

  function render() {
    var d = parseDate($('date').value || todayStr()), twelve = $('h12').checked;
    var t = Prayer.compute(d, place.lat, place.lng, place.tz, opts());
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
    for (var i = 1; i <= days; i++) {
      var tt = Prayer.compute({ y: d.y, m: d.m, d: i }, place.lat, place.lng, place.tz, opts());
      var tr = el('tr', null, i === d.d ? 'today' : ''); tr.appendChild(el('td', String(i)));
      NAMES.forEach(function (n) { tr.appendChild(el('td', Prayer.format(tt[n[0]], twelve))); });
      tb.appendChild(tr);
    }
    localStorage.setItem('pto', JSON.stringify({ city: $('city').value === 'gps' ? null : +$('city').value, gps: $('city').value === 'gps' ? place : null, method: $('method').value, asr: $('asr').value }));
  }

  $('city').addEventListener('change', function () { if ($('city').value !== 'gps') { saved.method = null; setCity(+$('city').value); } render(); });
  ['date', 'method', 'asr', 'ramadan', 'h12'].forEach(function (id) { $(id).addEventListener('change', render); });
  $('print').addEventListener('click', function () { window.print(); });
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
