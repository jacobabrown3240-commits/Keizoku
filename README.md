# Keizoku 継続

A mobile-first habit tracker and sticky-note journal with Duolingo-style streaks, XP and celebrations.
It's a Progressive Web App (PWA): plain HTML/CSS/JS with no build step, it works offline, and you can install it on your phone's home screen.

## Pages

| Tab | What it does |
| --- | --- |
| **Today** | Check off habits with big tap buttons. Each habit shows its 🔥 streak and the last 7 days. You earn +10 XP per check-in, get confetti on a perfect day, and see milestone screens at 3/7/14/30/… day streaks. |
| **Journal** | A wall of colorful sticky notes, with a daily writing prompt. Tap a note to edit it, recolor it, or delete it. |
| **Debt** | Track paying off a credit card. See what's left, 100 squares that fill in as you pay (one per 1%), a balance chart, a debt-free estimate, and celebrations at 5/10/25/50/75/90/100%. |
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
js/app.js             hash router (#/today, #/journal, #/debt, #/history, #/me)
js/store.js           state, streak/XP logic, persistence
js/dates.js           local-date helpers
js/debt.js            debt math (amounts in cents)
js/ui.js              sheets, toasts, confetti, haptics
js/native.js          bridge to the Android widget (no-op in browsers)
js/pages/*.js         one module per page
sw.js                 offline cache
manifest.webmanifest  install metadata + shortcuts
android/              Capacitor Android app + home-screen widget
```

## Streaks and grace days

A streak counts the days you checked a habit in a row. Missing **one** day is a 🧊 grace day: the streak survives, but that day doesn't add to the count. Missing two days in a row ends the streak. Today never counts as missed until it's over.

Example: done Mon, Tue, (missed Wed), Thu, Fri → a 4-day streak.

## Debt tracking

Enter the balance you're starting from, then log each payment. Use **Balance went up** for interest, fees or purchases so the app keeps matching your statement. "Paid off" is how far the balance has dropped from where it started, so those charges count against it.

The monthly goal and intro-rate end date are optional. With them, the app estimates when you'll be debt-free and what to pay each month to finish before the rate ends. The estimates don't include interest.

### Loading a plan file

**Load a plan file** (on the empty Debt page, or under ⚙️) reads a JSON payoff plan with several balances, a payment schedule and expected interest. The page then shows your next payment, whether you're ahead or behind, and the plan next to your real balance. See `tests/debt.test.js` for a small example of the format. The file is read on your device and isn't uploaded. Don't commit your own plan: `.gitignore` skips `*debt-data*.json`.

Run the math tests with `npm test`.

## Android app + home-screen widget

`android/` is a [Capacitor](https://capacitorjs.com/) project that packages the web app as a native Android app and adds a home-screen widget:

- It shows your overall 🔥 streak and "2/3 today".
- It lists each habit with its streak. Tap a row to check it off without opening the app.
- It switches to a dark theme with the system, refreshes at midnight, and opens the app when you tap the header.

Check-ins made on the widget are queued, and the app applies them the next time it opens. The app pushes its state back to the widget after every change.

### Build it

You need [Android Studio](https://developer.android.com/studio) (it includes the Android SDK) and Node 20+.

```sh
npm install
npm run android:sync   # copies the web app into www/ and then into the Android project
npm run android:open   # opens Android Studio
```

In Android Studio, press ▶ Run with your phone plugged in (USB debugging on) or with an emulator.
Then long-press your home screen → **Widgets** → **Keizoku** and drag the widget out.

Run `npm run android:sync` again after every change to the web files.

Native code lives in `android/app/src/main/java/com/keizoku/app/widget/`:

| File | Role |
| --- | --- |
| `WidgetBridgePlugin.java` | Capacitor plugin the web app calls (`js/native.js`) to push state and collect widget check-ins |
| `WidgetStore.java` | The widget's copy of habits and check-ins in SharedPreferences, plus the Java version of the streak rules |
| `HabitWidgetProvider.java` | Draws the widget, handles row taps and the midnight refresh |
| `HabitWidgetService.java` | Supplies the habit rows for the list |

The streak rules exist twice, in `js/store.js` and in `WidgetStore.java`. Change both together.
