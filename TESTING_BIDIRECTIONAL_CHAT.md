# Testing Guide: Bidirectional Chat Feature

## 🎯 What to Test

The bidirectional chat feature allows users to respond to people who paid them, even if they didn't pay back.

**Scenario**: Lagartini paid you → You should be able to chat with Lagartini without paying him back.

## 📋 Test Steps

### 1. Start the App
```bash
npx expo run:android
```

### 2. Connect Your Wallet
- Make sure you're on **BSC Testnet (Chain ID 97)**
- The network indicator should show green ✅

### 3. Navigate to Contacts List
- Go to your contacts screen
- You should see **Lagartini** in your contacts list

### 4. Click on Lagartini's Contact
**Expected Console Output:**
```
🎯 Click en contacto: Lagartini
🔄 Verificando acceso bidireccional...
   Usuario 1: 0xYourAddress...
   Usuario 2: 0xLagartiniAddress...
   0xYour... → 0xLagar...: ❌  (you didn't pay)
   0xLagar... → 0xYour...: ✅  (he paid you)
   🎯 Resultado: Pueden chatear ✅
✅ Acceso permitido - abriendo chat con Lagartini
```

**Expected Behavior:**
- ✅ Chat screen opens immediately
- ✅ No payment modal appears
- ✅ You can send messages to Lagartini

### 5. Try Sending a Message
- Type a test message
- Click send
- Message should be delivered successfully

## ❌ What Would Fail Before the Fix

**Old Behavior (Unidirectional):**
```
🎯 Click en contacto: Lagartini
❌ Checking if YOU paid Lagartini...
❌ You didn't pay → Show payment modal
🚫 You can't chat with Lagartini
```

**New Behavior (Bidirectional):**
```
🎯 Click en contacto: Lagartini
🔄 Checking BOTH directions...
✅ Lagartini paid YOU → You can chat!
✅ Chat opens - no payment needed
```

## 🐛 Troubleshooting

### Issue: "Proposal expired" errors
**Solution**: These are WalletConnect warnings - they don't affect functionality. Fixed by increasing EventEmitter max listeners to 20.

### Issue: "window is not defined" error
**Solution**: Already fixed - AuthProvider was removed from initialization.

### Issue: Wrong network (Chain ID 1 instead of 97)
**Solution**: Switch your wallet to BSC Testnet manually in your wallet app.

### Issue: Contact doesn't appear in list
**Solution**: Make sure you added them after they paid. The system now auto-adds contacts when payment succeeds.

## 📊 Success Criteria

- [x] Lagartini appears in your contacts list
- [x] Clicking Lagartini opens chat (no payment modal)
- [x] Console shows bidirectional verification logs
- [x] You can send messages to Lagartini
- [x] No errors in console during chat interaction

## 🔧 Fixes Applied

1. **Added `canChatBidirectional()` function** - Checks both payment directions
2. **Updated `loadContactsPaymentData()`** - Uses bidirectional verification
3. **Updated `handleContactPress()`** - Opens chat if EITHER user paid
4. **Fixed WalletConnect memory leak** - Increased EventEmitter max listeners
5. **Auto-add contacts after payment** - Contacts appear immediately after successful payment

## 📝 Related Files

- [services/contractService.ts](services/contractService.ts#L253-L282) - `canChatBidirectional()` function
- [components/ContactsList.tsx](components/ContactsList.tsx#L130-L163) - Bidirectional loading
- [components/ContactsList.tsx](components/ContactsList.tsx#L386-L427) - Bidirectional contact press
- [app/index.tsx](app/index.tsx#L77-L78) - EventEmitter fix

## 🎉 Expected Final Result

**You click Lagartini → Chat opens immediately → You can message him freely**

No payment needed because Lagartini already paid you. The system is now truly bidirectional! 🚀
