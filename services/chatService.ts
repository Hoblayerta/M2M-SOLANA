import { db } from '../config/firebaseConfig';
import {
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
  Unsubscribe,
  updateDoc,
  increment,
  Timestamp
} from 'firebase/firestore';
import { Chat, Message } from '../types/chat.types';
import { ContactService } from './contactService';
import { contractService } from './contractService';
// import { NotificationService } from './notificationService';

/**
 * Servicio para gestionar chats y mensajes en tiempo real
 * Utiliza Firebase Firestore para almacenar y sincronizar mensajes
 */
export class ChatService {
  // Nombre de las colecciones en Firestore
  private static readonly CHATS_COLLECTION = 'chats';           // Colección de chats
  private static readonly MESSAGES_COLLECTION = 'messages';     // Colección de mensajes
  private static readonly USERS_COLLECTION = 'users';           // Colección de usuarios

  /**
   * Genera un ID único para un chat entre dos usuarios
   * El ID se genera ordenando los UUIDs alfabéticamente para garantizar consistencia
   * @param {string} userId1 - UUID del primer usuario
   * @param {string} userId2 - UUID del segundo usuario
   * @returns {string} ID único del chat
   */
  static generateChatId(userId1: string, userId2: string): string {
    // Ordena los UUIDs alfabéticamente y los une con guion bajo
    return [userId1, userId2].sort().join('_');
  }

  /**
   * Crea un nuevo chat entre dos usuarios
   * No requiere que sean contactos mutuos - la verificación de permisos se hace al enviar mensajes
   * @param {string} userId1 - UUID del primer usuario
   * @param {string} user1Username - Username del primer usuario
   * @param {string} user1WalletAddress - Wallet del primer usuario
   * @param {string} userId2 - UUID del segundo usuario
   * @param {string} user2Username - Username del segundo usuario
   * @param {string} user2WalletAddress - Wallet del segundo usuario
   * @returns {Promise<Chat>} Chat creado
   */
  static async createChat(
    userId1: string,
    user1Username: string,
    user1WalletAddress: string,
    userId2: string,
    user2Username: string,
    user2WalletAddress: string
  ): Promise<Chat> {
    try {
      // Genera el ID del chat
      const chatId = this.generateChatId(userId1, userId2);

      // Verifica si el chat ya existe
      const existingChat = await this.getChatById(chatId);
      if (existingChat) {
        return existingChat;
      }

      const now = new Date();

      // Datos del nuevo chat
      const chatData: Chat = {
        id: chatId,
        participants: [userId1, userId2],
        participantsData: {
          [userId1]: {
            username: user1Username,
            walletAddress: user1WalletAddress
          },
          [userId2]: {
            username: user2Username,
            walletAddress: user2WalletAddress
          }
        },
        lastMessage: null,
        lastMessageTimestamp: null,
        createdAt: now,
        unreadCount: {
          [userId1]: 0,
          [userId2]: 0
        }
      };

      // Guarda el chat en Firestore
      await setDoc(doc(db, this.CHATS_COLLECTION, chatId), {
        ...chatData,
        createdAt: now,
        lastMessageTimestamp: null
      });

      return chatData;
    } catch (error) {
      console.error('Error al crear chat:', error);
      throw error;
    }
  }

  /**
   * Obtiene un chat por su ID
   * @param {string} chatId - ID del chat
   * @returns {Promise<Chat | null>} Chat encontrado o null
   */
  static async getChatById(chatId: string): Promise<Chat | null> {
    try {
      const chatDoc = await getDoc(doc(db, this.CHATS_COLLECTION, chatId));

      if (chatDoc.exists()) {
        const data = chatDoc.data();
        return {
          id: data.id,
          participants: data.participants,
          participantsData: data.participantsData,
          lastMessage: data.lastMessage,
          lastMessageTimestamp: data.lastMessageTimestamp?.toDate() || null,
          createdAt: data.createdAt.toDate(),
          unreadCount: data.unreadCount
        };
      }

      return null;
    } catch (error) {
      console.error('Error al obtener chat:', error);
      throw new Error('Error al obtener chat');
    }
  }

