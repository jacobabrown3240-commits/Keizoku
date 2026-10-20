// Bridge to the Android home-screen widget. Only active inside the Capacitor app;
// in a browser every function here is a no-op.
import * as S from './store.js';

const cap = window.Capacitor;
const Widget = cap?.isNativePlatform?.() ? cap.registerPlugin('WidgetBridge') : null;

export const isNative = !!Widget;

// Send habits and check-ins to the widget so it can show streaks and today's progress.
export function pushToWidget() {
  if (!Widget) return;
  const { habits, done } = S.getState();
  Widget.update({ state: JSON.stringify({ habits, done }) }).catch(() => {});
}

// Apply check-ins that were made on the widget while the app was closed.
export async function pullFromWidget() {
  if (!Widget) return;
  try {
    const { changes } = await Widget.takePending();
    S.applyChanges(changes || []);
  } catch { /* widget bridge unavailable */ }
}
