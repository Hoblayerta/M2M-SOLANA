# Payment Error Troubleshooting Guide

## 🔴 Error: "Internal JSON-RPC error" during payment

### Root Cause
The payment requires **TWO transactions**:
1. **BUSD Approval** - Allow the contract to spend your BUSD
2. **Payment Transaction** - Actually pay for chat access

The error occurs when the approval transaction fails or is rejected.

## ✅ Fixed - Enhanced Error Handling

Updated [services/contractService.ts](services/contractService.ts) with:
- Detailed approval logging and verification
- Better error messages for specific failure cases
- Automatic allowance verification after approval
- Gas estimation with safety buffer

## 🧪 Testing the Fix

Restart the app and try paying again:

```bash
npx expo run:android
```

### Expected Console Output (Successful Payment)

```
🔍 Checking BUSD allowance...
📝 BUSD allowance insufficient, requesting approval...
💡 Current allowance: 0 BUSD
💡 Required allowance: 1 BUSD
🔄 Requesting BUSD approval from wallet...
   Spender: 0x039F84BaF64F7cE5C274cDd11A800ACC7347A809
   Amount: 1 BUSD

[WALLET POPUP: Approve BUSD spending - APPROVE IT]

📤 BUSD approval transaction sent: 0x123abc...
🔍 View approval on BSCScan: https://testnet.bscscan.com/tx/0x123abc...
⏳ Waiting for approval confirmation...
✅ BUSD approval confirmed!
   Block: 67748500
   Gas used: 46123
✅ New allowance: 1 BUSD

⛽ Estimated gas for payment: 47661
📤 Sending payForPermanentAccess transaction...
   From: 0xYourAddress...
   To: 0xRecipientAddress...
   Amount: 1 BUSD

[WALLET POPUP: Pay for chat access - APPROVE IT]

✅ Payment transaction sent! Hash: 0x456def...
🔍 View on BSCScan: https://testnet.bscscan.com/tx/0x456def...
💰 Paid 1 BUSD for permanent access to 0xRecipient...
```

## 🐛 Common Issues & Solutions

### 1. "BUSD approval rejected by user"
**Cause**: You clicked "Reject" on the approval transaction popup

**Solution**:
- Try payment again
- When wallet popup appears for BUSD approval, click **"Approve"**
- Wait for confirmation, then approve the second transaction

### 2. "Insufficient BNB for gas fees"
**Cause**: You don't have enough BNB to pay for transaction gas

**Solution**:
```
Get BNB testnet faucet:
1. Visit https://testnet.bnbchain.org/faucet-smart
2. Connect your wallet
3. Request 0.1 BNB testnet tokens
4. Wait 1-2 minutes
5. Try payment again
```

### 3. "Insufficient BUSD balance"
**Cause**: You don't have enough BUSD tokens

**Solution**:
```
Get BUSD testnet tokens:
1. Visit BSCScan BUSD contract:
   https://testnet.bscscan.com/address/0xeD24FC36d5Ee211Ea25A80239Fb8C4Cfd80f12Ee#writeContract
2. Connect wallet
3. Call "mint" function with your address and amount (1000000000000000000 = 1 BUSD)
4. Confirm transaction
5. Try payment again
```

### 4. "Gas estimation failed"
**Cause**: Transaction will likely fail (wrong network, insufficient balance, or contract error)

**Solution**:
- Verify you're on **BSC Testnet (Chain ID 97)**
- Check you have sufficient BUSD balance
- Check you have at least 0.01 BNB for gas
- Try switching network in your wallet and switching back

### 5. "Approval succeeded but allowance not set correctly"
**Cause**: Blockchain state inconsistency or RPC node delay

**Solution**:
- Wait 10-15 seconds and try again
- The approval is already on-chain, second attempt should work
- Check allowance on BSCScan to verify

## 🔍 Debugging Steps

### Step 1: Check Your Balances
```bash
# Check on BSCScan testnet:
# 1. Your wallet address
# 2. BNB balance (should be > 0.01)
# 3. BUSD balance (should be >= price)
```

### Step 2: Check Network
```
App should show:
🌐 Red actual: {"chainId": 97, "isBSCTestnet": true, "name": "bnbt"}

If you see chainId: 1 or chainId: 56:
→ Switch to BSC Testnet in your wallet
```

### Step 3: Review Console Logs
```
Look for these specific messages:
✅ = Success
❌ = Error (read the message)
⚠️ = Warning (might indicate issue)
```

### Step 4: Check Wallet Popups
```
You should see TWO wallet popups:
1. "Approve BUSD" - Approve this
2. "Pay for access" - Approve this

If you only see ONE popup:
→ The approval failed or was rejected
```

## 📋 Payment Flow Checklist

- [ ] Connected to BSC Testnet (Chain ID 97)
- [ ] Have BNB balance for gas (≥ 0.01 BNB)
- [ ] Have BUSD balance for payment (≥ price)
- [ ] Approved BUSD spending (first popup)
- [ ] Confirmed payment transaction (second popup)
- [ ] Both transactions confirmed on-chain
- [ ] Contact appears in list

## 🎯 Success Indicators

**After successful payment, you should see:**
1. ✅ Two transaction hashes in console
2. ✅ Contact appears in your contacts list immediately
3. ✅ Can click contact and chat opens
4. ✅ No payment modal appears again

## 📝 Related Files

- [services/contractService.ts:183-294](services/contractService.ts) - Enhanced approval & payment logic
- [contracts/M2MChatPayment.sol](contracts/M2MChatPayment.sol) - Smart contract requiring approval
- [components/PaymentModal.tsx](components/PaymentModal.tsx) - Payment UI component

## 🆘 Still Having Issues?

If payment still fails after following this guide:

1. **Copy the full console logs** (from "🔍 Checking BUSD allowance..." onwards)
2. **Check the transaction on BSCScan** (use the hash from console)
3. **Verify contract addresses match:**
   - Contract: `0x039F84BaF64F7cE5C274cDd11A800ACC7347A809`
   - BUSD: `0xeD24FC36d5Ee211Ea25A80239Fb8C4Cfd80f12Ee`

4. **Share the error details** for further debugging