  /**
   * Obtiene o crea un chat entre dos usuarios
   * @param {string} currentUserId - UUID del usuario actual
   * @param {string} currentUsername - Username del usuario actual
   * @param {string} currentWalletAddress - Wallet del usuario actual
   * @param {string} contactId - UUID del contacto
   * @param {string} contactUsername - Username del contacto
   * @param {string} contactWalletAddress - Wallet del contacto
   * @returns {Promise<Chat>} Chat existente o recién creado
   */
  static async getOrCreateChat(
    currentUserId: string,
    currentUsername: string,
    currentWalletAddress: string,
    contactId: string,
    contactUsername: string,
    contactWalletAddress: string
  ): Promise<Chat> {
    try {
      // Genera el ID del chat
      const chatId = this.generateChatId(currentUserId, contactId);

      // Intenta obtener el chat existente
      let chat = await this.getChatById(chatId);

      // Si no existe, crea uno nuevo
      if (!chat) {
        chat = await this.createChat(
          currentUserId,
          currentUsername,
          currentWalletAddress,
          contactId,
          contactUsername,
          contactWalletAddress
        );
      }

      return chat;
    } catch (error) {
      console.error('Error al obtener o crear chat:', error);
      throw error;
    }
  }

  /**
   * Envía un mensaje de texto a un chat
   * Verifica permisos: contactos mutuos (gratis) o acceso pagado (blockchain)
   * @param {string} chatId - ID del chat
   * @param {string} senderId - UUID del usuario que envía
   * @param {string} senderUsername - Username del remitente
   * @param {string} content - Contenido del mensaje
   * @returns {Promise<Message>} Mensaje enviado
   */
  static async sendMessage(
    chatId: string,
    senderId: string,
    senderUsername: string,
    content: string
  ): Promise<Message> {
    try {
      // Verifica que el chat existe
      const chat = await this.getChatById(chatId);
      if (!chat) {
        throw new Error('Chat no encontrado');
      }

      // Verifica que el remitente es participante del chat
      if (!chat.participants.includes(senderId)) {
        throw new Error('No tienes permisos para enviar mensajes en este chat');
      }

      // PASO 1: Verificar si son contactos mutuos (GRATIS)
      const [userId1, userId2] = chat.participants;
      const areContactsMutual = await ContactService.areUsersContacts(userId1, userId2);

      if (areContactsMutual) {
        // ✅ Son contactos mutuos → Pueden chatear GRATIS
        console.log('✅ Contactos mutuos - mensaje permitido (GRATIS)');
      } else {
        // ❌ NO son contactos mutuos → Verificar acceso pagado en blockchain
        console.log('⚠️ No son contactos mutuos - verificando acceso pagado...');

        // Obtener las direcciones de wallet de ambos usuarios
        const senderWallet = chat.participantsData[senderId]?.walletAddress;
        const receiverWallet = chat.participantsData[userId1 === senderId ? userId2 : userId1]?.walletAddress;

        if (!senderWallet || !receiverWallet) {
          throw new Error('Para enviar mensajes sin ser contactos mutuos, ambos usuarios deben tener wallet conectada. Pídele que te agregue como contacto para chatear gratis.');
        }

        // Verificar acceso bidireccional en blockchain (si CUALQUIERA pagó, pueden chatear)
        const canChat = await contractService.canChatBidirectional(senderWallet, receiverWallet);

        if (!canChat) {
          throw new Error('No tienes acceso para enviar mensajes. Opciones:\n1️⃣ Pídele que te agregue como contacto (chat GRATIS)\n2️⃣ Paga por acceso permanente');
        }

        console.log('✅ Acceso pagado verificado - mensaje permitido');
      }

      const now = new Date();

      // Datos del mensaje
      const messageData = {
        chatId,
        senderId,
        senderUsername,
        content: content.trim(),
        timestamp: now,
        read: false
      };

      // Guarda el mensaje en la subcolección de mensajes del chat
      const messagesRef = collection(db, this.CHATS_COLLECTION, chatId, this.MESSAGES_COLLECTION);
      const messageDoc = await addDoc(messagesRef, messageData);

      // Actualiza el chat con el último mensaje y aumenta el contador de no leídos del receptor
      const receiverId = chat.participants.find(id => id !== senderId);
      await updateDoc(doc(db, this.CHATS_COLLECTION, chatId), {
        lastMessage: content.trim(),
        lastMessageTimestamp: now,
        [`unreadCount.${receiverId}`]: increment(1)
      });

      // 📲 Enviar notificación push al receptor
      // DESHABILITADO - Se usará en versión futura
      /*
      if (receiverId) {
        try {
          await NotificationService.sendNewMessageNotification(
            receiverId,
            senderUsername,
            content.trim(),
            now
          );
          console.log(`📤 Notificación enviada a ${receiverId}`);
        } catch (error) {
          console.error('Error al enviar notificación:', error);
          // No lanzar error - el mensaje ya fue enviado
        }
      }
      */

      // 🔧 FIX: Agregar automáticamente contactos para asegurar que ambos vean el chat
      // Esto asegura que el chat aparezca en la vista de ambos usuarios
      if (receiverId && !areContactsMutual) {
        try {
          const receiverUsername = chat.participantsData[receiverId]?.username || '';
          const receiverWallet = chat.participantsData[receiverId]?.walletAddress || '';

          // Verificar y agregar contactos en ambas direcciones
          const [receiverHasSender, senderHasReceiver] = await Promise.all([
            getDoc(doc(db, 'contacts', `${receiverId}_${senderId}`)),
            getDoc(doc(db, 'contacts', `${senderId}_${receiverId}`))
          ]);

          const promises = [];

          // Si el receptor NO tiene al remitente, agregarlo
          if (!receiverHasSender.exists()) {
            console.log(`📝 Auto-agregando ${senderUsername} a la lista de contactos de ${receiverUsername}`);
            promises.push(
              setDoc(doc(db, 'contacts', `${receiverId}_${senderId}`), {
                id: senderId,
                username: senderUsername,
                walletAddress: chat.participantsData[senderId]?.walletAddress || '',
                status: 'accepted',
                addedAt: now,
                ownerId: receiverId
              })
            );
          }

          // Si el remitente NO tiene al receptor, agregarlo (por si acaso)
          if (!senderHasReceiver.exists()) {
            console.log(`📝 Auto-agregando ${receiverUsername} a la lista de contactos de ${senderUsername}`);
            promises.push(
              setDoc(doc(db, 'contacts', `${senderId}_${receiverId}`), {
                id: receiverId,
                username: receiverUsername,
                walletAddress: receiverWallet,
                status: 'accepted',
                addedAt: now,
                ownerId: senderId
              })
            );
          }

          // Ejecutar todas las operaciones en paralelo
          if (promises.length > 0) {
            await Promise.all(promises);
            console.log(`✅ Contactos agregados automáticamente - ambos usuarios verán el chat`);
          }
        } catch (error) {
          console.error('Error al agregar contactos automáticamente:', error);
          // No lanzar error - el mensaje ya fue enviado
        }
      }

      // Retorna el mensaje con su ID
      return {
        id: messageDoc.id,
        ...messageData
      };
    } catch (error) {
      console.error('Error al enviar mensaje:', error);
      throw error;
    }
  }

