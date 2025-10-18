import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  Image
} from 'react-native';
import { usePaidMessaging, CreatorProfile } from '../hooks/usePaidMessaging';

interface MessagePurchaseModalProps {
  visible: boolean;
  creatorAddress: string;
  onClose: () => void;
  onPurchaseSuccess: () => void;
}

export const MessagePurchaseModal: React.FC<MessagePurchaseModalProps> = ({
  visible,
  creatorAddress,
  onClose,
  onPurchaseSuccess
}) => {
  const [creatorInfo, setCreatorInfo] = useState<CreatorProfile | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(false);

  const {
    balance,
    formatSol,
    isPurchasing,
    purchaseAccess,
    getCreatorInfo,
    checkAccess
  } = usePaidMessaging();

  // Cargar información del creador cuando se abre el modal
  useEffect(() => {
    if (visible && creatorAddress) {
      loadCreatorInfo();
    }
  }, [visible, creatorAddress]);

  const loadCreatorInfo = async () => {
    setLoadingInfo(true);
    try {
      const info = await getCreatorInfo(creatorAddress);
      setCreatorInfo(info);

      // Verificar si ya tiene acceso
      const hasAccess = await checkAccess(creatorAddress);
      if (hasAccess) {
        Alert.alert('Info', 'Ya tienes acceso a este creador');
        onPurchaseSuccess();
        onClose();
        return;
      }
    } catch (error) {
      console.error('Error loading creator info:', error);
      Alert.alert('Error', 'No se pudo cargar la información del creador');
      onClose();
    } finally {
      setLoadingInfo(false);
    }
  };

  const handlePurchase = async () => {
    if (!creatorInfo) return;

    const success = await purchaseAccess(creatorAddress);
    if (success) {
      onPurchaseSuccess();
      onClose();
    }
  };

  const handleCancel = () => {
    onClose();
  };

  if (loadingInfo) {
    return (
      <Modal visible={visible} animationType="fade" transparent>
        <View style={styles.overlay}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#1DB954" />
            <Text style={styles.loadingText}>Cargando información...</Text>
          </View>
        </View>
      </Modal>
    );
  }

  if (!creatorInfo) {
    return null;
  }

  const canAfford = balance >= creatorInfo.priceInSol;
  const platformFee = creatorInfo.price * 0.05; // 5%
  const creatorReceives = creatorInfo.price - platformFee;

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.title}>💬 Acceso a Mensajes</Text>

          <View style={styles.creatorCard}>
            <View style={styles.creatorHeader}>
              <View style={styles.creatorAvatar}>
                <Text style={styles.avatarText}>🎨</Text>
              </View>
              <View style={styles.creatorInfo}>
                <Text style={styles.creatorName}>{creatorInfo.username}</Text>
                <Text style={styles.creatorStats}>
                  {creatorInfo.totalSales} ventas • {creatorInfo.totalEarnedInSol.toFixed(4)} SOL ganados
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.priceSection}>
            <Text style={styles.priceLabel}>Precio de Acceso:</Text>
            <Text style={styles.priceValue}>{creatorInfo.priceInSol} SOL</Text>
            <Text style={styles.priceUsd}>≈ ${(creatorInfo.priceInSol * 100).toFixed(2)} USD</Text>
          </View>

          <View style={styles.breakdown}>
            <Text style={styles.breakdownTitle}>Desglose del Pago:</Text>
            <View style={styles.breakdownRow}>
              <Text style={styles.breakdownLabel}>• Creador recibe (95%):</Text>
              <Text style={styles.breakdownValue}>
                {(creatorReceives / 1000000000).toFixed(6)} SOL
              </Text>
            </View>
            <View style={styles.breakdownRow}>
              <Text style={styles.breakdownLabel}>• Plataforma (5%):</Text>
              <Text style={styles.breakdownValue}>
                {(platformFee / 1000000000).toFixed(6)} SOL
              </Text>
            </View>
          </View>

          <View style={styles.balanceSection}>
            <View style={styles.balanceRow}>
              <Text style={styles.balanceLabel}>Tu balance:</Text>
              <Text style={[
                styles.balanceValue,
                !canAfford && styles.insufficientBalance
              ]}>
                {formatSol(balance * 1000000000)}
              </Text>
            </View>
            {!canAfford && (
              <Text style={styles.insufficientText}>
                ⚠️ Saldo insuficiente para realizar la compra
              </Text>
            )}
          </View>

          <View style={styles.benefitsSection}>
            <Text style={styles.benefitsTitle}>✨ Qué obtienes:</Text>
            <Text style={styles.benefitItem}>• Acceso permanente para enviar mensajes</Text>
            <Text style={styles.benefitItem}>• Comunicación directa con el creador</Text>
            <Text style={styles.benefitItem}>• Sin límite de mensajes</Text>
          </View>

          <View style={styles.buttons}>
            <TouchableOpacity
              style={[styles.button, styles.cancelButton]}
              onPress={handleCancel}
              disabled={isPurchasing}
            >
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.button,
                styles.purchaseButton,
                !canAfford && styles.disabledButton
              ]}
              onPress={handlePurchase}
              disabled={isPurchasing || !canAfford}
            >
              {isPurchasing ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.purchaseButtonText}>
                  Comprar por {creatorInfo.priceInSol} SOL
                </Text>
              )}
            </TouchableOpacity>
          </View>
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
  loadingContainer: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
  },
  loadingText: {
    color: '#FFFFFF',
    marginTop: 16,
    fontSize: 16,
  },
  modal: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 24,
  },
  creatorCard: {
    backgroundColor: '#252525',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  creatorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  creatorAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FF6B35',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 20,
  },
  creatorInfo: {
    flex: 1,
  },
  creatorName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  creatorStats: {
    fontSize: 12,
    color: '#CCCCCC',
    marginTop: 2,
  },
  priceSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  priceLabel: {
    fontSize: 14,
    color: '#CCCCCC',
    marginBottom: 4,
  },
  priceValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1DB954',
  },
  priceUsd: {
    fontSize: 14,
    color: '#888888',
    marginTop: 4,
  },
  breakdown: {
    backgroundColor: '#252525',
    borderRadius: 8,
    padding: 16,
    marginBottom: 20,
  },
  breakdownTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  breakdownLabel: {
    fontSize: 14,
    color: '#CCCCCC',
  },
  breakdownValue: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  balanceSection: {
    marginBottom: 20,
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: 16,
    color: '#CCCCCC',
  },
  balanceValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1DB954',
  },
  insufficientBalance: {
    color: '#FF4444',
  },
  insufficientText: {
    fontSize: 12,
    color: '#FF4444',
    marginTop: 8,
    textAlign: 'center',
  },
  benefitsSection: {
    marginBottom: 24,
  },
  benefitsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  benefitItem: {
    fontSize: 14,
    color: '#CCCCCC',
    marginBottom: 4,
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
  purchaseButton: {
    backgroundColor: '#1DB954',
  },
  purchaseButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  disabledButton: {
    backgroundColor: '#555555',
    opacity: 0.5,
  },
});