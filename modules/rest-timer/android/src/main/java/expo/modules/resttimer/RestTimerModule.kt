package expo.modules.resttimer

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.lang.ref.WeakReference

class ShowOptions : Record {
  @Field
  var restStartedAt: Double? = null

  @Field
  var pausedElapsedMs: Double = 0.0

  @Field
  var runningTitle: String = ""

  @Field
  var pausedTitle: String = ""

  @Field
  var body: String = ""

  @Field
  var updatedAt: Double = 0.0
}

class RestTimerModule : Module() {
  companion object {
    private var current: WeakReference<RestTimerModule>? = null

    internal fun emitAction(state: TimerState) {
      current?.get()?.sendEvent("onAction", state.toMap())
    }
  }

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("RestTimer")

    Events("onAction")

    OnCreate {
      current = WeakReference(this@RestTimerModule)
    }

    OnDestroy {
      if (current?.get() === this@RestTimerModule) current = null
    }

    /** Shows or updates the notification with the app's current timer state. */
    Function("show") { options: ShowOptions ->
      val state = TimerState(
        restStartedAt = options.restStartedAt?.toLong(),
        pausedElapsedMs = options.pausedElapsedMs.toLong(),
        runningTitle = options.runningTitle,
        pausedTitle = options.pausedTitle,
        body = options.body,
        updatedAt = options.updatedAt.toLong()
      )
      TimerStore.save(context, state)
      RestTimerNotifier.post(context, state)
    }

    Function("hide") {
      TimerStore.clear(context)
      RestTimerNotifier.cancel(context)
    }

    /** The timer as last changed by the app or by a notification button, or null when hidden. */
    Function("getState") {
      TimerStore.load(context)?.toMap()
    }
  }
}
