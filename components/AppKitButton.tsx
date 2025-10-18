import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useWalletConnection } from '../hooks/useWalletConnection';

interface WalletButtonProps {
  balance?: 'show' | 'hide';
}

export const WalletButton: React.FC<WalletButtonProps> = ({ balance = 'hide' }) => {
  const {
    isConnected,
    address,
    isConnecting,
    balance: walletBalance,
    connectWallet,
    disconnectWallet,
    formatSol
  } = useWalletConnection();

  const handlePress = async () => {
    if (isConnected) {
      // Si está conectada, mostrar opciones para desconectar
      Alert.alert(
        'Wallet Conectada',
        `Dirección: ${address}\nBalance: ${formatSol(walletBalance)}`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Desconectar',
            style: 'destructive',
            onPress: disconnectWallet
          }
        ]
      );
    } else {
      // Si no está conectada, intentar conectar
      try {
        await connectWallet();
      } catch (error: any) {
        const errorMessage = error.message || 'No se pudo conectar la wallet';
        Alert.alert(
          'Error de Conexión',
          errorMessage,
          [
            { text: 'OK', style: 'default' },
            ...(errorMessage.includes('No hay wallets compatibles') ? [
              {
                text: 'Instrucciones',
                onPress: () => Alert.alert(
                  'Instrucciones de Desarrollo',
                  '🚀 Para testing en emulador:\n\n' +
                  '1. Abre Google Play Store en el emulador\n' +
                  '2. Instala "Phantom - Solana Wallet"\n' +
                  '3. Crea una nueva wallet en Phantom\n' +
                  '4. Vuelve a la app y conecta\n\n' +
                  '📱 O en dispositivo real instala cualquier wallet Solana compatible.'
                )
              }
            ] : [])
          ]
        );
      }
    }
  };

  if (isConnected && address) {
    return (
      <TouchableOpacity style={styles.connectedButton} onPress={handlePress}>
        <View style={styles.connectedContent}>
          <View style={styles.walletIcon}>
            <Text style={styles.walletIconText}>◈</Text>
          </View>
          <View style={styles.walletInfo}>
            <Text style={styles.addressText}>
              {address.substring(0, 4)}...{address.substring(address.length - 4)}
            </Text>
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

  return (
    <TouchableOpacity
      style={[styles.connectButton, isConnecting && styles.connectingButton]}
      onPress={handlePress}
      disabled={isConnecting}
    >
      <Text style={styles.connectButtonText}>
        {isConnecting ? 'Conectando...' : 'Conectar Wallet'}
      </Text>
    </TouchableOpacity>
  );
};

// Alias para compatibilidad
export const SafeAppKitButton = WalletButton;

const styles = StyleSheet.create({
  connectButton: {
    backgroundColor: '#1DB954',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    minWidth: 150,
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
  connectingButton: {
    backgroundColor: '#999999',
  },
  connectedButton: {
    backgroundColor: '#2A2A2A',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1DB954',
    minWidth: 150,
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
  balanceText: {
    color: '#1DB954',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  buttonContainer: {
    alignItems: 'center',
  },
  fallbackContainer: {
    padding: 16,
    backgroundColor: '#2A2A2A',
    borderRadius: 12,
    alignItems: 'center',
  },
  fallbackText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
});