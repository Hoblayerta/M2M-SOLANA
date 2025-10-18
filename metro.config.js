const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Configuración para resolver problemas con @reown/appkit y Solana
config.resolver.resolverMainFields = ['react-native', 'browser', 'main'];
config.resolver.platforms = ['native', 'android', 'ios', 'web'];

// Resolver alias para evitar importaciones problemáticas
config.resolver.alias = {
  // Evitar importaciones de DOM/window en React Native
  '@reown/appkit-scaffold-ui/basic': require.resolve('./polyfills/empty-module.js'),
  '@reown/appkit-scaffold-ui/w3m-modal': require.resolve('./polyfills/empty-module.js'),
  '@expo/metro-config/build/async-require.js': require.resolve('./polyfills/empty-module.js'),

  // Polyfills para Solana
  'crypto': require.resolve('expo-crypto'),
  'stream': require.resolve('stream-browserify'),
  'assert': require.resolve('assert'),
  'http': require.resolve('stream-http'),
  'https': require.resolve('https-browserify'),
  'os': require.resolve('os-browserify/browser'),
  'url': require.resolve('url'),
  'zlib': require.resolve('browserify-zlib'),
  'path': require.resolve('path-browserify'),
  'fs': require.resolve('./polyfills/empty-module.js'),
};

// Ignorar extensiones web problemáticas
config.resolver.sourceExts = [...config.resolver.sourceExts, 'jsx', 'js', 'ts', 'tsx'];

// Configurar transformador para ignorar ciertos imports
config.transformer.getTransformOptions = async () => ({
  transform: {
    experimentalImportSupport: false,
    inlineRequires: true,
  },
});

// Agregar global para Buffer
config.transformer.minifierConfig = {
  // Configuraciones adicionales si es necesario
};

module.exports = config;