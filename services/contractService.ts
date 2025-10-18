import {
  Connection,
  PublicKey,
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
} from '@solana/web3.js';
import { MESSAGING_PROGRAM_ID, DEFAULT_NETWORK, FEE_CONFIG } from '../config/walletConfig';

/**
 * Service for interacting with Solana paid messaging smart contract
 * Handles paid messaging system with SOL payments on Solana Devnet
 */
export class ContractService {
  // Solana Configuration
  private static readonly PROGRAM_ID = MESSAGING_PROGRAM_ID;
  private static readonly RPC_URL = DEFAULT_NETWORK.rpcUrl;
  private static readonly PLATFORM_FEE_PERCENTAGE = FEE_CONFIG.platformFeePercentage;
  private static readonly MESSAGE_FEE = FEE_CONFIG.messageFee;

  private connection: Connection;

  constructor() {
    // Initialize Solana connection
    this.connection = new Connection(ContractService.RPC_URL, 'confirmed');
  }

  /**
   * Validate that wallet is connected and address is valid
   */
  private validateAddress(address: string): PublicKey {
    try {
      return new PublicKey(address);
    } catch (error) {
      throw new Error('Invalid Solana address');
    }
  }

  /**
   * Set the price others must pay to message you
   * @param walletAddress - Wallet address (from Mobile Wallet Adapter)
   * @param priceInSOL - Price in SOL (e.g., "0.001" for 0.001 SOL)
   * @returns Success message (actual implementation will use Anchor after deployment)
   */
  async setAccessPrice(walletAddress: string, priceInSOL: string): Promise<{ success: boolean; message: string }> {
    try {
      console.log('🔗 Setting access price on Solana...');
      const userPubkey = this.validateAddress(walletAddress);

      const priceInLamports = parseFloat(priceInSOL) * LAMPORTS_PER_SOL;

      if (priceInLamports < 0) {
        throw new Error('Price cannot be negative');
      }

      console.log(`💰 Setting price: ${priceInSOL} SOL (${priceInLamports} lamports)`);

      // TODO: Implement with Anchor after smart contract deployment
      console.log('⚠️ Smart contract not deployed yet - simulating transaction');

      return {
        success: true,
        message: `Access price set to ${priceInSOL} SOL (will be implemented after contract deployment)`
      };
    } catch (error) {
      console.error('❌ Error setting access price:', error);
      throw this.handleError(error);
    }
  }

  /**
   * Pay for permanent messaging access to a user
   * @param senderAddress - Sender's wallet address
   * @param receiverAddress - Receiver's wallet address
   * @returns Transaction result (simulated for now)
   */
  async payForPermanentAccess(senderAddress: string, receiverAddress: string): Promise<{
    signature: string;
    messageAccount: string;
  }> {
    try {
      console.log('🔗 Paying for permanent access on Solana...');

      const senderPubkey = this.validateAddress(senderAddress);
      const receiverPubkey = this.validateAddress(receiverAddress);

      if (senderPubkey.equals(receiverPubkey)) {
        throw new Error('Cannot pay for access to yourself');
      }

      // Check sender's SOL balance
      const balance = await this.connection.getBalance(senderPubkey);
      const balanceInSOL = balance / LAMPORTS_PER_SOL;

      console.log(`💳 Sender balance: ${balanceInSOL} SOL`);

      if (balanceInSOL < ContractService.MESSAGE_FEE) {
        throw new Error(`Insufficient SOL balance. Required: ${ContractService.MESSAGE_FEE} SOL, Current: ${balanceInSOL} SOL`);
      }

      // TODO: Implement with Anchor after smart contract deployment
      console.log('⚠️ Smart contract not deployed yet - simulating payment');
      console.log(`💰 Would pay ${ContractService.MESSAGE_FEE} SOL for access`);

      return {
        signature: 'simulated-signature-' + Date.now(),
        messageAccount: 'simulated-message-account-' + Date.now(),
      };
    } catch (error) {
      console.error('❌ Error paying for access:', error);
      throw this.handleError(error);
    }
  }

  /**
   * Check if sender can message receiver
   * @param senderAddress - Sender's wallet address
   * @param receiverAddress - Receiver's wallet address
   * @returns True if sender can message receiver
   */
  async canMessage(senderAddress: string, receiverAddress: string): Promise<boolean> {
    try {
      this.validateAddress(senderAddress);
      this.validateAddress(receiverAddress);

      // TODO: Implement with smart contract after deployment
      console.log('🔍 Checking message permission (simulated)...');
      console.log(`   From: ${senderAddress}`);
      console.log(`   To: ${receiverAddress}`);

      // For now, return true to allow testing
      return true;
    } catch (error) {
      console.error('Error checking message permission:', error);
      return false;
    }
  }

