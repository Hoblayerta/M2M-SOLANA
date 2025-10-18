import { PublicKey } from '@solana/web3.js';

// Smart Contract Program ID - Deployed on Devnet
export const PROGRAM_ID = new PublicKey('Dw8rci5tm5SFKdyqfor9Qka1vKLgfyiYF3jyWyoSkmRq');

// Platform wallet - Esta es la wallet que recibe el 5% de comisión de las ventas
export const PLATFORM_WALLET = new PublicKey('7NqHEJY6r3CTJY46nLQAHatqMFCxRKUxSZzzgzhrwNa2');

// RPC Configuration
export const RPC_CONFIG = {
  devnet: 'https://api.devnet.solana.com',
  mainnet: 'https://api.mainnet-beta.solana.com',
};

// Current network
export const CURRENT_NETWORK = 'devnet';

// Program Configuration
export const PROGRAM_CONFIG = {
  programId: PROGRAM_ID.toString(),
  platformWallet: PLATFORM_WALLET.toString(),
  platformFeeBps: 500, // 5% commission
  rpcUrl: RPC_CONFIG[CURRENT_NETWORK],
  commitment: 'confirmed' as const,
};

// Solana Explorer links
export const EXPLORER_LINKS = {
  devnet: 'https://explorer.solana.com',
  mainnet: 'https://explorer.solana.com',
};

// Helper function to get explorer URL
export const getExplorerUrl = (signature: string, cluster: string = CURRENT_NETWORK): string => {
  const baseUrl = EXPLORER_LINKS[cluster as keyof typeof EXPLORER_LINKS];
  const clusterParam = cluster === 'mainnet' ? '' : `?cluster=${cluster}`;
  return `${baseUrl}/tx/${signature}${clusterParam}`;
};

// Helper function to get account explorer URL
export const getAccountExplorerUrl = (address: string, cluster: string = CURRENT_NETWORK): string => {
  const baseUrl = EXPLORER_LINKS[cluster as keyof typeof EXPLORER_LINKS];
  const clusterParam = cluster === 'mainnet' ? '' : `?cluster=${cluster}`;
  return `${baseUrl}/address/${address}${clusterParam}`;
};

// Price recommendations for creators (in SOL)
export const SUGGESTED_PRICES = [
  0.001,  // ~$0.10
  0.005,  // ~$0.50
  0.01,   // ~$1.00
  0.05,   // ~$5.00
  0.1,    // ~$10.00
  0.25,   // ~$25.00
  0.5,    // ~$50.00
  1.0,    // ~$100.00
];

// Validation limits
export const VALIDATION_LIMITS = {
  minPrice: 0.001,      // Minimum 0.001 SOL
  maxPrice: 10.0,       // Maximum 10 SOL
  maxUsername: 32,      // Maximum 32 characters for username
  minUsername: 3,       // Minimum 3 characters for username
};

// Error messages
export const ERROR_MESSAGES = {
  WALLET_NOT_CONNECTED: 'Wallet no conectada',
  INSUFFICIENT_BALANCE: 'Saldo insuficiente',
  PRICE_TOO_LOW: 'El precio debe ser mayor a 0.001 SOL',
  PRICE_TOO_HIGH: 'El precio no puede ser mayor a 10 SOL',
  USERNAME_TOO_SHORT: 'El nombre de usuario debe tener al menos 3 caracteres',
  USERNAME_TOO_LONG: 'El nombre de usuario no puede tener más de 32 caracteres',
  CREATOR_INACTIVE: 'El perfil del creador está inactivo',
  ACCESS_ALREADY_PURCHASED: 'Ya tienes acceso a este creador',
  CREATOR_NOT_FOUND: 'Perfil de creador no encontrado',
  TRANSACTION_FAILED: 'Error en la transacción',
  NETWORK_ERROR: 'Error de conexión a la red',
};

// Success messages
export const SUCCESS_MESSAGES = {
  PROFILE_CREATED: 'Perfil de creador creado exitosamente',
  ACCESS_PURCHASED: 'Acceso comprado exitosamente',
  TRANSACTION_CONFIRMED: 'Transacción confirmada',
  PRICE_UPDATED: 'Precio actualizado correctamente',
};

// Default values
export const DEFAULT_VALUES = {
  platformFee: 0.05,      // 5%
  creatorReceives: 0.95,  // 95%
  defaultPrice: 0.01,     // 0.01 SOL default price
  connectionTimeout: 30000, // 30 seconds
  transactionTimeout: 60000, // 60 seconds
};

export default PROGRAM_CONFIG;