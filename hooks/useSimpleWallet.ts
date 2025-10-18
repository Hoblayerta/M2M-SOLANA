import { useState, useEffect, useCallback } from 'react';
import { Connection, PublicKey, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { Platform } from 'react-native';

const DEFAULT_RPC = 'https://api.devnet.solana.com';

export interface SimpleWalletState {
  isConnected: boolean;
  address: string | null;
  isConnecting: boolean;
  balance: number;
}

export const useSimpleWallet = () => {
  const [walletState, setWalletState] = useState<SimpleWalletState>({
    isConnected: false,
    address: null,
    isConnecting: false,
    balance: 0,
  });

  const connection = new Connection(DEFAULT_RPC, 'confirmed');

  // Obtener balance cuando cambia la dirección
  useEffect(() => {
    const getBalance = async () => {
      if (walletState.address) {
        try {
          const pubkey = new PublicKey(walletState.address);
          const balance = await connection.getBalance(pubkey);
          setWalletState(prev => ({
            ...prev,
            balance: balance / LAMPORTS_PER_SOL
          }));
        } catch (error) {
          console.error('Error getting balance:', error);
        }
      }
    };

    getBalance();
  }, [walletState.address]);

  const connectWallet = useCallback(async () => {
    console.log('🔄 useSimpleWallet: Iniciando conexión...');
    setWalletState(prev => ({ ...prev, isConnecting: true }));

    try {
      if (Platform.OS === 'web') {
        console.log('🌐 Plataforma web detectada');
        // Web wallet connection (Phantom, etc.)
        if (typeof window !== 'undefined' && (window as any).phantom?.solana) {
          console.log('🌐 Conectando con Phantom web...');
          const phantom = (window as any).phantom.solana;
          const response = await phantom.connect();

          if (response.publicKey) {
            const address = response.publicKey.toString();
            setWalletState({
              isConnected: true,
              address,
              isConnecting: false,
              balance: 0,
            });
            console.log('✅ Phantom conectado:', address);
            return;
          }
        }

        // Generic Solana wallet
        if (typeof window !== 'undefined' && (window as any).solana) {
          console.log('🌐 Conectando con Solana wallet...');
          const solanaWallet = (window as any).solana;
          const response = await solanaWallet.connect();

          if (response.publicKey) {
            const address = response.publicKey.toString();
            setWalletState({
              isConnected: true,
              address,
              isConnecting: false,
              balance: 0,
            });
            console.log('✅ Solana wallet conectado:', address);
            return;
          }
        }

        throw new Error('No se encontró ninguna wallet de Solana instalada');
      } else {
        // Mobile wallet adapter here
        throw new Error('Mobile wallet adapter no implementado aún');
      }
    } catch (error: any) {
      console.error('❌ Error conectando wallet:', error);
      setWalletState({
        isConnected: false,
        address: null,
        isConnecting: false,
        balance: 0,
      });
      throw error;
    }
  }, []);

  const disconnectWallet = useCallback(async () => {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && (window as any).phantom?.solana) {
          await (window as any).phantom.solana.disconnect();
        }
        if (typeof window !== 'undefined' && (window as any).solana) {
          try {
            await (window as any).solana.disconnect();
          } catch (e) {
            // Some wallets don't support disconnect
          }
        }
      }

      setWalletState({
        isConnected: false,
        address: null,
        isConnecting: false,
        balance: 0,
      });

      console.log('✅ Wallet desconectada');
    } catch (error) {
      console.error('❌ Error desconectando:', error);
    }
  }, []);

  const formatSol = useCallback((amount: number) => {
    const solAmount = amount / LAMPORTS_PER_SOL;
    return `${solAmount.toFixed(4)} SOL`;
  }, []);

  return {
    ...walletState,
    connectWallet,
    disconnectWallet,
    formatSol,
    connection,
  };
};