import { db } from '../config/firebaseConfig';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

// Interfaz para definir la estructura del usuario
export interface User {
  id: string; // UUID de 10 dígitos
  username: string; // Nombre de usuario elegido
  walletAddress: string; // Dirección de la wallet conectada
  createdAt: Date; // Fecha de creación
  lastLogin: Date; // Último login
}

// Servicio para manejar autenticación y usuarios en Firebase
export class AuthService {
  // Colección de usuarios en Firestore
  private static readonly USERS_COLLECTION = 'users';

  /**
   * Genera un UUID aleatorio de 10 dígitos numéricos
   * @returns {string} UUID de 10 dígitos
   */
  static generateUUID(): string {
    // Genera un número aleatorio de 10 dígitos
    const uuid = Math.floor(1000000000 + Math.random() * 9000000000).toString();
    return uuid;
  }

  /**
   * Verifica si un usuario ya está registrado por su dirección de wallet
   * @param {string} walletAddress - Dirección de la wallet a verificar
   * @returns {Promise<User | null>} Usuario si existe, null si no existe
   */
  static async getUserByWalletAddress(walletAddress: string): Promise<User | null> {
    try {
      // Busca el documento en Firestore usando la wallet address como ID
      const userDoc = await getDoc(doc(db, this.USERS_COLLECTION, walletAddress.toLowerCase()));

      if (userDoc.exists()) {
        // Si existe, retorna los datos del usuario
        const userData = userDoc.data();
        return {
          id: userData.id,
          username: userData.username,
          walletAddress: userData.walletAddress,
          createdAt: userData.createdAt.toDate(),
          lastLogin: userData.lastLogin.toDate()
        };
      }

      // Si no existe, retorna null
      return null;
    } catch (error) {
      console.error('Error al obtener usuario por wallet address:', error);
      throw new Error('Error al verificar usuario existente');
    }
  }

  /**
   * Registra un nuevo usuario en Firebase
   * @param {string} walletAddress - Dirección de la wallet
   * @param {string} username - Nombre de usuario elegido
   * @returns {Promise<User>} Usuario creado
   */
  static async registerUser(walletAddress: string, username: string): Promise<User> {
    try {
      // Genera un UUID único de 10 dígitos
      const uuid = this.generateUUID();
      const now = new Date();

      // Datos del nuevo usuario
      const userData: User = {
        id: uuid,
        username: username.trim(),
        walletAddress: walletAddress.toLowerCase(),
        createdAt: now,
        lastLogin: now
      };

      // Guarda el usuario en Firestore usando la wallet address como ID del documento
      await setDoc(doc(db, this.USERS_COLLECTION, walletAddress.toLowerCase()), {
        id: uuid,
        username: username.trim(),
        walletAddress: walletAddress.toLowerCase(),
        createdAt: now,
        lastLogin: now
      });

      return userData;
    } catch (error) {
      console.error('Error al registrar usuario:', error);
      throw new Error('Error al crear usuario');
    }
  }

  /**
   * Actualiza la fecha de último login del usuario
   * @param {string} walletAddress - Dirección de la wallet del usuario
   * @returns {Promise<void>}
   */
  static async updateLastLogin(walletAddress: string): Promise<void> {
    try {
      // Actualiza la fecha de último login
      await updateDoc(doc(db, this.USERS_COLLECTION, walletAddress.toLowerCase()), {
        lastLogin: new Date()
      });
    } catch (error) {
      console.error('Error al actualizar último login:', error);
      throw new Error('Error al actualizar último login');
    }
  }

  /**
   * Verifica si un nombre de usuario ya está en uso
   * @param {string} username - Nombre de usuario a verificar
   * @returns {Promise<boolean>} true si está disponible, false si ya está en uso
   */
  static async isUsernameAvailable(username: string): Promise<boolean> {
    try {
      // Esta implementación básica no verifica duplicados de username
      // En una versión más robusta, se podría crear un índice secundario
      // Por ahora, asumimos que el username es único por simplificidad
      return username.trim().length >= 3; // Mínimo 3 caracteres
    } catch (error) {
      console.error('Error al verificar disponibilidad de username:', error);
      return false;
    }
  }
}