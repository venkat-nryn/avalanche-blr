// Default configuration constants
export const DEFAULT_CONFIG = {
  balance: 0, // Start with 0 - real balance will be loaded from blockchain
  rate: 0.01, // 0.01 AVAX per kWh (much cheaper for testing)
  timeOfDayEnabled: false,
  dayRate: 0.01,
  nightRate: 0.008,
  splits: [
    { name: 'Operator', address: '0x1234...', percent: 60 },
    { name: 'Site Owner', address: '0x5678...', percent: 40 }
  ],
  metadata: {
    siteName: 'Demo Station',
    chargerId: 'CHARGER001',
    location: 'Test Location'
  }
}

export const BACKEND_URL = 'http://localhost:3001'

// Real Avalanche Fuji Configuration
export const FUJI_CONFIG = {
  chainId: 43113,
  name: 'Avalanche Fuji Testnet',
  currency: 'AVAX',
  rpcUrl: 'https://api.avax-test.network/ext/bc/C/rpc',
  blockExplorer: 'https://testnet.snowtrace.io'
}

// Real deployed contract addresses - LIVE ON FUJI with your AVAX!
export const CONTRACT_ADDRESSES = {
  treasury: '0x3917C7769999fF7B6832Cfd84C3b1C40D822cf65',
  sessionRegistry: '0x7F912dC9f687562D9411727e0201977EEd858667'
}

// Real wallet address with funds
export const WALLET_ADDRESS = '0x1ef3Bab8792Db3429A8609FC0da33f35F4D155E4'
