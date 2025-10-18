import { db } from '../config/firebaseConfig';
import {
  collection,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  query,
  where,
  getDocs,
  updateDoc,
  onSnapshot,
  Unsubscribe
} from 'firebase/firestore';
import { Contact, ContactRequest, ContactRequestStatus } from '../types/chat.types';
import { User } from './authService';

/**
 * Servicio para gestionar contactos y relaciones entre usuarios
 * Maneja las solicitudes de contacto y verifica relaciones mutuas
 */
export class ContactService {
  // Nombre de las colecciones en Firestore
  private static readonly CONTACTS_COLLECTION = 'contacts';           // Colección de contactos aceptados
  private static readonly CONTACT_REQUESTS_COLLECTION = 'contactRequests'; // Colección de solicitudes pendientes
  private static readonly USERS_COLLECTION = 'users';                 // Colección de usuarios

  /**
   * Busca un usuario por UUID o username
   * @param {string} identifier - UUID o username del usuario a buscar
   * @returns {Promise<User | null>} Usuario encontrado o null
   */
  static async findUserByIdentifier(identifier: string): Promise<User | null> {
    try {
      // Primero intenta buscar por UUID
      const usersRef = collection(db, this.USERS_COLLECTION);
      const uuidQuery = query(usersRef, where('id', '==', identifier));
      const uuidSnapshot = await getDocs(uuidQuery);

      if (!uuidSnapshot.empty) {
        // Si encuentra por UUID, retorna el usuario
        const userData = uuidSnapshot.docs[0].data();
        return {
          id: userData.id,
          username: userData.username,
          walletAddress: userData.walletAddress,
          createdAt: userData.createdAt.toDate(),
          lastLogin: userData.lastLogin.toDate()
        };
      }

      // Si no encuentra por UUID, intenta buscar por username
      const usernameQuery = query(usersRef, where('username', '==', identifier));
      const usernameSnapshot = await getDocs(usernameQuery);

      if (!usernameSnapshot.empty) {
        // Si encuentra por username, retorna el usuario
        const userData = usernameSnapshot.docs[0].data();
        return {
          id: userData.id,
          username: userData.username,
          walletAddress: userData.walletAddress,
          createdAt: userData.createdAt.toDate(),
          lastLogin: userData.lastLogin.toDate()
        };
      }

      // Si no encuentra por ninguno de los dos, retorna null
      return null;
    } catch (error) {
      console.error('Error al buscar usuario:', error);
      throw new Error('Error al buscar usuario');
    }
  }

  /**
   * Envía una solicitud de contacto a otro usuario
   * @param {string} fromUserId - UUID del usuario que envía la solicitud
   * @param {User} fromUser - Datos completos del usuario que envía
   * @param {User} toUser - Datos completos del usuario que recibe
   * @returns {Promise<ContactRequest>} Solicitud de contacto creada
   */
  static async sendContactRequest(
    fromUserId: string,
    fromUser: User,
    toUser: User
  ): Promise<ContactRequest> {
    try {
      // Verifica que no se esté intentando agregar a sí mismo
      if (fromUserId === toUser.id) {
        throw new Error('No puedes agregarte a ti mismo como contacto');
      }

      // Verifica si ya existe una solicitud pendiente en cualquier dirección
      const existingRequest = await this.getExistingRequest(fromUserId, toUser.id);
      if (existingRequest) {
        throw new Error('Ya existe una solicitud de contacto con este usuario');
      }

      // Verifica si ya son contactos
      const areContacts = await this.areUsersContacts(fromUserId, toUser.id);
      if (areContacts) {
        throw new Error('Este usuario ya es tu contacto');
      }

      // Crea el ID de la solicitud (combinación de ambos UUIDs ordenados alfabéticamente)
      const requestId = [fromUserId, toUser.id].sort().join('_');
      const now = new Date();

      // Datos de la solicitud de contacto
      const requestData: ContactRequest = {
        id: requestId,
        fromUserId: fromUser.id,
        fromUsername: fromUser.username,
        fromWalletAddress: fromUser.walletAddress,
        toUserId: toUser.id,
        toUsername: toUser.username,
        toWalletAddress: toUser.walletAddress,
        status: ContactRequestStatus.PENDING,
        createdAt: now
      };

      // Guarda la solicitud en Firestore
      await setDoc(doc(db, this.CONTACT_REQUESTS_COLLECTION, requestId), {
        ...requestData,
        createdAt: now
      });

      return requestData;
    } catch (error) {
      console.error('Error al enviar solicitud de contacto:', error);
      throw error;
    }
  }

