import { useState, useEffect, useCallback } from 'react';
import { PublicKey, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { Alert } from 'react-native';
import { useSimpleWallet } from './useSimpleWallet';
import { solanaProgram } from '../services/solanaProgram';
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

export interface AccessPass {
  buyer: string;
  creator: string;
  pricePaid: number;
  pricePaidInSol: number;
  purchasedAt: Date;
  isActive: boolean;
}

export const usePaidMessaging = () => {
  const {
    isConnected,
    address,
    balance,
    connectWallet,
    disconnectWallet,
    formatSol
  } = useSimpleWallet();

  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isCreatingProfile, setIsCreatingProfile] = useState(false);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [creatorProfile, setCreatorProfile] = useState<CreatorProfile | null>(null);
  const [accessPasses, setAccessPasses] = useState<AccessPass[]>([]);

  // Configurar el programa cuando se conecta la wallet
  useEffect(() => {
    if (isConnected && address) {
      // Aquí necesitarías configurar el programa con el wallet del usuario
      // solanaProgram.setWallet(userWallet);
      console.log('🔗 Wallet connected, program ready');
      loadCreatorProfile();
    }
  }, [isConnected, address]);

  // Cargar perfil de creador si existe
  const loadCreatorProfile = useCallback(async () => {
    if (!address) return;

    setIsLoadingProfile(true);
    try {
      const userPubkey = new PublicKey(address);
      const profile = await solanaProgram.getCreatorProfile(userPubkey);
      setCreatorProfile(profile);

      if (profile) {
        console.log('✅ Creator profile loaded:', profile.username);
      } else {
        console.log('ℹ️ No creator profile found');
      }
    } catch (error) {
      console.error('❌ Error loading creator profile:', error);
    } finally {
      setIsLoadingProfile(false);
    }
  }, [address]);

  // Crear perfil de creador
  const createCreatorProfile = useCallback(async (
    username: string,
    priceInSol: number
  ): Promise<boolean> => {
    if (!address) {
      Alert.alert('Error', 'Wallet no conectada');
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

    setIsCreatingProfile(true);
    try {
      const userPubkey = new PublicKey(address);

      console.log('📝 Creating creator profile...');
      console.log('Username:', username);
      console.log('Price:', priceInSol, 'SOL');

      const tx = await solanaProgram.createCreatorProfile(
        userPubkey,
        priceInSol,
        username
      );

      console.log('✅ Creator profile created successfully!');
      console.log('Transaction:', tx);

      // Recargar el perfil
      await loadCreatorProfile();

      Alert.alert(
        'Perfil Creado',
        `Tu perfil de creador ha sido creado exitosamente.\nPrecio: ${priceInSol} SOL\nUsername: ${username}`
      );

      return true;
    } catch (error: any) {
      console.error('❌ Error creating creator profile:', error);

      let errorMessage = 'Error al crear el perfil de creador';
      if (error.message?.includes('insufficient')) {
        errorMessage = 'Saldo insuficiente para crear el perfil';
      } else if (error.message?.includes('already in use')) {
        errorMessage = 'Ya tienes un perfil de creador';
      }

      Alert.alert('Error', errorMessage);
      return false;
    } finally {
      setIsCreatingProfile(false);
    }
  }, [address, loadCreatorProfile]);

  // Comprar acceso a un creador
  const purchaseAccess = useCallback(async (
    creatorAddress: string
  ): Promise<boolean> => {
    if (!address) {
      Alert.alert('Error', 'Wallet no conectada');
      return false;
    }

    setIsPurchasing(true);
    try {
      const buyerPubkey = new PublicKey(address);
      const creatorPubkey = new PublicKey(creatorAddress);

      // Obtener información del creador
      const creatorProfile = await solanaProgram.getCreatorProfile(creatorPubkey);
      if (!creatorProfile) {
        Alert.alert('Error', 'Perfil de creador no encontrado');
        return false;
      }

      if (!creatorProfile.isActive) {
        Alert.alert('Error', 'El perfil del creador está inactivo');
        return false;
      }

      console.log('💰 Purchasing access...');
      console.log('Creator:', creatorProfile.username);
      console.log('Price:', creatorProfile.priceInSol, 'SOL');

      // Verificar si ya tiene acceso
      const existingAccess = await solanaProgram.checkAccess(buyerPubkey, creatorPubkey);
      if (existingAccess) {
        Alert.alert('Info', 'Ya tienes acceso a este creador');
        return true;
      }

      // Verificar balance suficiente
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

      console.log('✅ Access purchased successfully!');
      console.log('Transaction:', tx);

      Alert.alert(
        'Acceso Comprado',
        `Has comprado acceso a ${creatorProfile.username} por ${creatorProfile.priceInSol} SOL`
      );

      return true;
    } catch (error: any) {
      console.error('❌ Error purchasing access:', error);

      let errorMessage = 'Error al comprar acceso';
      if (error.message?.includes('insufficient')) {
        errorMessage = 'Saldo insuficiente para la compra';
      }

      Alert.alert('Error', errorMessage);
      return false;
    } finally {
      setIsPurchasing(false);
    }
  }, [address, balance]);

  // Verificar acceso a un creador
  const checkAccess = useCallback(async (creatorAddress: string): Promise<boolean> => {
    if (!address) return false;

    try {
      const buyerPubkey = new PublicKey(address);
      const creatorPubkey = new PublicKey(creatorAddress);

      return await solanaProgram.checkAccess(buyerPubkey, creatorPubkey);
    } catch (error) {
      console.error('Error checking access:', error);
      return false;
    }
  }, [address]);

  // Obtener información de un creador
  const getCreatorInfo = useCallback(async (creatorAddress: string): Promise<CreatorProfile | null> => {
    try {
      const creatorPubkey = new PublicKey(creatorAddress);
      return await solanaProgram.getCreatorProfile(creatorPubkey);
    } catch (error) {
      console.error('Error getting creator info:', error);
      return null;
    }
  }, []);

  // Verificar si puede enviar mensaje (tiene acceso O son contactos mutuos)
  const canSendMessage = useCallback(async (recipientAddress: string): Promise<{
    canSend: boolean;
    reason: string;
    requiresPayment: boolean;
    creatorInfo?: CreatorProfile;
  }> => {
    if (!address) {
      return {
        canSend: false,
        reason: 'Wallet no conectada',
        requiresPayment: false
      };
    }

    try {
      // Si es el mismo usuario, puede enviarse mensajes
      if (address === recipientAddress) {
        return {
          canSend: true,
          reason: 'Mismo usuario',
          requiresPayment: false
        };
      }

      // Verificar si ya tiene acceso comprado
      const hasAccess = await checkAccess(recipientAddress);
      if (hasAccess) {
        return {
          canSend: true,
          reason: 'Acceso comprado',
          requiresPayment: false
        };
      }

      // Verificar si el destinatario es un creador
      const creatorInfo = await getCreatorInfo(recipientAddress);
      if (creatorInfo && creatorInfo.isActive) {
        return {
          canSend: false,
          reason: `Necesitas comprar acceso a ${creatorInfo.username} por ${creatorInfo.priceInSol} SOL`,
          requiresPayment: true,
          creatorInfo
        };
      }

      // Verificar si son contactos mutuos (implementar lógica de contactos)
      // Por ahora, permitir mensajes gratis a usuarios que no son creadores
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
  }, [address, checkAccess, getCreatorInfo]);

  return {
    // Wallet state
    isConnected,
    address,
    balance,
    connectWallet,
    disconnectWallet,
    formatSol,

    // Creator profile
    creatorProfile,
    isLoadingProfile,
    isCreatingProfile,
    createCreatorProfile,
    loadCreatorProfile,

    // Access management
    isPurchasing,
    purchaseAccess,
    checkAccess,
    getCreatorInfo,

    // Messaging permissions
    canSendMessage,

    // Utils
    isCreator: !!creatorProfile,
    canReceivePaidMessages: !!creatorProfile?.isActive,
  };
};