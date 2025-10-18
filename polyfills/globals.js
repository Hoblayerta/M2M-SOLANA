// Polyfills globales para Solana en React Native
import 'react-native-get-random-values';
import { Buffer } from 'buffer';

// Configurar Buffer globalmente
global.Buffer = Buffer;

// Polyfill para process
global.process = require('process');

// Configurar crypto para expo
if (typeof global.crypto === 'undefined') {
  global.crypto = {
    getRandomValues: (arr) => {
      // Usar React Native get random values
      require('react-native-get-random-values');
      return crypto.getRandomValues(arr);
    },
  };
}

// Polyfill para TextEncoder/TextDecoder
if (typeof global.TextEncoder === 'undefined') {
  global.TextEncoder = require('text-encoding').TextEncoder;
  global.TextDecoder = require('text-encoding').TextDecoder;
}

console.log('✅ Polyfills globales cargados para Solana');