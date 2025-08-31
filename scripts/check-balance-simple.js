const { ethers } = require("ethers");

async function checkBalance() {
  try {
    // Connect to Fuji testnet directly
    const provider = new ethers.JsonRpcProvider("https://api.avax-test.network/ext/bc/C/rpc");
    
    // Your Core wallet address
    const address = "0xD6440dBfBdba0020382c95802D19aa0cbd9966EA";
    const balance = await provider.getBalance(address);
    
    console.log("🔍 Checking Fuji testnet balance...");
    console.log("📍 Your Core Wallet Address:", address);
    console.log("💰 Balance:", ethers.formatEther(balance), "AVAX");
    
    if (balance > ethers.parseEther("0.1")) {
      console.log("✅ Sufficient balance for deployment!");
      console.log("🚀 Ready to deploy contracts!");
      return true;
    } else {
      console.log("❌ Insufficient balance. Need at least 0.1 AVAX for gas fees.");
      console.log("");
      console.log("💡 Try these faucets with your address:");
      console.log("   1. https://faucets.chain.link/fuji");
      console.log("   2. https://www.alchemy.com/faucets/avalanche-fuji");
      console.log("   3. https://faucet.quicknode.com/avalanche/fuji");
      console.log("");
      console.log("📋 Your address to paste: " + address);
      return false;
    }
    
  } catch (error) {
    console.error("❌ Error checking balance:", error.message);
    return false;
  }
}

checkBalance();
