const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Expo's default config resolves `react-native` → `react-native-web` on web.
config.resolver.platforms = ['ios', 'android', 'web'];

module.exports = config;
