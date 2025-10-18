import React, { createContext, useContext, useMemo } from 'react';
import { Connection } from '@solana/web3.js';
import { DEFAULT_NETWORK } from '../config/walletConfig';

interface WalletContextType {
  connection: Connection;
}

const WalletContext = createContext<WalletContextType | null>(null);

interface WalletProviderWrapperProps {
  children: React.ReactNode;
}

export const WalletProviderWrapper: React.FC<WalletProviderWrapperProps> = ({ children }) => {
  // Solo crear la conexión a Solana
  const connection = useMemo(() => {
    return new Connection(DEFAULT_NETWORK.rpcUrl, 'confirmed');
  }, []);

  const value = useMemo(() => ({
    connection,
  }), [connection]);

  return (
    <WalletContext.Provider value={value}>
      {children}
    </WalletContext.Provider>
  );
};

export const useConnection = () => {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useConnection must be used within WalletProviderWrapper');
  }
  return { connection: context.connection };
};