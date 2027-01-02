# Prayer Times Offline

Prayer times and Qibla direction for Gulf cities or your own location, **calculated on your device**. No API, no ads, works offline once opened.

**Live demo:** https://itsmefaijas.github.io/prayer-times-offline/

- Cities in Oman, UAE, Saudi Arabia, Qatar, Bahrain, Kuwait and Kerala, or "Use my location"
- Methods: Umm al-Qura, Dubai, Muslim World League, Egyptian, Karachi, ISNA, Qatar, Kuwait
- Standard or Hanafi Asr, Ramadan Isha for Umm al-Qura, 12/24-hour clock
- Next-prayer countdown, Qibla bearing with a compass card and distance to the Kaaba
- Printable month table, CSV download, and an .ics file that adds the month's five prayers to your phone calendar
- Hijri (Umm al-Qura) date in English and Arabic
- Imsak, Islamic midnight and the start of the last third of the night
- Adjust each prayer by a few minutes to match your mosque, saved per place
- Compare all eight methods for the day
- Enter any place by latitude, longitude and UTC offset
- Optional sound and notification at each prayer time while the page is open

## How it works

`prayer.js` computes the sun's declination and the equation of time (USNO low-precision formulas), then solves for the times when the sun reaches each prayer's angle below the horizon, refined in two passes. Asr uses the shadow-length rule. Qibla is the initial great-circle bearing to the Kaaba (21.4225° N, 39.8262° E).

The tests check sunrise, solar noon and sunset against the **NOAA solar equations** (a separate algorithm) for six cities and four seasons, within two minutes.

Calculated times can differ by a few minutes from local timetables. Follow your local mosque or ministry.

```js
const Prayer = require('./prayer.js');
Prayer.compute({ y: 2027, m: 1, d: 15 }, 23.588, 58.3829, 4, { method: 'UmmAlQura' }); // decimal hours
Prayer.qibla(23.588, 58.3829); // 266.4
```

## Tests

```bash
node --test
```

## License

MIT © Faijas · AutoTechServe
