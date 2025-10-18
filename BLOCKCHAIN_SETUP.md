# 🚀 Blockchain Setup - Paid Messaging System

Guía completa para configurar y usar el sistema de mensajería pagada con smart contracts en BSC Testnet.

## 📋 Tabla de Contenidos

- [Resumen del Sistema](#resumen-del-sistema)
- [Configuración Inicial](#configuración-inicial)
- [Flujo de Usuario](#flujo-de-usuario)
- [Testing en BSC Testnet](#testing-en-bsc-testnet)
- [Troubleshooting](#troubleshooting)

---

## 🎯 Resumen del Sistema

### Arquitectura Implementada

```
Usuario A (Quiere enviar mensaje)
    ↓
    1. Conecta wallet con Reown AppKit
    ↓
    2. Verifica red BSC Testnet (Chain ID 97)
    ↓
    3. Consulta precio de acceso de Usuario B
    ↓
    4. Aprueba BUSD al contrato
    ↓
    5. Paga por acceso permanente
    ↓
    6. Smart Contract divide pago:
       - 95% → Usuario B
       - 5% → Plataforma
    ↓
    7. Usuario A puede enviar mensajes eternamente a Usuario B
```

### Smart Contract Desplegado

- **Dirección**: `0x039F84BaF64F7cE5C274cDd11A800ACC7347A809` ✅ **ACTUALIZADO**
- **Red**: BSC Testnet (Chain ID: 97)
- **Token**: BUSD - `0xeD24FC36d5Ee211Ea25A80239Fb8C4Cfd80f12Ee` ✅ **ACTUALIZADO**
- **Fee**: 5% (hardcoded en el contrato)

### 🔄 Mejora en la Implementación

El contrato actualizado usa una implementación más eficiente:

**Antes** (2 transacciones desde el usuario):
```solidity
transferFrom(msg.sender, receiver, 95%)  // Usuario → Receptor
transferFrom(msg.sender, feeCollector, 5%)  // Usuario → Plataforma
```

**Ahora** (1 transacción desde el usuario, contrato redistribuye):
```solidity
transferFrom(msg.sender, address(this), 100%)  // Usuario → Contrato
transfer(receiver, 95%)  // Contrato → Receptor
transfer(feeCollector, 5%)  // Contrato → Plataforma
```

**Beneficios**:
- ✅ Usuario solo aprueba una vez el monto total
- ✅ Menos posibilidad de errores de aprobación
- ✅ Más gas-efficient
- ✅ Patrón más estándar y seguro

### Funciones Principales

```solidity
// Establecer precio de acceso
setAccessPrice(uint256 price)

// Pagar por acceso permanente
payForPermanentAccess(address receiver)

// Verificar si puede enviar mensaje
canMessage(address sender, address receiver) → bool

// Consultar precio de acceso
accessPrice(address user) → uint256
```

---

## ⚙️ Configuración Inicial

### 1. Obtener BNB Testnet (para gas)

1. Visita el [BSC Testnet Faucet](https://testnet.bnbchain.org/faucet-smart)
2. Conecta tu wallet
3. Solicita BNB de testnet (necesario para pagar gas de transacciones)
4. Espera confirmación (~10 segundos)

### 2. Obtener BUSD Testnet (para pagos)

**Opción A: Faucet Oficial**
```
URL: https://testnet.binance.org/faucet-smart
Token: BUSD (0xeD24FC36d5Ee211Ea25A80239Fb8C4Cfd80f12Ee)
```

**Opción B: Swap de BNB → BUSD**
1. Visita PancakeSwap Testnet
2. Conecta wallet en BSC Testnet
3. Swap BNB → BUSD

**Opción C: Agregar Token Manualmente** ✅ **RECOMENDADO**
```
Token Contract: 0xeD24FC36d5Ee211Ea25A80239Fb8C4Cfd80f12Ee
Symbol: BUSD
Decimals: 18
Network: BSC Testnet
```

### 3. Configurar Wallet

Asegúrate de tener BSC Testnet agregada en tu wallet:

```json
{
  "chainName": "BSC Testnet",
  "chainId": 97,
  "nativeCurrency": {
    "name": "BNB",
    "symbol": "BNB",
    "decimals": 18
  },
  "rpcUrls": ["https://data-seed-prebsc-1-s1.bnbchain.org:8545"],
  "blockExplorerUrls": ["https://testnet.bscscan.com"]
}
```

---

## 👤 Flujo de Usuario

### Escenario: Usuario B establece precio

1. **Conectar Wallet**
   - Abre la app M2MCHAT
   - Click en "Connect Wallet"
   - Selecciona tu wallet (MetaMask, WalletConnect, etc.)
   - Aprueba la conexión

2. **Verificar Red**
   - Verás un indicador de red en la pantalla principal
   - ✅ Verde = BSC Testnet (correcto)
   - ⚠️ Naranja = Red incorrecta (cambiar a BSC Testnet)

3. **Establecer Precio de Acceso**
   - Ve a tu perfil
   - Click en "Set Access Price"
   - Ingresa precio en BUSD (ej: 1.5)
   - Verás breakdown de fees:
     - Tú recibes: 95% (1.425 BUSD)
     - Plataforma: 5% (0.075 BUSD)
   - Click en "Set Price"
   - **Transacción 1**: Aprobar en wallet (requiere BNB para gas)
   - Espera confirmación (~3 segundos)
   - ✅ Precio establecido on-chain

### Escenario: Usuario A paga por acceso

1. **Buscar Contacto**
   - Ve a la lista de contactos
   - Busca a Usuario B
   - Verás el precio de acceso: "1.5 BUSD"

2. **Iniciar Pago**
   - Click en "Pay for Access"
   - Revisa detalles del pago:
     - Precio total: 1.5 BUSD
     - Usuario B recibe: 1.425 BUSD
     - Fee plataforma: 0.075 BUSD
   - Click en "Pay"

3. **Transacción 1: BUSD Approval**
   - Wallet solicita aprobación para gastar BUSD
   - Aprobar transacción
   - Espera confirmación (~3 segundos)
   - ✅ BUSD aprobado

4. **Transacción 2: Pago**
   - Wallet solicita confirmación de pago
   - Aprobar transacción
   - Espera confirmación (~3 segundos)
   - ✅ Pago completado

5. **Resultado**
   - ✅ Acceso permanente otorgado
   - Ahora puedes enviar mensajes a Usuario B para siempre
   - No más pagos requeridos

---

## 🧪 Testing en BSC Testnet

### Test 1: Establecer Precio

```typescript
// Lo que hace la app internamente:
const priceInBUSD = "1.5"; // Usuario ingresa
const priceInWei = ethers.parseUnits(priceInBUSD, 18); // Convierte a wei
await contract.setAccessPrice(priceInWei); // Envía transacción
```

**Verificación**:
```bash
# Ver en BSCScan Testnet
https://testnet.bscscan.com/address/0x039F84BaF64F7cE5C274cDd11A800ACC7347A809

# Buscar evento: AccessPriceSet(userAddress, price)
```

### Test 2: Pagar por Acceso

```typescript
// Lo que hace la app internamente:
const receiverAddress = "0x..."; // Usuario B
const price = await contract.accessPrice(receiverAddress); // Consulta precio

// Paso 1: Aprobar BUSD
await busdContract.approve(contractAddress, price);

// Paso 2: Pagar
await contract.payForPermanentAccess(receiverAddress);
```

**Verificación**:
```bash
# Ver transacción en BSCScan
# Buscar evento: AccessGranted(payer, receiver, amount)

# Verificar acceso
const canMessage = await contract.canMessage(payerAddress, receiverAddress);
console.log(canMessage); // Debe ser true
```

### Test 3: Verificar Balances

```typescript
// Balance BUSD del pagador (debe haber disminuido)
const payerBalance = await busdContract.balanceOf(payerAddress);

// Balance BUSD del receptor (debe haber aumentado 95%)
const receiverBalance = await busdContract.balanceOf(receiverAddress);

// Balance BUSD del fee collector (debe haber aumentado 5%)
const feeCollectorBalance = await busdContract.balanceOf(feeCollectorAddress);
```

---

## 🔍 Troubleshooting

### Error: "window is not defined"

**Causa**: AuthProvider se inicializa antes de que React Native esté listo.

**Solución**: ✅ Ya implementado - AuthProvider deshabilitado en configuración inicial.

```typescript
// ✅ Correcto (implementado)
const config = defaultConfig({ metadata });

// ❌ Incorrecto (evitar)
const authProvider = new AuthProvider({ projectId, metadata });
```

### Error: "Red incorrecta"

**Síntomas**:
- Indicador de red muestra ⚠️ naranja
- No puedes establecer precio o pagar

**Solución**:
1. Abre tu wallet
2. Cambia a BSC Testnet (Chain ID 97)
3. Refresca la app
4. Verifica que el indicador esté verde ✅

### Error: "Insufficient BUSD balance"

**Causa**: No tienes suficiente BUSD en tu wallet.

**Solución**:
1. Obtén BUSD de testnet (ver [Configuración Inicial](#2-obtener-busd-testnet-para-pagos))
2. Verifica balance en wallet
3. Intenta de nuevo

### Error: "Insufficient BNB for gas"

**Causa**: No tienes BNB suficiente para pagar gas.

**Solución**:
1. Obtén BNB de testnet faucet
2. Espera confirmación
3. Intenta de nuevo

### Transacción pendiente por mucho tiempo

**Solución**:
1. Revisa en BSCScan si está confirmada
2. Si está stuck, intenta:
   - Speed up transaction (en wallet)
   - O espera a que se confirme (puede tomar hasta 1 min)

---

## 📊 Logs y Debugging

### Logs del ContractService

La app muestra logs detallados en consola:

```bash
🔗 Initiating setAccessPrice transaction...
💰 Setting price: 1.5 BUSD (1500000000000000000 wei)
⛽ Estimated gas: 45678
📤 Sending setAccessPrice transaction...
✅ Transaction sent! Hash: 0x123abc...
🔍 View on BSCScan: https://testnet.bscscan.com/tx/0x123abc...
```

### Verificar Red Activa

```bash
🌐 Red actual: {
  chainId: 97,
  name: 'bnbt',
  isBSCTestnet: true
}
```

Si ves:
```bash
⚠️ Red incorrecta: 1. Se requiere BSC Testnet (97)
```
→ Cambia a BSC Testnet en tu wallet.

---

## ✅ Checklist de Testing

- [ ] BNB Testnet obtenido del faucet
- [ ] BUSD Testnet agregado a wallet
- [ ] Wallet conectada a BSC Testnet
- [ ] Indicador de red muestra ✅ verde
- [ ] Precio de acceso establecido exitosamente
- [ ] Transacción visible en BSCScan
- [ ] BUSD aprobado para el contrato
- [ ] Pago por acceso completado
- [ ] Acceso permanente verificado
- [ ] Mensajes enviados sin restricciones

---

## 🔗 Enlaces Útiles

- **Smart Contract**: [0x039F84BaF64F7cE5C274cDd11A800ACC7347A809](https://testnet.bscscan.com/address/0x039F84BaF64F7cE5C274cDd11A800ACC7347A809)
- **BUSD Token**: [0xeD24FC36d5Ee211Ea25A80239Fb8C4Cfd80f12Ee](https://testnet.bscscan.com/address/0xeD24FC36d5Ee211Ea25A80239Fb8C4Cfd80f12Ee)
- **BSC Testnet Faucet**: https://testnet.bnbchain.org/faucet-smart
- **BSCScan Testnet**: https://testnet.bscscan.com
- **Reown Docs**: https://docs.reown.com

---

## 📝 Notas Adicionales

### Gas Costs Estimados

- `setAccessPrice`: ~45,000 gas (~0.0001 BNB)
- BUSD `approve`: ~48,000 gas (~0.0001 BNB)
- `payForPermanentAccess`: ~80,000 gas (~0.0002 BNB)

**Total para pagar por acceso**: ~0.0004 BNB (~$0.20 USD en testnet)

### Seguridad

- ✅ Reentrancy protection implementada
- ✅ Access control con owner
- ✅ Emergency pause mechanism
- ✅ Input validation en todas las funciones
- ✅ Events emitidos para auditabilidad

### Próximos Pasos

1. ✅ Implementación base completa
2. ✅ Verificación de red implementada
3. ✅ UI de indicador de red
4. ⏳ Testing exhaustivo en testnet
5. 📋 Audit de seguridad
6. 🚀 Deployment a BSC Mainnet
