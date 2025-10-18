import { useState, useEffect, useCallback } from 'react';
import { PublicKey, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { Alert } from 'react-native';
import { useSimpleWallet } from './useSimpleWallet';
import { solanaProgram } from '../services/solanaProgram';
import { AuthService, User } from '../services/authService';
import { PLATFORM_WALLET } from '../config/solanaConfig';

export interface CreatorProfile {
  creator: string;
  price: number;
  priceInSol: number;
  username: string;
  totalSales: number;
  totalEarned: number;
  totalEarnedInSol: number;
  createdAt: Date;
  isActive: boolean;
}

export interface CompleteSystemState {
  // Wallet state
  isConnected: boolean;
  address: string | null;
  balance: number;
  isConnecting: boolean;

  // User state (Database)
  currentUser: User | null;
  isCheckingUser: boolean;
  isRegistering: boolean;

  // Creator state (Smart Contract)
  creatorProfile: CreatorProfile | null;
  isLoadingProfile: boolean;
  isCreatingProfile: boolean;

  // Access state
  isPurchasing: boolean;
}

export const useCompleteSystem = () => {
  // Wallet connection
  const {
    isConnected,
    address,
    balance,
    isConnecting,
    connectWallet: connectSimpleWallet,
    disconnectWallet: disconnectSimpleWallet,
    formatSol
  } = useSimpleWallet();

  // System state
  const [systemState, setSystemState] = useState<CompleteSystemState>({
    isConnected: false,
    address: null,
    balance: 0,
    isConnecting: false,
    currentUser: null,
    isCheckingUser: false,
    isRegistering: false,
    creatorProfile: null,
    isLoadingProfile: false,
    isCreatingProfile: false,
    isPurchasing: false,
  });

  // Update wallet state when simple wallet changes
  useEffect(() => {
    setSystemState(prev => ({
      ...prev,
      isConnected,
      address,
      balance,
      isConnecting
    }));
  }, [isConnected, address, balance, isConnecting]);

  // Check user status when wallet connects
  useEffect(() => {
    const checkUserStatus = async () => {
      if (isConnected && address) {
        console.log('🔍 Verificando estado del usuario en la base de datos...');
        setSystemState(prev => ({ ...prev, isCheckingUser: true }));

        try {
          // Check if user exists in database
          const existingUser = await AuthService.getUserByWalletAddress(address);

          if (existingUser) {
            // User exists - update last login and load creator profile
            await AuthService.updateLastLogin(address);
            setSystemState(prev => ({ ...prev, currentUser: existingUser }));
            console.log('✅ Usuario existente autenticado:', existingUser.username);

            // Load creator profile from smart contract
            await loadCreatorProfile(address);
          } else {
            // New user - needs registration
            setSystemState(prev => ({ ...prev, currentUser: null }));
            console.log('ℹ️ Nuevo usuario, requiere registro');
          }
        } catch (error) {
          console.error('❌ Error verificando estado del usuario:', error);
          Alert.alert('Error', 'Error al verificar el estado del usuario');
        } finally {
          setSystemState(prev => ({ ...prev, isCheckingUser: false }));
        }
      } else {
        // No wallet connected - clear all state
        setSystemState(prev => ({
          ...prev,
          currentUser: null,
          creatorProfile: null
        }));
      }
    };

    checkUserStatus();
  }, [isConnected, address]);

  // Load creator profile from smart contract
  const loadCreatorProfile = useCallback(async (walletAddress?: string) => {
    const targetAddress = walletAddress || address;
    if (!targetAddress) return;

    console.log('📋 Cargando perfil de creador desde smart contract...');
    setSystemState(prev => ({ ...prev, isLoadingProfile: true }));

    try {
      const userPubkey = new PublicKey(targetAddress);
      const profile = await solanaProgram.getCreatorProfile(userPubkey);
      setSystemState(prev => ({ ...prev, creatorProfile: profile }));

      if (profile) {
        console.log('✅ Perfil de creador cargado:', profile.username);
      } else {
        console.log('ℹ️ No se encontró perfil de creador');
      }
    } catch (error) {
      console.error('❌ Error cargando perfil de creador:', error);
    } finally {
      setSystemState(prev => ({ ...prev, isLoadingProfile: false }));
    }
  }, [address]);

  // Connect wallet
  const connectWallet = useCallback(async () => {
    console.log('🔗 Iniciando conexión completa del sistema...');
    try {
      await connectSimpleWallet();
      console.log('✅ Wallet conectada exitosamente');
    } catch (error) {
      console.error('❌ Error conectando wallet:', error);
      throw error;
    }
  }, [connectSimpleWallet]);

  // Disconnect wallet and clear all state
  const disconnectWallet = useCallback(async () => {
    console.log('🔌 Desconectando sistema completo...');
    try {
      await disconnectSimpleWallet();
      setSystemState(prev => ({
        ...prev,
        currentUser: null,
        creatorProfile: null
      }));
      console.log('✅ Sistema desconectado completamente');
    } catch (error) {
      console.error('❌ Error desconectando:', error);
    }
  }, [disconnectSimpleWallet]);

  // Register new user in database
  const registerUser = useCallback(async (username: string): Promise<boolean> => {
    if (!address) {
      Alert.alert('Error', 'Wallet no conectada');
      return false;
    }

    if (username.trim().length < 3) {
      Alert.alert('Error', 'El nombre de usuario debe tener al menos 3 caracteres');
      return false;
    }

    console.log('📝 Registrando nuevo usuario en la base de datos...');
    setSystemState(prev => ({ ...prev, isRegistering: true }));

    try {
      // Check username availability
      const isAvailable = await AuthService.isUsernameAvailable(username.trim());
      if (!isAvailable) {
        Alert.alert('Error', 'El nombre de usuario no está disponible');
        return false;
      }

      // Register user in database
      const newUser = await AuthService.registerUser(address, username.trim());
      setSystemState(prev => ({ ...prev, currentUser: newUser }));

      console.log('✅ Usuario registrado exitosamente:', newUser.username);
      Alert.alert(
        'Registro Exitoso',
        `¡Bienvenido ${newUser.username}! Tu UUID es: ${newUser.id}`
      );

      return true;
    } catch (error) {
      console.error('❌ Error registrando usuario:', error);
      Alert.alert('Error', 'Error al registrar usuario. Intenta de nuevo.');
      return false;
    } finally {
      setSystemState(prev => ({ ...prev, isRegistering: false }));
    }
  }, [address]);

  // Create creator profile in smart contract
  const createCreatorProfile = useCallback(async (
    username: string,
    priceInSol: number
  ): Promise<boolean> => {
    if (!address || !systemState.currentUser) {
      Alert.alert('Error', 'Usuario no autenticado');
      return false;
    }

    if (username.length > 32) {
      Alert.alert('Error', 'El nombre de usuario debe tener máximo 32 caracteres');
      return false;
    }

    if (priceInSol <= 0) {
      Alert.alert('Error', 'El precio debe ser mayor a 0');
      return false;
    }

    console.log('🎨 Creando perfil de creador en smart contract...');
    setSystemState(prev => ({ ...prev, isCreatingProfile: true }));

    try {
      const userPubkey = new PublicKey(address);

      console.log('📝 Datos del perfil:');
      console.log('- Username:', username);
      console.log('- Precio:', priceInSol, 'SOL');
      console.log('- Wallet:', address);

      const tx = await solanaProgram.createCreatorProfile(
        userPubkey,
        priceInSol,
        username
      );

      console.log('✅ Perfil de creador creado exitosamente!');
      console.log('Transaction:', tx);

      // Reload creator profile
      await loadCreatorProfile();

      Alert.alert(
        'Perfil Creado',
        `Tu perfil de creador ha sido creado exitosamente.\nPrecio: ${priceInSol} SOL\nUsername: ${username}`
      );

      return true;
    } catch (error: any) {
      console.error('❌ Error creando perfil de creador:', error);

      let errorMessage = 'Error al crear el perfil de creador';
      if (error.message?.includes('insufficient')) {
        errorMessage = 'Saldo insuficiente para crear el perfil';
      } else if (error.message?.includes('already in use')) {
        errorMessage = 'Ya tienes un perfil de creador';
      }

      Alert.alert('Error', errorMessage);
      return false;
    } finally {
      setSystemState(prev => ({ ...prev, isCreatingProfile: false }));
    }
  }, [address, systemState.currentUser, loadCreatorProfile]);

  // Purchase access to creator
  const purchaseAccess = useCallback(async (
    creatorAddress: string
  ): Promise<boolean> => {
    if (!address || !systemState.currentUser) {
      Alert.alert('Error', 'Usuario no autenticado');
      return false;
    }

    console.log('💰 Comprando acceso a creador...');
    setSystemState(prev => ({ ...prev, isPurchasing: true }));

    try {
      const buyerPubkey = new PublicKey(address);
      const creatorPubkey = new PublicKey(creatorAddress);

      // Get creator profile
      const creatorProfile = await solanaProgram.getCreatorProfile(creatorPubkey);
      if (!creatorProfile) {
        Alert.alert('Error', 'Perfil de creador no encontrado');
        return false;
      }

      if (!creatorProfile.isActive) {
        Alert.alert('Error', 'El perfil del creador está inactivo');
        return false;
      }

      console.log('💰 Comprando acceso a:', creatorProfile.username);
      console.log('Precio:', creatorProfile.priceInSol, 'SOL');

      // Check if already has access
      const existingAccess = await solanaProgram.checkAccess(buyerPubkey, creatorPubkey);
      if (existingAccess) {
        Alert.alert('Info', 'Ya tienes acceso a este creador');
        return true;
      }

      // Check sufficient balance
      if (balance < creatorProfile.priceInSol) {
        Alert.alert(
          'Saldo Insuficiente',
          `Necesitas ${creatorProfile.priceInSol} SOL pero solo tienes ${balance.toFixed(4)} SOL`
        );
        return false;
      }

      const tx = await solanaProgram.purchaseAccess(
        buyerPubkey,
        creatorPubkey,
        PLATFORM_WALLET
      );

      console.log('✅ Acceso comprado exitosamente!');
      console.log('Transaction:', tx);

      Alert.alert(
        'Acceso Comprado',
        `Has comprado acceso a ${creatorProfile.username} por ${creatorProfile.priceInSol} SOL`
      );

      return true;
    } catch (error: any) {
      console.error('❌ Error comprando acceso:', error);

      let errorMessage = 'Error al comprar acceso';
      if (error.message?.includes('insufficient')) {
        errorMessage = 'Saldo insuficiente para la compra';
      }

      Alert.alert('Error', errorMessage);
      return false;
    } finally {
      setSystemState(prev => ({ ...prev, isPurchasing: false }));
    }
  }, [address, systemState.currentUser, balance]);

  // Check if user can send message to someone
  const canSendMessage = useCallback(async (recipientAddress: string): Promise<{
    canSend: boolean;
    reason: string;
    requiresPayment: boolean;
    creatorInfo?: CreatorProfile;
  }> => {
    if (!address || !systemState.currentUser) {
      return {
        canSend: false,
        reason: 'Usuario no autenticado',
        requiresPayment: false
      };
    }

    try {
      // Same user
      if (address === recipientAddress) {
        return {
          canSend: true,
          reason: 'Mismo usuario',
          requiresPayment: false
        };
      }

      // Check if already has access
      const buyerPubkey = new PublicKey(address);
      const creatorPubkey = new PublicKey(recipientAddress);
      const hasAccess = await solanaProgram.checkAccess(buyerPubkey, creatorPubkey);

      if (hasAccess) {
        return {
          canSend: true,
          reason: 'Acceso comprado',
          requiresPayment: false
        };
      }

      // Check if recipient is a creator
      const creatorInfo = await solanaProgram.getCreatorProfile(creatorPubkey);
      if (creatorInfo && creatorInfo.isActive) {
        return {
          canSend: false,
          reason: `Necesitas comprar acceso a ${creatorInfo.username} por ${creatorInfo.priceInSol} SOL`,
          requiresPayment: true,
          creatorInfo
        };
      }

      // Regular user (not a creator)
      return {
        canSend: true,
        reason: 'Usuario libre (no es creador)',
        requiresPayment: false
      };

    } catch (error) {
      console.error('Error checking message permissions:', error);
      return {
        canSend: false,
        reason: 'Error verificando permisos',
        requiresPayment: false
      };
    }
  }, [address, systemState.currentUser]);

  return {
    // Combined state
    ...systemState,

    // Wallet functions
    connectWallet,
    disconnectWallet,
    formatSol,

    // User functions (Database)
    registerUser,
    isAuthenticated: !!systemState.currentUser,

    // Creator functions (Smart Contract)
    createCreatorProfile,
    loadCreatorProfile,
    isCreator: !!systemState.creatorProfile,
    canReceivePaidMessages: !!systemState.creatorProfile?.isActive,

    // Access functions
    purchaseAccess,
    canSendMessage,

    // Status helpers
    isFullyConnected: isConnected && !!systemState.currentUser,
    needsRegistration: isConnected && !systemState.currentUser && !systemState.isCheckingUser,
    isLoading: systemState.isCheckingUser || systemState.isLoadingProfile || isConnecting,
  };
};