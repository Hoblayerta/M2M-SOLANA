import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
  TextInput,
  Modal,
  ActivityIndicator
} from 'react-native';
import { useCompleteSystem } from '../hooks/useCompleteSystem';

interface CompleteWalletButtonProps {
  balance?: 'show' | 'hide';
}

export const CompleteWalletButton: React.FC<CompleteWalletButtonProps> = ({
  balance = 'hide'
}) => {
  const [showRegistration, setShowRegistration] = useState(false);
  const [username, setUsername] = useState('');

  const {
    // Wallet state
    isConnected,
    address,
    isConnecting,
    balance: walletBalance,
    connectWallet,
    disconnectWallet,
    formatSol,

    // User state
    currentUser,
    isCheckingUser,
    isRegistering,
    registerUser,
    isAuthenticated,
    needsRegistration,

    // Creator state
    creatorProfile,
    isCreator,
    isCreatingProfile,

    // Status
    isLoading,
    isFullyConnected
  } = useCompleteSystem();

  const handlePress = async () => {
    console.log('🔘 CompleteWalletButton pressed');
    console.log('Estado:', {
      isConnected,
      isAuthenticated,
      needsRegistration,
      currentUser: currentUser?.username
    });

    if (!isConnected) {
      // Connect wallet
      try {
        console.log('🔄 Conectando wallet...');
        await connectWallet();
      } catch (error: any) {
        console.error('❌ Error conectando wallet:', error);
        Alert.alert('Error de Conexión', error.message || 'No se pudo conectar la wallet');
      }
    } else if (needsRegistration) {
      // Show registration form
      console.log('📝 Mostrando formulario de registro...');
      setShowRegistration(true);
    } else if (isAuthenticated) {
      // Show user options
      const creatorInfo = isCreator
        ? `\n🎨 Creador: ${creatorProfile?.username}\n💰 Precio: ${creatorProfile?.priceInSol} SOL\n📊 Ventas: ${creatorProfile?.totalSales}`
        : '\n👤 Usuario Regular';

      Alert.alert(
        'Perfil de Usuario',
        `👤 Usuario: ${currentUser?.username}\n🆔 UUID: ${currentUser?.id}\n📱 Wallet: ${address?.substring(0, 6)}...${address?.substring(-4)}\n💰 Balance: ${formatSol(walletBalance)}${creatorInfo}`,
        [
          { text: 'Cancelar', style: 'cancel' },
          ...(isCreator ? [] : [{
            text: 'Ser Creador',
            onPress: () => {
              // TODO: Show creator setup modal
              Alert.alert('Info', 'Función de creador en desarrollo');
            }
          }]),
          {
            text: 'Desconectar',
            style: 'destructive',
            onPress: disconnectWallet
          }
        ]
      );
    }
  };

  const handleRegister = async () => {
    if (!username.trim()) {
      Alert.alert('Error', 'Ingresa un nombre de usuario');
      return;
    }

    const success = await registerUser(username.trim());
    if (success) {
      setUsername('');
      setShowRegistration(false);
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <TouchableOpacity style={styles.loadingButton} disabled>
        <ActivityIndicator color="#FFFFFF" size="small" />
        <Text style={styles.loadingText}>
          {isCheckingUser ? 'Verificando...' : isConnecting ? 'Conectando...' : 'Cargando...'}
        </Text>
      </TouchableOpacity>
    );
  }

  // Connected and authenticated
  if (isFullyConnected) {
    const displayText = `${address!.substring(0, 4)}...${address!.substring(address!.length - 4)}`;
    const iconText = isCreator ? '🎨' : '👤';

    return (
      <TouchableOpacity style={styles.connectedButton} onPress={handlePress}>
        <View style={styles.connectedContent}>
          <View style={[styles.walletIcon, isCreator && styles.creatorIcon]}>
            <Text style={styles.walletIconText}>{iconText}</Text>
          </View>
          <View style={styles.walletInfo}>
            <Text style={styles.usernameText}>{currentUser?.username}</Text>
            <Text style={styles.addressText}>{displayText}</Text>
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

  // Connected but needs registration
  if (needsRegistration) {
    return (
      <>
        <TouchableOpacity style={styles.registrationButton} onPress={handlePress}>
          <Text style={styles.registrationButtonText}>Completar Registro</Text>
          <Text style={styles.registrationSubtext}>
            Wallet conectada • {formatSol(walletBalance)}
          </Text>
        </TouchableOpacity>

        {/* Registration Modal */}
        <Modal visible={showRegistration} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Completar Registro</Text>
              <Text style={styles.modalSubtitle}>
                Tu wallet está conectada. Ahora elige un nombre de usuario.
              </Text>

              <View style={styles.walletInfo}>
                <Text style={styles.walletLabel}>Wallet:</Text>
                <Text style={styles.walletAddress}>{address}</Text>
                <Text style={styles.walletLabel}>Balance:</Text>
                <Text style={styles.walletBalance}>{formatSol(walletBalance)}</Text>
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Nombre de Usuario</Text>
                <TextInput
                  style={styles.textInput}
                  value={username}
                  onChangeText={setUsername}
                  placeholder="Ej: mi_username"
                  placeholderTextColor="#666"
                  maxLength={20}
                  autoCapitalize="none"
                />
                <Text style={styles.inputHint}>Mínimo 3 caracteres, máximo 20</Text>
              </View>

              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setShowRegistration(false)}
                  disabled={isRegistering}
                >
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.registerButton, isRegistering && styles.disabledButton]}
                  onPress={handleRegister}
                  disabled={isRegistering}
                >
                  {isRegistering ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.registerButtonText}>Registrarse</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </>
    );
  }

  // Not connected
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
  // Base button styles
  connectButton: {
    backgroundColor: '#1DB954',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    minWidth: 200,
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
    textAlign: 'center',
  },
  connectingButton: {
    backgroundColor: '#999999',
  },

  // Loading button
  loadingButton: {
    backgroundColor: '#666666',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    minWidth: 200,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },

  // Registration button
  registrationButton: {
    backgroundColor: '#FF6B35',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    minWidth: 200,
    borderWidth: 2,
    borderColor: '#FF8C65',
  },
  registrationButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  registrationSubtext: {
    color: '#FFFFFF',
    fontSize: 12,
    opacity: 0.9,
    marginTop: 4,
  },

  // Connected button
  connectedButton: {
    backgroundColor: '#2A2A2A',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1DB954',
    minWidth: 200,
  },
  connectedContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  walletIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1DB954',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  creatorIcon: {
    backgroundColor: '#FF6B35',
  },
  walletIconText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  walletInfo: {
    flex: 1,
  },
  usernameText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  addressText: {
    color: '#CCCCCC',
    fontSize: 12,
    marginTop: 2,
  },
  balanceText: {
    color: '#1DB954',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 16,
    color: '#CCCCCC',
    textAlign: 'center',
    marginBottom: 24,
  },
  walletLabel: {
    fontSize: 14,
    color: '#CCCCCC',
    marginBottom: 4,
  },
  walletAddress: {
    fontSize: 12,
    color: '#FFFFFF',
    fontFamily: 'monospace',
    marginBottom: 8,
  },
  walletBalance: {
    fontSize: 14,
    color: '#1DB954',
    fontWeight: '600',
    marginBottom: 16,
  },
  inputContainer: {
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#2A2A2A',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#333333',
  },
  inputHint: {
    fontSize: 12,
    color: '#888888',
    marginTop: 4,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#333333',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  registerButton: {
    flex: 1,
    backgroundColor: '#1DB954',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
  },
  registerButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  disabledButton: {
    backgroundColor: '#666666',
  },
});