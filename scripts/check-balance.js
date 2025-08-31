const { ethers } = require("hardhat");

async function checkBalance() {
  try {
    // Connect to Fuji testnet
    const provider = new ethers.JsonRpcProvider("https://api.avax-test.network/ext/bc/C/rpc");
    
    // Check balance for your Core wallet
    const address = "0xD6440dBfBdba0020382c95802D19aa0cbd9966EA";
    const balance = await provider.getBalance(address);
    
    console.log("🔍 Checking Fuji testnet balance...");
    console.log("📍 Your Core Wallet Address:", address);
    console.log("💰 Balance:", ethers.formatEther(balance), "AVAX");
    
    if (balance > ethers.parseEther("0.1")) {
      console.log("✅ Sufficient balance for deployment!");
      return true;
    } else {
      console.log("❌ Insufficient balance. Need at least 0.1 AVAX for gas fees.");
      console.log("💡 Try alternative faucets or get coupon code.");
      return false;
    }
    
  } catch (error) {
    console.error("❌ Error checking balance:", error.message);
    return false;
  }
}

checkBalance();
