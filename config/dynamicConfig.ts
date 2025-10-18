import { SolanaWalletConnectors } from '@dynamic-labs/solana';

// Configuración de Dynamic Labs para Account Abstraction
export const DYNAMIC_CONFIG = {
  // Environment ID de Dynamic (necesitas crear cuenta en Dynamic.xyz)
  environmentId: 'REPLACE_WITH_YOUR_DYNAMIC_ENV_ID',

  // Configuración de wallets y providers
  walletConnectors: [SolanaWalletConnectors],

  // Account Abstraction settings
  settings: {
    // Social & Email login
    socialProviders: ['google', 'github', 'discord'],
    emailWallets: true,

    // Solana specific
    initialAuthenticationMode: 'connect-only',

    // UI customization
    theme: 'dark',
    brandColor: '#1DB954',

    // Network configuration
    networks: [
      {
        blockExplorerUrls: ['https://explorer.solana.com/'],
        chainId: 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1', // Devnet
        chainName: 'Solana Devnet',
        iconUrls: ['https://cryptologos.cc/logos/solana-sol-logo.png'],
        name: 'Solana Devnet',
        nativeCurrency: {
          decimals: 9,
          name: 'Solana',
          symbol: 'SOL',
        },
        networkId: 1,
        rpcUrls: ['https://api.devnet.solana.com'],
      },
    ],

    // Privacy & UX
    privacyPolicyUrl: 'https://your-app.com/privacy',
    termsOfServiceUrl: 'https://your-app.com/terms',

    // Account Abstraction features
    enableAccountAbstraction: true,
    enableSmartWallets: true,
  },

  // Events configuration
  events: {
    onAuthSuccess: (args: any) => {
      console.log('✅ Dynamic Auth Success:', args);
    },
    onAuthFailure: (args: any) => {
      console.log('❌ Dynamic Auth Failure:', args);
    },
    onLogout: (args: any) => {
      console.log('🔌 Dynamic Logout:', args);
    },
  },
};

// Export para uso fácil
export const ENVIRONMENT_ID = DYNAMIC_CONFIG.environmentId;