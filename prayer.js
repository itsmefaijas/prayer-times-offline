/*
 * Prayer times and Qibla direction, computed from the sun's position. No network.
 * Sun position: low-precision formulas from the US Naval Observatory (accurate to about a minute).
 * Browser: window.Prayer. Node: require('./prayer.js').
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Prayer = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  function sin(d) { return Math.sin(d * D2R); } function cos(d) { return Math.cos(d * D2R); } function tan(d) { return Math.tan(d * D2R); }
  function asin(x) { return R2D * Math.asin(x); } function acos(x) { return R2D * Math.acos(x); } function atan2(y, x) { return R2D * Math.atan2(y, x); }
  function fix(a, b) { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; }

  // fajr/isha: angle in degrees below the horizon, or isha as minutes after maghrib
  var METHODS = {
    UmmAlQura: { name: 'Umm al-Qura, Makkah', fajr: 18.5, ishaMinutes: 90 },
    Dubai: { name: 'Dubai (UAE)', fajr: 18.2, isha: 18.2 },
    MWL: { name: 'Muslim World League', fajr: 18, isha: 17 },
    Egypt: { name: 'Egyptian General Authority', fajr: 19.5, isha: 17.5 },
    Karachi: { name: 'University of Islamic Sciences, Karachi', fajr: 18, isha: 18 },
    ISNA: { name: 'Islamic Society of North America', fajr: 15, isha: 15 },
    Qatar: { name: 'Qatar', fajr: 18, ishaMinutes: 90 },
    Kuwait: { name: 'Kuwait', fajr: 18, isha: 17.5 }
  };
  var KAABA = { lat: 21.4225, lng: 39.8262 };

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }

  /** Sun declination and equation of time (hours) for a Julian date. */
  function sunPosition(jd) {
    var D = jd - 2451545.0;
    var g = fix(357.529 + 0.98560028 * D, 360);
    var q = fix(280.459 + 0.98564736 * D, 360);
    var L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360);
    var e = 23.439 - 0.00000036 * D;
    var RA = atan2(cos(e) * sin(L), cos(L)) / 15;
    var eqt = q / 15 - fix(RA, 24);
    if (eqt > 12) eqt -= 24; if (eqt < -12) eqt += 24;
    return { declination: asin(sin(e) * sin(L)), equation: eqt };
  }

  function compute(date, lat, lng, tz, opts) {
    opts = opts || {};
    var method = METHODS[opts.method || 'UmmAlQura'];
    if (!method) throw new Error('Unknown method');
    var asrFactor = opts.asr === 'Hanafi' ? 2 : 1;
    var y = date.y, m = date.m, d = date.d;
    var jd0 = julian(y, m, d) - lng / (15 * 24);

    function noon(t) { var s = sunPosition(jd0 + t / 24); return fix(12 - s.equation, 24); }
    // time when the sun is `angle` degrees below the horizon; dir -1 = before noon, +1 = after
    function angleTime(angle, t, dir) {
      var s = sunPosition(jd0 + t / 24);
      var x = (-sin(angle) - sin(lat) * sin(s.declination)) / (cos(lat) * cos(s.declination));
      if (x < -1 || x > 1) return NaN;
      return noon(t) + dir * acos(x) / 15;
    }
    function asrTime(t) {
      var s = sunPosition(jd0 + t / 24);
      var a = -R2D * Math.atan(1 / (asrFactor + tan(Math.abs(lat - s.declination))));
      return angleTime(a, t, 1);
    }

    // two passes: first guess, then refine with the sun at that time
    var times = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, maghrib: 18, isha: 18 };
    for (var i = 0; i < 2; i++) {
      times = {
        fajr: angleTime(method.fajr, times.fajr, -1),
        sunrise: angleTime(0.833, times.sunrise, -1),
        dhuhr: noon(times.dhuhr),
        asr: asrTime(times.asr),
        maghrib: angleTime(0.833, times.maghrib, 1),
        isha: method.isha != null ? angleTime(method.isha, times.isha, 1) : times.maghrib
      };
    }
    if (method.ishaMinutes) times.isha = times.maghrib + (opts.ramadan && opts.method === 'UmmAlQura' ? 120 : method.ishaMinutes) / 60;
    var out = {};
    Object.keys(times).forEach(function (k) { out[k] = times[k] + tz - lng / 15; });
    return out; // decimal hours, local time
  }

  function format(h, twelve) {
    if (isNaN(h)) return '--:--';
    h = fix(h + 0.5 / 60, 24); // round to nearest minute
    var hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    if (twelve) { var s = hh >= 12 ? 'PM' : 'AM'; var h12 = ((hh + 11) % 12) + 1; return h12 + ':' + (mm < 10 ? '0' : '') + mm + ' ' + s; }
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  }

  /** Initial great-circle bearing from a place to the Kaaba, degrees from true north. */
  function qibla(lat, lng) {
    var dl = KAABA.lng - lng;
    return fix(atan2(sin(dl), cos(lat) * tan(KAABA.lat) - sin(lat) * cos(dl)), 360);
  }

  function distanceKm(lat, lng) {
    var dLat = (KAABA.lat - lat) * D2R, dLng = (KAABA.lng - lng) * D2R;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + cos(lat) * cos(KAABA.lat) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }


  var KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  /** Add your mosque's minute adjustments: offsets = {fajr: 2, isha: -3, …}. */
  function adjust(times, offsets) { var o = {}; Object.keys(times).forEach(function (k) { o[k] = times[k] + ((offsets && +offsets[k]) || 0) / 60; }); return o; }
  /** Imsak (10 min before Fajr), Islamic midnight and the start of the last third of the night (Maghrib → next Fajr). */
  function night(today, tomorrow, imsakMin) {
    var len = tomorrow.fajr + 24 - today.maghrib;
    return { imsak: today.fajr - (imsakMin == null ? 10 : imsakMin) / 60, midnight: today.maghrib + len / 2, lastThird: today.maghrib + len * 2 / 3 };
  }
  /** Hijri (Umm al-Qura) date text, if the browser can do it. */
  function hijri(y, m, d, lang) {
    try { return new Intl.DateTimeFormat((lang === 'ar' ? 'ar-SA' : 'en') + '-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(y, m - 1, d, 12))); } catch (e) { return ''; }
  }
  /** Month table rows as CSV. rows = [{day, times}] */
  function csv(rows, twelve) { return 'Day,Fajr,Sunrise,Dhuhr,Asr,Maghrib,Isha\r\n' + rows.map(function (r) { return [r.day].concat(KEYS.map(function (k) { return format(r.times[k], twelve); })).join(','); }).join('\r\n') + '\r\n'; }
  /** Calendar file with one event per prayer (not sunrise). tz in hours. minutes = event length. */
  function ics(rows, y, m, tz, place, minutes) {
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//itsmefaijas//prayer-times-offline//EN', 'CALSCALE:GREGORIAN'], len = minutes || 15, names = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
    function stamp(dayNum, h) { var t = Date.UTC(y, m - 1, dayNum, 0, 0) + Math.round((h - tz) * 60) * 60000, d = new Date(t), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + 'T' + p(d.getUTCHours()) + p(d.getUTCMinutes()) + '00Z'; }
    rows.forEach(function (r) { Object.keys(names).forEach(function (k) { if (isNaN(r.times[k])) return; L.push('BEGIN:VEVENT', 'UID:' + y + m + r.day + k + '@prayer-times-offline', 'DTSTAMP:' + stamp(r.day, r.times[k]), 'DTSTART:' + stamp(r.day, r.times[k]), 'DTEND:' + stamp(r.day, r.times[k] + len / 60), 'SUMMARY:' + names[k] + (place ? ' · ' + String(place).replace(/[,;\\]/g, ' ') : ''), 'TRANSP:TRANSPARENT', 'END:VEVENT'); }); });
    L.push('END:VCALENDAR'); return L.join('\r\n') + '\r\n';
  }
  /** Which prayer is next, given the current local time in decimal hours. */
  function next(times, nowH) { for (var i = 0; i < KEYS.length; i++) { var k = KEYS[i]; if (k !== 'sunrise' && times[k] > nowH) return { key: k, inMinutes: Math.round((times[k] - nowH) * 60) }; } return null; }

  return { adjust: adjust, night: night, hijri: hijri, csv: csv, ics: ics, next: next, METHODS: METHODS, compute: compute, format: format, qibla: qibla, distanceKm: distanceKm, sunPosition: sunPosition, julian: julian };
});
