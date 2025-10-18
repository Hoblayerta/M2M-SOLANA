import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform
} from 'react-native';
import { useSimpleWallet } from '../hooks/useSimpleWallet';

interface SimpleWalletButtonProps {
  balance?: 'show' | 'hide';
  onWalletConnected?: () => void;
}

export const SimpleWalletButton: React.FC<SimpleWalletButtonProps> = ({
  balance = 'hide',
  onWalletConnected
}) => {
  const {
    isConnected,
    address,
    isConnecting,
    balance: walletBalance,
    connectWallet,
    disconnectWallet,
    formatSol
  } = useSimpleWallet();

  const handlePress = async () => {
    console.log('🔘 Botón presionado!');
    console.log('Estado:', { isConnected, address, isConnecting });

    if (isConnected) {
      // Si está conectada, mostrar información y opciones
      Alert.alert(
        'Wallet Conectada',
        `Dirección: ${address}\nBalance: ${formatSol(walletBalance)}`,
        [
          { text: 'Continuar', onPress: () => onWalletConnected?.() },
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Desconectar',
            style: 'destructive',
            onPress: disconnectWallet
          }
        ]
      );
    } else {
      // Si no está conectada, conectar wallet
      try {
        console.log('🔄 Intentando conectar wallet...');
        await connectWallet();
        console.log('✅ Wallet conectada exitosamente!');
        onWalletConnected?.();
      } catch (error: any) {
        console.error('❌ Error conectando wallet:', error);
        const errorMessage = error.message || 'No se pudo conectar la wallet';
        Alert.alert(
          'Error de Conexión',
          errorMessage,
          [{ text: 'OK', style: 'default' }]
        );
      }
    }
  };

  // Renderizar botón conectado
  if (isConnected && address) {
    const displayText = `${address.substring(0, 4)}...${address.substring(address.length - 4)}`;

    return (
      <TouchableOpacity
        style={styles.connectedButton}
        onPress={handlePress}
        activeOpacity={0.8}
      >
        <View style={styles.connectedContent}>
          <View style={styles.walletIcon}>
            <Text style={styles.walletIconText}>◈</Text>
          </View>
          <View style={styles.walletInfo}>
            <Text style={styles.addressText}>{displayText}</Text>
            <Text style={styles.typeText}>Usuario Regular</Text>
            {balance === 'show' && (
              <Text style={styles.balanceText}>
                {formatSol(walletBalance)}
              </Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  // Renderizar botón desconectado
  return (
    <TouchableOpacity
      style={[styles.connectButton, isConnecting && styles.connectingButton]}
      onPress={handlePress}
      disabled={isConnecting}
      activeOpacity={0.8}
    >
      <Text style={styles.connectButtonText}>
        {isConnecting ? 'Conectando...' : 'Conectar Wallet Solana'}
      </Text>
      <Text style={styles.connectSubtext}>
        {Platform.OS === 'web'
          ? 'Phantom, Solflare u otra extensión de Solana'
          : 'Phantom, Backpack u otra wallet Solana'
        }
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  connectButton: {
    backgroundColor: '#1DB954',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    minWidth: 180,
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  connectButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  connectSubtext: {
    color: '#FFFFFF',
    fontSize: 12,
    opacity: 0.8,
    marginTop: 4,
  },
  connectingButton: {
    backgroundColor: '#999999',
  },
  connectedButton: {
    backgroundColor: '#2A2A2A',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1DB954',
    minWidth: 180,
  },
  connectedContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  walletIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1DB954',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  walletIconText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  walletInfo: {
    flex: 1,
  },
  addressText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  typeText: {
    color: '#888',
    fontSize: 10,
    marginTop: 1,
  },
  balanceText: {
    color: '#1DB954',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
});