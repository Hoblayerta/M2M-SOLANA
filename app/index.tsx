// Removed AppKit UI imports - using native React Native components
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { CompleteWalletButton } from '../components/CompleteWalletButton';
import { AppKitProvider } from '../components/AppKitProvider';
import { ChatScreen } from '../components/ChatScreen';
import { ContactsList } from '../components/ContactsList';
import { NetworkIndicator } from '../components/NetworkIndicator';
import { Web3Background } from '../components/Web3Background';
import { useCompleteSystem } from '../hooks/useCompleteSystem';
import { Contact } from '../types/chat.types';
// import { NotificationService } from '../services/notificationService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Componente principal de la aplicación
function AppContent() {
  // Hook completo que maneja todo el sistema
  const {
    // Wallet state
    isConnected,
    address,
    balance,

    // User state
    currentUser,
    isAuthenticated,
    needsRegistration,
    isLoading,

    // Creator state
    isCreator,
    creatorProfile,

    // System status
    isFullyConnected
  } = useCompleteSystem();

  // Estados de la aplicación
  const [currentScreen, setCurrentScreen] = useState<'profile' | 'chat' | 'chats'>('chats');
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);

  // Todo el manejo de estado ahora está en useCompleteSystem

  /**
   * Efecto para inicializar notificaciones push cuando el usuario está autenticado
   * DESHABILITADO - Se usará en versión futura
   */
  /*
  useEffect(() => {
    const initializeNotifications = async () => {
      if (currentUser) {
        try {
          // Configurar el comportamiento de notificaciones
          NotificationService.configure();

          // Registrar el dispositivo para notificaciones push
          const token = await NotificationService.registerForPushNotifications(currentUser.id);

          if (token) {
            console.log('✅ Notificaciones inicializadas correctamente');
          }

          // Configurar listeners para manejar notificaciones
          NotificationService.setupNotificationListeners(
            (notification) => {
              console.log('📩 Notificación recibida:', notification);
            },
            (response) => {
              console.log('👆 Usuario tocó la notificación:', response);
              // Aquí podrías navegar al chat correspondiente si la notificación contiene datos
            }
          );
        } catch (error) {
          console.error('Error al inicializar notificaciones:', error);
        }
      }

      // Cleanup: remover listeners cuando el usuario se desautentica
      return () => {
        NotificationService.removeNotificationListeners();
      };
    };

    initializeNotifications();
  }, [currentUser]);
  */

  // Función de registro ahora está en useCompleteSystem


  /**
   * Función para manejar la selección de un contacto
   * Navega a la pantalla de chat con el contacto seleccionado
   */
  const handleContactPress = (contact: Contact) => {
    setSelectedContact(contact);
    setCurrentScreen('chat');
  };

  /**
   * Función para volver a la lista de chats desde el chat individual
   */
  const handleBackToContacts = () => {
    setSelectedContact(null);
    setCurrentScreen('chats');
  };

  // Vista de carga mientras se verifica el estado del usuario
  if (isLoading) {
    return (
      <Web3Background>
        <SafeAreaView style={styles.container}>
          <Text style={styles.title}>M2MChat</Text>
          <ActivityIndicator size="large" color="#1DB954" />
          <Text style={styles.loadingText}>
            {!isConnected ? 'Inicializando...' : 'Verificando usuario...'}
          </Text>
        </SafeAreaView>
      </Web3Background>
    );
  }

  // Vista para usuario autenticado - Muestra diferentes pantallas según navegación
  if (isFullyConnected) {
    // Pantalla de chat con un contacto específico
    if (currentScreen === 'chat' && selectedContact) {
      return (
        <Web3Background>
          <SafeAreaView style={styles.fullScreenContainer}>
            <ChatScreen
              currentUser={currentUser}
              contact={selectedContact}
              onBack={() => setCurrentScreen('chats')}
            />
            {/* Mobile Wallet Adapter modal handled automatically */}
          </SafeAreaView>
        </Web3Background>
      );
    }

    // Renderizar contenido según la pantalla actual
    const renderContent = () => {
      switch (currentScreen) {
        case 'chats':
          return (
            <View style={styles.contentContainer}>
              <ContactsList
                currentUser={currentUser}
                onContactPress={handleContactPress}
              />
            </View>
          );

        case 'profile':
          return (
            <View style={styles.contentContainer}>
              <ScrollView style={styles.profileSection}>
                <NetworkIndicator />

                <View style={styles.userCard}>
                  <View style={styles.userInfoRow}>
                    <Text style={styles.userLabel}>UUID:</Text>
                    <Text style={styles.userValue}>{currentUser.id}</Text>
                  </View>

                  <View style={styles.userInfoRow}>
                    <Text style={styles.userLabel}>Wallet Address:</Text>
                    <Text style={styles.userValue} numberOfLines={1} ellipsizeMode="middle">
                      {currentUser.walletAddress}
                    </Text>
                  </View>

                  <View style={styles.userInfoRow}>
                    <Text style={styles.userLabel}>Último Login:</Text>
                    <Text style={styles.userValue}>
                      {currentUser.lastLogin.toLocaleDateString()} {currentUser.lastLogin.toLocaleTimeString()}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.backToChatButton}
                  onPress={() => setCurrentScreen('chats')}
                >
                  <Text style={styles.backToChatButtonText}>Volver al Chat</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          );

        default:
          return null;
      }
    };

    // Pantalla principal con header y navegación
    return (
      <Web3Background>
        <SafeAreaView style={styles.fullScreenContainer}>
          {/* Header superior */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.profileButton}
              onPress={() => setCurrentScreen('profile')}
            >
              <View style={styles.profileIcon}>
                <Text style={styles.profileIconText}>
                  {currentUser.username.charAt(0).toUpperCase()}
                </Text>
              </View>
            </TouchableOpacity>

            <View style={styles.headerCenter}>
              <Text style={styles.headerUsername}>
                {isCreator ? '🎨' : '👤'} {currentUser.username}
              </Text>
              {isCreator && creatorProfile && (
                <Text style={styles.headerCreatorInfo}>
                  Creador • {creatorProfile.priceInSol} SOL
                </Text>
              )}
            </View>

            <View style={styles.headerRight}>
              <CompleteWalletButton balance="hide" />
            </View>
          </View>

          {/* Contenido */}
          {renderContent()}

          {/* Mobile Wallet Adapter modal handled automatically */}
        </SafeAreaView>
      </Web3Background>
    );
  }

  // El registro ahora se maneja automáticamente con CompleteWalletButton

  // Vista inicial - Sin wallet conectada
  return (
    <Web3Background>
      <SafeAreaView style={styles.container}>
        <View style={styles.welcomeContainer}>
          <Text style={styles.welcomeTitle}>Bienvenidos a M2M</Text>
          <Text style={styles.welcomeDescription}>
            La aplicación de mensajería más segura del planeta.
          </Text>

          {/* Botón para conectar wallet */}
          <View style={styles.buttonContainer}>
            <CompleteWalletButton balance="show" />
          </View>
        </View>

        {/* Mobile Wallet Adapter modal handled automatically */}
      </SafeAreaView>
    </Web3Background>
  );
}

