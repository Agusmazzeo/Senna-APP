package expo.modules.cameralimits

import android.content.Context
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Camera characteristics that VisionCamera does not report. */
class CameraLimitsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CameraLimits")

    // EV covered by one exposure compensation index (e.g. 0.1), or null if unknown.
    Function("getExposureStep") { cameraId: String ->
      val manager = appContext.reactContext?.getSystemService(Context.CAMERA_SERVICE) as? CameraManager
      runCatching {
        manager
          ?.getCameraCharacteristics(cameraId)
          ?.get(CameraCharacteristics.CONTROL_AE_COMPENSATION_STEP)
          ?.toDouble()
      }.getOrNull()
    }
  }
}
