# Sistema de Login con Wallet - M2MCHAT

## Descripción General

Este sistema implementa un login completo usando conexión de wallet con Reown (AppKit) y autenticación con Firebase. Los usuarios pueden registrarse automáticamente conectando su wallet y completando su perfil.

## Arquitectura del Sistema

### 🔧 Componentes Principales

1. **AuthService** (`services/authService.ts`)
   - Maneja la autenticación con Firebase
   - Genera UUIDs únicos de 10 dígitos
   - Gestiona registro y login de usuarios
   - Actualiza fechas de último acceso

2. **useWalletConnection** (`hooks/useWalletConnection.ts`)
   - Hook personalizado para conexión de wallet
   - Integra con Reown AppKit
   - Proporciona estado de conexión y funciones

3. **App Component** (`app/index.tsx`)
   - Componente principal con lógica de autenticación
   - Maneja 3 estados: sin conexión, registro, usuario logueado
   - UI completa con formularios y perfil

### 🎯 Flujo de Autenticación

#### 1. **Usuario Nuevo (Sin Wallet Conectada)**
```
Vista de Bienvenida
      ↓
Usuario presiona "Connect Wallet"
      ↓
Se abre modal de Reown AppKit
      ↓
Usuario selecciona y conecta wallet
```

#### 2. **Usuario Nuevo (Con Wallet Conectada)**
```
Wallet conectada → Verificación en Firebase
      ↓
Usuario no encontrado
      ↓
Formulario de registro:
- Muestra dirección de wallet conectada
- Campo para nombre de usuario
- Validaciones (min 3 caracteres)
      ↓
Usuario completa registro
      ↓
Se genera UUID automático (10 dígitos)
      ↓
Datos guardados en Firebase:
- UUID generado
- Wallet address
- Username elegido
- Fechas de creación y último login
```

#### 3. **Usuario Existente (Reconexión)**
```
Wallet conectada → Verificación en Firebase
      ↓
Usuario encontrado
      ↓
Actualiza fecha de último login
      ↓
Muestra vista de perfil con:
- Nombre de usuario
- UUID
- Dirección de wallet
- Último login
```

### 🗄️ Estructura de Datos en Firebase

#### Colección: `users`
- **Document ID**: `wallet_address` (en minúsculas)
- **Campos**:
  ```typescript
  {
    id: string,           // UUID de 10 dígitos
    username: string,     // Nombre de usuario elegido
    walletAddress: string,// Dirección de wallet (minúsculas)
    createdAt: Date,      // Fecha de registro
    lastLogin: Date       // Último acceso
  }
  ```

### 🎨 Estados de la UI

#### 1. **Vista de Bienvenida** (Sin wallet)
- Título "M2MCHAT"
- Mensaje de bienvenida
- Botón "Connect Wallet" (AppKitButton)

#### 2. **Vista de Registro** (Wallet conectada, usuario nuevo)
- Título "¡Wallet Conectada!"
- Muestra dirección de wallet
- Campo de entrada para username
- Botón "Registrarse"
- Validaciones en tiempo real

#### 3. **Vista de Perfil** (Usuario autenticado)
- Mensaje de bienvenida personalizado
- Tarjeta con información del usuario:
  - Nombre de usuario
  - UUID único
  - Dirección de wallet
  - Fecha de último login
- Botón para gestionar wallet
- Botón "Cerrar Sesión"

#### 4. **Vista de Carga** (Verificando usuario)
- Indicador de actividad
- Mensaje "Verificando usuario..."

### 🔒 Características de Seguridad

1. **Validación de Inputs**
   - Username mínimo 3 caracteres, máximo 20
   - Sanitización de espacios en blanco
   - Verificación de disponibilidad

2. **Gestión de Estados**
   - Manejo de errores con alertas
   - Estados de carga para mejor UX
   - Verificación automática de conexión

3. **Firebase Security**
   - Direcciones de wallet en minúsculas
   - Validación de documentos existentes
   - Manejo de errores de red

### 🚀 Funcionalidades Implementadas

#### ✅ Registro Automático
- [x] Conexión de wallet con Reown
- [x] Generación automática de UUID (10 dígitos)
- [x] Formulario de registro con validaciones
- [x] Guardado en Firebase Firestore

#### ✅ Login Automático
- [x] Detección de usuarios existentes
- [x] Actualización de último login
- [x] Persistencia de sesión

#### ✅ Gestión de Perfil
- [x] Vista de información del usuario
- [x] Manejo de wallet conectada
- [x] Opción de logout

#### ✅ UX/UI Completa
- [x] Diseño responsivo
- [x] Estados de carga
- [x] Mensajes de error/éxito
- [x] Navegación fluida

### 🔧 Configuración Técnica

#### Dependencias Principales
```json
{
  "@reown/appkit-ethers-react-native": "^1.3.2",
  "firebase": "^12.3.0",
  "ethers": "^6.15.0"
}
```

#### Redes Blockchain Soportadas
- Ethereum Mainnet
- Polygon
- Binance Smart Chain

#### Métodos de Conexión
- Wallets nativas
- WalletConnect
- Email/Social login (opcional)

### 📱 Próximos Pasos para Chat

El sistema está preparado para la implementación de chat con:

1. **Identificadores Únicos**: Cada usuario tiene un UUID de 10 dígitos
2. **Autenticación Verificada**: Wallet conectada y perfil completo
3. **Base de Datos Lista**: Firebase configurado para mensajes
4. **Estructura de Usuario**: Datos completos para referencias en chat

### 🎯 Comandos de Desarrollo

```bash
# Instalar dependencias
npm install

# Iniciar en desarrollo
npm start

# Verificar código
npm run lint

# Compilar para Android
npm run android

# Compilar para iOS
npm run ios
```

### 📝 Notas de Implementación

- Todos los comentarios están en español como solicitado
- Código siguiendo buenas prácticas de React Native
- Manejo de errores robusto
- UI/UX intuitiva y responsiva
- Preparado para escalabilidad futura

El sistema está **100% funcional** y listo para testing y implementación de funcionalidades de chat.