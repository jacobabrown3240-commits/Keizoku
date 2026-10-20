package com.keizoku.app.widget;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;

import com.keizoku.app.MainActivity;
import com.keizoku.app.R;

import java.util.Calendar;

/** Home-screen widget: today's habits with streaks, tap a row to check it off. */
public class HabitWidgetProvider extends AppWidgetProvider {

    static final String ACTION_TOGGLE = "com.keizoku.app.widget.TOGGLE";
    static final String ACTION_REFRESH = "com.keizoku.app.widget.REFRESH";
    static final String EXTRA_HABIT_ID = "habitId";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] widgetIds) {
        update(ctx, mgr, widgetIds);
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        super.onReceive(ctx, intent);
        String action = intent.getAction();
        if (ACTION_TOGGLE.equals(action)) {
            String id = intent.getStringExtra(EXTRA_HABIT_ID);
            if (id != null) WidgetStore.toggleToday(ctx, id);
            refreshAll(ctx);
        } else if (ACTION_REFRESH.equals(action)) {
            refreshAll(ctx);
        }
    }

    @Override
    public void onDisabled(Context ctx) {
        alarms(ctx).cancel(midnightIntent(ctx));
    }

    /** Redraw every placed widget, e.g. after the app pushed new state. */
    public static void refreshAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, HabitWidgetProvider.class));
        if (ids.length > 0) update(ctx, mgr, ids);
    }

    private static void update(Context ctx, AppWidgetManager mgr, int[] widgetIds) {
        for (int id : widgetIds) mgr.updateAppWidget(id, build(ctx, id));
        mgr.notifyAppWidgetViewDataChanged(widgetIds, R.id.habit_list);
        scheduleMidnightRefresh(ctx);
    }

    private static RemoteViews build(Context ctx, int widgetId) {
        RemoteViews views = new RemoteViews(ctx.getPackageName(), R.layout.widget_habits);
        WidgetStore.Summary s = WidgetStore.summary(ctx);

        views.setTextViewText(R.id.widget_streak, "🔥 " + s.streak);
        views.setTextViewText(R.id.widget_progress, s.total == 0 ? "" : s.done + "/" + s.total + " today");

        // The list rows come from HabitWidgetService. The unique data URI keeps each widget's adapter separate.
        Intent adapter = new Intent(ctx, HabitWidgetService.class)
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
        adapter.setData(Uri.parse(adapter.toUri(Intent.URI_INTENT_SCHEME)));
        views.setRemoteAdapter(R.id.habit_list, adapter);
        views.setEmptyView(R.id.habit_list, R.id.widget_empty);

        // Rows fill in the habit id; the template delivers it back here as ACTION_TOGGLE.
        Intent toggle = new Intent(ctx, HabitWidgetProvider.class).setAction(ACTION_TOGGLE);
        views.setPendingIntentTemplate(R.id.habit_list, PendingIntent.getBroadcast(ctx, 0, toggle,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE));

        Intent open = new Intent(ctx, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openApp = PendingIntent.getActivity(ctx, 1, open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.widget_header, openApp);
        views.setOnClickPendingIntent(R.id.widget_empty, openApp);
        return views;
    }

    // At midnight "today" changes, so check marks reset and streaks may change.
    private static void scheduleMidnightRefresh(Context ctx) {
        Calendar next = Calendar.getInstance();
        next.add(Calendar.DAY_OF_MONTH, 1);
        next.set(Calendar.HOUR_OF_DAY, 0);
        next.set(Calendar.MINUTE, 0);
        next.set(Calendar.SECOND, 30);
        alarms(ctx).set(AlarmManager.RTC, next.getTimeInMillis(), midnightIntent(ctx));
    }

    private static PendingIntent midnightIntent(Context ctx) {
        Intent refresh = new Intent(ctx, HabitWidgetProvider.class).setAction(ACTION_REFRESH);
        return PendingIntent.getBroadcast(ctx, 2, refresh,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static AlarmManager alarms(Context ctx) {
        return (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
    }
}
