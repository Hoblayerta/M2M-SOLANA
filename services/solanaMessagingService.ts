import {
  Connection,
  PublicKey,
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
  Keypair,
} from '@solana/web3.js';
import { Program, AnchorProvider, web3, BN, Idl } from '@coral-xyz/anchor';

// Configuración del contrato de Solana (dirección temporal para testing)
const PROGRAM_ID = new PublicKey('11111111111111111111111111111112'); // Se actualizará después del deploy real
const DEVNET_URL = 'https://api.devnet.solana.com';

// IDL del programa (se genera automáticamente al compilar con Anchor)
const IDL: Idl = {
  version: "0.1.0",
  name: "paid_messaging",
  instructions: [
    {
      name: "initialize",
      accounts: [
        { name: "messagingConfig", isMut: true, isSigner: true },
        { name: "authority", isMut: true, isSigner: true },
        { name: "systemProgram", isMut: false, isSigner: false }
      ],
      args: [
        { name: "feeRecipient", type: "publicKey" },
        { name: "messageFee", type: "u64" },
        { name: "feePercentage", type: "u16" }
      ]
    },
    {
      name: "sendPaidMessage",
      accounts: [
        { name: "messagingConfig", isMut: true, isSigner: false },
        { name: "messageAccount", isMut: true, isSigner: true },
        { name: "sender", isMut: true, isSigner: true },
        { name: "recipientAccount", isMut: true, isSigner: false },
        { name: "feeRecipient", isMut: true, isSigner: false },
        { name: "systemProgram", isMut: false, isSigner: false }
      ],
      args: [
        { name: "recipient", type: "publicKey" },
        { name: "messageHash", type: "string" }
      ]
    },
    {
      name: "checkMessagingAccess",
      accounts: [
        { name: "messagingConfig", isMut: false, isSigner: false },
        { name: "sender", isMut: false, isSigner: true }
      ],
      args: [
        { name: "sender", type: "publicKey" },
        { name: "recipient", type: "publicKey" }
      ]
    }
  ],
  accounts: [
    {
      name: "MessagingConfig",
      type: {
        kind: "struct",
        fields: [
          { name: "authority", type: "publicKey" },
          { name: "feeRecipient", type: "publicKey" },
          { name: "messageFee", type: "u64" },
          { name: "feePercentage", type: "u16" },
          { name: "totalMessages", type: "u64" },
          { name: "totalFeesCollected", type: "u64" }
        ]
      }
    },
    {
      name: "MessageAccount",
      type: {
        kind: "struct",
        fields: [
          { name: "sender", type: "publicKey" },
          { name: "recipient", type: "publicKey" },
          { name: "messageHash", type: "string" },
          { name: "timestamp", type: "i64" },
          { name: "amountPaid", type: "u64" },
          { name: "feePaid", type: "u64" }
        ]
      }
    }
  ],
  events: [
    {
      name: "MessageSent",
      fields: [
        { name: "sender", type: "publicKey", index: false },
        { name: "recipient", type: "publicKey", index: false },
        { name: "messageHash", type: "string", index: false },
        { name: "amountPaid", type: "u64", index: false },
        { name: "feePaid", type: "u64", index: false },
        { name: "timestamp", type: "i64", index: false }
      ]
    }
  ]
};

export interface SolanaMessagingConfig {
  authority: PublicKey;
  feeRecipient: PublicKey;
  messageFee: number;
  feePercentage: number;
  totalMessages: number;
  totalFeesCollected: number;
}

export interface MessageRecord {
  sender: PublicKey;
  recipient: PublicKey;
  messageHash: string;
  timestamp: number;
  amountPaid: number;
  feePaid: number;
}

export class SolanaMessagingService {
  private connection: Connection;
  private program: Program | null = null;
  private configAccount: PublicKey | null = null;

  constructor() {
    this.connection = new Connection(DEVNET_URL, 'confirmed');
  }

  /**
   * Inicializa el servicio con el proveedor de wallet
   */
  async initialize(wallet: any): Promise<void> {
    try {
      // Crear provider con la wallet conectada
      const provider = new AnchorProvider(
        this.connection,
        wallet,
        { preflightCommitment: 'confirmed' }
      );

      // Crear instancia del programa
      this.program = new Program(IDL, PROGRAM_ID, provider);

      // Buscar la cuenta de configuración
      await this.findConfigAccount();

      console.log('✅ Servicio de Solana inicializado');
    } catch (error) {
      console.error('❌ Error al inicializar servicio de Solana:', error);
      throw error;
    }
  }

  /**
   * Busca la cuenta de configuración del programa
   */
  private async findConfigAccount(): Promise<void> {
    if (!this.program) throw new Error('Programa no inicializado');

    try {
      // Buscar todas las cuentas de configuración
      const configs = await this.program.account.messagingConfig.all();

      if (configs.length > 0) {
        this.configAccount = configs[0].publicKey;
        console.log('📝 Config account encontrada:', this.configAccount.toString());
      } else {
        console.warn('⚠️ No se encontró config account. Necesita ser inicializada.');
      }
    } catch (error) {
      console.error('Error buscando config account:', error);
    }
  }

