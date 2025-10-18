import { clusterApiUrl } from '@solana/web3.js';

// Configuración de redes Solana
export const SOLANA_NETWORKS = {
  mainnet: {
    name: 'Solana Mainnet',
    rpcUrl: clusterApiUrl('mainnet-beta'),
    explorerUrl: 'https://explorer.solana.com',
  },
  devnet: {
    name: 'Solana Devnet',
    rpcUrl: clusterApiUrl('devnet'),
    explorerUrl: 'https://explorer.solana.com?cluster=devnet',
  },
  testnet: {
    name: 'Solana Testnet',
    rpcUrl: clusterApiUrl('testnet'),
    explorerUrl: 'https://explorer.solana.com?cluster=testnet',
  },
};

// Red por defecto
export const DEFAULT_NETWORK = SOLANA_NETWORKS.devnet;

// Configuración del Mobile Wallet Adapter
export const MWA_CONFIG = {
  appName: 'M2M Chat',
  appIdentity: {
    name: 'M2M Chat',
    uri: 'https://m2mchat.app',
    icon: 'favicon.ico',
  },
  cluster: 'devnet' as const,
  authorizationResultCache: true,
};

// Programa de mensajería
export const MESSAGING_PROGRAM_ID = 'GWDyoFcZJAkzPP6dggKKRb54Boe3qQAM8d5BvwLkHR8J';

// Configuración de fees
export const FEE_CONFIG = {
  messageFee: 0.001, // SOL
  platformFeePercentage: 5, // 5%
  platformWallet: 'YOUR_PLATFORM_WALLET_ADDRESS', // Reemplazar con tu wallet
};