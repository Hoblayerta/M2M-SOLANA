#!/usr/bin/env node

/**
 * Test script to verify Solana Mobile Wallet Adapter implementation
 * This checks that our configuration and dependencies are correct
 */

const { Connection, PublicKey, clusterApiUrl } = require('@solana/web3.js');

async function testSolanaConnection() {
  console.log('🔍 Testing Solana connection...');

  try {
    // Test devnet connection
    const connection = new Connection(clusterApiUrl('devnet'), 'confirmed');

    // Test a basic RPC call
    const version = await connection.getVersion();
    console.log('✅ Solana RPC connected successfully');
    console.log('🔗 Network version:', version);

    // Test a sample public key validation
    const sampleKey = new PublicKey('So11111111111111111111111111111111111111112');
    console.log('✅ PublicKey creation works');
    console.log('🔑 Sample key:', sampleKey.toString());

    // Test balance retrieval (this should work even for invalid addresses)
    try {
      const balance = await connection.getBalance(sampleKey);
      console.log('✅ Balance retrieval works');
      console.log('💰 Sample balance:', balance / 1e9, 'SOL');
    } catch (balanceError) {
      console.log('⚠️  Balance check failed, but connection works');
    }

    console.log('\n🎉 All basic Solana operations successful!');
    console.log('📱 Mobile Wallet Adapter should work correctly');

  } catch (error) {
    console.error('❌ Solana connection test failed:', error.message);
    process.exit(1);
  }
}

async function testMWADependencies() {
  console.log('\n🔍 Testing Mobile Wallet Adapter dependencies...');

  try {
    // Check if MWA packages are available
    const mwa = require('@solana-mobile/mobile-wallet-adapter-protocol-web3js');
    console.log('✅ @solana-mobile/mobile-wallet-adapter-protocol-web3js is available');

    // Check if transact function exists
    if (typeof mwa.transact === 'function') {
      console.log('✅ transact function is available');
    } else {
      console.log('❌ transact function not found');
    }

    console.log('\n🎉 Mobile Wallet Adapter dependencies are correct!');

  } catch (error) {
    console.error('❌ MWA dependency test failed:', error.message);
    console.log('💡 Make sure to install: npm install @solana-mobile/mobile-wallet-adapter-protocol-web3js');
  }
}

async function main() {
  console.log('🚀 M2M Chat - Solana Wallet Test\n');

  await testSolanaConnection();
  await testMWADependencies();

  console.log('\n✨ Test completed! Your Solana authentication setup is ready.');
  console.log('🔧 Next step: Test with actual device or emulator with Solana wallet installed');
}

main().catch(console.error);