  /**
   * Check if two users can chat bidirectionally
   * @param user1Address - First user's wallet address
   * @param user2Address - Second user's wallet address
   * @returns True if either user can message the other
   */
  async canChatBidirectional(user1Address: string, user2Address: string): Promise<boolean> {
    try {
      this.validateAddress(user1Address);
      this.validateAddress(user2Address);

      console.log('🔄 Checking bidirectional chat access...');
      console.log(`   User 1: ${user1Address.substring(0, 8)}...`);
      console.log(`   User 2: ${user2Address.substring(0, 8)}...`);

      // TODO: Implement with smart contract after deployment
      // For now, return true to allow testing
      const canChat = true;
      console.log(`   Result: ${canChat ? 'Can chat ✅' : 'Cannot chat ❌'}`);

      return canChat;
    } catch (error) {
      console.error('Error checking bidirectional chat permission:', error);
      return false;
    }
  }

  /**
   * Get access price set by a user
   * @param userAddress - User's wallet address
   * @returns Price in SOL as string (e.g., "0.001")
   */
  async getAccessPrice(userAddress: string): Promise<string> {
    try {
      this.validateAddress(userAddress);

      // TODO: Implement with smart contract after deployment
      return ContractService.MESSAGE_FEE.toString();
    } catch (error) {
      console.error('Error getting access price:', error);
      return '0';
    }
  }

  /**
   * Check if user has permanent access
   * @param senderAddress - Sender's wallet address
   * @param receiverAddress - Receiver's wallet address
   * @returns True if has permanent access
   */
  async hasPermanentAccess(senderAddress: string, receiverAddress: string): Promise<boolean> {
    try {
      this.validateAddress(senderAddress);
      this.validateAddress(receiverAddress);

      // TODO: Implement with smart contract after deployment
      return true; // For now, allow testing
    } catch (error) {
      console.error('Error checking permanent access:', error);
      return false;
    }
  }

  /**
   * Get user's SOL balance
   * @param userAddress - User's wallet address
   * @returns SOL balance as string (e.g., "1.5")
   */
  async getSOLBalance(userAddress: string): Promise<string> {
    try {
      const pubkey = this.validateAddress(userAddress);
      const balance = await this.connection.getBalance(pubkey);
      return (balance / LAMPORTS_PER_SOL).toFixed(6);
    } catch (error) {
      console.error('Error getting SOL balance:', error);
      return '0';
    }
  }

  /**
   * Calculate platform fee and receiver amount
   * @param totalAmount - Total amount in SOL
   * @returns Object with platformFee and receiverAmount
   */
  static calculateFees(totalAmount: string): { platformFee: string; receiverAmount: string } {
    const total = parseFloat(totalAmount);
    const platformFee = (total * ContractService.PLATFORM_FEE_PERCENTAGE) / 100;
    const receiverAmount = total - platformFee;

    return {
      platformFee: platformFee.toFixed(6),
      receiverAmount: receiverAmount.toFixed(6)
    };
  }

  /**
   * Check if contract is deployed and accessible
   * @returns True if contract is accessible
   */
  async isContractAccessible(): Promise<boolean> {
    try {
      // TODO: Check if smart contract is deployed
      console.log('⚠️ Smart contract not deployed yet');
      return false; // Will return true after deployment
    } catch (error) {
      console.error('Error checking contract status:', error);
      return false;
    }
  }

  /**
   * Handle and format errors
   * @param error - Original error
   * @returns Formatted error
   */
  private handleError(error: any): Error {
    if (error.message?.includes('Invalid Solana address')) {
      return new Error('Invalid Solana wallet address');
    }

    if (error.message?.includes('Insufficient SOL')) {
      return new Error('Insufficient SOL balance for transaction');
    }

    if (error.message?.includes('Cannot pay for access to yourself')) {
      return new Error('Cannot pay for access to yourself');
    }

    // Generic error handling
    const message = error.message || 'Unknown contract error';
    return new Error(message);
  }

  /**
   * Get contract information
   * @returns Contract details
   */
  getContractInfo() {
    return {
      programId: ContractService.PROGRAM_ID,
      network: DEFAULT_NETWORK.name,
      rpcUrl: ContractService.RPC_URL,
      messageFee: ContractService.MESSAGE_FEE,
      platformFee: ContractService.PLATFORM_FEE_PERCENTAGE,
      explorer: DEFAULT_NETWORK.explorerUrl,
    };
  }
}

// Export singleton instance
export const contractService = new ContractService();