  /**
   * Obtiene todos los mensajes de un chat
   * @param {string} chatId - ID del chat
   * @param {number} limitCount - Cantidad máxima de mensajes a obtener (por defecto 50)
   * @returns {Promise<Message[]>} Array de mensajes ordenados por timestamp
   */
  static async getChatMessages(chatId: string, limitCount: number = 50): Promise<Message[]> {
    try {
      // Query para obtener los mensajes ordenados por timestamp descendente
      const messagesRef = collection(db, this.CHATS_COLLECTION, chatId, this.MESSAGES_COLLECTION);
      const q = query(messagesRef, orderBy('timestamp', 'desc'), limit(limitCount));

      const snapshot = await getDocs(q);
      const messages: Message[] = [];

      snapshot.forEach((doc) => {
        const data = doc.data();
        messages.push({
          id: doc.id,
          chatId: data.chatId,
          senderId: data.senderId,
          senderUsername: data.senderUsername,
          content: data.content,
          timestamp: data.timestamp.toDate(),
          read: data.read
        });
      });

      // Invierte el array para que los mensajes más antiguos estén primero
      return messages.reverse();
    } catch (error) {
      console.error('Error al obtener mensajes:', error);
      throw new Error('Error al obtener mensajes del chat');
    }
  }

  /**
   * Obtiene todos los chats de un usuario
   * @param {string} userId - UUID del usuario
   * @returns {Promise<Chat[]>} Array de chats ordenados por último mensaje
   */
  static async getUserChats(userId: string): Promise<Chat[]> {
    try {
      // Query para obtener chats donde el usuario es participante
      const chatsRef = collection(db, this.CHATS_COLLECTION);
      const q = query(chatsRef, where('participants', 'array-contains', userId));

      const snapshot = await getDocs(q);
      const chats: Chat[] = [];

      snapshot.forEach((doc) => {
        const data = doc.data();
        chats.push({
          id: data.id,
          participants: data.participants,
          participantsData: data.participantsData,
          lastMessage: data.lastMessage,
          lastMessageTimestamp: data.lastMessageTimestamp?.toDate() || null,
          createdAt: data.createdAt.toDate(),
          unreadCount: data.unreadCount
        });
      });

      // Ordena los chats por último mensaje (más recientes primero)
      chats.sort((a, b) => {
        if (!a.lastMessageTimestamp) return 1;
        if (!b.lastMessageTimestamp) return -1;
        return b.lastMessageTimestamp.getTime() - a.lastMessageTimestamp.getTime();
      });

      return chats;
    } catch (error) {
      console.error('Error al obtener chats del usuario:', error);
      throw new Error('Error al obtener lista de chats');
    }
  }

