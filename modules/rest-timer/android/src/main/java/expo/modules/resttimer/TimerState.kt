package expo.modules.resttimer

import android.content.Context

/**
 * Same model as the JS store (src/store/workout.ts): timestamps, never a running counter.
 *   elapsed = pausedElapsedMs + (restStartedAt != null ? now - restStartedAt : 0)
 */
internal data class TimerState(
  val restStartedAt: Long?,
  val pausedElapsedMs: Long,
  val runningTitle: String,
  val pausedTitle: String,
  val body: String,
  val updatedAt: Long
) {
  val running: Boolean
    get() = restStartedAt != null

  fun elapsedMs(now: Long): Long =
    pausedElapsedMs + (restStartedAt?.let { maxOf(0L, now - it) } ?: 0L)

  fun toggled(now: Long): TimerState =
    if (running) copy(restStartedAt = null, pausedElapsedMs = elapsedMs(now), updatedAt = now)
    else copy(restStartedAt = now, updatedAt = now)

  fun reset(now: Long): TimerState =
    copy(pausedElapsedMs = 0L, restStartedAt = if (running) now else null, updatedAt = now)

  fun toMap(): Map<String, Any?> = mapOf(
    "restStartedAt" to restStartedAt?.toDouble(),
    "pausedElapsedMs" to pausedElapsedMs.toDouble(),
    "updatedAt" to updatedAt.toDouble()
  )
}

/** Keeps the timer in SharedPreferences so notification buttons work while the app is not running. */
internal object TimerStore {
  private const val PREFS = "expo.modules.resttimer"

  fun load(context: Context): TimerState? {
    val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    if (!p.getBoolean("visible", false)) return null
    val started = p.getLong("restStartedAt", -1L)
    return TimerState(
      restStartedAt = if (started >= 0L) started else null,
      pausedElapsedMs = p.getLong("pausedElapsedMs", 0L),
      runningTitle = p.getString("runningTitle", "") ?: "",
      pausedTitle = p.getString("pausedTitle", "") ?: "",
      body = p.getString("body", "") ?: "",
      updatedAt = p.getLong("updatedAt", 0L)
    )
  }

  fun save(context: Context, state: TimerState) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
      .putBoolean("visible", true)
      .putLong("restStartedAt", state.restStartedAt ?: -1L)
      .putLong("pausedElapsedMs", state.pausedElapsedMs)
      .putString("runningTitle", state.runningTitle)
      .putString("pausedTitle", state.pausedTitle)
      .putString("body", state.body)
      .putLong("updatedAt", state.updatedAt)
      .apply()
  }

  fun clear(context: Context) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
  }
}