  /**
   * Verifica si existe una solicitud pendiente entre dos usuarios
   * @param {string} userId1 - UUID del primer usuario
   * @param {string} userId2 - UUID del segundo usuario
   * @returns {Promise<ContactRequest | null>} Solicitud existente o null
   */
  static async getExistingRequest(
    userId1: string,
    userId2: string
  ): Promise<ContactRequest | null> {
    try {
      // Genera el ID de la solicitud
      const requestId = [userId1, userId2].sort().join('_');
      const requestDoc = await getDoc(doc(db, this.CONTACT_REQUESTS_COLLECTION, requestId));

      if (requestDoc.exists()) {
        const data = requestDoc.data();
        return {
          id: data.id,
          fromUserId: data.fromUserId,
          fromUsername: data.fromUsername,
          fromWalletAddress: data.fromWalletAddress,
          toUserId: data.toUserId,
          toUsername: data.toUsername,
          toWalletAddress: data.toWalletAddress,
          status: data.status,
          createdAt: data.createdAt.toDate()
        };
      }

      return null;
    } catch (error) {
      console.error('Error al verificar solicitud existente:', error);
      throw new Error('Error al verificar solicitud de contacto');
    }
  }

  /**
   * Acepta una solicitud de contacto y crea la relación mutua
   * @param {string} requestId - ID de la solicitud a aceptar
   * @param {string} currentUserId - UUID del usuario que acepta
   * @returns {Promise<void>}
   */
  static async acceptContactRequest(requestId: string, currentUserId: string): Promise<void> {
    try {
      // Obtiene los datos de la solicitud
      const requestDoc = await getDoc(doc(db, this.CONTACT_REQUESTS_COLLECTION, requestId));

      if (!requestDoc.exists()) {
        throw new Error('Solicitud de contacto no encontrada');
      }

      const requestData = requestDoc.data();

      // Verifica que el usuario actual sea el receptor de la solicitud
      if (requestData.toUserId !== currentUserId) {
        throw new Error('No tienes permisos para aceptar esta solicitud');
      }

      const now = new Date();

      // Crea el contacto en ambas direcciones (relación mutua)
      // Contacto del usuario 1 hacia el usuario 2
      await setDoc(doc(db, this.CONTACTS_COLLECTION, `${requestData.fromUserId}_${requestData.toUserId}`), {
        id: requestData.toUserId,
        username: requestData.toUsername,
        walletAddress: requestData.toWalletAddress,
        status: ContactRequestStatus.ACCEPTED,
        addedAt: now,
        ownerId: requestData.fromUserId
      });

      // Contacto del usuario 2 hacia el usuario 1
      await setDoc(doc(db, this.CONTACTS_COLLECTION, `${requestData.toUserId}_${requestData.fromUserId}`), {
        id: requestData.fromUserId,
        username: requestData.fromUsername,
        walletAddress: requestData.fromWalletAddress,
        status: ContactRequestStatus.ACCEPTED,
        addedAt: now,
        ownerId: requestData.toUserId
      });

      // Actualiza el estado de la solicitud
      await updateDoc(doc(db, this.CONTACT_REQUESTS_COLLECTION, requestId), {
        status: ContactRequestStatus.ACCEPTED
      });

      console.log('Solicitud de contacto aceptada exitosamente');
    } catch (error) {
      console.error('Error al aceptar solicitud de contacto:', error);
      throw error;
    }
  }

  /**
   * Rechaza una solicitud de contacto
   * @param {string} requestId - ID de la solicitud a rechazar
   * @param {string} currentUserId - UUID del usuario que rechaza
   * @returns {Promise<void>}
   */
  static async rejectContactRequest(requestId: string, currentUserId: string): Promise<void> {
    try {
      // Obtiene los datos de la solicitud
      const requestDoc = await getDoc(doc(db, this.CONTACT_REQUESTS_COLLECTION, requestId));

      if (!requestDoc.exists()) {
        throw new Error('Solicitud de contacto no encontrada');
      }

      const requestData = requestDoc.data();

      // Verifica que el usuario actual sea el receptor de la solicitud
      if (requestData.toUserId !== currentUserId) {
        throw new Error('No tienes permisos para rechazar esta solicitud');
      }

      // Actualiza el estado de la solicitud a rechazada
      await updateDoc(doc(db, this.CONTACT_REQUESTS_COLLECTION, requestId), {
        status: ContactRequestStatus.REJECTED
      });

      console.log('Solicitud de contacto rechazada');
    } catch (error) {
      console.error('Error al rechazar solicitud de contacto:', error);
      throw error;
    }
  }

