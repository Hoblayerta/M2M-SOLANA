import { useState, useEffect, useCallback } from 'react';
import {
  transact,
  Web3MobileWallet
} from '@solana-mobile/mobile-wallet-adapter-protocol-web3js';
import {
  Connection,
  PublicKey,
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction
} from '@solana/web3.js';
import { DEFAULT_NETWORK, MWA_CONFIG, FEE_CONFIG } from '../config/walletConfig';
import { useConnection } from '../components/WalletProvider';

// Función para generar una wallet de desarrollo simulada
const generateDevWallet = () => {
  // Generar una dirección Solana válida para testing
  const devAddress = 'So11111111111111111111111111111111111111112'; // Token Program ID como ejemplo
  return {
    address: devAddress,
    label: 'Dev Wallet (Simulada)',
  };
};

// Interfaz para el estado de la conexión de wallet (Mobile Wallet Adapter)
export interface WalletState {
  isConnected: boolean;
  address: string | null;
  isConnecting: boolean;
  balance: number;
  networkInfo: {
    name: string;
    currency: string;
    explorer: string;
  };
  canSendMessage: boolean;
}

/**
 * Hook personalizado para manejar la conexión de wallet usando Mobile Wallet Adapter
 * @returns {WalletState & funciones de gestión}
 */
