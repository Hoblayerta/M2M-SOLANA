import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Dimensions
} from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
import { Message, Chat } from '../types/chat.types';
import { ChatService } from '../services/chatService';
import { User } from '../services/authService';
import { Contact } from '../types/chat.types';

/**
 * Props del componente ChatScreen
 */
interface ChatScreenProps {
  currentUser: User;                                    // Usuario actual autenticado
  contact: Contact;                                     // Contacto con quien se está chateando
  onBack: () => void;                                   // Callback para volver atrás
}

import { ContactService } from '../services/contactService';

/**
 * Componente de pantalla de chat individual
 * Permite enviar y recibir mensajes de texto en tiempo real con un contacto
 */
export const ChatScreen: React.FC<ChatScreenProps> = ({ currentUser, contact, onBack }) => {
  // Estados del componente
  const [messages, setMessages] = useState<Message[]>([]);              // Lista de mensajes del chat
  const [messageText, setMessageText] = useState('');                   // Texto del mensaje a enviar
  const [chat, setChat] = useState<Chat | null>(null);                  // Datos del chat actual
  const [isLoading, setIsLoading] = useState(true);                     // Estado de carga
  const [isSending, setIsSending] = useState(false);                    // Estado de envío de mensaje
  const [areMutualContacts, setAreMutualContacts] = useState(false);    // ¿Son contactos mutuos?

  // Ref para el FlatList para hacer scroll automático
  const flatListRef = useRef<FlatList>(null);

  /**
   * Efecto para inicializar o crear el chat y suscribirse a mensajes en tiempo real
   */
  useEffect(() => {
    initializeChat();
  }, [currentUser.id, contact.id]);

  /**
   * Efecto para marcar mensajes como leídos cuando se abre el chat
   */
  useEffect(() => {
    if (chat) {
      // Marca los mensajes como leídos al abrir el chat
      ChatService.markMessagesAsRead(chat.id, currentUser.id);
    }
  }, [chat, currentUser.id]);

  /**
   * Inicializa o crea el chat y configura la suscripción a mensajes
   */
  const initializeChat = async () => {
    try {
      setIsLoading(true);

      // Verifica si son contactos mutuos (para mostrar indicador de chat gratis)
      const mutualContacts = await ContactService.areUsersContacts(currentUser.id, contact.id);
      setAreMutualContacts(mutualContacts);

      // Obtiene o crea el chat con el contacto
      const chatData = await ChatService.getOrCreateChat(
        currentUser.id,
        currentUser.username,
        currentUser.walletAddress,
        contact.id,
        contact.username,
        contact.walletAddress || ''
      );

      setChat(chatData);

      // Suscribe a mensajes en tiempo real
      const unsubscribe = ChatService.subscribeToMessages(
        chatData.id,
        (updatedMessages) => {
          setMessages(updatedMessages);
          // Hace scroll al último mensaje cuando hay mensajes nuevos
          setTimeout(() => {
            flatListRef.current?.scrollToEnd({ animated: true });
          }, 100);
        }
      );

      // Cleanup: cancela la suscripción al desmontar
      return () => {
        unsubscribe();
      };
    } catch (error: any) {
      console.error('Error al inicializar chat:', error);
      Alert.alert('Error', error.message || 'Error al cargar el chat');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Envía un mensaje de texto al chat
   */
  const handleSendMessage = async () => {
    // Validación de mensaje vacío
    if (!messageText.trim()) {
      return;
    }

    // Verifica que el chat esté inicializado
    if (!chat) {
      Alert.alert('Error', 'El chat no está inicializado');
      return;
    }

    // Guarda el mensaje temporalmente y limpia el input
    const textToSend = messageText.trim();
    setMessageText('');
    setIsSending(true);

    try {
      // Envía el mensaje a través del servicio
      await ChatService.sendMessage(
        chat.id,
        currentUser.id,
        currentUser.username,
        textToSend
      );

      // El mensaje se agregará automáticamente a través de la suscripción en tiempo real
    } catch (error: any) {
      console.error('Error al enviar mensaje:', error);
      Alert.alert('Error', error.message || 'Error al enviar mensaje');
      // Restaura el texto del mensaje si falla el envío
      setMessageText(textToSend);
    } finally {
      setIsSending(false);
    }
  };

  /**
   * Renderiza un item de mensaje en la lista
   */
  const renderMessageItem = ({ item }: { item: Message }) => {
    // Determina si el mensaje es del usuario actual
    const isOwnMessage = item.senderId === currentUser.id;

    return (
      <View
        style={[
          styles.messageContainer,
          isOwnMessage ? styles.ownMessageContainer : styles.otherMessageContainer
        ]}
      >
        {/* Burbuja del mensaje */}
        <View
          style={[
            styles.messageBubble,
            isOwnMessage ? styles.ownMessageBubble : styles.otherMessageBubble
          ]}
        >
          {/* Muestra el nombre del remitente si no es el usuario actual */}
          {!isOwnMessage && (
            <Text style={styles.senderName}>{item.senderUsername}</Text>
          )}

          {/* Contenido del mensaje */}
          <Text
            style={[
              styles.messageText,
              isOwnMessage ? styles.ownMessageText : styles.otherMessageText
            ]}
          >
            {item.content}
          </Text>

          {/* Timestamp del mensaje */}
          <Text
            style={[
              styles.messageTime,
              isOwnMessage ? styles.ownMessageTime : styles.otherMessageTime
            ]}
          >
            {item.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
      </View>
    );
  };

  /**
   * Renderiza el contenido vacío cuando no hay mensajes
   */
  const renderEmptyComponent = () => (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyText}>
        No hay mensajes aún. ¡Envía el primer mensaje!
      </Text>
    </View>
  );

  // Muestra indicador de carga mientras se inicializa el chat
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Cargando chat...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
      {/* Header del chat con información del contacto */}
      <View style={styles.header}>
        {/* Botón para volver atrás */}
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>

        {/* Avatar del contacto */}
        <View style={styles.headerAvatar}>
          <Text style={styles.headerAvatarText}>
            {contact.username.charAt(0).toUpperCase()}
          </Text>
        </View>

        {/* Información del contacto */}
        <View style={styles.headerInfo}>
          <Text style={styles.headerName}>{contact.username}</Text>
          <Text style={styles.headerStatus}>
            {areMutualContacts ? 'Chat gratis (Contactos mutuos)' : 'Acceso pagado'}
          </Text>
        </View>
      </View>

      {/* Lista de mensajes */}
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessageItem}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={renderEmptyComponent}
        contentContainerStyle={styles.messagesContainer}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
      />

      {/* Input para escribir mensajes */}
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.messageInput}
          placeholder="Escribe un mensaje..."
          placeholderTextColor="#A0A0A0"
          value={messageText}
          onChangeText={setMessageText}
          multiline
          maxLength={1000}
          editable={!isSending}
        />

        {/* Botón de envío */}
        <TouchableOpacity
          style={[styles.sendButton, (!messageText.trim() || isSending) && styles.sendButtonDisabled]}
          onPress={handleSendMessage}
          disabled={!messageText.trim() || isSending}
        >
          {isSending ? (
            <ActivityIndicator size="small" color="white" />
          ) : (
            <Text style={styles.sendButtonText}>➤</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

// Estilos Web3 responsivos del componente
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  loadingText: {
    marginTop: SCREEN_HEIGHT * 0.015,
    fontSize: Math.min(SCREEN_WIDTH * 0.04, 16),
    color: '#A0A0A0',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SCREEN_WIDTH * 0.03,
    paddingBottom: SCREEN_WIDTH * 0.03,
    paddingTop: SCREEN_HEIGHT * 0.06,
    backgroundColor: 'rgba(26, 26, 26, 0.95)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(29, 185, 84, 0.2)',
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  backButtonText: {
    fontSize: 28,
    color: '#1DB954', // Verde brillante
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1DB954', // Verde brillante
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  headerAvatarText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  headerName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF', // Blanco puro
  },
  headerStatus: {
    fontSize: 11,
    color: '#00B37E', // Verde agua
    marginTop: 2,
  },
  messagesContainer: {
    flexGrow: 1,
    padding: 16,
  },
  messageContainer: {
    marginBottom: 12,
    maxWidth: '80%',
  },
  ownMessageContainer: {
    alignSelf: 'flex-end',
  },
  otherMessageContainer: {
    alignSelf: 'flex-start',
  },
  messageBubble: {
    borderRadius: SCREEN_WIDTH * 0.04,
    padding: SCREEN_WIDTH * 0.03,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
  },
  ownMessageBubble: {
    backgroundColor: '#1DB954',
    borderBottomRightRadius: 4,
    shadowColor: '#1DB954',
    shadowOpacity: 0.3,
  },
  otherMessageBubble: {
    backgroundColor: 'rgba(26, 26, 26, 0.9)',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(29, 185, 84, 0.2)',
  },
  senderName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#A0A0A0', // Gris claro
    marginBottom: 4,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  ownMessageText: {
    color: '#FFFFFF', // Blanco puro
  },
  otherMessageText: {
    color: '#FFFFFF', // Blanco puro
  },
  messageTime: {
    fontSize: 11,
    marginTop: 4,
  },
  ownMessageTime: {
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'right',
  },
  otherMessageTime: {
    color: '#A0A0A0', // Gris claro
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#A0A0A0', // Gris claro
    textAlign: 'center',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: SCREEN_WIDTH * 0.03,
    paddingBottom: SCREEN_HEIGHT * 0.025,
    backgroundColor: 'rgba(26, 26, 26, 0.95)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(29, 185, 84, 0.2)',
  },
  messageInput: {
    flex: 1,
    backgroundColor: 'rgba(32, 32, 32, 0.9)',
    borderRadius: SCREEN_WIDTH * 0.05,
    paddingHorizontal: SCREEN_WIDTH * 0.04,
    paddingVertical: SCREEN_HEIGHT * 0.012,
    fontSize: Math.min(SCREEN_WIDTH * 0.04, 16),
    maxHeight: SCREEN_HEIGHT * 0.12,
    marginRight: SCREEN_WIDTH * 0.03,
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(29, 185, 84, 0.3)',
  },
  sendButton: {
    backgroundColor: '#1DB954',
    width: Math.min(SCREEN_WIDTH * 0.11, 44),
    height: Math.min(SCREEN_WIDTH * 0.11, 44),
    borderRadius: Math.min(SCREEN_WIDTH * 0.055, 22),
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 4,
  },
  sendButtonDisabled: {
    backgroundColor: '#2A2A2A',
    shadowOpacity: 0,
  },
  sendButtonText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
});