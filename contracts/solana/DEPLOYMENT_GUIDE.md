# Guía de Deployment - Sistema de Mensajería Pagada en Solana

## Paso 1: Preparación en Solana Playground

1. **Accede a Solana Playground**: https://beta.solpg.io/
2. **Crea un nuevo proyecto Anchor**:
   - Click en "Create a new project"
   - Selecciona "Anchor" como framework
   - Nombra el proyecto: `paid-messaging`

## Paso 2: Configurar el Proyecto

1. **Reemplaza el contenido de `lib.rs`** con el código del archivo `paid_messaging.rs`
2. **Actualiza `Cargo.toml`** con las dependencias correctas
3. **Configura `Anchor.toml`** para devnet

## Paso 3: Compilar el Programa

```bash
# En la terminal de Solana Playground
anchor build
```

## Paso 4: Generar nueva Keypair para el Programa

```bash
# Generar nueva keypair
solana-keygen new -o target/deploy/paid_messaging-keypair.json

# Obtener la dirección del programa
solana address -k target/deploy/paid_messaging-keypair.json
```

## Paso 5: Actualizar Program ID

1. **Copia la dirección generada**
2. **Actualiza el `declare_id!()` en `lib.rs`**:
   ```rust
   declare_id!("TU_NUEVA_DIRECCION_AQUI");
   ```
3. **Actualiza `Anchor.toml`** con la nueva dirección

## Paso 6: Rebuild y Deploy

```bash
# Recompilar con el nuevo ID
anchor build

# Deploy a devnet
anchor deploy --network devnet
```

## Paso 7: Configuración Inicial del Programa

Crea un script para inicializar el programa:

```typescript
import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { PaidMessaging } from "../target/types/paid_messaging";

const provider = anchor.AnchorProvider.env();
anchor.setProvider(provider);

const program = anchor.workspace.PaidMessaging as Program<PaidMessaging>;

async function initialize() {
  // Tu wallet como fee recipient (recibirá el 5%)
  const feeRecipient = provider.wallet.publicKey;

  // Fee por mensaje: 0.001 SOL = 1,000,000 lamports
  const messageFee = new anchor.BN(1_000_000);

  // 5% = 500 basis points
  const feePercentage = 500;

  const messagingConfig = anchor.web3.Keypair.generate();

  const tx = await program.methods
    .initialize(feeRecipient, messageFee, feePercentage)
    .accounts({
      messagingConfig: messagingConfig.publicKey,
      authority: provider.wallet.publicKey,
      systemProgram: anchor.web3.SystemProgram.programId,
    })
    .signers([messagingConfig])
    .rpc();

  console.log("Programa inicializado!");
  console.log("Transaction signature:", tx);
  console.log("Config account:", messagingConfig.publicKey.toString());

  return {
    configAccount: messagingConfig.publicKey,
    authority: provider.wallet.publicKey,
  };
}

initialize().catch(console.error);
```

## Paso 8: Información del Deployment

Una vez deployado, guarda esta información:

- **Program ID**: `[LA_DIRECCION_DE_TU_PROGRAMA]`
- **Config Account**: `[LA_DIRECCION_DE_LA_CUENTA_CONFIG]`
- **Authority**: `[TU_WALLET_ADDRESS]`
- **Network**: `devnet`

## Paso 9: Verificar el Deployment

```typescript
// Verificar que el programa está deployado
async function verifyDeployment() {
  const programInfo = await provider.connection.getAccountInfo(program.programId);
  console.log("Programa deployado:", !!programInfo);

  // Verificar configuración
  const configAccount = new anchor.web3.PublicKey("TU_CONFIG_ACCOUNT");
  const config = await program.account.messagingConfig.fetch(configAccount);
  console.log("Configuración:", config);
}
```

## Configuración para el Frontend

Después del deployment, necesitarás:

1. **Program ID**: Para conectar desde el frontend
2. **Config Account**: Para leer la configuración
3. **ABI/IDL**: Generado automáticamente por Anchor

## Costos Estimados

- **Deployment**: ~0.01 SOL
- **Inicialización**: ~0.002 SOL
- **Por mensaje**: 0.001 SOL + gas
- **Fee del sistema**: 5% de cada mensaje

## Siguiente Paso

Una vez deployado, actualiza el frontend con:
- Program ID
- Config Account
- IDL del programa
- Funciones para interactuar con el contrato

¿Listo para proceder con el deployment?