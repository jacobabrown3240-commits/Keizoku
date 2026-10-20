package com.keizoku.app.widget;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** JS ↔ widget bridge, used from js/native.js. */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {

    /** { state: JSON string of { habits, done } } — store it and redraw the widgets. */
    @PluginMethod
    public void update(PluginCall call) {
        String state = call.getString("state");
        if (state == null) {
            call.reject("state is required");
            return;
        }
        WidgetStore.saveState(getContext(), state);
        HabitWidgetProvider.refreshAll(getContext());
        call.resolve();
    }

    /** Returns { changes: [{ id, date, done }] } made on the widget, and clears them. */
    @PluginMethod
    public void takePending(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("changes", WidgetStore.takePending(getContext()));
        call.resolve(ret);
    }
}
