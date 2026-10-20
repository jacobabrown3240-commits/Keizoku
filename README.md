# Keizoku 継続

A mobile-first habit tracker and sticky-note journal with Duolingo-style streaks, XP and celebrations.
It's a Progressive Web App (PWA): plain HTML/CSS/JS with no build step, it works offline, and you can install it on your phone's home screen.

## Pages

| Tab | What it does |
| --- | --- |
| **Today** | Check off habits with big tap buttons. Each habit shows its 🔥 streak and the last 7 days. You earn +10 XP per check-in, get confetti on a perfect day, and see milestone screens at 3/7/14/30/… day streaks. |
| **Journal** | A wall of colorful sticky notes, with a daily writing prompt. Tap a note to edit it, recolor it, or delete it. |
| **History** | A month calendar and stats for each habit, or for all habits together. Tap a past day to fix a missed check-in. |
| **Me** | Your level and XP bar, achievements, backup export/import, and an install button. |

All data lives in `localStorage` on the device. Use **Me → Export backup** to save a copy.

## Run it locally

```sh
python3 -m http.server 8000
# open http://localhost:8000 (on your phone: http://<your-computer-ip>:8000)
```

Installing and offline support need HTTPS (or `localhost`). Free hosting works well: GitHub Pages, Netlify or Cloudflare Pages all serve this folder as-is.

## Install on Android

Open the hosted URL in Chrome, then tap **⋮ → Add to Home screen**, or use **Me → Install on home screen**.
Long-press the app icon for the **Today** and **New note** shortcuts.

## Project layout

```
index.html            app shell + bottom tab bar
css/styles.css        all styles (light + dark)
js/app.js             hash router (#/today, #/journal, #/history, #/me)
js/store.js           state, streak/XP logic, persistence
js/dates.js           local-date helpers
js/ui.js              sheets, toasts, confetti, haptics
js/pages/*.js         one module per page
sw.js                 offline cache
manifest.webmanifest  install metadata + shortcuts
```

## Android home-screen widget (next step)

A web app can't put a real widget on the Android home screen. The usual route is to wrap this app with [Capacitor](https://capacitorjs.com/) and add a small native `AppWidgetProvider` written in Kotlin. The widget would show today's progress and streak, with tap-to-check buttons, reading the same data the web view saves.
