// Script to check and top up balance in Treasury contract
const { ethers } = require('ethers');
require('dotenv').config();

async function checkAndTopUp() {
    console.log('💰 Checking Treasury balance...');
    
    // Setup provider and wallet
    const provider = new ethers.JsonRpcProvider(process.env.AVALANCHE_FUJI_RPC_URL);
    const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
    
    // Contract addresses
    const TREASURY_ADDRESS = process.env.TREASURY_CONTRACT_ADDRESS;
    
    // Treasury ABI
    const TREASURY_ABI = [
        "function userBalances(address) external view returns (uint256)",
        "function topUp() external payable"
    ];
    
    // Create contract instance
    const treasuryContract = new ethers.Contract(TREASURY_ADDRESS, TREASURY_ABI, wallet);
    
    try {
        // Check current balance
        const balance = await treasuryContract.userBalances(wallet.address);
        const balanceInEth = ethers.formatEther(balance);
        console.log(`📋 Current balance: ${balanceInEth} AVAX`);
        
        // Check wallet AVAX balance
        const walletBalance = await provider.getBalance(wallet.address);
        const walletBalanceInEth = ethers.formatEther(walletBalance);
        console.log(`📋 Wallet AVAX balance: ${walletBalanceInEth} AVAX`);
        
        // Top up if balance is low
        if (parseFloat(balanceInEth) < 0.1) {
            console.log('💳 Balance is low, topping up with 0.2 AVAX...');
            
            const topUpTx = await treasuryContract.topUp({
                value: ethers.parseEther("0.2")
            });
            
            console.log(`📝 Top-up transaction sent: ${topUpTx.hash}`);
            await topUpTx.wait();
            console.log('✅ Top-up successful!');
            
            // Check new balance
            const newBalance = await treasuryContract.userBalances(wallet.address);
            const newBalanceInEth = ethers.formatEther(newBalance);
            console.log(`💰 New balance: ${newBalanceInEth} AVAX`);
        } else {
            console.log('✅ Balance is sufficient');
        }
        
    } catch (error) {
        console.error('❌ Error:', error.message);
    }
}

// Run the check and top up
checkAndTopUp()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error('Script failed:', error);
        process.exit(1);
    });
