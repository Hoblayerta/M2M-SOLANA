import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  SafeAreaView,
  ScrollView
} from 'react-native';
import { contractService, ContractService } from '../services/contractService';
import { useWalletConnection } from '../hooks/useWalletConnection';

interface PaymentModalProps {
  isVisible: boolean;
  onClose: () => void;
  recipientAddress: string;
  recipientUsername: string;
  onPaymentSuccess?: () => void;
}

type PaymentStep = 'loading' | 'confirm' | 'approving' | 'paying' | 'success' | 'error';

/**
 * Modal component for paying for permanent messaging access
 * Features: Two-step payment flow (approve + pay), fee breakdown, transaction tracking
 */
export const PaymentModal: React.FC<PaymentModalProps> = ({
  isVisible,
  onClose,
  recipientAddress,
  recipientUsername,
  onPaymentSuccess
}) => {
  // State management
  const [currentStep, setCurrentStep] = useState<PaymentStep>('loading');
  const [accessPrice, setAccessPrice] = useState('0');
  const [userBusdBalance, setUserBusdBalance] = useState('0');
  const [hasAccess, setHasAccess] = useState(false);
  const [approvalTxHash, setApprovalTxHash] = useState<string>('');
  const [paymentTxHash, setPaymentTxHash] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState('');

  // Wallet connection
  const { getSigner, isConnected, address, isCorrectNetwork, chainId } = useWalletConnection();

  /**
   * Load payment data when modal opens
   */
  useEffect(() => {
    if (isVisible && recipientAddress && address) {
      loadPaymentData();
    }
  }, [isVisible, recipientAddress, address]);

  /**
   * Reset state when modal closes
   */
  useEffect(() => {
    if (!isVisible) {
      resetState();
    }
  }, [isVisible]);

  /**
   * Reset all state
   */
  const resetState = () => {
    setCurrentStep('loading');
    setAccessPrice('0');
    setUserBusdBalance('0');
    setHasAccess(false);
    setApprovalTxHash('');
    setPaymentTxHash('');
    setErrorMessage('');
  };

  /**
   * Load payment data: price, balance, existing access
   */
  const loadPaymentData = async () => {
    if (!address) return;

    setCurrentStep('loading');
    try {
      const [price, balance, alreadyHasAccess] = await Promise.all([
        contractService.getAccessPrice(recipientAddress),
        contractService.getBUSDBalance(address),
        contractService.hasPermanentAccess(address, recipientAddress)
      ]);

      setAccessPrice(price);
      setUserBusdBalance(balance);
      setHasAccess(alreadyHasAccess);

      // Check various conditions
      if (alreadyHasAccess) {
        setCurrentStep('error');
        setErrorMessage('You already have permanent access to message this user.');
        return;
      }

      if (parseFloat(price) === 0) {
        setCurrentStep('error');
        setErrorMessage('This user has not set an access price yet.');
        return;
      }

      if (parseFloat(balance) < parseFloat(price)) {
        setCurrentStep('error');
        setErrorMessage(`Insufficient BUSD balance. You need ${price} BUSD but only have ${balance} BUSD.`);
        return;
      }

      if (address.toLowerCase() === recipientAddress.toLowerCase()) {
        setCurrentStep('error');
        setErrorMessage('You cannot pay for access to yourself.');
        return;
      }

      // Check if contract is paused
      const isPaused = await contractService.isContractPaused();
      if (isPaused) {
        setCurrentStep('error');
        setErrorMessage('The messaging contract is temporarily paused. Please try again later.');
        return;
      }

      setCurrentStep('confirm');
    } catch (error) {
      console.error('Error loading payment data:', error);
      setCurrentStep('error');
      setErrorMessage('Failed to load payment information. Please try again.');
    }
  };

  /**
   * Handle the complete payment process with real blockchain transactions
   */
  const handlePayment = async () => {
    if (!isConnected || !address) {
      Alert.alert('Error', 'Please connect your wallet first');
      return;
    }

    // Show detailed confirmation before starting
    Alert.alert(
      'Confirm Payment - Blockchain Transactions',
      `Pay ${formatNumber(accessPrice)} BUSD for permanent access to ${recipientUsername}?\n\n` +
      `🔄 This involves 2 transactions:\n` +
      `1. BUSD Approval (if needed)\n` +
      `2. Payment Transaction\n\n` +
      `⛽ Each transaction requires BNB for gas fees\n` +
      `💰 Total BUSD cost: ${accessPrice} BUSD\n\n` +
      `✅ You'll get permanent messaging access`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Pay with Wallet', 
          onPress: () => executePayment()
        }
      ]
    );
  };

  /**
   * Execute the real payment transactions
   */
  const executePayment = async () => {
    try {
      console.log('🚀 Starting payment flow...');

      // Verificar que esté en la red correcta
      if (!isCorrectNetwork) {
        Alert.alert(
          'Red Incorrecta ⚠️',
          `Necesitas estar en BSC Testnet para realizar pagos.\n\n` +
          `Red actual: ${chainId ? `Chain ID ${chainId}` : 'Desconocida'}\n` +
          `Red requerida: BSC Testnet (Chain ID 97)\n\n` +
          `Por favor cambia la red en tu wallet.`,
          [{ text: 'Entendido' }]
        );
        setCurrentStep('error');
        setErrorMessage('Red incorrecta. Debes estar en BSC Testnet (Chain ID 97)');
        return;
      }

      const signer = await getSigner();
      
      // Step 1: Handle BUSD approval (if needed)
      setCurrentStep('approving');
      
      // Step 2: The ContractService will handle both approval and payment
      // It will automatically check allowance and approve if needed
      setCurrentStep('paying');
      
      const tx = await contractService.payForPermanentAccess(signer, recipientAddress);
      setPaymentTxHash(tx.hash);

      // Show transaction sent notification
      Alert.alert(
        'Payment Sent! 📤',
        `Transaction Hash: ${tx.hash}\n\n` +
        `Your payment has been submitted to BSC Testnet.\n\n` +
        `⏳ Waiting for blockchain confirmation...`,
        [{ 
          text: 'View on BSCScan', 
          onPress: () => {
            console.log(`🔍 BSCScan URL: https://testnet.bscscan.com/tx/${tx.hash}`);
          }
        }]
      );

      console.log('⏳ Waiting for payment confirmation...');
      
      // Wait for transaction confirmation
      const receipt = await tx.wait();
      console.log('✅ Payment confirmed!', receipt);

      // Success!
      setCurrentStep('success');
      onPaymentSuccess?.();

    } catch (error: any) {
      console.error('❌ Payment failed:', error);
      setCurrentStep('error');
      
      let errorMessage = 'Payment failed. Please try again.';
      
      if (error.code === 'USER_REJECTED') {
        errorMessage = 'Transaction was rejected by user';
      } else if (error.code === 'INSUFFICIENT_FUNDS') {
        errorMessage = 'Insufficient balance (need BNB for gas fees and BUSD for payment)';
      } else if (error.message?.includes('BUSD balance')) {
        errorMessage = error.message;
      } else if (error.message?.includes('Already have access')) {
        errorMessage = 'You already have access to this user';
      } else if (error.message?.includes('Price not set')) {
        errorMessage = 'User has not set an access price';
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      setErrorMessage(errorMessage);
    }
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

  /**
   * Get fee breakdown
   */
  const getFeeBreakdown = () => {
    if (parseFloat(accessPrice) === 0) {
      return { platformFee: '0', receiverAmount: '0' };
    }
    return ContractService.calculateFees(accessPrice);
  };

  /**
   * Render loading step
   */
  const renderLoading = () => (
    <View style={styles.centerContainer}>
      <ActivityIndicator size="large" color="#007AFF" />
      <Text style={styles.loadingText}>Loading payment information...</Text>
    </View>
  );

  /**
   * Render confirmation step
   */
  const renderConfirmation = () => {
    const fees = getFeeBreakdown();
    
    return (
      <ScrollView style={styles.scrollContent}>
        {/* Recipient Info */}
        <View style={styles.recipientCard}>
          <View style={styles.recipientAvatar}>
            <Text style={styles.recipientAvatarText}>
              {recipientUsername.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.recipientInfo}>
            <Text style={styles.recipientName}>{recipientUsername}</Text>
            <Text style={styles.recipientAddress} numberOfLines={1}>
              {recipientAddress}
            </Text>
          </View>
        </View>

        {/* Payment Details */}
        <View style={styles.paymentDetailsCard}>
          <Text style={styles.cardTitle}>Payment Details</Text>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Access Price:</Text>
            <Text style={styles.detailValue}>{formatNumber(accessPrice)} BUSD</Text>
          </View>
          
          <View style={styles.separator} />
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Recipient receives:</Text>
            <Text style={[styles.detailValue, styles.greenText]}>
              {formatNumber(fees.receiverAmount)} BUSD
            </Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Platform fee (5%):</Text>
            <Text style={[styles.detailValue, styles.redText]}>
              {formatNumber(fees.platformFee)} BUSD
            </Text>
          </View>
        </View>

        {/* Your Balance */}
        <View style={styles.balanceCard}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Your BUSD Balance:</Text>
            <Text style={styles.detailValue}>{formatNumber(userBusdBalance)} BUSD</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>After payment:</Text>
            <Text style={styles.detailValue}>
              {formatNumber((parseFloat(userBusdBalance) - parseFloat(accessPrice)).toString())} BUSD
            </Text>
          </View>
        </View>

        {/* Benefits */}
        <View style={styles.benefitsCard}>
          <Text style={styles.cardTitle}>✨ What you get</Text>
          <Text style={styles.benefitText}>
            • Permanent messaging access to {recipientUsername}{'\n'}
            • No time limits or restrictions{'\n'}
            • One-time payment, message forever{'\n'}
            • Instant activation after payment
          </Text>
        </View>
      </ScrollView>
    );
  };

  /**
   * Render processing steps
   */
  const renderProcessing = () => {
    const isApproving = currentStep === 'approving';
    const isPaying = currentStep === 'paying';
    
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.processingTitle}>
          {isApproving ? 'Step 1: BUSD Approval' : 'Step 2: Payment Transaction'}
        </Text>
        <Text style={styles.processingText}>
          {isApproving 
            ? `Checking BUSD allowance and requesting approval if needed.\n\nThis allows the contract to spend your BUSD tokens.`
            : `Processing your payment of ${formatNumber(accessPrice)} BUSD.\n\nPlease confirm the transaction in your wallet.`
          }
        </Text>

        {/* Step indicators */}
        <View style={styles.stepIndicator}>
          <View style={[styles.step, isApproving ? styles.activeStep : styles.completedStep]}>
            <Text style={styles.stepText}>1</Text>
          </View>
          <View style={styles.stepConnector} />
          <View style={[styles.step, isPaying ? styles.activeStep : styles.pendingStep]}>
            <Text style={styles.stepText}>2</Text>
          </View>
        </View>

        <View style={styles.stepLabels}>
          <Text style={[styles.stepLabel, isApproving && styles.activeStepLabel]}>
            BUSD Approval
          </Text>
          <Text style={[styles.stepLabel, isPaying && styles.activeStepLabel]}>
            Payment
          </Text>
        </View>
        
        {paymentTxHash && (
          <View style={styles.txHashContainer}>
            <Text style={styles.txHashLabel}>Transaction Hash:</Text>
            <Text style={styles.txHashValue} numberOfLines={1}>
              {paymentTxHash}
            </Text>
          </View>
        )}

        <Text style={styles.helpText}>
          💡 Each step requires BNB for gas fees
        </Text>
      </View>
    );
  };

  /**
   * Render success step
   */
  const renderSuccess = () => (
    <View style={styles.centerContainer}>
      <View style={styles.successIcon}>
        <Text style={styles.successIconText}>✅</Text>
      </View>
      <Text style={styles.successTitle}>Payment Successful!</Text>
      <Text style={styles.successText}>
        You now have permanent messaging access to {recipientUsername}.
        You can start chatting immediately!
      </Text>
      
      {paymentTxHash && (
        <View style={styles.txHashContainer}>
          <Text style={styles.txHashLabel}>Transaction:</Text>
          <Text style={styles.txHashValue} numberOfLines={1}>
            {paymentTxHash}
          </Text>
        </View>
      )}
    </View>
  );

  /**
   * Render error step
   */
  const renderError = () => (
    <View style={styles.centerContainer}>
      <View style={styles.errorIcon}>
        <Text style={styles.errorIconText}>❌</Text>
      </View>
      <Text style={styles.errorTitle}>Payment Failed</Text>
      <Text style={styles.errorText}>{errorMessage}</Text>
    </View>
  );

  /**
   * Get action buttons based on current step
   */
  const renderActionButtons = () => {
    switch (currentStep) {
      case 'loading':
        return null;
        
      case 'confirm':
        return (
          <View style={styles.buttonContainer}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.payButton} onPress={handlePayment}>
              <Text style={styles.payButtonText}>
                Pay {formatNumber(accessPrice)} BUSD
              </Text>
            </TouchableOpacity>
          </View>
        );
        
      case 'approving':
      case 'paying':
        return (
          <View style={styles.buttonContainer}>
            <TouchableOpacity style={styles.disabledButton} disabled>
              <ActivityIndicator color="white" />
            </TouchableOpacity>
          </View>
        );
        
      case 'success':
        return (
          <View style={styles.buttonContainer}>
            <TouchableOpacity style={styles.doneButton} onPress={onClose}>
              <Text style={styles.doneButtonText}>Start Chatting</Text>
            </TouchableOpacity>
          </View>
        );
        
      case 'error':
        return (
          <View style={styles.buttonContainer}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>Close</Text>
            </TouchableOpacity>
            {!hasAccess && parseFloat(accessPrice) > 0 && (
              <TouchableOpacity style={styles.retryButton} onPress={loadPaymentData}>
                <Text style={styles.retryButtonText}>Retry</Text>
              </TouchableOpacity>
            )}
          </View>
        );
        
      default:
        return null;
    }
  };

  return (
    <Modal
      visible={isVisible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeButtonText}>×</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Pay for Access</Text>
          <View style={styles.placeholder} />
        </View>

        {/* Content */}
        <View style={styles.content}>
          {currentStep === 'loading' && renderLoading()}
          {currentStep === 'confirm' && renderConfirmation()}
          {(currentStep === 'approving' || currentStep === 'paying') && renderProcessing()}
          {currentStep === 'success' && renderSuccess()}
          {currentStep === 'error' && renderError()}
        </View>

        {/* Action Buttons */}
        {renderActionButtons()}
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e1e5e9',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: 20,
    color: '#666',
    fontWeight: '600',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  placeholder: {
    width: 32,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  recipientCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  recipientAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  recipientAvatarText: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },
  recipientInfo: {
    flex: 1,
  },
  recipientName: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  recipientAddress: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'monospace',
  },
  paymentDetailsCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  balanceCard: {
    backgroundColor: '#E8F5E8',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  benefitsCard: {
    backgroundColor: '#E3F2FD',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  detailLabel: {
    fontSize: 16,
    color: '#666',
  },
  detailValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  greenText: {
    color: '#34C759',
  },
  redText: {
    color: '#FF3B30',
  },
  separator: {
    height: 1,
    backgroundColor: '#e1e5e9',
    marginVertical: 8,
  },
  benefitText: {
    fontSize: 15,
    color: '#1976D2',
    lineHeight: 22,
  },
  processingTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#1a1a1a',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  processingText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 22,
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#E8F5E8',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  successIconText: {
    fontSize: 40,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#34C759',
    marginBottom: 12,
    textAlign: 'center',
  },
  successText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
  },
  errorIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  errorIconText: {
    fontSize: 40,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#FF3B30',
    marginBottom: 12,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
  },
  txHashContainer: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 12,
    marginTop: 16,
    width: '100%',
  },
  txHashLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  txHashValue: {
    fontSize: 12,
    color: '#1a1a1a',
    fontFamily: 'monospace',
  },
  buttonContainer: {
    flexDirection: 'row',
    padding: 20,
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  payButton: {
    flex: 2,
    backgroundColor: '#007AFF',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  payButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  doneButton: {
    flex: 1,
    backgroundColor: '#34C759',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  doneButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  retryButton: {
    flex: 1,
    backgroundColor: '#007AFF',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  retryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  disabledButton: {
    flex: 1,
    backgroundColor: '#ccc',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  
  // Step indicator styles
  stepIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
  },
  step: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  activeStep: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  completedStep: {
    backgroundColor: '#34C759',
    borderColor: '#34C759',
  },
  pendingStep: {
    backgroundColor: '#f0f0f0',
    borderColor: '#ccc',
  },
  stepText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: 'white',
  },
  stepConnector: {
    width: 60,
    height: 2,
    backgroundColor: '#ccc',
    marginHorizontal: 10,
  },
  stepLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: 160,
    marginBottom: 20,
  },
  stepLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  activeStepLabel: {
    color: '#007AFF',
    fontWeight: '600',
  },
  helpText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 16,
  },
});