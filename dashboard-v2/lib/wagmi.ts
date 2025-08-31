import { ethers } from 'ethers'

// Extend Window type for ethereum
declare global {
  interface Window {
    ethereum?: any
  }
}

// Avalanche Fuji Configuration
export const FUJI_CONFIG = {
  chainId: 43113,
  name: 'Avalanche Fuji Testnet',
  currency: 'AVAX',
  rpcUrl: 'https://api.avax-test.network/ext/bc/C/rpc',
  blockExplorer: 'https://testnet.snowtrace.io'
}

// Contract addresses - REAL FUJI DEPLOYMENT with your 3.5 AVAX
export const CONTRACT_ADDRESSES = {
  treasury: '0x3917C7769999fF7B6832Cfd84C3b1C40D822cf65',
  sessionRegistry: '0x7F912dC9f687562D9411727e0201977EEd858667'
}

// Smart Contract ABIs - CORRECTED to match actual Treasury.sol and SessionRegistry.sol
export const SESSION_REGISTRY_ABI = [
  "function startSession(address user, uint256 chargerId) external",
  "function stopSession(uint256 sessionId, uint256 kWh, uint256 pricePerKWh, address chargePointOwner, uint8 platformFeePercent) external",
  "function nextSessionId() external view returns (uint256)",
  "function sessions(uint256) external view returns (address user, uint256 chargerId, uint256 startTime, uint256 stopTime, uint256 kWh, uint256 payableAmount, uint8 status)",
  "event SessionStarted(uint256 indexed sessionId, address indexed user, uint256 chargerId, uint256 startTime)",
  "event SessionClosed(uint256 indexed sessionId, address indexed user, uint256 kWh, uint256 payableAmount)"
]

export const TREASURY_ABI = [
  "function topUp() external payable",
  "function userBalances(address) external view returns (uint256)",
  "function lockForSession(uint256 sessionId, address user, uint256 amount) external",
  "function settle(uint256 sessionId, address chargePointOwner, address platform, uint256 chargePointAmount, uint256 platformAmount) external",
  "function setSessionRegistryAddress(address _registryAddress) external",
  "function getContractCreditBalance() external view returns (uint256)",
  "event FundsLocked(uint256 indexed sessionId, address indexed user, uint256 amount)",
  "event PaymentSettled(uint256 indexed sessionId, uint256 totalAmount, uint256 operatorAmount, uint256 ownerAmount, uint256 platformAmount)"
]

// Blockchain connection utilities
export async function connectWallet() {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new Error('MetaMask is not installed')
  }

  const provider = new ethers.BrowserProvider(window.ethereum)
  await provider.send('eth_requestAccounts', [])
  
  const network = await provider.getNetwork()
  if (Number(network.chainId) !== FUJI_CONFIG.chainId) {
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: `0x${FUJI_CONFIG.chainId.toString(16)}` }],
      })
    } catch (switchError: any) {
      if (switchError.code === 4902) {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: `0x${FUJI_CONFIG.chainId.toString(16)}`,
            chainName: FUJI_CONFIG.name,
            nativeCurrency: {
              name: FUJI_CONFIG.currency,
              symbol: FUJI_CONFIG.currency,
              decimals: 18,
            },
            rpcUrls: [FUJI_CONFIG.rpcUrl],
            blockExplorerUrls: [FUJI_CONFIG.blockExplorer],
          }],
        })
      }
    }
  }

  const signer = await provider.getSigner()
  const address = await signer.getAddress()
  
  return { provider, signer, address }
}

export async function getContracts(signer: ethers.Signer) {
  const sessionRegistry = new ethers.Contract(
    CONTRACT_ADDRESSES.sessionRegistry,
    SESSION_REGISTRY_ABI,
    signer
  )
  
  const treasury = new ethers.Contract(
    CONTRACT_ADDRESSES.treasury,
    TREASURY_ABI,
    signer
  )
  
  return { sessionRegistry, treasury }
}
