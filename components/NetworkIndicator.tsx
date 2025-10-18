import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useWalletConnection } from '../hooks/useWalletConnection';

interface NetworkIndicatorProps {
  compact?: boolean;
}

/**
 * Component to display current network status
 * Shows a visual indicator if user is not on BSC Testnet
 */
export const NetworkIndicator: React.FC<NetworkIndicatorProps> = ({ compact = false }) => {
  const { isConnected, chainId, isCorrectNetwork } = useWalletConnection();

  // Don't show if wallet is not connected
  if (!isConnected) {
    return null;
  }

  // Get network name from chainId
  const getNetworkName = (id: number | null): string => {
    if (!id) return 'Desconocida';

    const networks: { [key: number]: string } = {
      1: 'Ethereum Mainnet',
      56: 'BSC Mainnet',
      97: 'BSC Testnet',
      137: 'Polygon Mainnet',
    };

    return networks[id] || `Chain ID ${id}`;
  };

  if (compact) {
    return (
      <View style={[
        styles.compactContainer,
        isCorrectNetwork ? styles.correctNetworkCompact : styles.wrongNetworkCompact
      ]}>
        <View style={[
          styles.statusDot,
          isCorrectNetwork ? styles.correctDot : styles.wrongDot
        ]} />
        <Text style={styles.compactText}>
          {isCorrectNetwork ? 'BSC Testnet' : getNetworkName(chainId)}
        </Text>
      </View>
    );
  }

  return (
    <View style={[
      styles.container,
      isCorrectNetwork ? styles.correctNetwork : styles.wrongNetwork
    ]}>
      <View style={styles.header}>
        <View style={[
          styles.statusDot,
          isCorrectNetwork ? styles.correctDot : styles.wrongDot
        ]} />
        <Text style={styles.title}>
          {isCorrectNetwork ? '✅ Red Correcta' : '⚠️ Red Incorrecta'}
        </Text>
      </View>

      <Text style={styles.networkName}>
        {getNetworkName(chainId)}
      </Text>

      {!isCorrectNetwork && (
        <View style={styles.warningBox}>
          <Text style={styles.warningText}>
            ⚠️ Para usar pagos, cambia a BSC Testnet (Chain ID 97) en tu wallet
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  correctNetwork: {
    backgroundColor: '#E8F5E9',
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  wrongNetwork: {
    backgroundColor: '#FFF3E0',
    borderWidth: 1,
    borderColor: '#FF9800',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginLeft: 8,
  },
  networkName: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
    marginLeft: 24,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  correctDot: {
    backgroundColor: '#4CAF50',
  },
  wrongDot: {
    backgroundColor: '#FF9800',
  },
  warningBox: {
    backgroundColor: 'rgba(255, 152, 0, 0.1)',
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
  },
  warningText: {
    fontSize: 13,
    color: '#E65100',
    lineHeight: 18,
  },
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  correctNetworkCompact: {
    backgroundColor: '#E8F5E9',
    borderColor: '#4CAF50',
  },
  wrongNetworkCompact: {
    backgroundColor: '#FFF3E0',
    borderColor: '#FF9800',
  },
  compactText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1a1a1a',
    marginLeft: 6,
  },
});
