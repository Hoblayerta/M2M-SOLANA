/**
 * Tipos TypeScript para el sistema de chat
 * Define las interfaces para contactos, mensajes y chats
 */

// Estado de la solicitud de contacto
export enum ContactRequestStatus {
  PENDING = 'pending',     // Solicitud pendiente de aceptación
  ACCEPTED = 'accepted',   // Solicitud aceptada, son contactos mutuos
  REJECTED = 'rejected'    // Solicitud rechazada
}

// Interfaz para definir la estructura de un contacto
export interface Contact {
  id: string;                              // UUID del contacto
  username: string;                        // Nombre de usuario del contacto
  walletAddress?: string;                  // Dirección de wallet del contacto (opcional para compatibilidad)
  status?: ContactRequestStatus;           // Estado del contacto (aceptado, pendiente, etc.)
  addedAt?: Date;                          // Fecha en que se agregó el contacto
  lastMessage?: string | null;             // Último mensaje (para preview)
  lastMessageTime?: Date;                  // Tiempo del último mensaje
  isActive?: boolean;                      // Estado de actividad
}

// Interfaz para definir la estructura de un mensaje
export interface Message {
  id: string;                              // ID único del mensaje
  chatId: string;                          // ID del chat al que pertenece
  senderId: string;                        // UUID del usuario que envía el mensaje
  senderUsername: string;                  // Username del remitente (para mostrar)
  content: string;                         // Contenido del mensaje de texto
  timestamp: Date;                         // Fecha y hora de envío
  read: boolean;                           // Indica si el mensaje fue leído
}

// Interfaz para definir la estructura de un chat entre dos usuarios
export interface Chat {
  id: string;                              // ID único del chat (generado a partir de los UUIDs)
  participants: string[];                  // Array con los UUIDs de ambos participantes
  participantsData: {                      // Información de los participantes
    [userId: string]: {                    // Clave: UUID del usuario
      username: string;                    // Nombre de usuario
      walletAddress: string;               // Dirección de wallet
    };
  };
  lastMessage: string | null;              // Último mensaje enviado (para preview)
  lastMessageTimestamp: Date | null;       // Timestamp del último mensaje
  createdAt: Date;                         // Fecha de creación del chat
  unreadCount: {                           // Contador de mensajes no leídos por usuario
    [userId: string]: number;              // Clave: UUID del usuario, Valor: cantidad de mensajes sin leer
  };
}

// Interfaz para solicitudes de contacto enviadas
export interface ContactRequest {
  id: string;                              // ID de la solicitud
  fromUserId: string;                      // UUID del usuario que envía la solicitud
  fromUsername: string;                    // Username del remitente
  fromWalletAddress: string;               // Wallet del remitente
  toUserId: string;                        // UUID del usuario que recibe la solicitud
  toUsername: string;                      // Username del destinatario
  toWalletAddress: string;                 // Wallet del destinatario
  status: ContactRequestStatus;            // Estado de la solicitud
  createdAt: Date;                         // Fecha de creación de la solicitud
}

// Tipo para el estado de carga de datos
export interface LoadingState {
  isLoading: boolean;                      // Indica si hay una operación en curso
  error: string | null;                    // Mensaje de error si existe
}