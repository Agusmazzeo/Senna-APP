package expo.modules.uploadkeepalive

import android.annotation.SuppressLint
import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.IBinder
import android.os.PowerManager
import android.util.Log
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat

class UploadKeepAliveService : Service() {
  private var wakeLock: PowerManager.WakeLock? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val notification = buildNotification(
      intent?.getStringExtra(EXTRA_TITLE) ?: "",
      intent?.getStringExtra(EXTRA_TEXT) ?: "",
      intent?.getIntExtra(EXTRA_PROGRESS, 0) ?: 0,
    )
    try {
      ServiceCompat.startForeground(
        this, NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC,
      )
      instance = this
      holdWakeLock()
    } catch (e: Exception) {
      // Android refused (app already in background, or the daily limit is used up)
      Log.w(TAG, "Upload service could not enter the foreground", e)
      stopSelf()
    }
    // The queue is restored by the app on its next launch, not by the system
    return START_NOT_STICKY
  }

  @SuppressLint("MissingPermission") // Without the permission Android drops the notification
  fun update(title: String, text: String, progress: Int) {
    holdWakeLock()
    NotificationManagerCompat.from(this).notify(NOTIFICATION_ID, buildNotification(title, text, progress))
  }

  // Android 15+: dataSync services may run 6 hours per day in background. Not stopping here crashes the app.
  override fun onTimeout(startId: Int, fgsType: Int) {
    Log.w(TAG, "Daily limit for background uploads reached")
    stopSelf()
  }

  override fun onDestroy() {
    instance = null
    wakeLock?.takeIf { it.isHeld }?.release()
    wakeLock = null
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    super.onDestroy()
  }

  /**
   * Keeps the CPU awake for WAKE_LOCK_MS from now. Every update and every wait calls it, so the
   * lock lasts while JS is working and ends by itself if JS dies.
   */
  fun holdWakeLock() {
    val lock = wakeLock ?: (getSystemService(Context.POWER_SERVICE) as PowerManager)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "senna:video-upload")
      .apply { setReferenceCounted(false) }
      .also { wakeLock = it }
    lock.acquire(WAKE_LOCK_MS)
  }

  private fun buildNotification(title: String, text: String, progress: Int): Notification {
    NotificationManagerCompat.from(this).createNotificationChannel(
      NotificationChannelCompat.Builder(CHANNEL_ID, NotificationManagerCompat.IMPORTANCE_LOW)
        .setName("Subida de videos")
        .setShowBadge(false)
        .build()
    )
    val openApp = packageManager.getLaunchIntentForPackage(packageName)?.let {
      PendingIntent.getActivity(
        this, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    }
    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.stat_sys_upload)
      .setContentTitle(title)
      .setContentText(text)
      .setProgress(100, progress, false)
      .setContentIntent(openApp)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setCategory(NotificationCompat.CATEGORY_PROGRESS)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .build()
  }

  companion object {
    const val EXTRA_TITLE = "title"
    const val EXTRA_TEXT = "text"
    const val EXTRA_PROGRESS = "progress"
    private const val NOTIFICATION_ID = 3601
    private const val CHANNEL_ID = "video-upload"
    // Twice the longest time between two renewals: a 5 minute retry wait
    private const val WAKE_LOCK_MS = 10 * 60 * 1000L

    /** Set only while in the foreground. Written on the main thread. */
    @Volatile
    var instance: UploadKeepAliveService? = null
      private set
  }
}
