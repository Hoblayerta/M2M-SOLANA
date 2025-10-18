## 🧱 Guía de integración paso a paso

Voy a dividirla en fases:

1. Configurar Reown WalletKit / AppKit en React Native para conectarse a BNB Testnet.
2. Crear un “provider / signer” que apunte al chain correcto.
3. Preparar funciones para leer precio, checar acceso, y ejecutar pago.
4. En tu UI (Claude Code) mostrar la transacción con red BNB, no ETH.
5. Capturar eventos para actualizar el frontend.

---

### 1. Configurar Reown WalletKit / AppKit para conectar a BNB

Reown provee SDKs para React Native: **WalletKit** (el más reciente) y **AppKit** para DApps. ([Reown Docs][1])

Algunas cosas que debes hacer:

* Instala los paquetes necesarios:

```bash
yarn add @reown/walletkit @walletconnect/react-native-compat
```

* En React Native, necesitas los *shims* para que ethers funcione bien (ya que RN no tiene algunas APIs de Node). ([Ethers Docs][2])

```js
// En la raíz de tu app, antes de usar ethers:
import "react-native-get-random-values";
import "@ethersproject/shims";
import { ethers } from "ethers";
```

* Inicializa WalletKit temprano, idealmente cuando la app arranca, para que esté lista para sesiones / emparejamientos. ([Reown Docs][3])

Ejemplo inicialización (adaptado):

```ts
import { createWalletKit } from "@reown/walletkit";

const walletKit = createWalletKit({
  projectId: "TU_PROJECT_ID_DE_REOWN", 
  // otros parámetros según la configuración de Reown
});

// Opcional: escuchar eventos, errores, etc.
walletKit.events.on("session_created", (session) => {
  // ya conectado
});
```

* En la documentación de Reown encontrarás ejemplos de React Native. ([GitHub][4])

---

### 2. Crear un provider / signer apuntando al BNB Testnet

Aquí es donde muchas veces se equivoca la red y muestra ETH en vez de BNB. Debes asegurarte de que el provider / signer esté configurado para el chain de BNB Testnet.

Asumiendo que WalletKit te da acceso a una **wallet conectada**, puedes extraer un signer o proveedor EIP-1193 compatible. Después lo conectas a ethers.

```ts
// Supongamos que walletKit.provider es un proveedor EIP-1193 dado por Reown
const provider = new ethers.providers.Web3Provider(walletKit.provider as any);

// O si Reown te da otra interfaz, adaptarla a Web3Provider
const signer = provider.getSigner();
```

Pero eso aún no garantiza que la red sea BNB Testnet. Necesitas definir en tu configuración de sesión / wallet que la cadena es BNB Testnet (ID 97). Si Reown permite pasar opciones de chain al inicializar la sesión, asegúrate de pasarlas:

```ts
const chainConfig = {
  chainNamespace: "eip155",
  chainId: "0x61", // 97 en hex para BNB Testnet
  rpcTarget: "https://data-seed-prebsc-1-s1.binance.org:8545", // RPC pública BNB Testnet
  ticker: "BNB",
  displayName: "BNB Testnet",
  blockExplorer: "https://testnet.bnbchain.org",
};

walletKit.connect({
  chains: [chainConfig],
  /* otros parámetros */
});
```

Así tu wallet sabrá que debe usar BNB Testnet. Si no lo haces, probablemente use por defecto Ethereum (u otra red).

Luego:

```ts
const provider = new ethers.providers.Web3Provider(walletKit.provider);
const signer = provider.getSigner();
```

Con eso ya deberías poder:

* leer el balance en BNB Testnet,
* firmar transacciones en BNB Testnet,
* interactuar con contratos en BNB Testnet.

---

### 3. Funciones para interactuar con el contrato

Ya con `signer`, haces algo así:

```ts
const contractAddress = "0xTuContratoBNBTestnet";
const contractAbi = [ /* ABI del contrato MessageAccess corregido */ ];

const contractWithSigner = new ethers.Contract(contractAddress, contractAbi, signer);
```

#### Leer el precio

```ts
async function getAccessPrice(userAddress: string): Promise<ethers.BigNumber> {
  return contractWithSigner.accessPrice(userAddress);
}
```

#### Verificar si ya tiene acceso

```ts
async function canMessage(sender: string, receiver: string): Promise<boolean> {
  return contractWithSigner.canMessage(sender, receiver);
}
```

#### Ejecutar el pago

