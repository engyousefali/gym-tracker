package expo.modules.resttimer

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Handles the notification's pause/resume and Reset buttons, even when the app process is not running. */
class RestTimerActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val state = TimerStore.load(context) ?: return
    val now = System.currentTimeMillis()
    val next = when (intent.action) {
      RestTimerNotifier.ACTION_TOGGLE -> state.toggled(now)
      RestTimerNotifier.ACTION_RESET -> state.reset(now)
      else -> return
    }
    TimerStore.save(context, next)
    RestTimerNotifier.post(context, next)
    // If the app is alive, update its store now; otherwise it picks this up from getState() on resume.
    RestTimerModule.emitAction(next)
  }
}
