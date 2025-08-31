const { ethers } = require("hardhat");
require('dotenv').config();

async function main() {
  try {
    console.log("🚀 Deploying contracts to Avalanche Fuji testnet...");
    
    // Get deployer
    const [deployer] = await ethers.getSigners();
    console.log("🔑 Deploying with account:", deployer.address);
    
    // Check balance
    const balance = await deployer.provider.getBalance(deployer.address);
    console.log("💰 Account balance:", ethers.formatEther(balance), "AVAX");
    
    // Deploy Treasury
    console.log("\n🏦 Deploying Treasury contract...");
    const Treasury = await ethers.getContractFactory("Treasury");
    const treasury = await Treasury.deploy();
    await treasury.waitForDeployment();
    const treasuryAddress = await treasury.getAddress();
    console.log("✅ Treasury deployed to:", treasuryAddress);
    
    // Deploy SessionRegistry
    console.log("📋 Deploying SessionRegistry contract...");
    const SessionRegistry = await ethers.getContractFactory("SessionRegistry");
    const sessionRegistry = await SessionRegistry.deploy();
    await sessionRegistry.waitForDeployment();
    const sessionRegistryAddress = await sessionRegistry.getAddress();
    console.log("✅ SessionRegistry deployed to:", sessionRegistryAddress);
    
    console.log("\n🎯 Deployment Complete!");
    console.log("========================");
    console.log("🏦 Treasury:", treasuryAddress);
    console.log("📋 SessionRegistry:", sessionRegistryAddress);
    console.log("🌐 Network: Avalanche Fuji Testnet");
    
    console.log("\n📝 Add these to your .env file:");
    console.log("TREASURY_CONTRACT_ADDRESS=" + treasuryAddress);
    console.log("SESSION_REGISTRY_CONTRACT_ADDRESS=" + sessionRegistryAddress);
    
    return {
      treasury: treasuryAddress,
      sessionRegistry: sessionRegistryAddress
    };
    
  } catch (error) {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
