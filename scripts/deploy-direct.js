const { ethers } = require('ethers');
const fs = require('fs');
require('dotenv').config();

async function deployContracts() {
  try {
    console.log("🚀 Deploying contracts to Avalanche Fuji testnet...");
    
    // Setup provider and wallet
    const provider = new ethers.JsonRpcProvider(process.env.FUJI_RPC_URL);
    const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
    
    console.log("🔑 Deploying with account:", wallet.address);
    
    // Check balance
    const balance = await provider.getBalance(wallet.address);
    console.log("💰 Account balance:", ethers.formatEther(balance), "AVAX");
    
    if (balance < ethers.parseEther("0.1")) {
      console.log("⚠️  Low balance! You may need more test AVAX");
    }
    
    // Read compiled contracts
    const treasuryArtifact = JSON.parse(fs.readFileSync('./artifacts/contracts/Treasury.sol/Treasury.json', 'utf8'));
    const sessionRegistryArtifact = JSON.parse(fs.readFileSync('./artifacts/contracts/SessionRegistry.sol/SessionRegistry.json', 'utf8'));
    
    // Deploy Treasury
    console.log("\n🏦 Deploying Treasury contract...");
    const treasuryFactory = new ethers.ContractFactory(treasuryArtifact.abi, treasuryArtifact.bytecode, wallet);
    const treasury = await treasuryFactory.deploy();
    await treasury.waitForDeployment();
    const treasuryAddress = await treasury.getAddress();
    console.log("✅ Treasury deployed to:", treasuryAddress);
    
    // Deploy SessionRegistry
    console.log("📋 Deploying SessionRegistry contract...");
    const sessionRegistryFactory = new ethers.ContractFactory(sessionRegistryArtifact.abi, sessionRegistryArtifact.bytecode, wallet);
    const sessionRegistry = await sessionRegistryFactory.deploy();
    await sessionRegistry.waitForDeployment();
    const sessionRegistryAddress = await sessionRegistry.getAddress();
    console.log("✅ SessionRegistry deployed to:", sessionRegistryAddress);
    
    console.log("\n🎯 Deployment Complete!");
    console.log("========================");
    console.log("🏦 Treasury:", treasuryAddress);
    console.log("📋 SessionRegistry:", sessionRegistryAddress);
    console.log("🌐 Network: Avalanche Fuji Testnet");
    console.log("🔍 View on Snowtrace:");
    console.log("  Treasury: https://testnet.snowtrace.io/address/" + treasuryAddress);
    console.log("  SessionRegistry: https://testnet.snowtrace.io/address/" + sessionRegistryAddress);
    
    // Update .env file
    let envContent = fs.readFileSync('.env', 'utf8');
    envContent = envContent.replace(/TREASURY_CONTRACT_ADDRESS=.*/, `TREASURY_CONTRACT_ADDRESS=${treasuryAddress}`);
    envContent = envContent.replace(/SESSION_REGISTRY_CONTRACT_ADDRESS=.*/, `SESSION_REGISTRY_CONTRACT_ADDRESS=${sessionRegistryAddress}`);
    fs.writeFileSync('.env', envContent);
    
    console.log("\n✅ .env file updated with contract addresses!");
    
    return {
      treasury: treasuryAddress,
      sessionRegistry: sessionRegistryAddress
    };
    
  } catch (error) {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  }
}

deployContracts()
  .then(() => {
    console.log("\n🎉 All done! Your contracts are live on Avalanche Fuji!");
    process.exit(0);
  })
  .catch(console.error);