  /**
   * Obtiene todas las solicitudes pendientes recibidas por un usuario
   * @param {string} userId - UUID del usuario
   * @returns {Promise<ContactRequest[]>} Array de solicitudes pendientes
   */
  static async getPendingRequests(userId: string): Promise<ContactRequest[]> {
    try {
      // Query para obtener solicitudes donde el usuario es el receptor y están pendientes
      const requestsRef = collection(db, this.CONTACT_REQUESTS_COLLECTION);
      const q = query(
        requestsRef,
        where('toUserId', '==', userId),
        where('status', '==', ContactRequestStatus.PENDING)
      );

      const snapshot = await getDocs(q);
      const requests: ContactRequest[] = [];

      snapshot.forEach((doc) => {
        const data = doc.data();
        requests.push({
          id: data.id,
          fromUserId: data.fromUserId,
          fromUsername: data.fromUsername,
          fromWalletAddress: data.fromWalletAddress,
          toUserId: data.toUserId,
          toUsername: data.toUsername,
          toWalletAddress: data.toWalletAddress,
          status: data.status,
          createdAt: data.createdAt.toDate()
        });
      });

      return requests;
    } catch (error) {
      console.error('Error al obtener solicitudes pendientes:', error);
      throw new Error('Error al obtener solicitudes pendientes');
    }
  }

