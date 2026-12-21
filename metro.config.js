const { getDefaultConfig } = require('expo/metro-config');
const crypto = require('crypto');

const config = getDefaultConfig(__dirname);

// Allow Metro to bundle TFLite model files as binary assets
config.resolver.assetExts.push('tflite');

// Metro's transform cache key hashes file contents only — never env values.
// Without this, changing EXPO_PUBLIC_APP_ENV between runs (e.g. local → development)
// serves a stale bundle with the old env baked in.
// Folding all EXPO_PUBLIC_* values into cacheVersion forces a full cache bust
// whenever any public env var changes.
const publicEnvHash = crypto
  .createHash('md5')
  .update(
    Object.entries(process.env)
      .filter(([k]) => k.startsWith('EXPO_PUBLIC_'))
      .sort()
      .map(([k, v]) => `${k}=${v}`)
      .join('\n'),
  )
  .digest('hex');

config.cacheVersion = publicEnvHash;

module.exports = config;
