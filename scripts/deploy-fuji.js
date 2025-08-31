const { ethers } = require("hardhat");

async function main() {
  console.log("🚀 Deploying contracts to Avalanche Fuji testnet...");
  
  const [deployer] = await ethers.getSigners();
  console.log("🔑 Deploying with account:", deployer.address);
  
  // Get balance
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("💰 Account balance:", ethers.formatEther(balance), "AVAX");
  
  if (balance < ethers.parseEther("0.1")) {
    console.log("⚠️  Warning: Low balance! Get test AVAX from Fuji faucet:");
    console.log("   https://faucet.avax.network/");
    console.log("   Your address:", deployer.address);
  }
  
  console.log("\n📋 Deploying contracts...");
  
  // Deploy Treasury contract
  console.log("🏦 Deploying Treasury contract...");
  const Treasury = await ethers.getContractFactory("Treasury");
  const treasury = await Treasury.deploy();
  await treasury.waitForDeployment();
  const treasuryAddress = await treasury.getAddress();
  console.log("✅ Treasury deployed to:", treasuryAddress);
  
  // Deploy SessionRegistry contract
  console.log("📋 Deploying SessionRegistry contract...");
  const SessionRegistry = await ethers.getContractFactory("SessionRegistry");
  const sessionRegistry = await SessionRegistry.deploy();
  await sessionRegistry.waitForDeployment();
  const sessionRegistryAddress = await sessionRegistry.getAddress();
  console.log("✅ SessionRegistry deployed to:", sessionRegistryAddress);
  
  console.log("\n🎯 Deployment Summary:");
  console.log("========================");
  console.log("🏦 Treasury:", treasuryAddress);
  console.log("📋 SessionRegistry:", sessionRegistryAddress);
  console.log("🌐 Network: Avalanche Fuji Testnet");
  console.log("🔍 Explorer: https://testnet.snowtrace.io/");
  
  console.log("\n💡 Contract URLs:");
  console.log("Treasury: https://testnet.snowtrace.io/address/" + treasuryAddress);
  console.log("SessionRegistry: https://testnet.snowtrace.io/address/" + sessionRegistryAddress);
  
  // Test basic functionality
  console.log("\n🧪 Testing contract functionality...");
  
  try {
    // Test Treasury
    const treasuryBalance = await treasury.balanceOf(deployer.address);
    console.log("🏦 Treasury balance for deployer:", ethers.formatEther(treasuryBalance), "tokens");
    
    // Test SessionRegistry
    const sessionCount = await sessionRegistry.getSessionCount();
    console.log("📋 Session count:", sessionCount.toString());
    
    console.log("✅ All contracts deployed and working!");
    
  } catch (error) {
    console.log("⚠️  Contract testing failed:", error.message);
  }
  
  // Save deployment info
  const deploymentInfo = {
    network: "fuji",
    chainId: 43113,
    deployer: deployer.address,
    contracts: {
      treasury: treasuryAddress,
      sessionRegistry: sessionRegistryAddress
    },
    timestamp: new Date().toISOString(),
    explorerUrls: {
      treasury: `https://testnet.snowtrace.io/address/${treasuryAddress}`,
      sessionRegistry: `https://testnet.snowtrace.io/address/${sessionRegistryAddress}`
    }
  };
  
  // Write to file
  const fs = require('fs');
  fs.writeFileSync('fuji-deployment.json', JSON.stringify(deploymentInfo, null, 2));
  console.log("\n💾 Deployment info saved to fuji-deployment.json");
  
  console.log("\n🎉 Deployment completed successfully!");
  console.log("🔗 Next steps:");
  console.log("   1. Update backend with contract addresses");
  console.log("   2. Update dashboard configuration");
  console.log("   3. Test contract interactions");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
