import React from 'react';
import { DynamicContextProvider } from '@dynamic-labs/sdk-react-core';
import { DYNAMIC_CONFIG } from '../config/dynamicConfig';

interface DynamicProviderProps {
  children: React.ReactNode;
}

export const DynamicProvider: React.FC<DynamicProviderProps> = ({ children }) => {
  return (
    <DynamicContextProvider
      settings={{
        environmentId: DYNAMIC_CONFIG.environmentId,
        walletConnectors: DYNAMIC_CONFIG.walletConnectors,
        ...DYNAMIC_CONFIG.settings,
      }}
      theme="auto"
    >
      {children}
    </DynamicContextProvider>
  );
};