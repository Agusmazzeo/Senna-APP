import type { TensorflowModel } from 'react-native-fast-tflite';
import { useResizePlugin } from 'vision-camera-resize-plugin';
import { useFrameProcessor } from 'react-native-vision-camera';
import { useRunOnJS } from 'react-native-worklets-core';
import { useSharedValue } from 'react-native-reanimated';

// COCO-SSD class index for "car" (0-indexed, MobileNet V1 SSD)
const CAR_CLASS_INDEX = 2;
const CONFIDENCE_THRESHOLD = 0.55;

export interface DetectionResult {
  confidence: number;
  lateralFitScore: number;  // 0–1: how well bbox matches a side-profile shape
  boundingBox: { left: number; top: number; right: number; bottom: number } | null;
}

/**
 * Creates a VisionCamera frame processor that runs COCO-SSD.
 * Must be called inside a component that has access to the TFLite model.
 *
 * Runs entirely on the VisionCamera JSI thread — zero JS bridge involvement
 * during inference. The result is delivered to the JS thread via useRunOnJS
 * (worklets-core's hop-back, compatible with VisionCamera's worklet runtime).
 */
export function useVehicleDetectionFrameProcessor(
  model: TensorflowModel | undefined,
  onDetection: (result: DetectionResult) => void,
) {
  const { resize } = useResizePlugin();
  const lastRunTS = useSharedValue(0);

  // useRunOnJS (worklets-core) instead of runOnJS (reanimated) — these run
  // in different worklet runtimes and mixing them causes serialization errors.
  const reportDetection = useRunOnJS(onDetection, [onDetection]);

  const frameProcessor = useFrameProcessor(
    (frame) => {
      'worklet';

      if (model == null) return;

      // Throttle to ~10 Hz — full-res frames are ~18 MB each; running at 60 fps
      // exhausts the heap within seconds. 100 ms gap = 10 inference passes/sec,
      // which is more than enough for alignment detection.
      // frame.timestamp is in nanoseconds on Android.
      const now = frame.timestamp;
      if (now - lastRunTS.value < 100_000_000) return;
      lastRunTS.value = now;

      // Resize frame to 300×300 RGB — COCO-SSD input requirement
      const resized = resize(frame, {
        scale: { width: 300, height: 300 },
        pixelFormat: 'rgb',
        dataType: 'uint8',
        rotation: '0deg',
      });

      // Run inference synchronously on UI/JSI thread
      const outputs = model.runSync([resized]);

      // COCO-SSD V1 output tensors:
      //   [0] detection_boxes:    [1, 10, 4]  (normalized [ymin, xmin, ymax, xmax])
      //   [1] detection_classes:  [1, 10]
      //   [2] detection_scores:   [1, 10]
      //   [3] num_detections:     [1]
      const boxes = outputs[0] as Float32Array;
      const classes = outputs[1] as Float32Array;
      const scores = outputs[2] as Float32Array;
      const numDetections = Math.round((outputs[3] as Float32Array)[0] ?? 0);

      let bestConfidence = 0;
      let bestLateralFitScore = 0;
      let bestBox: DetectionResult['boundingBox'] = null;

      for (let i = 0; i < numDetections; i++) {
        const classId = Math.round(classes[i] ?? 0);
        const score = scores[i] ?? 0;

        if (
          classId === CAR_CLASS_INDEX &&
          score > CONFIDENCE_THRESHOLD &&
          score > bestConfidence
        ) {
          bestConfidence = score;
          const ymin = boxes[i * 4 + 0] ?? 0;
          const xmin = boxes[i * 4 + 1] ?? 0;
          const ymax = boxes[i * 4 + 2] ?? 0;
          const xmax = boxes[i * 4 + 3] ?? 0;
          bestBox = { left: xmin, top: ymin, right: xmax, bottom: ymax };

          // Lateral fit: wide bbox (side profile) scores higher than square/tall bbox.
          // Maps aspect 1.0→0.0, aspect 2.5→1.0
          const bboxW = xmax - xmin;
          const bboxH = ymax - ymin;
          const aspectRatio = bboxH > 0 ? bboxW / bboxH : 0;
          bestLateralFitScore = Math.min(Math.max((aspectRatio - 1.0) / 1.5, 0), 1);
        }
      }

      reportDetection({ confidence: bestConfidence, lateralFitScore: bestLateralFitScore, boundingBox: bestBox });
    },
    [model, resize, reportDetection, lastRunTS],
  );

  return frameProcessor;
}
