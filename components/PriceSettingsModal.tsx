import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ScrollView
} from 'react-native';
import { contractService, ContractService } from '../services/contractService';
import { useWalletConnection } from '../hooks/useWalletConnection';

interface PriceSettingsModalProps {
  isVisible: boolean;
  onClose: () => void;
  userAddress: string;
  onPriceUpdated?: (newPrice: string) => void;
}

/**
 * Modal component for users to set their messaging access price
 * Features: BUSD balance display, price validation, fee calculation
 */
export const PriceSettingsModal: React.FC<PriceSettingsModalProps> = ({
  isVisible,
  onClose,
  userAddress,
  onPriceUpdated
}) => {
  // State management
  const [priceInput, setPriceInput] = useState('');
  const [currentPrice, setCurrentPrice] = useState('0');
  const [busdBalance, setBusdBalance] = useState('0');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Wallet connection
  const { getSigner, isConnected, isCorrectNetwork, chainId } = useWalletConnection();

  /**
   * Load current price and BUSD balance when modal opens
   */
  useEffect(() => {
    if (isVisible && userAddress) {
      loadUserData();
    }
  }, [isVisible, userAddress]);

  /**
   * Load user's current price and BUSD balance
   */
  const loadUserData = async () => {
    setIsLoadingData(true);
    try {
      const [price, balance] = await Promise.all([
        contractService.getAccessPrice(userAddress),
        contractService.getBUSDBalance(userAddress)
      ]);

      setCurrentPrice(price);
      setBusdBalance(balance);
      
      // Set input to current price if it exists
      if (parseFloat(price) > 0) {
        setPriceInput(price);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
      Alert.alert('Error', 'Failed to load current settings');
    } finally {
      setIsLoadingData(false);
    }
  };

  /**
   * Validate price input
   */
  const validatePrice = (price: string): string | null => {
    const numPrice = parseFloat(price);
    
    if (isNaN(numPrice)) {
      return 'Please enter a valid number';
    }
    
    if (numPrice < 0) {
      return 'Price cannot be negative';
    }
    
    if (numPrice === 0) {
      return 'Price must be greater than 0';
    }
    
    if (numPrice > 10000) {
      return 'Price cannot exceed 10,000 BUSD';
    }
    
    // Check decimal places (max 6 for BUSD precision)
    const decimalPlaces = price.split('.')[1]?.length || 0;
    if (decimalPlaces > 6) {
      return 'Maximum 6 decimal places allowed';
    }
    
    return null;
  };

  /**
   * Handle setting the access price with real blockchain transaction
   */
  const handleSetPrice = async () => {
    if (!isConnected) {
      Alert.alert('Error', 'Please connect your wallet first');
      return;
    }

    const priceError = validatePrice(priceInput);
    if (priceError) {
      Alert.alert('Invalid Price', priceError);
      return;
    }

    // Show confirmation with detailed explanation
    const fees = ContractService.calculateFees(priceInput);
    
    Alert.alert(
      'Set Access Price - Blockchain Transaction',
      `Set your messaging access price to ${priceInput} BUSD?\n\n` +
      `💰 Revenue breakdown when someone pays:\n` +
      `• You receive: ${fees.receiverAmount} BUSD (95%)\n` +
      `• Platform fee: ${fees.platformFee} BUSD (5%)\n\n` +
      `⛽ This transaction requires BNB for gas fees\n` +
      `🔗 Your wallet will show the transaction details\n\n` +
      `✅ Price will be stored on BSC Testnet blockchain`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Pay Gas & Set Price', 
          onPress: () => executeTransaction()
        }
      ]
    );
  };

  /**
   * Execute the actual blockchain transaction
   */
  const executeTransaction = async () => {
    setIsLoading(true);
    try {
      console.log('🚀 Starting setAccessPrice transaction...');

      // Verificar que esté en la red correcta
      if (!isCorrectNetwork) {
        Alert.alert(
          'Red Incorrecta ⚠️',
          `Necesitas estar en BSC Testnet para establecer precios.\n\n` +
          `Red actual: ${chainId ? `Chain ID ${chainId}` : 'Desconocida'}\n` +
          `Red requerida: BSC Testnet (Chain ID 97)\n\n` +
          `Por favor cambia la red en tu wallet.`,
          [{ text: 'Entendido' }]
        );
        setIsLoading(false);
        return;
      }

      const signer = await getSigner();
      
      // Call the real smart contract function
      const tx = await contractService.setAccessPrice(signer, priceInput);
      
      // Show transaction sent notification
      Alert.alert(
        'Transaction Sent! 📤',
        `Transaction Hash: ${tx.hash}\n\n` +
        `Your price setting transaction has been submitted to BSC Testnet.\n\n` +
        `⏳ Waiting for blockchain confirmation...`,
        [{ 
          text: 'View on BSCScan', 
          onPress: () => {
            // Open BSCScan in browser (this would need a linking library in real app)
            console.log(`🔍 BSCScan URL: https://testnet.bscscan.com/tx/${tx.hash}`);
          }
        }]
      );

      console.log('⏳ Waiting for transaction confirmation...');
      
      // Wait for transaction confirmation
      const receipt = await tx.wait();
      console.log('✅ Transaction confirmed!', receipt);
      
      // Success! 
      Alert.alert(
        'Success! ✅',
        `Your messaging access price has been set to ${priceInput} BUSD\n\n` +
        `🎉 Your price is now live on the blockchain!\n` +
        `💰 Others can now pay to message you permanently\n\n` +
        `Block: ${receipt.blockNumber}\n` +
        `Gas used: ${receipt.gasUsed.toString()}`,
        [{ 
          text: 'Awesome!', 
          onPress: () => {
            // Update local state and notify parent
            setCurrentPrice(priceInput);
            onPriceUpdated?.(priceInput);
            onClose();
          }
        }]
      );
      
    } catch (error: any) {
      console.error('❌ Transaction failed:', error);
      
      let errorMessage = 'Failed to set access price';
      
      if (error.code === 'USER_REJECTED') {
        errorMessage = 'Transaction was rejected by user';
      } else if (error.code === 'INSUFFICIENT_FUNDS') {
        errorMessage = 'Insufficient BNB balance for gas fees';
      } else if (error.message?.includes('Contract paused')) {
        errorMessage = 'Contract is temporarily paused';
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      Alert.alert(
        'Transaction Failed ❌', 
        `${errorMessage}\n\n` +
        `💡 Make sure you:\n` +
        `• Have enough BNB for gas fees\n` +
        `• Are connected to BSC Testnet\n` +
        `• Approved the transaction in your wallet`
      );
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Handle removing price (set to 0)
   */
  const handleRemovePrice = () => {
    Alert.alert(
      'Remove Access Price',
      'This will prevent anyone from paying to message you. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Remove', 
          style: 'destructive',
          onPress: () => {
            setPriceInput('0');
            handleSetPrice();
          }
        }
      ]
    );
  };

  /**
   * Format number for display
   */
  const formatNumber = (value: string): string => {
    const num = parseFloat(value);
    if (num === 0) return '0';
    if (num < 0.000001) return '< 0.000001';
    return num.toLocaleString(undefined, { maximumFractionDigits: 6 });
  };

  return (
    <Modal
      visible={isVisible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView 
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.backButton}>
              <Text style={styles.backButtonText}>← Back to Chat</Text>
            </TouchableOpacity>
            <Text style={styles.title}>Set Access Price</Text>
            <View style={styles.placeholder} />
          </View>

          {/* Content */}
          <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
            {isLoadingData ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#1DB954" />
                <Text style={styles.loadingText}>Loading your settings...</Text>
              </View>
            ) : (
              <>
                {/* Current Price Display */}
                <View style={styles.currentPriceContainer}>
                  <Text style={styles.sectionTitle}>Current Access Price</Text>
                  <View style={styles.currentPriceCard}>
                    <Text style={styles.currentPriceValue}>
                      {formatNumber(currentPrice)} BUSD
                    </Text>
                    {parseFloat(currentPrice) > 0 ? (
                      <Text style={styles.currentPriceStatus}>✅ Active</Text>
                    ) : (
                      <Text style={styles.currentPriceInactive}>❌ Not Set</Text>
                    )}
                  </View>
                </View>

                {/* BUSD Balance */}
                <View style={styles.balanceContainer}>
                  <Text style={styles.balanceLabel}>Your BUSD Balance:</Text>
                  <Text style={styles.balanceValue}>{formatNumber(busdBalance)} BUSD</Text>
                </View>

                {/* Price Input */}
                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>New Access Price (BUSD)</Text>
                  <TextInput
                    style={styles.priceInput}
                    value={priceInput}
                    onChangeText={setPriceInput}
                    placeholder="Enter price in BUSD (e.g., 1.5)"
                    keyboardType="decimal-pad"
                    maxLength={20}
                  />
                  <Text style={styles.inputHint}>
                    Minimum: 0.000001 BUSD • Maximum: 10,000 BUSD
                  </Text>
                </View>

                {/* Fee Breakdown */}
                {priceInput && !validatePrice(priceInput) && parseFloat(priceInput) > 0 && (
                  <View style={styles.feeBreakdownContainer}>
                    <Text style={styles.feeBreakdownTitle}>Fee Breakdown</Text>
                    <View style={styles.feeBreakdownCard}>
                      <View style={styles.feeRow}>
                        <Text style={styles.feeLabel}>Total Price:</Text>
                        <Text style={styles.feeValue}>{priceInput} BUSD</Text>
                      </View>
                      <View style={styles.feeRow}>
                        <Text style={styles.feeLabel}>You receive (95%):</Text>
                        <Text style={styles.feeValueGray}>
                          {ContractService.calculateFees(priceInput).receiverAmount} BUSD
                        </Text>
                      </View>
                      <View style={styles.feeRow}>
                        <Text style={styles.feeLabel}>Platform fee (5%):</Text>
                        <Text style={styles.feeValueGray}>
                          {ContractService.calculateFees(priceInput).platformFee} BUSD
                        </Text>
                      </View>
                    </View>
                  </View>
                )}

                {/* Information */}
                <View style={styles.infoContainer}>
                  <Text style={styles.infoTitle}>💡 How it works</Text>
                  <Text style={styles.infoText}>
                    • Set a price in BUSD for others to message you permanently{'\n'}
                    • Users pay once and can message you forever{'\n'}
                    • You receive 95% of each payment instantly{'\n'}
                    • Prevents spam by creating an economic barrier
                  </Text>
                </View>
              </>
            )}
          </ScrollView>

          {/* Action Buttons */}
          {!isLoadingData && (
            <View style={styles.buttonContainer}>
              {parseFloat(currentPrice) > 0 && (
                <TouchableOpacity
                  style={[styles.removeButton, isLoading && styles.disabledButton]}
                  onPress={handleRemovePrice}
                  disabled={isLoading}
                >
                  <Text style={styles.removeButtonText}>Remove Price</Text>
                </TouchableOpacity>
              )}
              
              <TouchableOpacity
                style={[
                  styles.setPriceButton,
                  (isLoading || !priceInput || validatePrice(priceInput)) && styles.disabledButton
                ]}
                onPress={handleSetPrice}
                disabled={isLoading || !priceInput || !!validatePrice(priceInput)}
              >
                {isLoading ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={styles.setPriceButtonText}>
                    {parseFloat(currentPrice) > 0 ? 'Update Price' : 'Set Price'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 12,
    backgroundColor: '#1A1A1A',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(29, 185, 84, 0.2)',
  },
  backButton: {
    padding: 4,
  },
  backButtonText: {
    color: '#1DB954',
    fontSize: 16,
    fontWeight: '600',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  placeholder: {
    width: 60,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
    flexGrow: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#A0A0A0',
  },
  currentPriceContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  currentPriceCard: {
    backgroundColor: 'rgba(26, 26, 26, 0.8)',
    borderRadius: 12,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(29, 185, 84, 0.2)',
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  currentPriceValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  currentPriceStatus: {
    fontSize: 16,
    color: '#1DB954',
    fontWeight: '600',
  },
  currentPriceInactive: {
    fontSize: 16,
    color: '#FF4D4D',
    fontWeight: '600',
  },
  balanceContainer: {
    backgroundColor: 'rgba(26, 26, 26, 0.8)',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(29, 185, 84, 0.2)',
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  balanceLabel: {
    fontSize: 16,
    color: '#A0A0A0',
  },
  balanceValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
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
  priceInput: {
    backgroundColor: 'rgba(32, 32, 32, 0.9)',
    borderRadius: 12,
    padding: 16,
    fontSize: 18,
    borderWidth: 1,
    borderColor: 'rgba(29, 185, 84, 0.3)',
    color: '#FFFFFF',
  },
  inputHint: {
    fontSize: 12,
    color: '#A0A0A0',
    marginTop: 8,
  },
  feeBreakdownContainer: {
    marginBottom: 24,
  },
  feeBreakdownTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  feeBreakdownCard: {
    backgroundColor: 'rgba(26, 26, 26, 0.8)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(29, 185, 84, 0.2)',
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  feeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  feeLabel: {
    fontSize: 14,
    color: '#A0A0A0',
  },
  feeValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  feeValueGray: {
    fontSize: 14,
    fontWeight: '600',
    color: '#A0A0A0',
  },
  infoContainer: {
    backgroundColor: 'rgba(29, 185, 84, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(29, 185, 84, 0.2)',
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1DB954',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#A0A0A0',
    lineHeight: 20,
  },
  buttonContainer: {
    padding: 20,
    paddingTop: 0,
  },
  setPriceButton: {
    backgroundColor: '#1DB954',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 12,
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 5,
  },
  setPriceButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  removeButton: {
    backgroundColor: '#FF4D4D',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#FF4D4D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 5,
  },
  removeButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  disabledButton: {
    backgroundColor: '#2A2A2A',
    shadowOpacity: 0,
  },
});