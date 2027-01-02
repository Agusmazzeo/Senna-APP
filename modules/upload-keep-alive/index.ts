import { requireOptionalNativeModule } from 'expo';

interface UploadKeepAliveNativeModule {
  start(title: string, text: string, progress: number): boolean;
  update(title: string, text: string, progress: number): void;
  stop(): void;
  wait(milliseconds: number): Promise<void>;
}

// Android only. Null on iOS, in tests and in builds that predate this module.
const nativeModule = requireOptionalNativeModule<UploadKeepAliveNativeModule>('UploadKeepAlive');

/** Starts the upload service. Call while the app is visible; returns false if it did not start. */
export function startKeepAlive(title: string, text: string, progress: number): boolean {
  return nativeModule?.start(title, text, progress) ?? false;
}

export function updateKeepAlive(title: string, text: string, progress: number): void {
  nativeModule?.update(title, text, progress);
}

export function stopKeepAlive(): void {
  nativeModule?.stop();
}

/** Like setTimeout, but on Android it also fires while the app is in background. */
export function backgroundWait(milliseconds: number): Promise<void> {
  return nativeModule?.wait(milliseconds)
    ?? new Promise((resolve) => { setTimeout(resolve, milliseconds); });
}
