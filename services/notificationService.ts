import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { db } from '../config/firebaseConfig';
import { doc, setDoc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';

/**
 * Servicio para gestionar notificaciones push con Firebase Cloud Messaging
 * Utiliza Expo Notifications para el manejo de notificaciones locales y remotas
 */
export class NotificationService {
  private static readonly USERS_COLLECTION = 'users';
  private static notificationListener: any = null;
  private static responseListener: any = null;

  /**
   * Configura el comportamiento de las notificaciones
   */
  static configure() {
    // Configurar cómo se muestran las notificaciones cuando la app está en foreground
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  }

  /**
   * Registra el dispositivo para recibir notificaciones push
   * Solicita permisos y guarda el token FCM en Firestore
   * @param {string} userId - UUID del usuario
   * @returns {Promise<string | null>} Token de notificaciones o null si falló
   */
  static async registerForPushNotifications(userId: string): Promise<string | null> {
    try {
      // Verificar si es un dispositivo físico (las notificaciones no funcionan en emulador)
      if (!Device.isDevice) {
        console.warn('Las notificaciones push solo funcionan en dispositivos físicos');
        return null;
      }

      // Solicitar permisos de notificaciones
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        console.warn('No se obtuvieron permisos para notificaciones');
        return null;
      }

      // Obtener el token de Expo Push Notifications
      const tokenData = await Notifications.getExpoPushTokenAsync({
        projectId: '9840816b-3751-4ff8-ba22-3dc2453d5eca',
      });
      const token = tokenData.data;

      console.log('📱 Token de notificaciones obtenido:', token);

      // Guardar el token en Firestore
      await this.saveTokenToFirestore(userId, token);

      return token;
    } catch (error) {
      console.error('Error al registrar dispositivo para notificaciones:', error);
      return null;
    }
  }

  /**
   * Guarda el token de notificaciones en Firestore
   * @param {string} userId - UUID del usuario
   * @param {string} token - Token de notificaciones
   */
  private static async saveTokenToFirestore(userId: string, token: string): Promise<void> {
    try {
      const userRef = doc(db, this.USERS_COLLECTION, userId);
      await setDoc(userRef, {
        notificationToken: token,
        notificationTokenUpdatedAt: new Date(),
        platform: Platform.OS,
      }, { merge: true });

      console.log('✅ Token guardado en Firestore');
    } catch (error) {
      console.error('Error al guardar token en Firestore:', error);
      throw error;
    }
  }

  /**
   * Obtiene el token de notificaciones de un usuario desde Firestore
   * @param {string} userId - UUID del usuario
   * @returns {Promise<string | null>} Token de notificaciones o null
   */
  static async getUserNotificationToken(userId: string): Promise<string | null> {
    try {
      const userRef = doc(db, this.USERS_COLLECTION, userId);
      const userDoc = await getDoc(userRef);

      if (userDoc.exists()) {
        const data = userDoc.data();
        return data.notificationToken || null;
      }

      return null;
    } catch (error) {
      console.error('Error al obtener token de notificaciones:', error);
      return null;
    }
  }

  /**
   * Envía una notificación push a un usuario específico
   * @param {string} recipientUserId - UUID del usuario receptor
   * @param {string} title - Título de la notificación
   * @param {string} body - Cuerpo de la notificación
   * @param {object} data - Datos adicionales para la notificación
   * @returns {Promise<boolean>} true si se envió exitosamente
   */
  static async sendPushNotification(
    recipientUserId: string,
    title: string,
    body: string,
    data?: { [key: string]: any }
  ): Promise<boolean> {
    try {
      // Obtener el token del receptor
      const recipientToken = await this.getUserNotificationToken(recipientUserId);

      if (!recipientToken) {
        console.warn(`No se encontró token para el usuario ${recipientUserId}`);
        return false;
      }

      // Construir el mensaje de notificación
      const message = {
        to: recipientToken,
        sound: 'default',
        title: title,
        body: body,
        data: data || {},
        priority: 'high',
      };

      // Enviar la notificación a través de Expo Push Notification Service
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(message),
      });

      const result = await response.json();
      console.log('📤 Notificación enviada:', result);

      return true;
    } catch (error) {
      console.error('Error al enviar notificación push:', error);
      return false;
    }
  }

  /**
   * Envía una notificación de nuevo mensaje
   * @param {string} recipientUserId - UUID del usuario receptor
   * @param {string} senderUsername - Nombre del usuario que envió el mensaje
   * @param {string} messageContent - Contenido del mensaje
   * @param {Date} timestamp - Fecha y hora del mensaje
   * @returns {Promise<boolean>} true si se envió exitosamente
   */
  static async sendNewMessageNotification(
    recipientUserId: string,
    senderUsername: string,
    messageContent: string,
    timestamp: Date
  ): Promise<boolean> {
    try {
      // Calcular tiempo transcurrido
      const now = new Date();
      const diffMs = now.getTime() - timestamp.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);

      let timeAgo = '';
      if (diffMins < 1) {
        timeAgo = 'Justo ahora';
      } else if (diffMins < 60) {
        timeAgo = `Hace ${diffMins}m`;
      } else if (diffHours < 24) {
        timeAgo = `Hace ${diffHours}h`;
      } else {
        const diffDays = Math.floor(diffHours / 24);
        timeAgo = `Hace ${diffDays}d`;
      }

      // Truncar mensaje si es muy largo
      const truncatedMessage = messageContent.length > 100
        ? messageContent.substring(0, 100) + '...'
        : messageContent;

      return await this.sendPushNotification(
        recipientUserId,
        `${senderUsername} • ${timeAgo}`,
        truncatedMessage,
        {
          type: 'new_message',
          senderUsername,
          timestamp: timestamp.toISOString(),
        }
      );
    } catch (error) {
      console.error('Error al enviar notificación de nuevo mensaje:', error);
      return false;
    }
  }

  /**
   * Configura listeners para manejar notificaciones
   * @param {(notification: Notifications.Notification) => void} onNotificationReceived - Callback cuando se recibe una notificación
   * @param {(response: Notifications.NotificationResponse) => void} onNotificationTapped - Callback cuando se toca una notificación
   */
  static setupNotificationListeners(
    onNotificationReceived?: (notification: Notifications.Notification) => void,
    onNotificationTapped?: (response: Notifications.NotificationResponse) => void
  ) {
    // Listener para notificaciones recibidas mientras la app está en foreground
    if (onNotificationReceived) {
      this.notificationListener = Notifications.addNotificationReceivedListener(onNotificationReceived);
    }

    // Listener para cuando el usuario toca una notificación
    if (onNotificationTapped) {
      this.responseListener = Notifications.addNotificationResponseReceivedListener(onNotificationTapped);
    }
  }

  /**
   * Limpia los listeners de notificaciones
   */
  static removeNotificationListeners() {
    if (this.notificationListener) {
      Notifications.removeNotificationSubscription(this.notificationListener);
      this.notificationListener = null;
    }

    if (this.responseListener) {
      Notifications.removeNotificationSubscription(this.responseListener);
      this.responseListener = null;
    }
  }

  /**
   * Muestra una notificación local
   * @param {string} title - Título de la notificación
   * @param {string} body - Cuerpo de la notificación
   * @param {object} data - Datos adicionales
   */
  static async showLocalNotification(
    title: string,
    body: string,
    data?: { [key: string]: any }
  ): Promise<void> {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: data || {},
        sound: 'default',
      },
      trigger: null, // null significa mostrar inmediatamente
    });
  }

  /**
   * Obtiene el badge count (número de notificaciones sin leer)
   * @returns {Promise<number>} Número de notificaciones sin leer
   */
  static async getBadgeCount(): Promise<number> {
    return await Notifications.getBadgeCountAsync();
  }

  /**
   * Establece el badge count
   * @param {number} count - Número a mostrar en el badge
   */
  static async setBadgeCount(count: number): Promise<void> {
    await Notifications.setBadgeCountAsync(count);
  }

  /**
   * Limpia todas las notificaciones
   */
  static async clearAllNotifications(): Promise<void> {
    await Notifications.dismissAllNotificationsAsync();
  }
}
