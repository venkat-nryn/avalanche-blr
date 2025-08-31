// Script to authorize SessionRegistry contract in Treasury
const { ethers } = require('ethers');
require('dotenv').config();

async function authorizeSessionRegistry() {
    console.log('🔗 Authorizing SessionRegistry in Treasury contract...');
    
    // Setup provider and wallet
    const provider = new ethers.JsonRpcProvider(process.env.AVALANCHE_FUJI_RPC_URL);
    const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
    
    // Contract addresses
    const TREASURY_ADDRESS = process.env.TREASURY_CONTRACT_ADDRESS;
    const SESSION_REGISTRY_ADDRESS = process.env.SESSION_REGISTRY_CONTRACT_ADDRESS;
    
    // Treasury ABI
    const TREASURY_ABI = [
        "function setSessionRegistryAddress(address _registryAddress) external",
        "function sessionRegistryAddress() external view returns (address)",
        "function owner() external view returns (address)"
    ];
    
    // Create contract instance
    const treasuryContract = new ethers.Contract(TREASURY_ADDRESS, TREASURY_ABI, wallet);
    
    try {
        // Check current owner
        const owner = await treasuryContract.owner();
        console.log(`📋 Treasury owner: ${owner}`);
        console.log(`📋 Wallet address: ${wallet.address}`);
        
        if (owner.toLowerCase() !== wallet.address.toLowerCase()) {
            console.log('❌ Error: Wallet is not the owner of the Treasury contract');
            return;
        }
        
        // Check current authorized address
        let currentAuthorized;
        try {
            currentAuthorized = await treasuryContract.sessionRegistryAddress();
            console.log(`📋 Current authorized address: ${currentAuthorized}`);
        } catch (error) {
            console.log('📋 No current authorized address');
        }
        
        // Set the SessionRegistry address
        console.log(`📝 Setting SessionRegistry address: ${SESSION_REGISTRY_ADDRESS}`);
        const tx = await treasuryContract.setSessionRegistryAddress(SESSION_REGISTRY_ADDRESS);
        console.log(`📝 Transaction sent: ${tx.hash}`);
        
        // Wait for confirmation
        await tx.wait();
        console.log('✅ SessionRegistry authorized successfully!');
        
        // Verify the authorization
        const newAuthorized = await treasuryContract.sessionRegistryAddress();
        console.log(`✅ Verified authorized address: ${newAuthorized}`);
        
        if (newAuthorized.toLowerCase() === SESSION_REGISTRY_ADDRESS.toLowerCase()) {
            console.log('🎉 Authorization successful!');
        } else {
            console.log('❌ Authorization verification failed!');
        }
        
    } catch (error) {
        console.error('❌ Authorization failed:', error.message);
        
        // Check if it's a gas estimation error
        if (error.message.includes('estimateGas')) {
            console.log('💡 This might be due to:');
            console.log('   - Contract not deployed at the given address');
            console.log('   - Incorrect private key');
            console.log('   - Network connectivity issues');
            console.log('   - Insufficient AVAX balance for gas');
        }
    }
}

// Run the authorization
authorizeSessionRegistry()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error('Script failed:', error);
        process.exit(1);
    });
