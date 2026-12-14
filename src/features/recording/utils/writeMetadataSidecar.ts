import * as FileSystem from 'expo-file-system/legacy';
import type { RecordingMetadata } from '@features/recording';

/**
 * Writes the metadata JSON sidecar file next to the video.
 * Returns the file:// URI of the written sidecar.
 */
export async function writeMetadataSidecar(metadata: RecordingMetadata): Promise<string> {
  const sidecarUri = metadata.sidecarPath;

  const json = JSON.stringify(metadata, null, 2);
  // writeAsStringAsync requires a file:// URI, not a bare path
  await FileSystem.writeAsStringAsync(sidecarUri, json, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  return sidecarUri;
}
