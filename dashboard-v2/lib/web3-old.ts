import { ethers } from 'ethers'

// Avalanche Fuji testnet configuration
export const FUJI_CONFIG = {
  chainId: 43113,
  name: 'Avalanche Fuji Testnet',
  currency: 'AVAX',
  rpcUrl: 'https://api.avax-test.network/ext/bc/C/rpc',
  blockExplorer: 'https://testnet.snowtrace.io'
}

declare global {
  interface Window {
    ethereum?: any
  }
}

export interface SendAvaxParams {
  to: string
  valueAvax: number
  gasLimit?: number
}

export interface SendAvaxResult {
  success: boolean
  hash?: string
  error?: string
}

export interface WalletInfo {
  address: string
  balance: string
  chainId: number
}

/**
 * Check if MetaMask is installed
 */
export function isMetaMaskInstalled(): boolean {
  return typeof window !== 'undefined' && Boolean(window.ethereum?.isMetaMask)
}

/**
 * Connect to MetaMask wallet
 */
export async function connectWallet(): Promise<WalletInfo | null> {
  if (!isMetaMaskInstalled()) {
    throw new Error('MetaMask is not installed')
  }

  try {
    // Request account access
    const accounts = await window.ethereum.request({
      method: 'eth_requestAccounts'
    })

    if (accounts.length === 0) {
      throw new Error('No accounts found')
    }

    const provider = new ethers.BrowserProvider(window.ethereum)
    const address = accounts[0]
    const balance = await provider.getBalance(address)
    const network = await provider.getNetwork()

    return {
      address,
      balance: ethers.formatEther(balance),
      chainId: Number(network.chainId)
    }
  } catch (error) {
    console.error('Failed to connect wallet:', error)
    return null
  }
}

/**
 * Ensure we're connected to Avalanche Fuji testnet
 */
export async function ensureFujiNetwork(): Promise<boolean> {
  if (!isMetaMaskInstalled()) {
    throw new Error('MetaMask is not installed')
  }

  try {
    const provider = new ethers.BrowserProvider(window.ethereum)
    const network = await provider.getNetwork()

    if (Number(network.chainId) === FUJI_CONFIG.chainId) {
      return true
    }

    // Try to switch to Fuji
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: `0x${FUJI_CONFIG.chainId.toString(16)}` }]
      })
      return true
    } catch (switchError: any) {
      // Chain not added to MetaMask, add it
      if (switchError.code === 4902) {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: `0x${FUJI_CONFIG.chainId.toString(16)}`,
            chainName: FUJI_CONFIG.name,
            nativeCurrency: {
              name: FUJI_CONFIG.currency,
              symbol: FUJI_CONFIG.currency,
              decimals: 18
            },
            rpcUrls: [FUJI_CONFIG.rpcUrl],
            blockExplorerUrls: [FUJI_CONFIG.blockExplorer]
          }]
        })
        return true
      }
      throw switchError
    }
  } catch (error) {
    console.error('Failed to ensure Fuji network:', error)
    return false
  }
}

/**
 * Get current wallet info without requesting connection
 */
export async function getWalletInfo(): Promise<WalletInfo | null> {
  if (!isMetaMaskInstalled()) {
    return null
  }

  try {
    const provider = new ethers.BrowserProvider(window.ethereum)
    const accounts = await window.ethereum.request({ method: 'eth_accounts' })
    
    if (accounts.length === 0) {
      return null
    }

    const address = accounts[0]
    const balance = await provider.getBalance(address)
    const network = await provider.getNetwork()

    return {
      address,
      balance: ethers.formatEther(balance),
      chainId: Number(network.chainId)
    }
  } catch (error) {
    console.error('Failed to get wallet info:', error)
    return null
  }
}

/**
 * Get current wallet balance in AVAX
 */
export async function getWalletBalance(): Promise<number> {
  try {
    if (!isMetaMaskInstalled()) {
      return 0
    }

    const provider = new ethers.BrowserProvider(window.ethereum)
    const accounts = await window.ethereum.request({ method: 'eth_accounts' })
    
    if (accounts.length === 0) {
      return 0
    }

    const balance = await provider.getBalance(accounts[0])
    return parseFloat(ethers.formatEther(balance))
  } catch (error) {
    console.error('Get balance error:', error)
    return 0
  }
}

/**
 * Send AVAX to an address
 */
