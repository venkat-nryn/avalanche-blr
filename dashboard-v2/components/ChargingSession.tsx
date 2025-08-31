'use client'

import { useState, useEffect } from 'react'
import { useChargingStore } from '@/store/useChargingStore'
import { sendAvax, getWalletBalance, ensureFujiNetwork } from '@/lib/web3'
import { formatAvax, formatKwh, shortAddress } from '@/utils/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export default function ChargingSession() {
  const {
    isPluggedIn,
    isActive,
    kwh,
    rateAvaxPerKwh,
    ownerAddress,
    prepaidBalance,
    events,
    startSession,
    stopSession,
    plugIn,
    unplug,
    setRate,
    setOwnerAddress,
    topUpAvax,
    getCurrentCost,
    canStart
  } = useChargingStore()

  const [walletBalance, setWalletBalance] = useState<number>(0)
  const [isConnected, setIsConnected] = useState<boolean>(false)
  const [topUpAmount, setTopUpAmount] = useState<string>('0.1')
  const [newRate, setNewRate] = useState<string>(rateAvaxPerKwh.toString())
  const [newOwner, setNewOwner] = useState<string>(ownerAddress)

  // Wallet connection and balance checking
  useEffect(() => {
    const checkWallet = async () => {
      try {
        const balance = await getWalletBalance()
        setWalletBalance(balance)
        setIsConnected(balance > 0)
      } catch (error) {
        console.warn('Failed to check wallet:', error)
        setIsConnected(false)
      }
    }

    checkWallet()
    const interval = setInterval(checkWallet, 10000) // Check every 10s
    return () => clearInterval(interval)
  }, [])

  // Settlement function for the store
  const handleSettlement = async (cost: number): Promise<string> => {
    if (!isConnected) {
      throw new Error('Wallet not connected')
    }

    const onFuji = await ensureFujiNetwork()
    if (!onFuji) {
      throw new Error('Please switch to Avalanche Fuji testnet')
    }

    const result = await sendAvax({
      to: ownerAddress,
      valueAvax: cost
    })

    if (!result.success) {
      throw new Error(result.error || 'Payment failed')
    }

    return result.hash
  }

  const handleStart = () => {
    if (!isConnected) {
      alert('Please connect your MetaMask wallet first')
      return
    }
    startSession()
  }

  const handleStop = async () => {
    await stopSession(handleSettlement)
  }

  const handleTopUp = () => {
    const amount = parseFloat(topUpAmount)
    if (amount > 0 && amount <= walletBalance) {
      topUpAvax(amount)
      setTopUpAmount('0.1')
    }
  }

  const handleUpdateRate = () => {
    const rate = parseFloat(newRate)
    if (rate > 0) {
      setRate(rate)
    }
  }

  const handleUpdateOwner = () => {
    if (newOwner.length === 42 && newOwner.startsWith('0x')) {
      setOwnerAddress(newOwner)
    }
  }

  return (
    <div className="w-full max-w-md mx-auto space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <CardTitle className="text-center">⚡ EV Charging Station</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Status Indicators */}
          <div className="flex justify-between items-center">
            <Badge variant={isConnected ? "default" : "destructive"}>
              {isConnected ? "🔗 Connected" : "❌ No Wallet"}
            </Badge>
            <Badge variant={isPluggedIn ? "default" : "secondary"}>
              {isPluggedIn ? "🔌 Plugged In" : "🔌 Unplugged"}
            </Badge>
            <Badge variant={isActive ? "default" : "secondary"}>
              {isActive ? "⚡ Charging" : "⚡ Idle"}
            </Badge>
          </div>

          {/* Balances */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-muted-foreground">Wallet Balance</div>
              <div className="font-mono">{formatAvax(walletBalance)}</div>
            </div>
            <div>
              <div className="text-muted-foreground">Prepaid Balance</div>
              <div className="font-mono">{formatAvax(prepaidBalance)}</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Session Control</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Physical Controls */}
          <div className="grid grid-cols-2 gap-2">
            <Button 
              onClick={plugIn} 
              disabled={isPluggedIn || isActive}
              variant={isPluggedIn ? "default" : "outline"}
            >
              {isPluggedIn ? "✅ Plugged In" : "🔌 Plug In"}
            </Button>
            <Button 
              onClick={unplug} 
              disabled={!isPluggedIn || isActive}
              variant="outline"
            >
              🔌 Unplug
            </Button>
          </div>

          {/* Session Controls */}
          <div className="grid grid-cols-2 gap-2">
            <Button 
              onClick={handleStart}
              disabled={!canStart() || isActive}
              className="bg-green-600 hover:bg-green-700"
            >
              🚗 Start Charging
            </Button>
            <Button 
              onClick={handleStop}
              disabled={!isActive}
              variant="destructive"
            >
              🛑 Stop & Pay
            </Button>
          </div>

          {/* Live Session Data */}
          {isActive && (
            <div className="bg-muted/50 p-4 rounded-lg space-y-2">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-muted-foreground">Energy Delivered</div>
                  <div className="font-mono text-lg">{formatKwh(kwh)}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Current Cost</div>
                  <div className="font-mono text-lg text-green-600">{formatAvax(getCurrentCost())}</div>
                </div>
              </div>
              <div className="text-xs text-muted-foreground text-center">
                Rate: {formatAvax(rateAvaxPerKwh)}/kWh
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Configuration */}
      {!isActive && (
        <Card>
          <CardHeader>
            <CardTitle>Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Top Up */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Top Up Prepaid Balance</label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  max={walletBalance.toString()}
                  value={topUpAmount}
                  onChange={(e) => setTopUpAmount(e.target.value)}
                  placeholder="0.1"
                />
                <Button onClick={handleTopUp} disabled={!isConnected}>
                  💰 Add
                </Button>
              </div>
            </div>

            {/* Rate Setting */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Rate (AVAX/kWh)</label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  step="0.001"
                  min="0.001"
                  value={newRate}
                  onChange={(e) => setNewRate(e.target.value)}
                  placeholder="0.01"
                />
                <Button onClick={handleUpdateRate} variant="outline">
                  ⚙️ Set
                </Button>
              </div>
            </div>

            {/* Owner Address */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Charger Owner Address</label>
              <div className="flex gap-2">
                <Input
                  value={newOwner}
                  onChange={(e) => setNewOwner(e.target.value)}
                  placeholder="0x..."
                  className="font-mono text-xs"
                />
                <Button onClick={handleUpdateOwner} variant="outline">
                  ⚙️ Set
                </Button>
              </div>
              <div className="text-xs text-muted-foreground">
                Current: {shortAddress(ownerAddress)}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Event Log */}
      <Card>
        <CardHeader>
          <CardTitle>Activity Log</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {events.length === 0 ? (
              <div className="text-sm text-muted-foreground text-center py-4">
                No events yet
              </div>
            ) : (
              events.map((event, index) => (
                <div key={index} className="text-xs font-mono border-l-2 border-muted pl-2">
                  {event}
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