```ts
async function payForAccess(receiver: string): Promise<ethers.providers.TransactionReceipt> {
  const tx = await contractWithSigner.payForPermanentAccess(receiver);
  const receipt = await tx.wait();
  return receipt;
}
```

Antes de esto, recuerda que el usuario debe haber llamado `approve` al token ERC20 (BUSD) para que el contrato pueda gastar esos tokens. Ejemplo:

```ts
const tokenAddress = "0xAddressDelTokenBUSDTestnet";
const tokenAbi = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)",
];

const tokenContract = new ethers.Contract(tokenAddress, tokenAbi, signer);
await tokenContract.approve(contractAddress, precio); 
```

Luego llamar `payForPermanentAccess`.

---

### 4. Mostrar la transacción con red BNB en tu UI (Claude Code)

Cuando muestres la transacción al usuario, asegúrate de:

* Mostrar el nombre de la red (“BNB Testnet”) en UI.
* Mostrar el símbolo del token (por ejemplo “BUSD” o “BNB”, lo que corresponda) en lugar de “ETH”.
* Extraer del `receipt` los detalles como `transactionHash`, `gasUsed`, etc.

Por ejemplo:

```ts
const receipt = await payForAccess(receiver);
console.log("Hash:", receipt.transactionHash);
// en UI:
setState({
  txHash: receipt.transactionHash,
  status: "Completado",
  network: "BNB Testnet"
});
```

También, si usas un explorador de bloques, construye el enlace usando la red BNB Testnet:

```
https://testnet.bnbchain.org/tx/<transactionHash>
```

---

### 5. Escuchar eventos para actualizar UI

Tu contrato emite eventos:

* `AccessPriceSet(address user, uint256 price)`
* `AccessGranted(address payer, address receiver, uint256 amount)`

Puedes usar ethers para escuchar esos eventos:

```ts
contractWithSigner.on("AccessGranted", (payer, receiver, amount, event) => {
  console.log("AccessGranted:", payer, receiver, amount.toString());
  // Actualiza tu UI: ese payer ahora tiene acceso
});
```

También puedes filtrar solo los eventos de interés:

```ts
contractWithSigner.on(contractWithSigner.filters.AccessGranted(null, tuWalletAddress), (payer, receiver, amount, ev) => {
  // alguien te pagó
});
```

Y para precios:

```ts
contractWithSigner.on("AccessPriceSet", (user, price, ev) => {
  if (user === usuarioActual) {
    setMiPrecio(price.toString());
  }
});
```

---

## 🧩 Flujo completo en Claude Code / UI

Un flujo sugerido:

1. Usuario se conecta con Reown / WalletKit → sesión con BNB Testnet.
2. Obtener su dirección.
3. Leer precio de un receptor: `getAccessPrice(receiver)`. Mostrarlo.
4. Verificar si ya tiene acceso con `canMessage()`.

   * Si ya tiene acceso → mostrar botón “Enviar mensaje / chat”.
   * Si no tiene acceso → mostrar botón “Pagar acceso”.
5. Si da click en “Pagar acceso”:

   * Llamar `token.approve(...)` para permitir que el contrato use sus tokens.
   * Llamar `payForPermanentAccess(receiver)`.
   * Esperar confirmación.
   * Mostrar UI de “transacción en proceso / éxito / fallo”.
6. Escuchar eventos para actualizar UI automáticamente.

---

## ✅ Lista de verificación para evitar que muestre ETH

* Asegúrate que la configuración de sesión de Reown especifique la cadena BNB Testnet (ID 97 o “0x61”).
* Que el RPC apuntado sea el de BNB Testnet (no Ethereum).
* Que tu provider / signer estén usando esa red.
* Que al mostrar el nombre/símbolo de red en UI digas “BNB Testnet” o “BSC Testnet”.
* Que el contrato que interactúas esté desplegado en BNB Testnet.
* Que uses el token BUSD o ERC20 desplegado en BNB Testnet, no uno de Ethereum.

---

[1]: https://docs.reown.com/walletkit/react-native/installation?utm_source=chatgpt.com "Installation - Reown Docs"
[2]: https://docs.ethers.org/v5/cookbook/react-native/?utm_source=chatgpt.com "React Native (and ilk)"
[3]: https://docs.reown.com/walletkit/react-native/best-practices?utm_source=chatgpt.com "Best Practices - Reown Docs"
[4]: https://github.com/reown-com/react-native-examples?utm_source=chatgpt.com "React Native examples implementing Reown AppKit & WalletKit"