export async function sendAvax({
  to,
  valueAvax,
  gasLimit = 21000
}: SendAvaxParams): Promise<SendAvaxResult> {
  if (!isMetaMaskInstalled()) {
    return {
      success: false,
      error: 'MetaMask is not installed'
    }
  }

  try {
    // Ensure we're on Fuji
    const onFuji = await ensureFujiNetwork()
    if (!onFuji) {
      return {
        success: false,
        error: 'Failed to switch to Avalanche Fuji testnet'
      }
    }

    const provider = new ethers.BrowserProvider(window.ethereum)
    const signer = await provider.getSigner()

    // Validate inputs
    if (!ethers.isAddress(to)) {
      return {
        success: false,
        error: 'Invalid recipient address'
      }
    }

    if (valueAvax <= 0) {
      return {
        success: false,
        error: 'Amount must be greater than 0'
      }
    }

    // Check balance
    const balance = await provider.getBalance(await signer.getAddress())
    const valueWei = ethers.parseEther(valueAvax.toFixed(6))
    
    if (balance < valueWei) {
      return {
        success: false,
        error: `Insufficient balance. Need ${valueAvax.toFixed(4)} AVAX, have ${ethers.formatEther(balance)} AVAX`
      }
    }

    // Prepare transaction
    const tx = {
      to,
      value: valueWei,
      gasLimit: gasLimit.toString()
    }

    // Send transaction
    const txResponse = await signer.sendTransaction(tx)
    
    // Wait for confirmation (1 block)
    await txResponse.wait(1)

    return {
      success: true,
      hash: txResponse.hash
    }

  } catch (error: any) {
    console.error('Send AVAX failed:', error)
    
    // Handle user rejection
    if (error.code === 4001) {
      return {
        success: false,
        error: 'Transaction rejected by user'
      }
    }

    // Handle insufficient funds
    if (error.code === 'INSUFFICIENT_FUNDS') {
      return {
        success: false,
        error: 'Insufficient funds for transaction + gas'
      }
    }

    return {
      success: false,
      error: error.message || 'Transaction failed'
    }
  }
}

/**
 * Listen for account changes
 */
export function onAccountsChanged(callback: (accounts: string[]) => void) {
  if (isMetaMaskInstalled()) {
    window.ethereum.on('accountsChanged', callback)
  }
}

/**
 * Listen for chain changes
 */
export function onChainChanged(callback: (chainId: string) => void) {
  if (isMetaMaskInstalled()) {
    window.ethereum.on('chainChanged', callback)
  }
}

/**
 * Remove event listeners
 */
export function removeEventListeners() {
  if (isMetaMaskInstalled()) {
    window.ethereum.removeAllListeners('accountsChanged')
    window.ethereum.removeAllListeners('chainChanged')
  }
}

/**
 * Format chain ID as hex string
 */
export function formatChainId(chainId: number): string {
  return `0x${chainId.toString(16)}`
}

/**
 * Check if current network is Fuji
 */
export async function isOnFuji(): Promise<boolean> {
  if (!isMetaMaskInstalled()) {
    return false
  }

  try {
    const provider = new ethers.BrowserProvider(window.ethereum)
    const network = await provider.getNetwork()
    return Number(network.chainId) === FUJI_CONFIG.chainId
  } catch {
    return false
  }
}

    // Send transaction
    console.log(`Sending ${formatAvax(valueAvax)} to ${shortAddress(to)}`)
    
    const tx = await signer.sendTransaction({
      to,
      value,
      gasLimit: 21000 // Standard gas limit for simple transfers
    })

    console.log(`Transaction sent: ${tx.hash}`)
    
    // Wait for confirmation
    const receipt = await tx.wait()
    
    if (!receipt) {
      throw new Error('Transaction failed - no receipt')
    }

    console.log(`Transaction confirmed: ${receipt.hash}`)
    
    return {
      hash: receipt.hash,
      success: true
    }
    
  } catch (error: any) {
    console.error('Send AVAX error:', error)
    
    // Provide user-friendly error messages
    let errorMessage = error.message || 'Unknown error occurred'
    
    if (error.code === 4001) {
      errorMessage = 'Transaction rejected by user'
    } else if (error.code === -32603) {
      errorMessage = 'Internal JSON-RPC error. Please try again.'
    } else if (errorMessage.includes('insufficient funds')) {
      errorMessage = 'Insufficient AVAX balance for transaction + gas fees'
    } else if (errorMessage.includes('user rejected')) {
      errorMessage = 'Transaction rejected by user'
    }
    
    return {
      hash: '',
      success: false,
      error: errorMessage
    }
  }
}

/**
 * Get current wallet balance in AVAX
 */
export async function getWalletBalance(): Promise<number> {
  try {
    if (!window.ethereum) {
      return 0
    }

    const provider = new ethers.BrowserProvider(window.ethereum)
    const signer = await provider.getSigner()
    const address = await signer.getAddress()
    const balance = await provider.getBalance(address)
    
    return parseFloat(ethers.formatEther(balance))
  } catch (error) {
    console.error('Get balance error:', error)
    return 0
  }
}

/**
 * Ensure wallet is connected and on Fuji network
 */
export async function ensureFujiNetwork(): Promise<boolean> {
  try {
    if (!window.ethereum) {
      return false
    }

    const provider = new ethers.BrowserProvider(window.ethereum)
    const network = await provider.getNetwork()
    
    if (Number(network.chainId) === FUJI_CHAIN_ID) {
      return true
    }

    // Try to switch to Fuji
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: FUJI_CHAIN_ID_HEX }]
    })
    
    return true
  } catch (error) {
    console.error('Network switch error:', error)
    return false
  }
}

// Type declarations for window.ethereum
declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: any[] }) => Promise<any>
      on: (event: string, callback: (...args: any[]) => void) => void
      removeListener: (event: string, callback: (...args: any[]) => void) => void
    }
  }
}
