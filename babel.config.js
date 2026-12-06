module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // worklets-core MUST come before reanimated (used by VisionCamera frame processors)
      'react-native-worklets-core/plugin',
      // Reanimated MUST be last (v4: delegates to react-native-worklets/plugin internally)
      'react-native-reanimated/plugin',
    ],
  };
};
