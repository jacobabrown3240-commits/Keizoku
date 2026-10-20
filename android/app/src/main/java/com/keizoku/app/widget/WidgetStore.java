package com.keizoku.app.widget;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;
import java.util.function.Predicate;

/**
 * The widget's copy of the app's habits and check-ins, kept in SharedPreferences.
 *
 * The web app pushes its state here whenever it changes. Check-ins made on the widget
 * update this copy right away and are also queued as "pending" changes, which the web
 * app applies (and clears) the next time it opens.
 *
 * Streak rules mirror js/store.js: one missed day between check-ins is a grace day
 * that keeps the streak alive without counting; two misses in a row end it.
 */
final class WidgetStore {

    static final class Habit {
        String id;
        String name;
        String emoji;
        int color;
        boolean doneToday;
        int streak;
        boolean onGrace;
    }

    static final class Summary {
        int done;
        int total;
        int streak;
    }

    private static final String PREFS = "keizoku_widget";
    private static final String KEY_STATE = "state";
    private static final String KEY_PENDING = "pending";

    private WidgetStore() {}

    // ---- state from the web app ----

    static synchronized void saveState(Context ctx, String json) {
        try {
            JSONObject state = new JSONObject(json);
            // Re-apply widget check-ins the app hasn't picked up yet, so they're never lost.
            JSONArray pending = pending(ctx);
            for (int i = 0; i < pending.length(); i++) {
                JSONObject c = pending.getJSONObject(i);
                setDone(state, c.getString("id"), c.getString("date"), c.getBoolean("done"));
            }
            prefs(ctx).edit().putString(KEY_STATE, state.toString()).apply();
        } catch (JSONException ignored) {
            // Malformed state: keep what we had.
        }
    }

    static synchronized JSONArray takePending(Context ctx) {
        JSONArray pending = pending(ctx);
        prefs(ctx).edit().remove(KEY_PENDING).apply();
        return pending;
    }

    // ---- widget actions ----

    static synchronized void toggleToday(Context ctx, String habitId) {
        try {
            JSONObject state = state(ctx);
            String today = today();
            boolean done = !isDone(state, habitId, today);
            setDone(state, habitId, today, done);

            JSONArray pending = pending(ctx);
            pending.put(new JSONObject().put("id", habitId).put("date", today).put("done", done));

            prefs(ctx).edit()
                .putString(KEY_STATE, state.toString())
                .putString(KEY_PENDING, pending.toString())
                .apply();
        } catch (JSONException ignored) {
            // Nothing sensible to do from a widget tap.
        }
    }

    // ---- reads for the widget UI ----

    static List<Habit> habits(Context ctx) {
        List<Habit> out = new ArrayList<>();
        JSONObject state = state(ctx);
        JSONArray list = state.optJSONArray("habits");
        if (list == null) return out;
        String today = today();
        for (int i = 0; i < list.length(); i++) {
            JSONObject h = list.optJSONObject(i);
            if (h == null) continue;
            Habit habit = new Habit();
            habit.id = h.optString("id");
            habit.name = h.optString("name");
            habit.emoji = h.optString("emoji");
            habit.color = parseColor(h.optString("color"));
            Predicate<String> on = (key) -> isDone(state, habit.id, key);
            habit.doneToday = on.test(today);
            habit.streak = streak(on);
            habit.onGrace = onGrace(on);
            out.add(habit);
        }
        return out;
    }

    static Summary summary(Context ctx) {
        List<Habit> habits = habits(ctx);
        JSONObject state = state(ctx);
        Summary s = new Summary();
        s.total = habits.size();
        for (Habit h : habits) if (h.doneToday) s.done++;
        s.streak = streak((key) -> {
            for (Habit h : habits) if (isDone(state, h.id, key)) return true;
            return false;
        });
        return s;
    }

    // ---- streak rules (keep in sync with js/store.js) ----

    static int streak(Predicate<String> on) {
        String day = today();
        if (!on.test(day)) day = addDays(day, -1); // today is still pending
        int n = 0, misses = 0;
        while (misses < 2) {
            if (on.test(day)) { n++; misses = 0; } else misses++;
            day = addDays(day, -1);
        }
        return n;
    }

    static boolean onGrace(Predicate<String> on) {
        String y = addDays(today(), -1);
        return !on.test(today()) && !on.test(y) && on.test(addDays(y, -1));
    }

    // ---- helpers ----

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static JSONObject state(Context ctx) {
        try {
            return new JSONObject(prefs(ctx).getString(KEY_STATE, "{}"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    private static JSONArray pending(Context ctx) {
        try {
            return new JSONArray(prefs(ctx).getString(KEY_PENDING, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static boolean isDone(JSONObject state, String habitId, String key) {
        JSONObject done = state.optJSONObject("done");
        JSONObject map = done == null ? null : done.optJSONObject(habitId);
        return map != null && map.optBoolean(key, false);
    }

    private static void setDone(JSONObject state, String habitId, String key, boolean done) throws JSONException {
        JSONObject all = state.optJSONObject("done");
        if (all == null) state.put("done", all = new JSONObject());
        JSONObject map = all.optJSONObject(habitId);
        if (map == null) all.put(habitId, map = new JSONObject());
        if (done) map.put(key, true);
        else map.remove(key);
    }

    private static int parseColor(String hex) {
        try {
            return Color.parseColor(hex);
        } catch (IllegalArgumentException e) {
            return 0xFF58CC02;
        }
    }

    /** Local "YYYY-MM-DD" date key, same format as js/dates.js. */
    static String today() {
        return keyOf(Calendar.getInstance());
    }

    static String addDays(String key, int n) {
        String[] p = key.split("-");
        Calendar c = Calendar.getInstance();
        c.clear();
        c.set(Integer.parseInt(p[0]), Integer.parseInt(p[1]) - 1, Integer.parseInt(p[2]));
        c.add(Calendar.DAY_OF_MONTH, n);
        return keyOf(c);
    }

    private static String keyOf(Calendar c) {
        return String.format(Locale.US, "%04d-%02d-%02d",
            c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }
}
