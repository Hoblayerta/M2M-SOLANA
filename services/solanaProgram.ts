import {
  Connection,
  PublicKey,
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
  TransactionInstruction,
} from '@solana/web3.js';
import { BN, Program, AnchorProvider, Idl, web3 } from '@project-serum/anchor';
import { PROGRAM_ID, PLATFORM_WALLET, PROGRAM_CONFIG } from '../config/solanaConfig';

// IDL del programa (estructura de las instrucciones)
const IDL: Idl = {
  version: "0.1.0",
  name: "paid_access",
  instructions: [
    {
      name: "initialize",
      accounts: [
        { name: "config", isMut: true, isSigner: false },
        { name: "platformWallet", isMut: false, isSigner: false },
        { name: "authority", isMut: true, isSigner: true },
        { name: "systemProgram", isMut: false, isSigner: false }
      ],
      args: [
        { name: "platformFeeBps", type: "u16" }
      ]
    },
    {
      name: "createCreatorProfile",
      accounts: [
        { name: "config", isMut: true, isSigner: false },
        { name: "creatorProfile", isMut: true, isSigner: false },
        { name: "creator", isMut: true, isSigner: true },
        { name: "systemProgram", isMut: false, isSigner: false }
      ],
      args: [
        { name: "priceInLamports", type: "u64" },
        { name: "username", type: "string" }
      ]
    },
    {
      name: "purchaseAccess",
      accounts: [
        { name: "config", isMut: true, isSigner: false },
        { name: "creatorProfile", isMut: true, isSigner: false },
        { name: "accessPass", isMut: true, isSigner: false },
        { name: "buyer", isMut: true, isSigner: true },
        { name: "creator", isMut: true, isSigner: false },
        { name: "platformWallet", isMut: true, isSigner: false },
        { name: "systemProgram", isMut: false, isSigner: false }
      ],
      args: []
    },
    {
      name: "checkAccess",
      accounts: [
        { name: "accessPass", isMut: false, isSigner: false },
        { name: "buyer", isMut: false, isSigner: true },
        { name: "creator", isMut: false, isSigner: false }
      ],
      args: []
    }
  ],
  accounts: [
    {
      name: "Config",
      type: {
        kind: "struct",
        fields: [
          { name: "authority", type: "publicKey" },
          { name: "platformWallet", type: "publicKey" },
          { name: "platformFeeBps", type: "u16" },
          { name: "totalCreators", type: "u64" },
          { name: "totalPurchases", type: "u64" }
        ]
      }
    },
    {
      name: "CreatorProfile",
      type: {
        kind: "struct",
        fields: [
          { name: "creator", type: "publicKey" },
          { name: "price", type: "u64" },
          { name: "username", type: "string" },
          { name: "totalSales", type: "u64" },
          { name: "totalEarned", type: "u64" },
          { name: "createdAt", type: "i64" },
          { name: "isActive", type: "bool" }
        ]
      }
    },
    {
      name: "AccessPass",
      type: {
        kind: "struct",
        fields: [
          { name: "buyer", type: "publicKey" },
          { name: "creator", type: "publicKey" },
          { name: "pricePaid", type: "u64" },
          { name: "purchasedAt", type: "i64" },
          { name: "isActive", type: "bool" }
        ]
      }
    }
  ],
  errors: [
    { code: 6000, name: "FeeTooHigh", msg: "El fee de plataforma no puede ser mayor al 10%" },
    { code: 6001, name: "PriceTooLow", msg: "El precio debe ser mayor a 0" },
    { code: 6002, name: "UsernameTooLong", msg: "El nombre de usuario es demasiado largo (max 32 caracteres)" },
    { code: 6003, name: "AccessRevoked", msg: "El acceso ha sido revocado" },
    { code: 6004, name: "CreatorInactive", msg: "El perfil del creador está inactivo" }
  ]
};

export class SolanaProgram {
  private connection: Connection;
  private program: Program;

  constructor() {
    this.connection = new Connection(PROGRAM_CONFIG.rpcUrl, PROGRAM_CONFIG.commitment);
  }

  // Configurar el programa con el wallet del usuario
  setWallet(wallet: any) {
    const provider = new AnchorProvider(this.connection, wallet, {
      commitment: 'confirmed',
    });
    this.program = new Program(IDL, PROGRAM_ID, provider);
  }

  // Obtener PDA para configuración
  getConfigPDA(): [PublicKey, number] {
    return PublicKey.findProgramAddressSync(
      [Buffer.from('config')],
      PROGRAM_ID
    );
  }

  // Obtener PDA para perfil de creador
  getCreatorProfilePDA(creator: PublicKey): [PublicKey, number] {
    return PublicKey.findProgramAddressSync(
      [Buffer.from('creator'), creator.toBuffer()],
      PROGRAM_ID
    );
  }

  // Obtener PDA para pase de acceso
  getAccessPassPDA(buyer: PublicKey, creator: PublicKey): [PublicKey, number] {
    return PublicKey.findProgramAddressSync(
      [Buffer.from('access'), buyer.toBuffer(), creator.toBuffer()],
      PROGRAM_ID
    );
  }

