import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  ScrollView
} from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
import { Contact, ContactRequest, Chat } from '../types/chat.types';
import { ContactService } from '../services/contactService';
import { User } from '../services/authService';
import { contractService } from '../services/contractService';
import { useWalletConnection } from '../hooks/useWalletConnection';
import { PriceSettingsModal } from './PriceSettingsModal';
import { PaymentModal } from './PaymentModal';
import { ChatService } from '../services/chatService';

/**
 * Props del componente ContactsList
 */
interface ContactsListProps {
  currentUser: User;                                    // Usuario actual autenticado
  onContactPress: (contact: Contact) => void;          // Callback al presionar un contacto
}

/**
 * Componente para gestionar y visualizar la lista de contactos
 * Permite agregar nuevos contactos, ver solicitudes pendientes y gestionar contactos existentes
 */
export const ContactsList: React.FC<ContactsListProps> = ({ currentUser, onContactPress }) => {
  // Estados del componente
  const [contacts, setContacts] = useState<Contact[]>([]);                    // Lista de contactos aceptados
  const [pendingRequests, setPendingRequests] = useState<ContactRequest[]>([]); // Solicitudes pendientes recibidas
  const [searchQuery, setSearchQuery] = useState('');                         // Query de búsqueda para agregar contacto
  const [isLoading, setIsLoading] = useState(false);                         // Estado de carga
  const [isRefreshing, setIsRefreshing] = useState(false);                   // Estado de refresco
  const [activeTab, setActiveTab] = useState<'contacts' | 'settings'>('contacts'); // Tab activo

  // Estados para el sistema de pagos
  const [userAccessPrice, setUserAccessPrice] = useState('0');               // Precio de acceso del usuario actual
  const [contactPrices, setContactPrices] = useState<{[key: string]: string}>({}); // Precios de acceso de contactos
  const [paymentStatuses, setPaymentStatuses] = useState<{[key: string]: boolean}>({}); // Estados de pago
  const [showPriceModal, setShowPriceModal] = useState(false);               // Modal de configuración de precio
  const [showPaymentModal, setShowPaymentModal] = useState(false);           // Modal de pago
  const [selectedContactForPayment, setSelectedContactForPayment] = useState<Contact | null>(null); // Contacto seleccionado para pago

  // Estados para chats
  const [chats, setChats] = useState<Chat[]>([]);                            // Lista de chats del usuario
  const [chatData, setChatData] = useState<{[key: string]: { lastMessage: string | null, lastMessageTimestamp: Date | null }}>({}); // Mapa de contactId -> datos del chat

  // Wallet connection
  const { address, isConnected } = useWalletConnection();

  /**
   * Efecto para cargar datos iniciales y suscribirse a cambios en tiempo real
   */
  useEffect(() => {
    // Carga inicial de datos
    loadInitialData();
    
    // Cargar datos del contrato si hay wallet conectada
    if (isConnected && address) {
      loadContractData();
    }

    // Suscripción a cambios en tiempo real de contactos
    const unsubscribeContacts = ContactService.subscribeToContacts(
      currentUser.id,
      async (updatedContacts) => {
        setContacts(updatedContacts);
        // Cargar precios y estados de pago para nuevos contactos
        loadContactsPaymentData(updatedContacts);
        // Recargar chats para actualizar datos
        const loadedChats = await ChatService.getUserChats(currentUser.id);
        setChats(loadedChats);
        processChatData(loadedChats, updatedContacts);
      }
    );

    // Suscripción a cambios en tiempo real de solicitudes pendientes
    const unsubscribeRequests = ContactService.subscribeToPendingRequests(
      currentUser.id,
      (updatedRequests) => {
        setPendingRequests(updatedRequests);
      }
    );

    // Cleanup: cancela las suscripciones al desmontar el componente
    return () => {
      unsubscribeContacts();
      unsubscribeRequests();
    };
  }, [currentUser.id, isConnected, address]);

  /**
   * Carga inicial de contactos y solicitudes pendientes
   */
  const loadInitialData = async () => {
    try {
      setIsLoading(true);

      // Carga contactos, solicitudes y chats en paralelo
      const [loadedContacts, loadedRequests, loadedChats] = await Promise.all([
        ContactService.getUserContacts(currentUser.id),
        ContactService.getPendingRequests(currentUser.id),
        ChatService.getUserChats(currentUser.id)
      ]);

      setContacts(loadedContacts);
      setPendingRequests(loadedRequests);
      setChats(loadedChats);

      // Procesar chats para crear el mapa de datos
      processChatData(loadedChats, loadedContacts);
    } catch (error) {
      console.error('Error al cargar datos:', error);
      Alert.alert('Error', 'Error al cargar contactos');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Procesa los chats para crear un mapa de contactId -> datos del chat
   */
  const processChatData = (chatsArray: Chat[], contactsArray: Contact[]) => {
    const chatMap: {[key: string]: { lastMessage: string | null, lastMessageTimestamp: Date | null }} = {};

    chatsArray.forEach(chat => {
      // Encontrar el otro participante del chat (que no sea el usuario actual)
      const otherParticipantId = chat.participants.find(p => p !== currentUser.id);

      if (otherParticipantId) {
        chatMap[otherParticipantId] = {
          lastMessage: chat.lastMessage,
          lastMessageTimestamp: chat.lastMessageTimestamp
        };
      }
    });

    setChatData(chatMap);
  };

  /**
   * Cargar datos del contrato (precio del usuario actual)
   */
  const loadContractData = async () => {
    if (!address) return;
    
    try {
      const price = await contractService.getAccessPrice(address);
      setUserAccessPrice(price);
    } catch (error) {
      console.error('Error loading contract data:', error);
    }
  };

  /**
   * Cargar datos de pago para contactos (con verificación bidireccional)
   */
  const loadContactsPaymentData = async (contactsList: Contact[]) => {
    if (!address) return;

    try {
      const pricesPromises = contactsList.map(contact =>
        contractService.getAccessPrice(contact.walletAddress || '')
      );

      // CAMBIO: Usar verificación BIDIRECCIONAL
      const statusesPromises = contactsList.map(contact =>
        contractService.canChatBidirectional(address, contact.walletAddress || '')
      );

      const [prices, statuses] = await Promise.all([
        Promise.all(pricesPromises),
        Promise.all(statusesPromises)
      ]);

      const pricesMap: {[key: string]: string} = {};
      const statusesMap: {[key: string]: boolean} = {};

      contactsList.forEach((contact, index) => {
        if (contact.walletAddress) {
          pricesMap[contact.id] = prices[index] || '0';
          statusesMap[contact.id] = statuses[index] || false;
        }
      });

      setContactPrices(pricesMap);
      setPaymentStatuses(statusesMap);
    } catch (error) {
      console.error('Error loading contacts payment data:', error);
    }
  };

  /**
   * Función para refrescar la lista de contactos
   */
  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadInitialData();
    if (isConnected && address) {
      await loadContractData();
      await loadContactsPaymentData(contacts);
    }
    setIsRefreshing(false);
  };

  /**
   * Sincronizar contactos desde blockchain
   * Verifica todos los usuarios a los que tienes acceso on-chain
   */
  const handleSyncFromBlockchain = async () => {
    if (!isConnected || !address) {
      Alert.alert('Error', 'Por favor conecta tu wallet primero');
      return;
    }

    Alert.alert(
      'Sincronizar desde Blockchain',
      'Esto buscará todos los usuarios a los que ya pagaste y los agregará a tu lista de contactos.\n\n¿Continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sincronizar',
          onPress: async () => {
            setIsLoading(true);
            try {
              // Aquí podrías buscar todos los usuarios y verificar acceso
              // Por ahora, solo refrescamos los datos
              await handleRefresh();
              Alert.alert('Sincronización completa', 'Usa el buscador para agregar contactos con los que ya tienes acceso.');
            } catch (error) {
              console.error('Error syncing:', error);
              Alert.alert('Error', 'Error al sincronizar contactos');
            } finally {
              setIsLoading(false);
            }
          }
        }
      ]
    );
  };

  /**
   * Busca un usuario por UUID o username y lo agrega directamente como contacto
   * NO requiere pago - el pago se verificará al intentar chatear
   */
  const handleAddContact = async () => {
    // Validación de campo vacío
    if (!searchQuery.trim()) {
      Alert.alert('Error', 'Por favor ingresa un UUID o nombre de usuario');
      return;
    }

    setIsLoading(true);
    try {
      // Busca el usuario por UUID o username
      const foundUser = await ContactService.findUserByIdentifier(searchQuery.trim());

      if (!foundUser) {
        Alert.alert('Usuario no encontrado', 'No se encontró ningún usuario con ese UUID o nombre de usuario');
        setIsLoading(false);
        return;
      }

      // Verificar si ya es un contacto
      const existingContact = contacts.find(c => c.id === foundUser.id);

      if (existingContact) {
        Alert.alert(
          'Ya es tu contacto',
          `${foundUser.username} ya está en tu lista de contactos.\n\nHaz clic en el contacto para chatear.`
        );
        setSearchQuery('');
        setIsLoading(false);
        return;
      }

      // Agregar el usuario directamente como contacto (SIN PAGO)
      console.log(`➕ Agregando contacto: ${foundUser.username}`);
      await ContactService.addContact(currentUser.id, foundUser.id);
      console.log(`✅ Contacto ${foundUser.username} agregado exitosamente`);

      // Verificar si ahora son contactos mutuos
      const areMutualContacts = await ContactService.areUsersContacts(currentUser.id, foundUser.id);

      if (areMutualContacts) {
        // ✅ Contactos mutuos = Chat GRATIS
        Alert.alert(
          '¡Contacto agregado! 🎉',
          `${foundUser.username} también te tiene agregado.\n\n✅ Pueden chatear GRATIS (contactos mutuos)\n\nHaz clic en el contacto para empezar a chatear.`,
          [{ text: 'OK' }]
        );
      } else {
        // ⚠️ NO son contactos mutuos = Pueden necesitar pago
        Alert.alert(
          'Contacto agregado ✓',
          `${foundUser.username} ha sido agregado a tu lista.\n\n💡 Tienes 2 opciones para chatear:\n\n1️⃣ GRATIS: Espera a que ${foundUser.username} te agregue también\n\n2️⃣ PAGO: Haz clic en el contacto y paga para chatear inmediatamente`,
          [{ text: 'OK' }]
        );
      }

      setSearchQuery(''); // Limpia el campo de búsqueda
    } catch (error: any) {
      console.error('Error al agregar contacto:', error);

      // Mensajes de error específicos
      if (error.message?.includes('ya son contactos')) {
        Alert.alert('Ya es tu contacto', 'Este usuario ya está en tu lista de contactos.');
      } else {
        Alert.alert('Error', error.message || 'Error al agregar usuario');
      }
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Acepta una solicitud de contacto pendiente
   */
  const handleAcceptRequest = async (request: ContactRequest) => {
    try {
      setIsLoading(true);
      await ContactService.acceptContactRequest(request.id, currentUser.id);
      Alert.alert('Solicitud Aceptada', `${request.fromUsername} ahora es tu contacto`);
    } catch (error: any) {
      console.error('Error al aceptar solicitud:', error);
      Alert.alert('Error', error.message || 'Error al aceptar solicitud');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Rechaza una solicitud de contacto pendiente
   */
  const handleRejectRequest = async (request: ContactRequest) => {
    try {
      setIsLoading(true);
      await ContactService.rejectContactRequest(request.id, currentUser.id);
      Alert.alert('Solicitud Rechazada', `Solicitud de ${request.fromUsername} rechazada`);
    } catch (error: any) {
      console.error('Error al rechazar solicitud:', error);
      Alert.alert('Error', error.message || 'Error al rechazar solicitud');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Elimina un contacto de la lista
   */
  const handleRemoveContact = (contact: Contact) => {
    Alert.alert(
      'Eliminar Contacto',
      `¿Estás seguro de que quieres eliminar a ${contact.username} de tus contactos?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsLoading(true);
              await ContactService.removeContact(currentUser.id, contact.id);
              Alert.alert('Contacto Eliminado', `${contact.username} ha sido eliminado de tus contactos`);
            } catch (error) {
              console.error('Error al eliminar contacto:', error);
              Alert.alert('Error', 'Error al eliminar contacto');
            } finally {
              setIsLoading(false);
            }
          }
        }
      ]
    );
  };

  /**
   * Manejar el clic en un contacto
   * Sistema híbrido: Contactos mutuos GRATIS + Sistema de pago
   * 1. Si son contactos mutuos → Chat GRATIS (sin verificar blockchain)
   * 2. Si NO son contactos mutuos → Verificar si alguien pagó en blockchain
   */
  const handleContactPress = async (contact: Contact) => {
    try {
      console.log(`\n🎯 Click en contacto: ${contact.username}`);

      // PASO 1: Verificar si son contactos mutuos (GRATIS)
      console.log('📋 Verificando si son contactos mutuos en Firebase...');
      const areMutualContacts = await ContactService.areUsersContacts(currentUser.id, contact.id);

      if (areMutualContacts) {
        // ✅ SON CONTACTOS MUTUOS → Chat GRATIS (no verificar blockchain)
        console.log(`✅ ¡Contactos mutuos! Chat GRATIS con ${contact.username}`);
        onContactPress(contact);
        return;
      }

      console.log(`❌ No son contactos mutuos - verificando blockchain...`);

      // PASO 2: No son contactos mutuos → Verificar blockchain
      if (!isConnected || !address || !contact.walletAddress) {
        // Sin wallet conectada, permitir chat solo si son contactos mutuos (ya verificado arriba)
        Alert.alert(
          'Wallet requerida',
          `No son contactos mutuos. Necesitas conectar tu wallet y pagar para chatear con ${contact.username}.`
        );
        return;
      }

      // Verificación BIDIRECCIONAL en blockchain: si CUALQUIERA pagó, ambos pueden chatear
      const canChat = await contractService.canChatBidirectional(address, contact.walletAddress);

      if (canChat) {
        // ✅ Alguien pagó en blockchain
        console.log(`✅ Acceso blockchain permitido - abriendo chat con ${contact.username}`);
        onContactPress(contact);
      } else {
        // ❌ NADIE ha pagado - mostrar modal de pago
        console.log(`❌ Sin acceso - mostrando modal de pago`);

        const accessPrice = await contractService.getAccessPrice(contact.walletAddress);

        if (parseFloat(accessPrice) === 0) {
          Alert.alert(
            'Sin precio de acceso',
            `${contact.username} no ha establecido un precio de acceso para mensajes.\n\nOpciones:\n1. Espera a que ${contact.username} te agregue como contacto\n2. Espera a que ${contact.username} establezca un precio`
          );
          return;
        }

        setSelectedContactForPayment(contact);
        setShowPaymentModal(true);
      }
    } catch (error) {
      console.error('Error checking message permission:', error);
      // En caso de error, permitir el acceso para no bloquear al usuario
      Alert.alert(
        'Error de verificación',
        'No se pudo verificar el acceso. Intenta de nuevo.'
      );
    }
  };

  /**
   * Renderiza un item de contacto en la lista
   */
  const renderContactItem = ({ item }: { item: Contact }) => {
    const price = contactPrices[item.id] || '0';
    const hasAccess = paymentStatuses[item.id] || false;
    const priceFloat = parseFloat(price);
    const contactChatData = chatData[item.id];

    // Formatear fecha y hora en formato corto
    const formatDateTime = (date: Date | null) => {
      if (!date) return '';
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 60) {
        return `${diffMins}m`;
      } else if (diffHours < 24) {
        return `${diffHours}h`;
      } else if (diffDays < 7) {
        return `${diffDays}d`;
      } else {
        return date.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
      }
    };

    // Truncar mensaje a 33 caracteres
    const truncateMessage = (message: string | null) => {
      if (!message) return 'No hay mensajes';
      if (message.length <= 33) return message;
      return message.substring(0, 33) + '...';
    };

    return (
      <TouchableOpacity
        style={styles.contactItem}
        onPress={() => handleContactPress(item)}
        onLongPress={() => handleRemoveContact(item)}
      >
        {/* Avatar circular con inicial del username */}
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{item.username.charAt(0).toUpperCase()}</Text>
        </View>

        {/* Información del contacto */}
        <View style={styles.contactInfo}>
          <Text style={styles.contactName}>{item.username}</Text>
          {/* Previsualización del mensaje */}
          <Text style={styles.messagePreview}>
            {truncateMessage(contactChatData?.lastMessage)}
          </Text>
        </View>

        {/* Información del lado derecho */}
        <View style={styles.rightInfo}>
          {/* UUID */}
          <Text style={styles.contactIdRight}>{item.id.substring(0, 8)}</Text>
          {/* Fecha y hora */}
          {contactChatData?.lastMessageTimestamp && (
            <Text style={styles.dateTime}>
              {formatDateTime(contactChatData.lastMessageTimestamp)}
            </Text>
          )}
          {/* Información de precio y acceso */}
          {isConnected && item.walletAddress && (
            <View style={styles.paymentInfo}>
              {hasAccess ? (
                <Text style={styles.hasAccessText}>Acceso permanente</Text>
              ) : priceFloat > 0 ? (
                <Text style={styles.priceText}>{price} BUSD</Text>
              ) : (
                <Text style={styles.noPriceText}>Sin precio</Text>
              )}
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  /**
   * Renderiza un item de solicitud pendiente
   */
  const renderRequestItem = ({ item }: { item: ContactRequest }) => (
    <View style={styles.requestItem}>
      {/* Avatar circular con inicial del username */}
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{item.fromUsername.charAt(0).toUpperCase()}</Text>
      </View>

      {/* Información de la solicitud */}
      <View style={styles.requestInfo}>
        <Text style={styles.requestName}>{item.fromUsername}</Text>
        <Text style={styles.requestId}>UUID: {item.fromUserId}</Text>
        <Text style={styles.requestDate}>
          {item.createdAt.toLocaleDateString()} - {item.createdAt.toLocaleTimeString()}
        </Text>
      </View>

      {/* Botones de acción */}
      <View style={styles.requestActions}>
        <TouchableOpacity
          style={styles.acceptButton}
          onPress={() => handleAcceptRequest(item)}
        >
          <Text style={styles.acceptButtonText}>✓</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.rejectButton}
          onPress={() => handleRejectRequest(item)}
        >
          <Text style={styles.rejectButtonText}>✕</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  /**
   * Renderiza el contenido vacío cuando no hay items
   */
  const renderEmptyComponent = () => (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyText}>
        No tienes contactos aún. ¡Busca a alguien por su UUID o nombre de usuario!
      </Text>
    </View>
  );

  // Muestra indicador de carga inicial
  if (isLoading && contacts.length === 0 && pendingRequests.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Cargando contactos...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header con título y contador de solicitudes */}
      <View style={styles.header}>
        <Text style={styles.title}>Contactos</Text>
        {pendingRequests.length > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{pendingRequests.length}</Text>
          </View>
        )}
      </View>

      {/* Sección para agregar nuevo contacto */}
      <View style={styles.addContactSection}>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por UUID o nombre de usuario"
          placeholderTextColor="#A0A0A0"
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TouchableOpacity
          style={styles.addButton}
          onPress={handleAddContact}
          disabled={isLoading}
        >
          <Text style={styles.addButtonText}>Agregar</Text>
        </TouchableOpacity>
      </View>

      {/* Ayuda rápida - Sistema híbrido */}
      {contacts.length === 0 && (
        <View style={styles.helpBanner}>
          <Text style={styles.helpText}>
            💡 Cómo funciona:{'\n'}
            1️⃣ Busca y agrega usuarios GRATIS (sin pago){'\n'}
            2️⃣ Si ambos se tienen agregados → Chat GRATIS{'\n'}
            3️⃣ Si no es contacto mutuo → Paga una vez para chatear{'\n\n'}
            Busca usuarios por UUID o nombre de usuario.
          </Text>
        </View>
      )}

      {/* Tabs para cambiar entre contactos y configuración */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'contacts' && styles.activeTab]}
          onPress={() => setActiveTab('contacts')}
        >
          <Text style={[styles.tabText, activeTab === 'contacts' && styles.activeTabText]}>
            Contactos ({contacts.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'settings' && styles.activeTab]}
          onPress={() => setActiveTab('settings')}
        >
          <Text style={[styles.tabText, activeTab === 'settings' && styles.activeTabText]}>
            Configuración
          </Text>
        </TouchableOpacity>
      </View>

      {/* Contenido según el tab activo */}
      {activeTab === 'contacts' ? (
        <FlatList
          data={contacts.sort((a, b) => {
            // Ordenar contactos por mensaje más reciente
            const aTimestamp = chatData[a.id]?.lastMessageTimestamp;
            const bTimestamp = chatData[b.id]?.lastMessageTimestamp;

            // Si ninguno tiene mensajes, mantener orden original
            if (!aTimestamp && !bTimestamp) return 0;
            // Si solo a no tiene mensajes, va al final
            if (!aTimestamp) return 1;
            // Si solo b no tiene mensajes, va al final
            if (!bTimestamp) return -1;

            // Ordenar por timestamp descendente (más reciente primero)
            return bTimestamp.getTime() - aTimestamp.getTime();
          })}
          renderItem={renderContactItem}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={renderEmptyComponent}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
          }
          contentContainerStyle={styles.listContent}
        />
      ) : (
        <ScrollView style={styles.settingsContainer}>
          {/* Configuración de precio de acceso */}
          <View style={styles.settingsSection}>
            <Text style={styles.sectionTitle}>Tu precio de acceso</Text>
            <View style={styles.priceCard}>
              <Text style={styles.currentPriceLabel}>Precio actual:</Text>
              <Text style={styles.currentPriceValue}>
                {parseFloat(userAccessPrice) > 0 ? `${userAccessPrice} BUSD` : 'No establecido'}
              </Text>
              <TouchableOpacity
                style={styles.setPriceButton}
                onPress={() => setShowPriceModal(true)}
                disabled={!isConnected}
              >
                <Text style={styles.setPriceButtonText}>
                  {parseFloat(userAccessPrice) > 0 ? 'Cambiar precio' : 'Establecer precio'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Información - Sistema híbrido */}
          <View style={styles.infoSection}>
            <Text style={styles.infoTitle}>💡 Sistema híbrido de mensajería</Text>
            <Text style={styles.infoText}>
              {"\n"}✅ AGREGAR CONTACTOS:{"\n"}
              • Busca por UUID o nombre de usuario{"\n"}
              • Agrégalos GRATIS (sin necesidad de pago){"\n"}
              • Sin límite de contactos{"\n"}
              {"\n"}🆓 CHATEAR GRATIS:{"\n"}
              • Si ambos se tienen agregados = Chat GRATIS{"\n"}
              • No requiere wallet ni pagos{"\n"}
              • Ideal para amigos y conocidos{"\n"}
              {"\n"}💰 CHATEAR CON PAGO:{"\n"}
              • Si NO te tienen agregado = Requiere pago{"\n"}
              • Establece tu precio en BUSD{"\n"}
              • Quien paga obtiene acceso permanente{"\n"}
              • Recibes el 95% del pago{"\n"}
              • Previene spam con barrera económica
            </Text>
          </View>

          {/* Solicitudes pendientes (legacy) */}
          {pendingRequests.length > 0 && (
            <View style={styles.requestsSection}>
              <Text style={styles.sectionTitle}>Solicitudes pendientes (Sistema anterior)</Text>
              <FlatList
                data={pendingRequests}
                renderItem={renderRequestItem}
                keyExtractor={(item) => item.id}
                scrollEnabled={false}
              />
            </View>
          )}
        </ScrollView>
      )}

      {/* Modales */}
      {isConnected && address && (
        <>
          <PriceSettingsModal
            isVisible={showPriceModal}
            onClose={() => setShowPriceModal(false)}
            userAddress={address}
            onPriceUpdated={(newPrice) => {
              setUserAccessPrice(newPrice);
              setShowPriceModal(false);
            }}
          />
          
          {selectedContactForPayment && (
            <PaymentModal
              isVisible={showPaymentModal}
              onClose={() => {
                setShowPaymentModal(false);
                setSelectedContactForPayment(null);
              }}
              recipientAddress={selectedContactForPayment.walletAddress || ''}
              recipientUsername={selectedContactForPayment.username}
              onPaymentSuccess={async () => {
                setShowPaymentModal(false);

                // Agregar el contacto a la lista si no existe
                if (selectedContactForPayment) {
                  try {
                    const existingContact = contacts.find(c => c.id === selectedContactForPayment.id);

                    if (!existingContact) {
                      // Agregar a Firebase como contacto
                      await ContactService.addContact(currentUser.id, selectedContactForPayment.id);
                      console.log(`✅ Contacto ${selectedContactForPayment.username} agregado después del pago`);
                    }

                    // Recargar datos de pago para actualizar la UI
                    if (address) {
                      await loadContactsPaymentData(contacts);
                    }

                    // Mostrar mensaje de éxito
                    Alert.alert(
                      '¡Pago exitoso! 🎉',
                      `Ahora puedes enviar mensajes a ${selectedContactForPayment.username} permanentemente.\n\nEl contacto ha sido agregado a tu lista.`,
                      [
                        {
                          text: 'Chatear ahora',
                          onPress: () => onContactPress(selectedContactForPayment)
                        },
                        {
                          text: 'OK',
                          style: 'cancel'
                        }
                      ]
                    );
                  } catch (error) {
                    console.error('Error agregando contacto:', error);
                    Alert.alert('Aviso', 'El pago fue exitoso pero hubo un error al agregar el contacto. Por favor refresca la lista.');
                  }
                }

                setSelectedContactForPayment(null);
              }}
            />
          )}
        </>
      )}
    </View>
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
    justifyContent: 'center',
    padding: SCREEN_WIDTH * 0.05,
    backgroundColor: 'rgba(26, 26, 26, 0.95)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(29, 185, 84, 0.2)',
  },
  title: {
    fontSize: Math.min(SCREEN_WIDTH * 0.07, 28),
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  badge: {
    backgroundColor: '#FF4D4D', // Rojo coral
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    minWidth: 24,
    alignItems: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  addContactSection: {
    flexDirection: 'row',
    padding: SCREEN_WIDTH * 0.04,
    backgroundColor: 'rgba(26, 26, 26, 0.95)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(29, 185, 84, 0.2)',
  },
  searchInput: {
    flex: 1,
    backgroundColor: 'rgba(32, 32, 32, 0.9)',
    borderRadius: SCREEN_WIDTH * 0.02,
    padding: SCREEN_WIDTH * 0.03,
    fontSize: Math.min(SCREEN_WIDTH * 0.04, 16),
    marginRight: SCREEN_WIDTH * 0.03,
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(29, 185, 84, 0.3)',
  },
  addButton: {
    backgroundColor: '#1DB954',
    borderRadius: SCREEN_WIDTH * 0.02,
    paddingHorizontal: SCREEN_WIDTH * 0.05,
    justifyContent: 'center',
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: Math.min(SCREEN_WIDTH * 0.04, 16),
    fontWeight: '600',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(26, 26, 26, 0.95)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(29, 185, 84, 0.2)',
  },
  tab: {
    flex: 1,
    paddingVertical: SCREEN_HEIGHT * 0.02,
    alignItems: 'center',
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#1DB954',
  },
  tabText: {
    fontSize: Math.min(SCREEN_WIDTH * 0.04, 16),
    color: '#A0A0A0',
  },
  activeTabText: {
    color: '#1DB954',
    fontWeight: '600',
  },
  listContent: {
    flexGrow: 1,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SCREEN_WIDTH * 0.04,
    backgroundColor: 'rgba(26, 26, 26, 0.6)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(29, 185, 84, 0.1)',
  },
  avatar: {
    width: Math.min(SCREEN_WIDTH * 0.13, 50),
    height: Math.min(SCREEN_WIDTH * 0.13, 50),
    borderRadius: Math.min(SCREEN_WIDTH * 0.065, 25),
    backgroundColor: '#1DB954',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SCREEN_WIDTH * 0.03,
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 3,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: Math.min(SCREEN_WIDTH * 0.05, 20),
    fontWeight: 'bold',
  },
  contactInfo: {
    flex: 1,
  },
  contactName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF', // Blanco puro
    marginBottom: 4,
  },
  messagePreview: {
    fontSize: 14,
    color: '#FFFFFF', // Blanco puro
    marginTop: 2,
  },
  rightInfo: {
    alignItems: 'flex-end',
  },
  contactIdRight: {
    fontSize: 12,
    color: '#A0A0A0', // Gris claro
    marginBottom: 4,
  },
  dateTime: {
    fontSize: 12,
    color: '#A0A0A0', // Gris claro
    marginBottom: 4,
  },
  requestItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#1A1A1A', // Gris oscuro
    borderBottomWidth: 1,
    borderBottomColor: '#2A2A2A',
  },
  requestInfo: {
    flex: 1,
    marginRight: 12,
  },
  requestName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF', // Blanco puro
    marginBottom: 4,
  },
  requestId: {
    fontSize: 12,
    color: '#A0A0A0', // Gris claro
    marginBottom: 2,
  },
  requestDate: {
    fontSize: 11,
    color: '#A0A0A0',
  },
  requestActions: {
    flexDirection: 'row',
  },
  acceptButton: {
    backgroundColor: '#1DB954', // Verde brillante
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  acceptButtonText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  rejectButton: {
    backgroundColor: '#FF4D4D', // Rojo coral
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rejectButtonText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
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
  
  // Estilos para información de pago en contactos
  paymentInfo: {
    marginTop: 4,
  },
  hasAccessText: {
    fontSize: 11,
    color: '#A0A0A0', // Gris claro
    fontWeight: '400',
  },
  priceText: {
    fontSize: 11,
    color: '#A0A0A0', // Gris claro
    fontWeight: '400',
  },
  noPriceText: {
    fontSize: 11,
    color: '#A0A0A0', // Gris claro
    fontWeight: '400',
  },
  
  // Estilos para la sección de configuración
  settingsContainer: {
    flex: 1,
    padding: 16,
    backgroundColor: '#0E0E0E',
  },
  settingsSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF', // Blanco puro
    marginBottom: 12,
  },
  priceCard: {
    backgroundColor: '#1A1A1A', // Gris oscuro
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  currentPriceLabel: {
    fontSize: 14,
    color: '#A0A0A0', // Gris claro
    marginBottom: 4,
  },
  currentPriceValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  setPriceButton: {
    backgroundColor: '#1DB954', // Verde brillante
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  setPriceButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  infoSection: {
    backgroundColor: '#1A1A1A', // Gris oscuro
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1DB954', // Verde brillante
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#A0A0A0', // Gris claro
    lineHeight: 20,
  },
  requestsSection: {
    marginTop: 24,
  },
  helpBanner: {
    backgroundColor: '#1A1A1A', // Gris oscuro
    borderLeftWidth: 4,
    borderLeftColor: '#FFD700', // Dorado
    padding: 12,
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  helpText: {
    fontSize: 13,
    color: '#A0A0A0', // Gris claro
    lineHeight: 18,
  },
});