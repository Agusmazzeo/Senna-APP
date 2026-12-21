import { toFileUri } from '../fileUri';

describe('toFileUri', () => {
  it('adds file:// to a plain absolute path', () => {
    expect(toFileUri('/data/user/0/com.senna/cache/photo.jpg'))
      .toBe('file:///data/user/0/com.senna/cache/photo.jpg');
  });

  it('is idempotent — does not double-prefix', () => {
    expect(toFileUri('file:///data/user/0/com.senna/cache/photo.jpg'))
      .toBe('file:///data/user/0/com.senna/cache/photo.jpg');
  });

  it('handles iOS-style path without leading slash edge case', () => {
    expect(toFileUri('/var/mobile/Containers/Data/photo.jpg'))
      .toBe('file:///var/mobile/Containers/Data/photo.jpg');
  });
});