  /**
   * Obtiene todos los contactos aceptados de un usuario
   * @param {string} userId - UUID del usuario
   * @returns {Promise<Contact[]>} Array de contactos aceptados
   */
  static async getUserContacts(userId: string): Promise<Contact[]> {
    try {
      // Query para obtener todos los contactos del usuario
      const contactsRef = collection(db, this.CONTACTS_COLLECTION);
      const q = query(contactsRef, where('ownerId', '==', userId));

      const snapshot = await getDocs(q);
      const contacts: Contact[] = [];

      snapshot.forEach((doc) => {
        const data = doc.data();
        contacts.push({
          id: data.id,
          username: data.username,
          walletAddress: data.walletAddress,
          status: data.status,
          addedAt: data.addedAt.toDate()
        });
      });

      // Ordena los contactos por fecha de agregado (más recientes primero)
      contacts.sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime());

      return contacts;
    } catch (error) {
      console.error('Error al obtener contactos:', error);
      throw new Error('Error al obtener lista de contactos');
    }
  }

  /**
   * Verifica si dos usuarios son contactos mutuos
   * @param {string} userId1 - UUID del primer usuario
   * @param {string} userId2 - UUID del segundo usuario
   * @returns {Promise<boolean>} true si son contactos mutuos, false en caso contrario
   */
  static async areUsersContacts(userId1: string, userId2: string): Promise<boolean> {
    try {
      // Verifica si existe el contacto en ambas direcciones
      const contact1Doc = await getDoc(
        doc(db, this.CONTACTS_COLLECTION, `${userId1}_${userId2}`)
      );
      const contact2Doc = await getDoc(
        doc(db, this.CONTACTS_COLLECTION, `${userId2}_${userId1}`)
      );

      // Son contactos mutuos si ambos documentos existen y están aceptados
      return contact1Doc.exists() && contact2Doc.exists();
    } catch (error) {
      console.error('Error al verificar relación de contactos:', error);
      return false;
    }
  }

  /**
   * Agrega un contacto directamente (solo en una dirección - unidireccional)
   * El otro usuario NO tendrá agregado al usuario actual hasta que él también lo agregue
   * @param {string} userId - UUID del usuario que agrega el contacto
   * @param {string} contactId - UUID del contacto a agregar
   * @returns {Promise<void>}
   */
  static async addContact(userId: string, contactId: string): Promise<void> {
    try {
      // Verifica que no se esté intentando agregar a sí mismo
      if (userId === contactId) {
        throw new Error('No puedes agregarte a ti mismo como contacto');
      }

      // Verifica si el usuario ya tiene agregado a este contacto
      const contactDoc = await getDoc(
        doc(db, this.CONTACTS_COLLECTION, `${userId}_${contactId}`)
      );

      if (contactDoc.exists()) {
        console.log('Ya tienes agregado a este usuario');
        return; // No lanzar error, simplemente retornar
      }

      // Obtiene información del contacto
      const contactUser = await this.findUserByIdentifier(contactId);
      if (!contactUser) {
        throw new Error('Usuario no encontrado');
      }

      const now = new Date();

      // Crea el contacto SOLO en UNA dirección (unidireccional)
      // SOLO el usuario que agrega tendrá el contacto en su lista
      await setDoc(doc(db, this.CONTACTS_COLLECTION, `${userId}_${contactId}`), {
        id: contactId,
        username: contactUser.username,
        walletAddress: contactUser.walletAddress,
        status: ContactRequestStatus.ACCEPTED,
        addedAt: now,
        ownerId: userId
      });

      console.log(`Contacto agregado exitosamente (unidireccional): ${userId} agregó a ${contactId}`);
    } catch (error) {
      console.error('Error al agregar contacto:', error);
      throw error;
    }
  }

  /**
   * Elimina un contacto (rompe la relación mutua)
   * @param {string} userId - UUID del usuario que elimina el contacto
   * @param {string} contactId - UUID del contacto a eliminar
   * @returns {Promise<void>}
   */
  static async removeContact(userId: string, contactId: string): Promise<void> {
    try {
      // Elimina la relación en ambas direcciones
      await deleteDoc(doc(db, this.CONTACTS_COLLECTION, `${userId}_${contactId}`));
      await deleteDoc(doc(db, this.CONTACTS_COLLECTION, `${contactId}_${userId}`));

      // También elimina la solicitud de contacto si existe
      const requestId = [userId, contactId].sort().join('_');
      const requestDoc = await getDoc(doc(db, this.CONTACT_REQUESTS_COLLECTION, requestId));

      if (requestDoc.exists()) {
        await deleteDoc(doc(db, this.CONTACT_REQUESTS_COLLECTION, requestId));
      }

      console.log('Contacto eliminado exitosamente');
    } catch (error) {
      console.error('Error al eliminar contacto:', error);
      throw new Error('Error al eliminar contacto');
    }
  }

  /**
   * Suscribe a cambios en tiempo real de los contactos de un usuario
   * @param {string} userId - UUID del usuario
   * @param {(contacts: Contact[]) => void} callback - Función a ejecutar cuando cambien los contactos
   * @returns {Unsubscribe} Función para cancelar la suscripción
   */
  static subscribeToContacts(
    userId: string,
    callback: (contacts: Contact[]) => void
  ): Unsubscribe {
    // Query para escuchar cambios en los contactos del usuario
    const contactsRef = collection(db, this.CONTACTS_COLLECTION);
    const q = query(contactsRef, where('ownerId', '==', userId));

    // Establece el listener de cambios en tiempo real
    return onSnapshot(q, (snapshot) => {
      const contacts: Contact[] = [];

      snapshot.forEach((doc) => {
        const data = doc.data();
        contacts.push({
          id: data.id,
          username: data.username,
          walletAddress: data.walletAddress,
          status: data.status,
          addedAt: data.addedAt.toDate()
        });
      });

      // Ordena los contactos por fecha de agregado
      contacts.sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime());

      // Ejecuta el callback con la lista actualizada
      callback(contacts);
    });
  }

  /**
   * Suscribe a cambios en tiempo real de las solicitudes pendientes
   * @param {string} userId - UUID del usuario
   * @param {(requests: ContactRequest[]) => void} callback - Función a ejecutar cuando cambien las solicitudes
   * @returns {Unsubscribe} Función para cancelar la suscripción
   */
  static subscribeToPendingRequests(
    userId: string,
    callback: (requests: ContactRequest[]) => void
  ): Unsubscribe {
    // Query para escuchar cambios en las solicitudes pendientes
    const requestsRef = collection(db, this.CONTACT_REQUESTS_COLLECTION);
    const q = query(
      requestsRef,
      where('toUserId', '==', userId),
      where('status', '==', ContactRequestStatus.PENDING)
    );

    // Establece el listener de cambios en tiempo real
    return onSnapshot(q, (snapshot) => {
      const requests: ContactRequest[] = [];

      snapshot.forEach((doc) => {
        const data = doc.data();
        requests.push({
          id: data.id,
          fromUserId: data.fromUserId,
          fromUsername: data.fromUsername,
          fromWalletAddress: data.fromWalletAddress,
          toUserId: data.toUserId,
          toUsername: data.toUsername,
          toWalletAddress: data.toWalletAddress,
          status: data.status,
          createdAt: data.createdAt.toDate()
        });
      });

      // Ordena las solicitudes por fecha de creación (más recientes primero)
      requests.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      // Ejecuta el callback con la lista actualizada
      callback(requests);
    });
  }
}