  /**
   * Obtiene la configuración actual del programa
   */
  async getConfig(): Promise<SolanaMessagingConfig | null> {
    if (!this.program || !this.configAccount) return null;

    try {
      const config = await this.program.account.messagingConfig.fetch(this.configAccount);

      return {
        authority: config.authority,
        feeRecipient: config.feeRecipient,
        messageFee: config.messageFee.toNumber(),
        feePercentage: config.feePercentage,
        totalMessages: config.totalMessages.toNumber(),
        totalFeesCollected: config.totalFeesCollected.toNumber(),
      };
    } catch (error) {
      console.error('Error obteniendo configuración:', error);
      return null;
    }
  }

  /**
   * Envía un mensaje pagado
   */
  async sendPaidMessage(
    recipientAddress: string,
    messageHash: string
  ): Promise<{ signature: string; messageAccount: PublicKey }> {
    if (!this.program || !this.configAccount) {
      throw new Error('Servicio no inicializado');
    }

    try {
      const recipient = new PublicKey(recipientAddress);
      const messageAccount = Keypair.generate();
      const config = await this.getConfig();

      if (!config) throw new Error('No se pudo obtener configuración');

      console.log('💸 Enviando mensaje pagado...');
      console.log('📍 Destinatario:', recipientAddress);
      console.log('💰 Fee:', config.messageFee / LAMPORTS_PER_SOL, 'SOL');

      const tx = await this.program.methods
        .sendPaidMessage(recipient, messageHash)
        .accounts({
          messagingConfig: this.configAccount,
          messageAccount: messageAccount.publicKey,
          sender: this.program.provider.wallet.publicKey,
          recipientAccount: recipient,
          feeRecipient: config.feeRecipient,
          systemProgram: SystemProgram.programId,
        })
        .signers([messageAccount])
        .rpc();

      console.log('✅ Mensaje enviado. Signature:', tx);

      return {
        signature: tx,
        messageAccount: messageAccount.publicKey,
      };
    } catch (error) {
      console.error('❌ Error enviando mensaje:', error);
      throw error;
    }
  }

  /**
   * Verifica si un usuario puede enviar mensajes a otro
   */
  async checkMessagingAccess(
    senderAddress: string,
    recipientAddress: string
  ): Promise<boolean> {
    if (!this.program || !this.configAccount) return false;

    try {
      const sender = new PublicKey(senderAddress);
      const recipient = new PublicKey(recipientAddress);

      // Verificar saldo del sender
      const balance = await this.connection.getBalance(sender);
      const config = await this.getConfig();

      if (!config) return false;

      // Verificar si tiene saldo suficiente para el mensaje
      const hasEnoughBalance = balance >= config.messageFee;

      console.log('🔍 Verificando acceso de mensajería:');
      console.log('👤 Sender:', senderAddress);
      console.log('👤 Recipient:', recipientAddress);
      console.log('💰 Balance:', balance / LAMPORTS_PER_SOL, 'SOL');
      console.log('💸 Fee requerido:', config.messageFee / LAMPORTS_PER_SOL, 'SOL');
      console.log('✅ Acceso:', hasEnoughBalance);

      return hasEnoughBalance;
    } catch (error) {
      console.error('Error verificando acceso:', error);
      return false;
    }
  }

  /**
   * Obtiene el historial de mensajes de un usuario
   */
  async getMessageHistory(userAddress: string): Promise<MessageRecord[]> {
    if (!this.program) return [];

    try {
      const user = new PublicKey(userAddress);

      // Buscar todos los mensajes donde el usuario es sender o recipient
      const messages = await this.program.account.messageAccount.all([
        {
          memcmp: {
            offset: 8, // Offset para el campo sender
            bytes: user.toBase58(),
          },
        },
      ]);

      return messages.map(msg => ({
        sender: msg.account.sender,
        recipient: msg.account.recipient,
        messageHash: msg.account.messageHash,
        timestamp: msg.account.timestamp.toNumber(),
        amountPaid: msg.account.amountPaid.toNumber(),
        feePaid: msg.account.feePaid.toNumber(),
      }));
    } catch (error) {
      console.error('Error obteniendo historial:', error);
      return [];
    }
  }

  /**
   * Obtiene el balance de SOL de una dirección
   */
  async getBalance(address: string): Promise<number> {
    try {
      const publicKey = new PublicKey(address);
      const balance = await this.connection.getBalance(publicKey);
      return balance / LAMPORTS_PER_SOL;
    } catch (error) {
      console.error('Error obteniendo balance:', error);
      return 0;
    }
  }

  /**
   * Convierte lamports a SOL
   */
  lamportsToSol(lamports: number): number {
    return lamports / LAMPORTS_PER_SOL;
  }

  /**
   * Convierte SOL a lamports
   */
  solToLamports(sol: number): number {
    return sol * LAMPORTS_PER_SOL;
  }
}

// Instancia singleton del servicio
export const solanaMessagingService = new SolanaMessagingService();