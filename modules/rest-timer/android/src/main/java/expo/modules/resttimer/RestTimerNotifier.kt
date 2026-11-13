package expo.modules.resttimer

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import java.util.Locale

/** Builds the ongoing rest-timer notification. While running, Android's chronometer does the counting. */
internal object RestTimerNotifier {
  const val ACTION_TOGGLE = "expo.modules.resttimer.TOGGLE"
  const val ACTION_RESET = "expo.modules.resttimer.RESET"

  private const val CHANNEL_ID = "rest-timer"
  private const val NOTIFICATION_ID = 4201

  fun post(context: Context, state: TimerState) {
    val manager = NotificationManagerCompat.from(context)
    if (!manager.areNotificationsEnabled()) return
    ensureChannel(context)

    val now = System.currentTimeMillis()
    val elapsed = state.elapsedMs(now)
    val builder = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(R.drawable.rest_timer_icon)
      .setContentTitle(if (state.running) state.runningTitle else state.pausedTitle)
      .setContentText(if (state.running) state.body else "${formatElapsed(elapsed)} · ${state.body}")
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .addAction(0, if (state.running) "إيقاف" else "كمّل", actionIntent(context, ACTION_TOGGLE))
      .addAction(0, "Reset", actionIntent(context, ACTION_RESET))

    if (state.running) {
      builder.setUsesChronometer(true).setShowWhen(true).setWhen(now - elapsed)
    } else {
      builder.setUsesChronometer(false).setShowWhen(false)
    }
    launchIntent(context)?.let { builder.setContentIntent(it) }

    try {
      manager.notify(NOTIFICATION_ID, builder.build())
    } catch (e: SecurityException) {
      // Notification permission was revoked; nothing to show.
    }
  }

  fun cancel(context: Context) {
    NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID)
  }

  private fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val channel = NotificationChannel(CHANNEL_ID, "تايمر الراحة", NotificationManager.IMPORTANCE_LOW).apply {
      description = "وقت الراحة بين المجموعات"
      setShowBadge(false)
    }
    context.getSystemService(NotificationManager::class.java)?.createNotificationChannel(channel)
  }

  private fun actionIntent(context: Context, action: String): PendingIntent {
    val intent = Intent(context, RestTimerActionReceiver::class.java).setAction(action)
    return PendingIntent.getBroadcast(
      context,
      action.hashCode(),
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  private fun launchIntent(context: Context): PendingIntent? {
    val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(
      context,
      0,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  private fun formatElapsed(ms: Long): String {
    val total = ms / 1000
    val h = total / 3600
    val m = (total % 3600) / 60
    val s = total % 60
    return if (h > 0) String.format(Locale.US, "%d:%02d:%02d", h, m, s)
    else String.format(Locale.US, "%02d:%02d", m, s)
  }
}
