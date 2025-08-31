'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { connectWallet, getContracts, FUJI_CONFIG } from '@/lib/wagmi'
import { ethers } from 'ethers'
import { Wallet, ExternalLink } from 'lucide-react'

interface WalletState {
  isConnected: boolean
  address: string | null
  balance: string | null
  signer: ethers.Signer | null
  contracts: any | null
}

export function WalletButton() {
  const [wallet, setWallet] = useState<WalletState>({
    isConnected: false,
    address: null,
    balance: null,
    signer: null,
    contracts: null
  })
  const [isConnecting, setIsConnecting] = useState(false)

  // Check if already connected on component mount
  useEffect(() => {
    checkConnection()
  }, [])

  const checkConnection = async () => {
    if (typeof window !== 'undefined' && window.ethereum) {
      try {
        const provider = new ethers.BrowserProvider(window.ethereum)
        const accounts = await provider.listAccounts()
        
        if (accounts.length > 0) {
          const signer = await provider.getSigner()
          const address = await signer.getAddress()
          const balance = await provider.getBalance(address)
          const contracts = await getContracts(signer)
          
          setWallet({
            isConnected: true,
            address,
            balance: ethers.formatEther(balance),
            signer,
            contracts
          })
        }
      } catch (error) {
        console.error('Error checking connection:', error)
      }
    }
  }

  const handleConnect = async () => {
    setIsConnecting(true)
    try {
      const { signer, address, provider } = await connectWallet()
      const balance = await provider.getBalance(address)
      const contracts = await getContracts(signer)
      
      setWallet({
        isConnected: true,
        address,
        balance: ethers.formatEther(balance),
        signer,
        contracts
      })
      
      // Store globally for other components to use
      ;(window as any).walletSigner = signer
      ;(window as any).walletAddress = address
      ;(window as any).walletContracts = contracts
      
    } catch (error) {
      console.error('Failed to connect wallet:', error)
      alert(`Failed to connect wallet: ${(error as Error).message}`)
    } finally {
      setIsConnecting(false)
    }
  }

  const handleDisconnect = () => {
    setWallet({
      isConnected: false,
      address: null,
      balance: null,
      signer: null,
      contracts: null
    })
    
    // Clear global variables
    delete (window as any).walletSigner
    delete (window as any).walletAddress
    delete (window as any).walletContracts
  }

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`
  }

  const openInExplorer = () => {
    if (wallet.address) {
      window.open(`${FUJI_CONFIG.blockExplorer}/address/${wallet.address}`, '_blank')
    }
  }

  if (wallet.isConnected) {
    return (
      <div className="flex items-center gap-2">
        <Badge variant="success" className="flex items-center gap-1">
          <Wallet className="h-3 w-3" />
          Connected
        </Badge>
        <div className="text-sm">
          <div className="font-medium">{formatAddress(wallet.address!)}</div>
          <div className="text-muted-foreground">
            {parseFloat(wallet.balance!).toFixed(4)} AVAX
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={openInExplorer}
          className="p-1"
        >
          <ExternalLink className="h-3 w-3" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={handleDisconnect}
        >
          Disconnect
        </Button>
      </div>
    )
  }

  return (
    <Button
      onClick={handleConnect}
      disabled={isConnecting}
      variant="outline"
      size="sm"
      className="flex items-center gap-2"
    >
      <Wallet className="h-4 w-4" />
      {isConnecting ? 'Connecting...' : 'Connect Wallet'}
    </Button>
  )
}
