const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Allow Metro to bundle TFLite model files as binary assets
config.resolver.assetExts.push('tflite');

module.exports = config;
