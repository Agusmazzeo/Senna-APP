export function toFileUri(path: string): string {
  if (path.startsWith('file://')) return path;
  return 'file://' + path;
}
