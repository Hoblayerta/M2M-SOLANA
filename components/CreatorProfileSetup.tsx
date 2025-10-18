import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  ScrollView
} from 'react-native';
import { usePaidMessaging } from '../hooks/usePaidMessaging';

interface CreatorProfileSetupProps {
  visible: boolean;
  onClose: () => void;
  onProfileCreated?: () => void;
}

export const CreatorProfileSetup: React.FC<CreatorProfileSetupProps> = ({
  visible,
  onClose,
  onProfileCreated
}) => {
  const [username, setUsername] = useState('');
  const [priceInSol, setPriceInSol] = useState('');

  const {
    isCreatingProfile,
    createCreatorProfile,
    balance,
    formatSol
  } = usePaidMessaging();

  const handleCreateProfile = async () => {
    if (!username.trim()) {
      Alert.alert('Error', 'Ingresa un nombre de usuario');
      return;
    }

    const price = parseFloat(priceInSol);
    if (isNaN(price) || price <= 0) {
      Alert.alert('Error', 'Ingresa un precio válido mayor a 0');
      return;
    }

    if (price > balance) {
      Alert.alert(
        'Saldo Insuficiente',
        `Necesitas al menos ${price} SOL para crear el perfil, pero tienes ${balance.toFixed(4)} SOL`
      );
      return;
    }

    const success = await createCreatorProfile(username.trim(), price);

    if (success) {
      setUsername('');
      setPriceInSol('');
      onProfileCreated?.();
      onClose();
    }
  };

  const suggestedPrices = [0.001, 0.005, 0.01, 0.05, 0.1];

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.title}>🎨 Crear Perfil de Creador</Text>

            <Text style={styles.description}>
              Conviértete en un creador y recibe pagos por permitir que otros te contacten.
              Los usuarios deberán pagar tu precio establecido para enviarte mensajes.
            </Text>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Nombre de Usuario</Text>
              <TextInput
                style={styles.input}
                value={username}
                onChangeText={setUsername}
                placeholder="Ej: mi_username"
                placeholderTextColor="#666"
                maxLength={32}
                autoCapitalize="none"
              />
              <Text style={styles.inputInfo}>{username.length}/32 caracteres</Text>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Precio por Mensaje (SOL)</Text>
              <TextInput
                style={styles.input}
                value={priceInSol}
                onChangeText={setPriceInSol}
                placeholder="0.01"
                placeholderTextColor="#666"
                keyboardType="decimal-pad"
              />
              <Text style={styles.inputInfo}>
                Los usuarios pagarán este precio para contactarte
              </Text>
            </View>

            <View style={styles.suggestedPrices}>
              <Text style={styles.suggestedLabel}>Precios Sugeridos:</Text>
              <View style={styles.priceButtons}>
                {suggestedPrices.map((price) => (
                  <TouchableOpacity
                    key={price}
                    style={[
                      styles.priceButton,
                      priceInSol === price.toString() && styles.priceButtonSelected
                    ]}
                    onPress={() => setPriceInSol(price.toString())}
                  >
                    <Text style={[
                      styles.priceButtonText,
                      priceInSol === price.toString() && styles.priceButtonTextSelected
                    ]}>
                      {price} SOL
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.balanceInfo}>
              <Text style={styles.balanceLabel}>Tu Balance:</Text>
              <Text style={styles.balanceValue}>{formatSol(balance * 1000000000)}</Text>
            </View>

            <View style={styles.feesInfo}>
              <Text style={styles.feesTitle}>💰 Estructura de Comisiones</Text>
              <Text style={styles.feesText}>• Tú recibes: 95% del pago</Text>
              <Text style={styles.feesText}>• Plataforma: 5% del pago</Text>
              <Text style={styles.feesExample}>
                Ejemplo: Si cobras 0.01 SOL, recibirás 0.0095 SOL
              </Text>
            </View>

            <View style={styles.buttons}>
              <TouchableOpacity
                style={[styles.button, styles.cancelButton]}
                onPress={onClose}
                disabled={isCreatingProfile}
              >
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, styles.createButton]}
                onPress={handleCreateProfile}
                disabled={isCreatingProfile}
              >
                {isCreatingProfile ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.createButtonText}>Crear Perfil</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modal: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    maxHeight: '90%',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 16,
  },
  description: {
    fontSize: 14,
    color: '#CCCCCC',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#2A2A2A',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#333333',
  },
  inputInfo: {
    fontSize: 12,
    color: '#888888',
    marginTop: 4,
  },
  suggestedPrices: {
    marginBottom: 20,
  },
  suggestedLabel: {
    fontSize: 14,
    color: '#CCCCCC',
    marginBottom: 8,
  },
  priceButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  priceButton: {
    backgroundColor: '#2A2A2A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#333333',
  },
  priceButtonSelected: {
    backgroundColor: '#1DB954',
    borderColor: '#1DB954',
  },
  priceButtonText: {
    fontSize: 12,
    color: '#CCCCCC',
  },
  priceButtonTextSelected: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  balanceInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#2A2A2A',
    padding: 12,
    borderRadius: 8,
    marginBottom: 20,
  },
  balanceLabel: {
    fontSize: 14,
    color: '#CCCCCC',
  },
  balanceValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1DB954',
  },
  feesInfo: {
    backgroundColor: '#252525',
    padding: 16,
    borderRadius: 8,
    marginBottom: 24,
  },
  feesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  feesText: {
    fontSize: 14,
    color: '#CCCCCC',
    marginBottom: 4,
  },
  feesExample: {
    fontSize: 12,
    color: '#888888',
    marginTop: 8,
    fontStyle: 'italic',
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#333333',
  },
  cancelButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  createButton: {
    backgroundColor: '#1DB954',
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});