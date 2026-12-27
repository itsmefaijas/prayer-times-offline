const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../prayer.js');

// Independent reference: NOAA solar calculator equations (different algorithm from prayer.js).
function noaa(y, m, d, lat, lng, tz) {
  const rad = Math.PI / 180;
  const jd = P.julian(y, m, d) + 0.5 - tz / 24 + 0.5; // local noon in JD
  const T = (jd - 2451545) / 36525;
  const L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = Math.sin(M * rad) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * M * rad) * (0.019993 - 0.000101 * T) + Math.sin(3 * M * rad) * 0.000289;
  const lam = L0 + C - 0.00569 - 0.00478 * Math.sin((125.04 - 1934.136 * T) * rad);
  const eps = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos((125.04 - 1934.136 * T) * rad);
  const decl = Math.asin(Math.sin(eps * rad) * Math.sin(lam * rad)) / rad;
  const yv = Math.tan(eps / 2 * rad) ** 2;
  const eqt = 4 / rad * (yv * Math.sin(2 * L0 * rad) - 2 * e * Math.sin(M * rad) + 4 * e * yv * Math.sin(M * rad) * Math.cos(2 * L0 * rad) - 0.5 * yv * yv * Math.sin(4 * L0 * rad) - 1.25 * e * e * Math.sin(2 * M * rad));
  const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl * rad)) - Math.tan(lat * rad) * Math.tan(decl * rad)) / rad;
  const noon = (720 - 4 * lng - eqt + tz * 60) / 60;
  return { noon, sunrise: noon - ha * 4 / 60, sunset: noon + ha * 4 / 60 };
}

const places = [
  ['Muscat', 23.588, 58.3829, 4], ['Sohar', 24.3643, 56.7465, 4], ['Dubai', 25.2048, 55.2708, 4],
  ['Riyadh', 24.7136, 46.6753, 3], ['Kochi', 9.9312, 76.2673, 5.5], ['London', 51.5074, -0.1278, 0]
];
const dates = [[2026, 12, 25], [2027, 3, 20], [2027, 6, 21], [2027, 9, 23]];

test('sunrise, dhuhr and maghrib agree with the NOAA equations within 2 minutes', () => {
  for (const [name, lat, lng, tz] of places) for (const [y, m, d] of dates) {
    const t = P.compute({ y, m, d }, lat, lng, tz, { method: 'MWL' });
    const r = noaa(y, m, d, lat, lng, tz);
    assert.ok(Math.abs(t.dhuhr - r.noon) * 60 < 2, name + ' noon ' + y + m + d);
    assert.ok(Math.abs(t.sunrise - r.sunrise) * 60 < 2, name + ' sunrise ' + (t.sunrise - r.sunrise) * 60);
    assert.ok(Math.abs(t.maghrib - r.sunset) * 60 < 2, name + ' sunset ' + (t.maghrib - r.sunset) * 60);
  }
});

test('times are in order and Umm al-Qura isha is 90 minutes after maghrib', () => {
  for (const method of Object.keys(P.METHODS)) {
    const t = P.compute({ y: 2027, m: 1, d: 15 }, 23.588, 58.3829, 4, { method });
    const seq = [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha];
    for (let i = 1; i < seq.length; i++) assert.ok(seq[i] > seq[i - 1], method + ' order ' + i);
  }
  const u = P.compute({ y: 2027, m: 1, d: 15 }, 23.588, 58.3829, 4, { method: 'UmmAlQura' });
  assert.ok(Math.abs((u.isha - u.maghrib) * 60 - 90) < 0.01);
  const r = P.compute({ y: 2027, m: 1, d: 15 }, 23.588, 58.3829, 4, { method: 'UmmAlQura', ramadan: true });
  assert.ok(Math.abs((r.isha - r.maghrib) * 60 - 120) < 0.01);
});

test('Hanafi asr is later than standard asr', () => {
  const s = P.compute({ y: 2027, m: 1, d: 15 }, 25.2, 55.27, 4, { asr: 'Standard' });
  const h = P.compute({ y: 2027, m: 1, d: 15 }, 25.2, 55.27, 4, { asr: 'Hanafi' });
  assert.ok(h.asr - s.asr > 0.5);
});

test('qibla bearings', () => {
  // Expected values from the great-circle formula, rounded; London is the well-known 119 degrees.
  const muscat = P.qibla(23.588, 58.3829);
  assert.ok(muscat > 264 && muscat < 268, String(muscat));
  const london = P.qibla(51.5074, -0.1278);
  assert.ok(Math.abs(london - 118.99) < 0.5, String(london));
  const kochi = P.qibla(9.9312, 76.2673);
  assert.ok(kochi > 290 && kochi < 300, String(kochi));
  assert.ok(Math.abs(P.distanceKm(23.588, 58.3829) - 1950) < 80);
});

test('format', () => {
  assert.equal(P.format(5.25), '05:15');
  assert.equal(P.format(13.999), '14:00');
  assert.equal(P.format(13.5, true), '1:30 PM');
  assert.equal(P.format(NaN), '--:--');
});

test('adjustments, night times, next prayer', () => {
  const t = { fajr: 5, sunrise: 6.25, dhuhr: 12, asr: 15.5, maghrib: 18, isha: 19.5 };
  const a = P.adjust(t, { fajr: 3, isha: -6 }); assert.equal(Math.round(a.fajr * 60), 303); assert.equal(Math.round(a.isha * 60), 1164); assert.equal(a.dhuhr, 12);
  const n = P.night(t, { fajr: 5 }); assert.equal(n.midnight, 23.5); assert.ok(Math.abs(n.lastThird - (18 + 22 / 3)) < 1e-9); assert.ok(Math.abs(n.imsak - (5 - 1 / 6)) < 1e-9);
  assert.deepEqual(P.next(t, 13), { key: 'asr', inMinutes: 150 }); assert.equal(P.next(t, 21), null); assert.equal(P.next(t, 5.5).key, 'dhuhr', 'sunrise is not a prayer');
});

test('hijri, csv and calendar file', () => {
  assert.match(P.hijri(2026, 12, 27), /Rajab 18, 1448/);
  const rows = [{ day: 1, times: { fajr: 5.25, sunrise: 6.5, dhuhr: 12.2, asr: 15.4, maghrib: 17.8, isha: 19.3 } }];
  assert.equal(P.csv(rows, false).split('\r\n')[1], '1,05:15,06:30,12:12,15:24,17:48,19:18');
  const ics = P.ics(rows, 2027, 1, 4, 'Muscat, Oman');
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 5); assert.match(ics, /DTSTART:20270101T011500Z/); assert.match(ics, /SUMMARY:Fajr · Muscat  Oman/);
});
