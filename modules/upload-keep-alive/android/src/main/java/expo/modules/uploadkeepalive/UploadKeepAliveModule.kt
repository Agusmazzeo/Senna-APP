package expo.modules.uploadkeepalive

import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.util.Log
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Keeps the process and CPU awake while JS runs uploads, and shows their progress. */
class UploadKeepAliveModule : Module() {
  private val mainHandler = Handler(Looper.getMainLooper())

  override fun definition() = ModuleDefinition {
    Name("UploadKeepAlive")

    // Only works while the app is visible. Returns false when Android refuses.
    Function("start") { title: String, text: String, progress: Int ->
      if (UploadKeepAliveService.instance != null) {
        // Starting it again from the background could be refused, and would end the running one
        showProgress(title, text, progress)
        return@Function true
      }
      val context = appContext.reactContext ?: return@Function false
      runCatching {
        context.startService(
          Intent(context, UploadKeepAliveService::class.java)
            .putExtra(UploadKeepAliveService.EXTRA_TITLE, title)
            .putExtra(UploadKeepAliveService.EXTRA_TEXT, text)
            .putExtra(UploadKeepAliveService.EXTRA_PROGRESS, progress)
        ) != null
      }.onFailure { Log.w(TAG, "Upload service not started", it) }.getOrDefault(false)
    }

    Function("update") { title: String, text: String, progress: Int ->
      showProgress(title, text, progress)
    }

    Function("stop") {
      stopService()
    }

    // JS timers stop while the activity is paused, so waits must run natively. The delay does not
    // advance while the CPU sleeps, so each wait renews the wake lock.
    AsyncFunction("wait") { milliseconds: Double, promise: Promise ->
      mainHandler.post { UploadKeepAliveService.instance?.holdWakeLock() }
      mainHandler.postDelayed({ promise.resolve(null) }, milliseconds.toLong())
      Unit
    }

    // Without JS there is nobody left to finish the upload or stop the service
    OnDestroy {
      stopService()
    }
  }

  private fun showProgress(title: String, text: String, progress: Int) {
    mainHandler.post { UploadKeepAliveService.instance?.update(title, text, progress) }
  }

  private fun stopService() {
    val context = appContext.reactContext ?: return
    context.stopService(Intent(context, UploadKeepAliveService::class.java))
  }
}

internal const val TAG = "UploadKeepAlive"
