import React from 'react';
import { WalletProviderWrapper } from './WalletProvider';

interface AppKitProviderProps {
  children: React.ReactNode;
}

// Implementación híbrida: Mobile Wallet Adapter only
// Dynamic está desactivado hasta configurar la cuenta (importación removida para evitar errores de Node.js)
export const AppKitProvider: React.FC<AppKitProviderProps> = ({ children }) => {
  // Solo usar Mobile Wallet Adapter hasta configurar Dynamic
  return (
    <WalletProviderWrapper>
      {children}
    </WalletProviderWrapper>
  );
};