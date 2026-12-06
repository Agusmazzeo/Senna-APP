import { useCallback } from 'react';
import { useTensorflowModel } from 'react-native-fast-tflite';
import { useSharedValue } from 'react-native-reanimated';
import { useRecordingStore } from '@store/index';
import { useVehicleDetectionFrameProcessor } from '../frame-processors/vehicleDetectionFrameProcessor';
import type { DetectionResult } from '../frame-processors/vehicleDetectionFrameProcessor';

// Relative path works with Metro asset resolution after metro.config.js is configured
// eslint-disable-next-line @typescript-eslint/no-require-imports
const MODEL_ASSET = require('../../../../assets/models/coco_ssd_mobilenet_v1.tflite');

/** Shared value shape: [left, top, right, bottom, confidence] — 0 when not detected */
type BBoxShared = ReturnType<typeof useSharedValue<[number, number, number, number, number]>>;

export function useVehicleDetection() {
  const setDetectionConfidence = useRecordingStore((s) => s.setDetectionConfidence);
  const setLateralFitScore = useRecordingStore((s) => s.setLateralFitScore);

  // Load TFLite model (async, returns undefined while loading)
  const model = useTensorflowModel(MODEL_ASSET);

  // Shared value for bounding box — read by Skia overlay on UI thread
  const detectionBBox: BBoxShared = useSharedValue<[number, number, number, number, number]>(
    [0, 0, 0, 0, 0],
  );

  // Shared value for lateral fit score — read by Skia overlay on UI thread
  const lateralFitScore = useSharedValue(0);

  const handleDetection = useCallback(
    (result: DetectionResult) => {
      setDetectionConfidence(result.confidence);
      setLateralFitScore(result.lateralFitScore);
      lateralFitScore.value = result.lateralFitScore;
      if (result.boundingBox != null) {
        const { left, top, right, bottom } = result.boundingBox;
        detectionBBox.value = [left, top, right, bottom, result.confidence];
      } else {
        detectionBBox.value = [0, 0, 0, 0, 0];
      }
    },
    [setDetectionConfidence, setLateralFitScore, detectionBBox, lateralFitScore],
  );

  const frameProcessor = useVehicleDetectionFrameProcessor(model.model, handleDetection);

  return {
    frameProcessor,
    detectionBBox,
    lateralFitScore,
    isModelLoaded: model.state === 'loaded',
  };
}