  // Inicializar la plataforma (solo una vez, por el administrador)
  async initialize(
    authority: PublicKey,
    platformWallet: PublicKey,
    platformFeeBps: number = 500 // 5%
  ): Promise<string> {
    const [configPDA] = this.getConfigPDA();

    const tx = await this.program.methods
      .initialize(platformFeeBps)
      .accounts({
        config: configPDA,
        platformWallet,
        authority,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    console.log('✅ Platform initialized with transaction:', tx);
    return tx;
  }

  // Crear perfil de creador
  async createCreatorProfile(
    creator: PublicKey,
    priceInSol: number,
    username: string
  ): Promise<string> {
    const [configPDA] = this.getConfigPDA();
    const [creatorProfilePDA] = this.getCreatorProfilePDA(creator);
    const priceInLamports = Math.floor(priceInSol * LAMPORTS_PER_SOL);

    const tx = await this.program.methods
      .createCreatorProfile(new BN(priceInLamports), username)
      .accounts({
        config: configPDA,
        creatorProfile: creatorProfilePDA,
        creator,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    console.log('✅ Creator profile created with transaction:', tx);
    return tx;
  }

  // Comprar acceso a un creador
  async purchaseAccess(
    buyer: PublicKey,
    creator: PublicKey,
    platformWallet: PublicKey
  ): Promise<string> {
    const [configPDA] = this.getConfigPDA();
    const [creatorProfilePDA] = this.getCreatorProfilePDA(creator);
    const [accessPassPDA] = this.getAccessPassPDA(buyer, creator);

    const tx = await this.program.methods
      .purchaseAccess()
      .accounts({
        config: configPDA,
        creatorProfile: creatorProfilePDA,
        accessPass: accessPassPDA,
        buyer,
        creator,
        platformWallet,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    console.log('✅ Access purchased with transaction:', tx);
    return tx;
  }

  // Verificar si tiene acceso
  async checkAccess(buyer: PublicKey, creator: PublicKey): Promise<boolean> {
    try {
      const [accessPassPDA] = this.getAccessPassPDA(buyer, creator);

      await this.program.methods
        .checkAccess()
        .accounts({
          accessPass: accessPassPDA,
          buyer,
          creator,
        })
        .rpc();

      return true;
    } catch (error) {
      console.log('No access found or access revoked:', error);
      return false;
    }
  }

  // Obtener información del perfil de creador
  async getCreatorProfile(creator: PublicKey): Promise<any> {
    try {
      const [creatorProfilePDA] = this.getCreatorProfilePDA(creator);
      const profileData = await this.program.account.creatorProfile.fetch(creatorProfilePDA);

      return {
        creator: profileData.creator,
        price: profileData.price.toNumber(),
        priceInSol: profileData.price.toNumber() / LAMPORTS_PER_SOL,
        username: profileData.username,
        totalSales: profileData.totalSales.toNumber(),
        totalEarned: profileData.totalEarned.toNumber(),
        totalEarnedInSol: profileData.totalEarned.toNumber() / LAMPORTS_PER_SOL,
        createdAt: new Date(profileData.createdAt.toNumber() * 1000),
        isActive: profileData.isActive,
      };
    } catch (error) {
      console.error('Error fetching creator profile:', error);
      return null;
    }
  }

  // Obtener información del pase de acceso
  async getAccessPass(buyer: PublicKey, creator: PublicKey): Promise<any> {
    try {
      const [accessPassPDA] = this.getAccessPassPDA(buyer, creator);
      const passData = await this.program.account.accessPass.fetch(accessPassPDA);

      return {
        buyer: passData.buyer,
        creator: passData.creator,
        pricePaid: passData.pricePaid.toNumber(),
        pricePaidInSol: passData.pricePaid.toNumber() / LAMPORTS_PER_SOL,
        purchasedAt: new Date(passData.purchasedAt.toNumber() * 1000),
        isActive: passData.isActive,
      };
    } catch (error) {
      console.error('Error fetching access pass:', error);
      return null;
    }
  }

  // Obtener configuración de la plataforma
  async getConfig(): Promise<any> {
    try {
      const [configPDA] = this.getConfigPDA();
      const configData = await this.program.account.config.fetch(configPDA);

      return {
        authority: configData.authority,
        platformWallet: configData.platformWallet,
        platformFeeBps: configData.platformFeeBps,
        platformFeePercent: configData.platformFeeBps / 100,
        totalCreators: configData.totalCreators.toNumber(),
        totalPurchases: configData.totalPurchases.toNumber(),
      };
    } catch (error) {
      console.error('Error fetching config:', error);
      return null;
    }
  }

  // Formatear SOL
  formatSol(lamports: number): string {
    return `${(lamports / LAMPORTS_PER_SOL).toFixed(4)} SOL`;
  }

  // Obtener balance
  async getBalance(address: PublicKey): Promise<number> {
    return await this.connection.getBalance(address);
  }
}

// Instancia global del programa
export const solanaProgram = new SolanaProgram();