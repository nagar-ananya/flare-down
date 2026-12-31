const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// EXPO_PUBLIC_DEMO_BUILD is baked into the bundle, so demo and store builds
// need separate caches or one can end up with the other's setting.
config.cacheVersion = `demo-build-${process.env.EXPO_PUBLIC_DEMO_BUILD === '1' ? 'on' : 'off'}`;

module.exports = config;