  /**
   * Marca todos los mensajes de un chat como leídos para un usuario
   * @param {string} chatId - ID del chat
   * @param {string} userId - UUID del usuario que lee los mensajes
   * @returns {Promise<void>}
   */
  static async markMessagesAsRead(chatId: string, userId: string): Promise<void> {
    try {
      // Actualiza el contador de mensajes no leídos a 0 para el usuario
      await updateDoc(doc(db, this.CHATS_COLLECTION, chatId), {
        [`unreadCount.${userId}`]: 0
      });

      console.log('Mensajes marcados como leídos');
    } catch (error) {
      console.error('Error al marcar mensajes como leídos:', error);
      throw new Error('Error al marcar mensajes como leídos');
    }
  }

  /**
   * Suscribe a cambios en tiempo real de los mensajes de un chat
   * @param {string} chatId - ID del chat
   * @param {(messages: Message[]) => void} callback - Función a ejecutar cuando cambien los mensajes
   * @returns {Unsubscribe} Función para cancelar la suscripción
   */
  static subscribeToMessages(
    chatId: string,
    callback: (messages: Message[]) => void
  ): Unsubscribe {
    // Query para escuchar cambios en los mensajes del chat
    const messagesRef = collection(db, this.CHATS_COLLECTION, chatId, this.MESSAGES_COLLECTION);
    const q = query(messagesRef, orderBy('timestamp', 'asc'));

    // Establece el listener de cambios en tiempo real
    return onSnapshot(q, (snapshot) => {
      const messages: Message[] = [];

      snapshot.forEach((doc) => {
        const data = doc.data();
        messages.push({
          id: doc.id,
          chatId: data.chatId,
          senderId: data.senderId,
          senderUsername: data.senderUsername,
          content: data.content,
          timestamp: data.timestamp.toDate(),
          read: data.read
        });
      });

      // Ejecuta el callback con la lista actualizada de mensajes
      callback(messages);
    });
  }

  /**
   * Suscribe a cambios en tiempo real de los chats de un usuario
   * @param {string} userId - UUID del usuario
   * @param {(chats: Chat[]) => void} callback - Función a ejecutar cuando cambien los chats
   * @returns {Unsubscribe} Función para cancelar la suscripción
   */
  static subscribeToUserChats(
    userId: string,
    callback: (chats: Chat[]) => void
  ): Unsubscribe {
    // Query para escuchar cambios en los chats del usuario
    const chatsRef = collection(db, this.CHATS_COLLECTION);
    const q = query(chatsRef, where('participants', 'array-contains', userId));

    // Establece el listener de cambios en tiempo real
    return onSnapshot(q, (snapshot) => {
      const chats: Chat[] = [];

      snapshot.forEach((doc) => {
        const data = doc.data();
        chats.push({
          id: data.id,
          participants: data.participants,
          participantsData: data.participantsData,
          lastMessage: data.lastMessage,
          lastMessageTimestamp: data.lastMessageTimestamp?.toDate() || null,
          createdAt: data.createdAt.toDate(),
          unreadCount: data.unreadCount
        });
      });

      // Ordena los chats por último mensaje (más recientes primero)
      chats.sort((a, b) => {
        if (!a.lastMessageTimestamp) return 1;
        if (!b.lastMessageTimestamp) return -1;
        return b.lastMessageTimestamp.getTime() - a.lastMessageTimestamp.getTime();
      });

      // Ejecuta el callback con la lista actualizada de chats
      callback(chats);
    });
  }

  /**
   * Obtiene la cantidad total de mensajes no leídos de un usuario
   * @param {string} userId - UUID del usuario
   * @returns {Promise<number>} Cantidad de mensajes no leídos
   */
  static async getTotalUnreadCount(userId: string): Promise<number> {
    try {
      const chats = await this.getUserChats(userId);
      let totalUnread = 0;

      // Suma los mensajes no leídos de todos los chats
      chats.forEach(chat => {
        totalUnread += chat.unreadCount[userId] || 0;
      });

      return totalUnread;
    } catch (error) {
      console.error('Error al obtener cantidad de mensajes no leídos:', error);
      return 0;
    }
  }
}