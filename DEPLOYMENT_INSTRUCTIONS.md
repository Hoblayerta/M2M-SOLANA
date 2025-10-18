# Instrucciones de Deployment - VerificationContract

## Información del Contrato

**Versión de Solidity:** ^0.8.19
**Red:** BNB Chain (BSC)
**Token:** BUSD

## Dirección del Token BUSD en BNB Chain

- **BSC Mainnet:** `0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56`
- **BSC Testnet:** `0xeD24FC36d5Ee211Ea25A80239Fb8C4Cfd80f12Ee`

## Pasos para Deployment en Remix

### 1. Preparación

1. Ve a [Remix IDE](https://remix.ethereum.org/)
2. Crea un nuevo archivo llamado `VerificationContract.sol`
3. Copia y pega el código del contrato

### 2. Compilación

1. Ve a la pestaña "Solidity Compiler" (icono de S)
2. Selecciona la versión del compilador: `0.8.19`
3. Habilita la optimización (opcional pero recomendado):
   - Marca "Enable optimization"
   - Runs: 200 (valor por defecto)
4. Haz clic en "Compile VerificationContract.sol"
5. Verifica que no haya errores

### 3. Deployment

1. Ve a la pestaña "Deploy & Run Transactions" (icono de Ethereum)
2. En "ENVIRONMENT", selecciona:
   - Para Testnet: "Injected Provider - MetaMask"
   - Asegúrate de estar conectado a BSC Testnet o Mainnet en MetaMask
3. En "CONTRACT", selecciona `VerificationContract`
4. En el campo de parámetros del constructor, ingresa:
   ```
   _busdToken: 0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56  (Mainnet)
   _projectWallet: TU_WALLET_PRINCIPAL_DEL_PROYECTO
   ```
5. Haz clic en "Deploy"
6. Confirma la transacción en MetaMask
7. **Guarda la dirección del contrato deployado**

## Configuración de BNB Chain en MetaMask

### BSC Mainnet
- **Network Name:** Binance Smart Chain
- **RPC URL:** https://bsc-dataseed.binance.org/
- **Chain ID:** 56
- **Symbol:** BNB
- **Block Explorer:** https://bscscan.com

### BSC Testnet
- **Network Name:** BSC Testnet
- **RPC URL:** https://data-seed-prebsc-1-s1.binance.org:8545/
- **Chain ID:** 97
- **Symbol:** tBNB
- **Block Explorer:** https://testnet.bscscan.com

## Uso del Contrato

### Para el Usuario (Frontend)

1. **Aprobar BUSD:**
   ```javascript
   // El usuario debe aprobar primero el gasto de BUSD
   const busdContract = new ethers.Contract(BUSD_ADDRESS, busdABI, signer);
   await busdContract.approve(VERIFICATION_CONTRACT_ADDRESS, ethers.parseEther("15"));
   ```

2. **Verificarse (sin referido):**
   ```javascript
   const contract = new ethers.Contract(CONTRACT_ADDRESS, contractABI, signer);
   // userId es el ID de 10 dígitos de Firebase
   await contract.verifyUser(userId, "");
   ```

3. **Verificarse (con referido):**
   ```javascript
   // referrerCode es el ID de Firebase del referidor
   await contract.verifyUser(userId, referrerCode);
   ```

4. **Consultar información del usuario:**
   ```javascript
   const [referralCode, expirationDate, referralCount, isVerified] =
     await contract.getUserInfo(userAddress);
   ```

### Para el Proyecto (Admin)

1. **Cambiar wallet principal:**
   ```javascript
   // Solo el deployer puede hacer esto
   await contract.updateProjectWallet(newWalletAddress);
   ```

2. **Consultar analítica:**
   ```javascript
   const [verifiedUsers, totalPayments] = await contract.getProjectAnalytics();
   ```

## Funciones Principales del Contrato

### Públicas (Usuario)

- `verifyUser(string userId, string referrerCode)` - Pagar verificación
- `isUserVerified(address user)` - Verificar si un usuario está al día
- `getUserInfo(address user)` - Obtener información completa del usuario
- `getWalletByReferralCode(string code)` - Obtener wallet por código de referido
- `getPendingRewardsCount(address user)` - Ver cantidad de recompensas pendientes
- `getProjectAnalytics()` - Ver estadísticas totales

### Admin (Solo Deployer)

- `updateProjectWallet(address newWallet)` - Cambiar wallet principal

## Lógica de Verificación

1. **Primer Pago:**
   - Usuario nuevo paga 15 BUSD
   - Se le asigna su ID de Firebase como código de referido único
   - Verificación válida por 30 días
   - Si NO usa código de referido: los 15 BUSD van al proyecto

2. **Con Referido:**
   - 10 BUSD → Wallet del proyecto (automático)
   - 5 BUSD → Referidor (si está al día) o retenidos en el contrato

3. **Recompensas Retenidas:**
   - Si el referidor NO está al día, los 5 BUSD quedan en el contrato
   - Cuando el referidor pague su mensualidad, recibe automáticamente sus recompensas pendientes
   - Si pasan 30 días y no paga, los fondos van a la wallet del proyecto

4. **Renovación:**
   - El usuario debe renovar cada 30 días
   - Si no renueva, pierde la verificación pero conserva su código de referido

## Notas Importantes

- **Gas Fees:** Los usuarios pagan gas en BNB para las transacciones
- **Aprobación BUSD:** Los usuarios DEBEN aprobar el contrato antes de verificarse
- **Código de Referido:** Es único y vitalicio (se asigna en el primer pago)
- **Inmutabilidad:** El deployer es inmutable, la wallet del proyecto es modificable solo por el deployer
- **Contador de Usuarios:** Se actualiza automáticamente cuando usuarios expiran o renuevan

## Testing

Se recomienda probar primero en BSC Testnet:
1. Obtén tBNB del [Faucet de BSC](https://testnet.binance.org/faucet-smart)
2. Usa BUSD de testnet
3. Prueba todos los flujos antes de deployment en mainnet

## Verificación del Contrato en BscScan

Después del deployment, verifica el contrato:
1. Ve a BscScan
2. Busca la dirección del contrato
3. Ve a "Contract" → "Verify and Publish"
4. Selecciona compilador 0.8.19, optimización activada
5. Pega el código del contrato
6. Verifica
