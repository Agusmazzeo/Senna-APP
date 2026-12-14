import { MMKV } from 'react-native-mmkv';

export const storage = new MMKV({
  id: 'senna-app-storage',
  // encryptionKey: add here if PII ever stored
});
