package com.keizoku.app.widget;

import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import com.keizoku.app.R;

import java.util.ArrayList;
import java.util.List;

/** Supplies the habit rows for the widget's list. */
public class HabitWidgetService extends RemoteViewsService {

    private static final int RING_COLOR = 0xFFC9C9C9;

    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Factory(getApplicationContext());
    }

    private static final class Factory implements RemoteViewsFactory {
        private final Context ctx;
        private List<WidgetStore.Habit> habits = new ArrayList<>();

        Factory(Context ctx) {
            this.ctx = ctx;
        }

        @Override
        public void onCreate() {}

        @Override
        public void onDataSetChanged() {
            habits = WidgetStore.habits(ctx);
        }

        @Override
        public void onDestroy() {
            habits.clear();
        }

        @Override
        public int getCount() {
            return habits.size();
        }

        @Override
        public RemoteViews getViewAt(int position) {
            WidgetStore.Habit h = habits.get(position);
            RemoteViews row = new RemoteViews(ctx.getPackageName(), R.layout.widget_habit_row);

            row.setTextViewText(R.id.row_emoji, h.emoji);
            row.setInt(R.id.row_tile, "setColorFilter", h.color);
            row.setTextViewText(R.id.row_name, h.name);
            row.setTextViewText(R.id.row_streak, streakLabel(h));

            row.setImageViewResource(R.id.row_check_bg, h.doneToday ? R.drawable.widget_circle_filled : R.drawable.widget_circle_ring);
            row.setInt(R.id.row_check_bg, "setColorFilter", h.doneToday ? h.color : RING_COLOR);
            row.setViewVisibility(R.id.row_check_mark, h.doneToday ? View.VISIBLE : View.GONE);

            row.setOnClickFillInIntent(R.id.widget_row,
                new Intent().putExtra(HabitWidgetProvider.EXTRA_HABIT_ID, h.id));
            return row;
        }

        private String streakLabel(WidgetStore.Habit h) {
            String days = "🔥 " + h.streak + (h.streak == 1 ? " day" : " days");
            return h.onGrace ? days + " · 🧊 check in today!" : days;
        }

        @Override
        public RemoteViews getLoadingView() {
            return null;
        }

        @Override
        public int getViewTypeCount() {
            return 1;
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public boolean hasStableIds() {
            return false;
        }
    }
}
