import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform
} from 'react-native';
import { usePaidMessaging } from '../hooks/usePaidMessaging';
import { CreatorProfileSetup } from './CreatorProfileSetup';

interface EnhancedWalletButtonProps {
  balance?: 'show' | 'hide';
}

export const EnhancedWalletButton: React.FC<EnhancedWalletButtonProps> = ({
  balance = 'hide'
}) => {
  const [showProfileSetup, setShowProfileSetup] = useState(false);

  const {
    isConnected,
    address,
    isConnecting,
    balance: walletBalance,
    connectWallet,
    disconnectWallet,
    formatSol,
    creatorProfile,
    isCreator,
    canReceivePaidMessages,
    loadCreatorProfile
  } = usePaidMessaging();

  const handlePress = async () => {
    if (isConnected) {
      // Si está conectada, mostrar información y opciones
      const creatorInfo = creatorProfile
        ? `\nCreador: ${creatorProfile.username}\nPrecio: ${creatorProfile.priceInSol} SOL\nVentas: ${creatorProfile.totalSales}\nGanancias: ${creatorProfile.totalEarnedInSol.toFixed(4)} SOL`
        : '\nEstado: Usuario Regular';

      const options = [];

      // Opción de ver/crear perfil de creador
      if (isCreator) {
        options.push({
          text: 'Ver Perfil',
          onPress: () => {
            Alert.alert(
              'Perfil de Creador',
              `Username: ${creatorProfile?.username}\nPrecio: ${creatorProfile?.priceInSol} SOL\nVentas Totales: ${creatorProfile?.totalSales}\nGanancias Totales: ${creatorProfile?.totalEarnedInSol.toFixed(4)} SOL\nEstado: ${creatorProfile?.isActive ? 'Activo' : 'Inactivo'}`
            );
          }
        });
      } else {
        options.push({
          text: 'Ser Creador',
          onPress: () => setShowProfileSetup(true)
        });
      }

      // Opción de desconectar
      options.push({ text: 'Cancelar', style: 'cancel' as const });
      options.push({
        text: 'Desconectar',
        style: 'destructive' as const,
        onPress: disconnectWallet
      });

      Alert.alert(
        'Wallet Conectada',
        `Dirección: ${address}\nBalance: ${formatSol(walletBalance * 1000000000)}${creatorInfo}`,
        options
      );
    } else {
      // Si no está conectada, conectar wallet
      try {
        await connectWallet();
      } catch (error: any) {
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
    const iconText = isCreator ? '🎨' : '◈';
    const statusText = isCreator
      ? `Creador: ${creatorProfile?.username}`
      : 'Usuario Regular';

    return (
      <>
        <TouchableOpacity style={styles.connectedButton} onPress={handlePress}>
          <View style={styles.connectedContent}>
            <View style={[
              styles.walletIcon,
              isCreator && styles.creatorIcon
            ]}>
              <Text style={styles.walletIconText}>{iconText}</Text>
            </View>
            <View style={styles.walletInfo}>
              <Text style={styles.addressText}>{displayText}</Text>
              <Text style={styles.typeText}>{statusText}</Text>
              {balance === 'show' && (
                <Text style={styles.balanceText}>
                  {formatSol(walletBalance * 1000000000)}
                </Text>
              )}
              {isCreator && creatorProfile && (
                <Text style={styles.creatorStats}>
                  {creatorProfile.priceInSol} SOL • {creatorProfile.totalSales} ventas
                </Text>
              )}
            </View>
          </View>
        </TouchableOpacity>

        <CreatorProfileSetup
          visible={showProfileSetup}
          onClose={() => setShowProfileSetup(false)}
          onProfileCreated={loadCreatorProfile}
        />
      </>
    );
  }

  // Renderizar botón desconectado
  return (
    <TouchableOpacity
      style={[styles.connectButton, isConnecting && styles.connectingButton]}
      onPress={handlePress}
      disabled={isConnecting}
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
  creatorIcon: {
    backgroundColor: '#FF6B35', // Color especial para creadores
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
  creatorStats: {
    color: '#FF6B35',
    fontSize: 10,
    fontWeight: '500',
    marginTop: 2,
  },
});