export const useWalletConnection = () => {
  const { connection } = useConnection();

  const [publicKey, setPublicKey] = useState<PublicKey | null>(null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [balance, setBalance] = useState<number>(0);
  const [isConnecting, setIsConnecting] = useState(false);

  // Obtener balance cuando se conecta la wallet
  useEffect(() => {
    const getBalance = async () => {
      if (publicKey && connection) {
        try {
          const balance = await connection.getBalance(publicKey);
          setBalance(balance / LAMPORTS_PER_SOL);
        } catch (error) {
          console.error('Error obteniendo balance:', error);
        }
      }
    };

    getBalance();
  }, [publicKey, connection]);

  // Monitorear estado de la wallet
  useEffect(() => {
    console.log('🔄 Estado de wallet MWA:');
    console.log('Address:', publicKey?.toBase58());
    console.log('Connected:', connected);
    console.log('Balance:', balance, 'SOL');
  }, [publicKey, connected, balance]);

  /**
   * Función para conectar la wallet usando Mobile Wallet Adapter
   */
  const connectWallet = useCallback(async () => {
    try {
      setIsConnecting(true);
      setConnecting(true);
      console.log('🔗 Conectando con Mobile Wallet Adapter...');

      // Usar transact para conectar la wallet
      const result = await transact(async (wallet: Web3MobileWallet) => {
        const authorization = await wallet.authorize({
          cluster: MWA_CONFIG.cluster,
          identity: MWA_CONFIG.appIdentity,
        });

        console.log('✅ Wallet autorizada:', authorization);

        // Establecer el estado de conexión
        if (authorization.accounts && authorization.accounts.length > 0) {
          const firstAccount = authorization.accounts[0];
          const pubkey = new PublicKey(firstAccount.address);
          setPublicKey(pubkey);
          setConnected(true);
          console.log('🔑 Address:', firstAccount.address);
        }

        return authorization;
      });

    } catch (error: any) {
      console.error('❌ Error al conectar wallet:', error);
      setConnected(false);
      setPublicKey(null);

      // Manejar errores específicos de Mobile Wallet Adapter
      if (error.name === 'SolanaMobileWalletAdapterError') {
        if (error.message?.includes('Found no installed wallet')) {
          throw new Error('No hay wallets compatibles instaladas.\n\nPara testing en emulador:\n• Instala Phantom desde Play Store\n• O usa fakewallet para desarrollo\n\nEn dispositivo real:\n• Instala Phantom, Backpack, u otra wallet Solana');
        }
        if (error.message?.includes('User declined authorization')) {
          throw new Error('Autorización rechazada por el usuario');
        }
      }

      // En modo desarrollo, ofrecer una wallet simulada si no hay wallets reales
      if (__DEV__ && error.message?.includes('Found no installed wallet')) {
        console.log('🔧 Modo desarrollo: Usando wallet simulada...');
        const devWallet = generateDevWallet();
        const pubkey = new PublicKey(devWallet.address);
        setPublicKey(pubkey);
        setConnected(true);
        console.log('🔑 Dev Address:', devWallet.address);
        return; // Exit successful simulation
      }

      throw new Error('Error al conectar wallet: ' + (error.message || 'Unknown error'));
    } finally {
      setIsConnecting(false);
      setConnecting(false);
    }
  }, []);

  /**
   * Función para desconectar la wallet
   */
  const disconnectWallet = useCallback(async () => {
    try {
      console.log('🔌 Desconectando wallet...');
      setConnected(false);
      setPublicKey(null);
      setBalance(0);
      console.log('✅ Wallet desconectada');
    } catch (error) {
      console.error('❌ Error al desconectar wallet:', error);
      throw new Error('Error al desconectar wallet');
    }
  }, []);

  /**
   * Función para enviar mensaje pagado usando Mobile Wallet Adapter
   */
  const sendPaidMessage = useCallback(async (
    recipientAddress: string,
    messageHash: string
  ) => {
    if (!connected || !publicKey) {
      throw new Error('Wallet no conectada');
    }

    try {
      console.log('💸 Enviando mensaje pagado con MWA...');
      console.log('From:', publicKey.toBase58());
      console.log('To:', recipientAddress);
      console.log('Hash:', messageHash);

      const signature = await transact(async (wallet: Web3MobileWallet) => {
        // Crear transacción de pago
        const transaction = new Transaction().add(
          SystemProgram.transfer({
            fromPubkey: publicKey,
            toPubkey: new PublicKey(recipientAddress),
            lamports: FEE_CONFIG.messageFee * LAMPORTS_PER_SOL,
          })
        );

        // Firmar y enviar transacción
        const signedTransaction = await wallet.signAndSendTransactions({
          transactions: [transaction],
        });

        return signedTransaction;
      });

      console.log('✅ Mensaje pagado enviado:', signature);

      // Actualizar balance después del pago
      const newBalance = await connection.getBalance(publicKey);
      setBalance(newBalance / LAMPORTS_PER_SOL);

      return {
        signature: signature[0],
        messageAccount: 'mwa-message-account',
      };
    } catch (error) {
      console.error('❌ Error al enviar mensaje:', error);
      throw new Error('Error al enviar mensaje pagado');
    }
  }, [connected, publicKey, connection]);

  /**
   * Función para verificar acceso de mensajería
   */
  const checkMessagingAccess = useCallback(async (
    senderAddress: string,
    recipientAddress: string
  ) => {
    try {
      console.log('🔍 Verificando acceso MWA:', senderAddress, '->', recipientAddress);
      // TODO: Implementar con el contrato real después del deployment
      return true; // Por ahora siempre true
    } catch (error) {
      console.error('Error verificando acceso:', error);
      return false;
    }
  }, []);

  /**
   * Función para refrescar balance
   */
  const refreshBalance = useCallback(async () => {
    if (publicKey && connection) {
      try {
        const balance = await connection.getBalance(publicKey);
        setBalance(balance / LAMPORTS_PER_SOL);
      } catch (error) {
        console.error('Error refreshing balance:', error);
      }
    }
  }, [publicKey, connection]);

  // Retorna el estado y las funciones del hook
  return {
    // Estado de la conexión (usando Mobile Wallet Adapter)
    isConnected: connected,
    address: publicKey?.toBase58() || null,
    isConnecting: connecting || isConnecting,
    balance,
    networkInfo: {
      name: DEFAULT_NETWORK.name,
      currency: 'SOL',
      explorer: DEFAULT_NETWORK.explorerUrl,
    },
    canSendMessage: connected && balance > FEE_CONFIG.messageFee,

    // Funciones para manejar la conexión
    connectWallet,
    disconnectWallet,
    sendPaidMessage,
    checkMessagingAccess,

    // Funciones adicionales
    getMessageHistory: async () => [], // TODO: Implementar
    refreshBalance,
    formatSol: (amount: number) => `${amount.toFixed(4)} SOL`,
    getMessageFeeInSol: () => FEE_CONFIG.messageFee,

    // Información de configuración
    config: MWA_CONFIG,
  };
};