// Export principal con Provider
export default function App() {
  return (
    <AppKitProvider>
      <AppContent />
    </AppKitProvider>
  );
}

// Estilos Web3 responsivos con paleta de colores oscura
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent', // Transparente para mostrar Web3Background
  },
  fullScreenContainer: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollContainer: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SCREEN_WIDTH * 0.05, // 5% del ancho de pantalla
  },
  title: {
    marginBottom: SCREEN_HEIGHT * 0.05,
    fontSize: Math.min(SCREEN_WIDTH * 0.08, 36), // Responsivo, max 36
    fontWeight: 'bold',
    color: '#1A1A1A',
  },
  loadingText: {
    marginTop: SCREEN_HEIGHT * 0.02,
    fontSize: Math.min(SCREEN_WIDTH * 0.04, 16),
    color: '#A0A0A0',
  },

  // Estilos para la vista de bienvenida
  welcomeContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SCREEN_WIDTH * 0.05,
  },
  welcomeTitle: {
    fontSize: Math.min(SCREEN_WIDTH * 0.09, 36),
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: SCREEN_HEIGHT * 0.02,
    textAlign: 'center',
    letterSpacing: 1,
  },
  welcomeDescription: {
    fontSize: Math.min(SCREEN_WIDTH * 0.045, 18),
    color: '#A0A0A0',
    textAlign: 'center',
    marginBottom: SCREEN_HEIGHT * 0.06,
    lineHeight: Math.min(SCREEN_WIDTH * 0.065, 26),
    paddingHorizontal: SCREEN_WIDTH * 0.05,
  },

  // Estilos para el perfil de usuario
  profileContainer: {
    width: '100%',
    alignItems: 'center',
  },
  welcomeText: {
    fontSize: 24,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 24,
  },
  userCard: {
    backgroundColor: 'rgba(26, 26, 26, 0.8)', // Transparente para ver fondo web3
    borderRadius: SCREEN_WIDTH * 0.04,
    padding: SCREEN_WIDTH * 0.05,
    width: '100%',
    borderWidth: 1,
    borderColor: 'rgba(29, 185, 84, 0.2)', // Verde sutil
    marginBottom: SCREEN_HEIGHT * 0.03,
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 3,
  },
  userInfoRow: {
    marginBottom: 16,
  },
  userLabel: {
    fontSize: 14,
    color: '#A0A0A0', // Texto secundario
    marginBottom: 4,
  },
  userValue: {
    fontSize: 16,
    fontWeight: '500',
    color: '#FFFFFF',
  },

  // Estilos para el registro
  registrationContainer: {
    width: '100%',
    alignItems: 'center',
  },
  registrationTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  registrationSubtitle: {
    fontSize: 16,
    color: '#A0A0A0',
    marginBottom: 24,
    textAlign: 'center',
  },
  walletInfo: {
    backgroundColor: 'rgba(26, 26, 26, 0.8)',
    borderRadius: SCREEN_WIDTH * 0.03,
    padding: SCREEN_WIDTH * 0.04,
    width: '100%',
    marginBottom: SCREEN_HEIGHT * 0.03,
    borderWidth: 1,
    borderColor: 'rgba(29, 185, 84, 0.2)',
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  walletLabel: {
    fontSize: 14,
    color: '#A0A0A0',
    marginBottom: 4,
  },
  walletAddress: {
    fontSize: 16,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  inputContainer: {
    width: '100%',
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: 'rgba(32, 32, 32, 0.9)',
    borderRadius: SCREEN_WIDTH * 0.03,
    padding: SCREEN_WIDTH * 0.04,
    fontSize: Math.min(SCREEN_WIDTH * 0.04, 16),
    borderWidth: 1,
    borderColor: 'rgba(29, 185, 84, 0.3)',
    color: '#FFFFFF',
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  inputHint: {
    fontSize: 12,
    color: '#A0A0A0',
    marginTop: 4,
  },
  registerButton: {
    backgroundColor: '#1DB954',
    borderRadius: SCREEN_WIDTH * 0.03,
    padding: SCREEN_WIDTH * 0.04,
    width: '100%',
    alignItems: 'center',
    marginBottom: SCREEN_HEIGHT * 0.02,
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 5,
  },
  registerButtonText: {
    color: '#FFFFFF',
    fontSize: Math.min(SCREEN_WIDTH * 0.04, 16),
    fontWeight: '600',
  },
  disabledButton: {
    backgroundColor: '#2A2A2A',
    shadowOpacity: 0,
  },
  logoutButton: {
    backgroundColor: '#FF4D4D',
    borderRadius: SCREEN_WIDTH * 0.03,
    padding: SCREEN_WIDTH * 0.04,
    width: '100%',
    alignItems: 'center',
    marginTop: SCREEN_HEIGHT * 0.02,
    shadowColor: '#FF4D4D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 5,
  },
  logoutButtonText: {
    color: '#FFFFFF',
    fontSize: Math.min(SCREEN_WIDTH * 0.04, 16),
    fontWeight: '600',
  },
  buttonContainer: {
    gap: 8,
    marginBottom: 16,
  },
  contactsButton: {
    backgroundColor: '#1DB954', // Verde brillante
    borderRadius: 12,
    padding: 16,
    width: '100%',
    alignItems: 'center',
    marginBottom: 16,
  },
  contactsButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  floatingBackButton: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    backgroundColor: '#1DB954',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
  },
  floatingBackButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },

  // Header superior
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_WIDTH * 0.04,
    paddingTop: SCREEN_HEIGHT * 0.06,
    paddingBottom: SCREEN_HEIGHT * 0.015,
    backgroundColor: '#1A1A1A',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(42, 42, 42, 0.8)',
    backdropFilter: 'blur(10px)',
  },
  profileButton: {
    width: Math.min(SCREEN_WIDTH * 0.1, 44),
  },
  profileIcon: {
    width: Math.min(SCREEN_WIDTH * 0.1, 44),
    height: Math.min(SCREEN_WIDTH * 0.1, 44),
    borderRadius: Math.min(SCREEN_WIDTH * 0.05, 22),
    backgroundColor: '#1DB954',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 5,
  },
  profileIconText: {
    color: '#FFFFFF',
    fontSize: Math.min(SCREEN_WIDTH * 0.045, 18),
    fontWeight: 'bold',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'flex-start',
    justifyContent: 'center',
    marginLeft: SCREEN_WIDTH * 0.03,
  },
  headerUsername: {
    fontSize: Math.min(SCREEN_WIDTH * 0.045, 18),
    fontWeight: '600',
    color: '#FFFFFF',
  },
  headerCreatorInfo: {
    fontSize: 12,
    color: '#FF6B35',
    fontWeight: '500',
    marginTop: 2,
  },
  headerRight: {
    alignItems: 'flex-end',
  },

  // Contenedor de contenido
  contentContainer: {
    flex: 1,
    backgroundColor: 'transparent',
  },

  // Navegación inferior
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#1A1A1A',
    borderTopWidth: 1,
    borderTopColor: '#2A2A2A',
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  navIcon: {
    fontSize: 24,
    marginBottom: 4,
    opacity: 0.6,
  },
  navIconActive: {
    opacity: 1,
  },
  navLabel: {
    fontSize: 12,
    color: '#A0A0A0',
    fontWeight: '500',
  },
  navLabelActive: {
    color: '#1DB954',
    fontWeight: '600',
  },

  // Secciones
  contactsSection: {
    flex: 1,
    padding: 20,
  },
  settingsSection: {
    flex: 1,
    padding: 20,
  },
  profileSection: {
    flex: 1,
    padding: 20,
  },
  sectionTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 16,
    color: '#A0A0A0',
    marginBottom: 24,
    lineHeight: 22,
  },

  // Tarjetas placeholder
  placeholderCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  placeholderText: {
    fontSize: 20,
    color: '#FFFFFF',
    marginBottom: 8,
  },
  placeholderSubtext: {
    fontSize: 14,
    color: '#A0A0A0',
  },

  // Configuración
  settingsCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  settingsLabel: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  settingsValue: {
    fontSize: 16,
    color: '#1DB954',
    fontWeight: '600',
  },

  // Perfil
  profileHeader: {
    alignItems: 'center',
    marginBottom: 32,
  },
  avatarContainer: {
    width: Math.min(SCREEN_WIDTH * 0.25, 100),
    height: Math.min(SCREEN_WIDTH * 0.25, 100),
    borderRadius: Math.min(SCREEN_WIDTH * 0.125, 50),
    backgroundColor: '#1DB954',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SCREEN_HEIGHT * 0.02,
    borderWidth: 3,
    borderColor: '#00B37E',
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 8,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: Math.min(SCREEN_WIDTH * 0.1, 42),
    fontWeight: 'bold',
  },
  profileUsername: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  backToChatButton: {
    backgroundColor: '#1DB954',
    borderRadius: SCREEN_WIDTH * 0.03,
    padding: SCREEN_WIDTH * 0.04,
    width: '100%',
    alignItems: 'center',
    marginTop: SCREEN_HEIGHT * 0.02,
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 5,
  },
  backToChatButtonText: {
    color: '#FFFFFF',
    fontSize: Math.min(SCREEN_WIDTH * 0.04, 16),
    fontWeight: '600',
  },
});

