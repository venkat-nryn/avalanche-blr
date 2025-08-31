'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ethers } from 'ethers'
import { useChargingStore } from '@/store/chargingStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { ChartPie } from '@/components/ChartPie'
import { Sparkline } from '@/components/Sparkline'
import { EnhancedChargingControl } from '@/components/EnhancedChargingControl'
import { EnhancedChargerSimulator } from '@/components/EnhancedChargerSimulator'
import { 
  Battery, 
  Zap, 
  Activity, 
  Clock,
  ExternalLink,
  Play,
  Square,
  Plug,
  PlugZap
} from 'lucide-react'

export default function DashboardPage() {
  const {
    balance,
    status,
    kWh,
    startTs,
    currentRate,
    timeOfDayEnabled,
    dayRate,
    nightRate,
    logs,
    health,
    metadata,
    history,
    lastSettlement,
    showSettlement,
    settlementStep,
    splits,
    currentSessionId, // Add session ID
    topUp,
    startSession,
    stopSession,
    setKWh,
    setCurrentSessionId, // Add session ID setter
    addLog,
    setHealth
  } = useChargingStore()

  const [kWhHistory, setKWhHistory] = useState<number[]>([])
  const [sessionDuration, setSessionDuration] = useState('00:00:00')
  const [topUpAmount, setTopUpAmount] = useState('0.1') // Custom top-up amount
  const [showTopUpInput, setShowTopUpInput] = useState(false) // Show/hide input

  // Simulate kWh increase during charging + sync with backend meter
  useEffect(() => {
    if (status === 'charging') {
      const interval = setInterval(async () => {
        try {
          // Try to get real meter value from backend first
          const response = await fetch('http://localhost:3001/api/chargers')
          const data = await response.json()
          const charger = data.chargers.find((c: any) => c.id === 'CHARGER001')
          
          if (charger && charger.currentTransaction && charger.currentTransaction.meterValue) {
            // Use real meter value from backend
            const backendKWh = charger.currentTransaction.meterValue / 1000 // Convert Wh to kWh
            setKWh(backendKWh)
            setKWhHistory(prev => [...prev.slice(-19), backendKWh])
          } else {
            // Fallback to local simulation
            const newKWh = kWh + 0.1
            setKWh(newKWh)
            setKWhHistory(prev => [...prev.slice(-19), newKWh])
          }
        } catch (error) {
          // If backend fails, use local simulation
          const newKWh = kWh + 0.1
          setKWh(newKWh)
          setKWhHistory(prev => [...prev.slice(-19), newKWh])
        }
      }, 2000)
      return () => clearInterval(interval)
    }
  }, [status, kWh, setKWh])

  // Update session duration
  useEffect(() => {
    if (status === 'charging' && startTs) {
      const interval = setInterval(() => {
        const start = new Date(startTs)
        const now = new Date()
        const diff = now.getTime() - start.getTime()
        const hours = Math.floor(diff / (1000 * 60 * 60))
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
        const seconds = Math.floor((diff % (1000 * 60)) / 1000)
        setSessionDuration(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`)
      }, 1000)
      return () => clearInterval(interval)
    }
  }, [status, startTs])

  // Get real balance from treasury contract
  const updateRealBalance = async () => {
    try {
      const walletSigner = (window as any).walletSigner
      const walletContracts = (window as any).walletContracts
      
      if (walletSigner && walletContracts) {
        // Use the correct function: userBalances(address)
        const balance = await walletContracts.treasury.userBalances((window as any).walletAddress)
        // Update the store with real balance
        useChargingStore.setState({ balance: parseFloat(ethers.formatEther(balance)) })
      }
    } catch (error) {
      console.log('Could not fetch real balance:', error)
    }
  }

  // Sync with backend charger state on startup
  const syncWithBackend = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/chargers')
      const data = await response.json()
      const charger = data.chargers.find((c: any) => c.id === 'CHARGER001')
      
      if (charger && charger.isCharging && charger.currentTransaction) {
        // Backend has an active session, sync the dashboard
        addLog('🔄 Syncing with backend: session already active')
        addLog(`📋 Transaction ID: ${charger.currentTransaction.transactionId}`)
        startSession()
        // Set a meaningful session ID or derive from transaction
        setCurrentSessionId(charger.currentTransaction.transactionId)
      }
    } catch (error) {
      console.log('Could not sync with backend:', error)
    }
  }

  // Get health status and update balance every 2 seconds
  useEffect(() => {
    const updateHealth = async () => {
      try {
        const response = await fetch('/api/health')
        const healthData = await response.json()
        setHealth(healthData)
      } catch (error) {
        setHealth({
          ocpp: 'Disconnected',
          api: 'Down',
          lastMeterTs: new Date().toISOString()
        })
      }
    }

    syncWithBackend() // Check for existing sessions
    updateHealth() // Initial call
    updateRealBalance() // Get real balance
    const interval = setInterval(() => {
      updateHealth()
      updateRealBalance()
    }, 2000)
    return () => clearInterval(interval)
  }, [])

  const handleStartSession = async () => {
    try {
      // Check if session is already running
      if (status === 'charging') {
        addLog('⚠️ Session already active')
        return
      }

      // Check if wallet is connected - REQUIRED
      const walletSigner = (window as any).walletSigner
      const walletAddress = (window as any).walletAddress
      const walletContracts = (window as any).walletContracts
      
      if (!walletSigner || !walletAddress || !walletContracts) {
        addLog('❌ Please connect your wallet first')
        return // Do NOT start without wallet
      }

      // Debug: Log current balance value
      addLog(`🔍 Debug: Current balance value: ${balance} AVAX`)

      // Check real balance from contract - REQUIRED
      addLog('💰 Checking balance...')
      const realBalance = await walletContracts.treasury.userBalances(walletAddress)
      const balanceInEth = parseFloat(ethers.formatEther(realBalance))
      
      if (balanceInEth < 0.01) { // Changed from 0.1 to 0.01 AVAX minimum
        addLog('❌ Insufficient balance (minimum 0.01 AVAX). Please top up first.')
        return // Do NOT start without sufficient funds
      }

      // Start blockchain session - REQUIRED TRANSACTION
      addLog('🔗 Starting blockchain session...')
      const chargerNumericId = 1 // CHARGER001 -> 1
      
      try {
        const tx = await walletContracts.sessionRegistry.startSession(walletAddress, chargerNumericId)
        addLog(`📝 Transaction sent: ${tx.hash}`)
        
        // Get the session ID before waiting for confirmation
        const nextSessionId = await walletContracts.sessionRegistry.nextSessionId()
        const sessionId = Number(nextSessionId)
        
        // Wait for confirmation - REQUIRED
        await tx.wait()
        addLog('✅ Blockchain session confirmed')
        addLog(`📋 Session ID: ${sessionId}`)
        
        // Store the session ID for later use
        setCurrentSessionId(sessionId)
        
        // Update real balance after transaction
        updateRealBalance()
        
        // Only start local session AFTER blockchain success
        startSession()
        
      } catch (blockchainError) {
        addLog(`❌ Blockchain transaction failed: ${(blockchainError as Error).message}`)
        return // Do NOT start local session if blockchain fails
      }
      
      // Call backend API to start physical charger
      try {
        const response = await fetch('/api/sim/start', { method: 'POST' })
        const data = await response.json()
        
        if (data.mode === 'local') {
          addLog('⚠️ Backend offline: running in local mode')
        } else {
          addLog('🔌 Physical charger started')
        }
      } catch (error) {
        addLog('⚠️ Could not communicate with charger, continuing in local mode')
      }
    } catch (error) {
      addLog(`❌ Blockchain error: ${(error as Error).message}`)
      // Don't start local session if blockchain fails - we need proper authorization
    }
  }

  const handleStopSession = async () => {
    try {
      // Check if session is actually running
      if (status !== 'charging') {
        addLog('⚠️ No active session to stop')
        return
      }

      // Check if wallet is connected
      const walletSigner = (window as any).walletSigner
      const walletAddress = (window as any).walletAddress
      const walletContracts = (window as any).walletContracts
      
      if (!walletSigner || !walletAddress || !walletContracts) {
        addLog('❌ Please connect your wallet first')
        stopSession() // Still stop local session
        return
      }

      // Stop physical charger first
      try {
        const response = await fetch('/api/sim/stop', { method: 'POST' })
        const data = await response.json()
        
        if (data.mode !== 'local') {
          addLog('🔌 Physical charger stopped')
        }
      } catch (error) {
        addLog('⚠️ Could not communicate with charger')
      }

      // Stop blockchain session and distribute payments
      addLog('🔗 Stopping blockchain session...')
      
      const energyConsumed = Math.floor(kWh * 1000) // Convert to scaled kWh (Wh)
      const pricePerKWh = ethers.parseEther("0.01") // 0.01 AVAX per kWh
      const chargePointOwner = "0x9876543210987654321098765432109876543210" // Replace with real operator address
      const platformFeePercent = 5 // 5% platform fee
      
      try {
        // Use the stored session ID
        if (currentSessionId === null) {
          addLog('❌ No active session ID found')
          stopSession()
          return
        }
        
        addLog(`💰 Settling payment: ${kWh.toFixed(2)} kWh × 0.01 AVAX = ${(kWh * 0.01).toFixed(4)} AVAX`)
        addLog(`📊 Distribution: ${95 - platformFeePercent}% to operator, ${platformFeePercent}% platform fee`)
        
        const stopTx = await walletContracts.sessionRegistry.stopSession(
          currentSessionId,
          energyConsumed,
          pricePerKWh,
          chargePointOwner,
          platformFeePercent
        )
        
        addLog(`📝 Settlement tx sent: ${stopTx.hash}`)
        await stopTx.wait()
        
        const totalCost = kWh * 0.01
        const operatorShare = totalCost * (100 - platformFeePercent) / 100
        const platformShare = totalCost * platformFeePercent / 100
        
        addLog(`✅ Payment distributed:`)
        addLog(`   💰 Total: ${totalCost.toFixed(4)} AVAX`)
        addLog(`   🏢 Operator: ${operatorShare.toFixed(4)} AVAX`)
        addLog(`   ⚙️  Platform: ${platformShare.toFixed(4)} AVAX`)
        
        // Clear the session ID
        setCurrentSessionId(null)
        
        // Update balance after settlement
        updateRealBalance()
        
        // Update session history with real tx hash
        const currentSession = {
          ...history[0],
          txHashes: {
            stopSession: stopTx.hash,
            settle: stopTx.hash
          }
        }
        
      } catch (blockchainError) {
        addLog(`⚠️  Blockchain settlement failed: ${(blockchainError as Error).message}`)
        addLog('💡 Session stopped locally, but payment may need manual settlement')
      }
      
      // Stop local session
      stopSession()
      
    } catch (error) {
      addLog(`❌ Error stopping session: ${(error as Error).message}`)
      stopSession() // Still stop local session
    }
  }

  const handleTopUp = async () => {
    try {
      const walletSigner = (window as any).walletSigner
      const walletContracts = (window as any).walletContracts
      
      if (!walletSigner || !walletContracts) {
        addLog('❌ Please connect your wallet first')
        return
      }

      // Validate amount
      const amount = parseFloat(topUpAmount)
      if (isNaN(amount) || amount <= 0) {
        addLog('❌ Please enter a valid amount')
        return
      }

      if (amount > 1) {
        addLog('❌ Maximum top-up amount is 1 AVAX')
        return
      }

      addLog(`💳 Depositing ${amount} AVAX to treasury...`)
      
      // Real blockchain transaction - REQUIRED (use topUp function)
      const depositTx = await walletContracts.treasury.topUp({ 
        value: ethers.parseEther(amount.toString()) 
      })
      
      addLog(`📝 Transaction sent: ${depositTx.hash}`)
      await depositTx.wait()
      addLog(`✅ Deposit confirmed: +${amount} AVAX`)
      
      // Update real balance from contract
      updateRealBalance()
      
      // Hide input after successful transaction
      setShowTopUpInput(false)
      
    } catch (error) {
      addLog(`❌ Top-up failed: ${(error as Error).message}`)
    }
  }

  const currentCost = kWh * currentRate

  // Prepare pie chart data
  const pieData = lastSettlement ? lastSettlement.splits.map((split, index) => ({
    name: split.name,
    value: split.amount,
    color: index === 0 ? '#3b82f6' : index === 1 ? '#eab308' : '#22c55e'
  })) : []

  return (
    <div className="space-y-6">
      {/* Offline Banner */}
      {health.api === 'Down' && (
        <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded">
          ⚠️ Simulator offline: local mode
        </div>
      )}

      {/* Enhanced EV Charging Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <EnhancedChargingControl />
        <EnhancedChargerSimulator />
      </div>

      {/* 3-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Balance and Status */}
        <div className="space-y-6">
          
          {/* Prepaid Balance */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Battery className="h-5 w-5" />
                  Your Prepaid Balance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="text-3xl font-bold">
                    {balance.toFixed(3)} AVAX
                  </div>
                  <Badge variant={balance > 0.1 ? 'success' : 'destructive'}>
                    {balance > 0.1 ? 'Good' : 'Low Balance'}
                  </Badge>
                  
                  {/* Custom Top-up Amount Input */}
                  {showTopUpInput ? (
                    <div className="space-y-2 w-full">
                      <Input
                        type="number"
                        placeholder="Enter AVAX amount"
                        value={topUpAmount}
                        onChange={(e) => setTopUpAmount(e.target.value)}
                        step="0.01"
                        min="0.01"
                        max="1"
                        className="w-full"
                      />
                      {/* Quick preset buttons */}
                      <div className="flex gap-2 text-xs">
                        <Button size="sm" variant="ghost" onClick={() => setTopUpAmount('0.05')}>0.05</Button>
                        <Button size="sm" variant="ghost" onClick={() => setTopUpAmount('0.1')}>0.1</Button>
                        <Button size="sm" variant="ghost" onClick={() => setTopUpAmount('0.2')}>0.2</Button>
                        <Button size="sm" variant="ghost" onClick={() => setTopUpAmount('0.5')}>0.5</Button>
                      </div>
                      <div className="flex gap-2">
                        <Button 
                          onClick={handleTopUp} 
                          className="flex-1"
                          variant="default"
                        >
                          Top Up {topUpAmount} AVAX
                        </Button>
                        <Button 
                          onClick={() => setShowTopUpInput(false)}
                          variant="outline"
                          size="sm"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button 
                      onClick={() => setShowTopUpInput(true)} 
                      className="w-full"
                      variant="outline"
                    >
                      💰 Top Up Balance
                    </Button>
                  )}
                  <p className="text-sm text-muted-foreground">
                    Real AVAX balance from treasury contract
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* System Health */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5" />
                  System Health
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">OCPP Link</span>
                    <Badge variant={health.ocpp === 'Connected' ? 'success' : 'destructive'}>
                      {health.ocpp}
                    </Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Backend API</span>
                    <Badge variant={health.api === 'Up' ? 'success' : 'destructive'}>
                      {health.api}
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Last meter: {new Date(health.lastMeterTs).toLocaleTimeString()}
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Center Column: Charging Control (Hero) */}
        <div className="space-y-6">
          
          {/* Charging Control */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <Card className="border-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5" />
                  Charging Control
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  
                  {/* Status */}
                  <div className="text-center">
                    <div className="text-lg font-semibold">
                      {status === 'idle' ? (
                        'Idle'
                      ) : (
                        <div>
                          <span className="text-green-600">Charging:</span> {metadata.chargerId}
                          <div className="text-sm text-muted-foreground">
                            since {startTs ? new Date(startTs).toLocaleTimeString() : ''}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            Duration: {sessionDuration}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Control Buttons */}
                  <div className="flex gap-3">
                    <Button
                      onClick={handleStartSession}
                      disabled={status === 'charging' || balance < 0.01} // Fixed: use 0.01 AVAX instead of 5
                      variant="success"
                      className="flex-1"
                      size="lg"
                    >
                      <Play className="h-4 w-4 mr-2" />
                      Start Session
                    </Button>
                    <Button
                      onClick={handleStopSession}
                      disabled={status === 'idle'}
                      variant="destructive"
                      className="flex-1"
                      size="lg"
                    >
                      <Square className="h-4 w-4 mr-2" />
                      Stop Session
                    </Button>
                  </div>

                  {/* Live kWh */}
                  <div className="text-center space-y-2">
                    <motion.div
                      key={kWh}
                      initial={{ scale: 1.1 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 0.3 }}
                      className="text-4xl font-bold text-blue-600"
                    >
                      {kWh.toFixed(1)} kWh
                    </motion.div>
                    {kWhHistory.length > 1 && (
                      <Sparkline data={kWhHistory} />
                    )}
                    <div className="text-sm text-muted-foreground">
                      Current Cost: {currentCost.toFixed(4)} AVAX
                    </div>
                  </div>

                  {/* Tariff Display */}
                  <div className="bg-gray-50 rounded-lg p-3">
                    <div className="text-sm font-medium">Rate: {currentRate} AVAX/kWh</div>
                    {timeOfDayEnabled && (
                      <div className="flex gap-2 mt-2">
                        <Badge variant="info">Day: {dayRate}</Badge>
                        <Badge variant="secondary">Night: {nightRate}</Badge>
                      </div>
                    )}
                  </div>

                  {/* Mini Log */}
                  <div className="bg-gray-50 rounded-lg p-3 h-32 overflow-y-auto">
                    <div className="text-xs font-medium mb-2">Event Log</div>
                    {logs.length === 0 ? (
                      <div className="text-xs text-muted-foreground">No events yet</div>
                    ) : (
                      logs.map((log, index) => (
                        <div key={index} className="text-xs text-gray-600 mb-1">
                          {log}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Right Column: Simulator + Settlement */}
        <div className="space-y-6">
          
          {/* Charger Simulator */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plug className="h-5 w-5" />
                  Charger Simulator
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex gap-2">
                    <Button 
                      onClick={handleStartSession}
                      disabled={status === 'charging'}
                      variant="outline"
                      size="sm"
                      className="flex-1"
                    >
                      <PlugZap className="h-4 w-4 mr-1" />
                      Plug In
                    </Button>
                    <Button 
                      onClick={handleStopSession}
                      disabled={status === 'idle'}
                      variant="outline"
                      size="sm"
                      className="flex-1"
                    >
                      <Plug className="h-4 w-4 mr-1" />
                      Unplug
                    </Button>
                  </div>
                  
                  <div className="bg-gray-50 rounded-lg p-3 h-24 overflow-y-auto">
                    <div className="text-xs font-medium mb-2">Meter Log</div>
                    <div className="text-xs text-gray-600">
                      {new Date().toLocaleTimeString()}: {kWh.toFixed(1)} kWh
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Settlement */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Settlement
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  
                  {/* Settlement Animation Banner */}
                  {showSettlement && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className={`p-3 rounded-lg text-center ${
                        settlementStep === 'sending' 
                          ? 'bg-orange-100 text-orange-800' 
                          : 'bg-green-100 text-green-800'
                      }`}
                    >
                      <motion.div
                        animate={{ scale: [1, 1.1, 1] }}
                        transition={{ duration: 1.5, repeat: Infinity }}
                      >
                        {settlementStep === 'sending' ? '📤 Message Sent!' : '✅ Settlement Executed!'}
                      </motion.div>
                    </motion.div>
                  )}

                  {/* Transaction Hashes */}
                  {lastSettlement && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span>StopSession:</span>
                        <div className="flex items-center gap-1">
                          <code className="text-xs">0xabc...123</code>
                          <ExternalLink className="h-3 w-3 text-gray-400" />
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span>Settle:</span>
                        <div className="flex items-center gap-1">
                          <code className="text-xs">0xdef...456</code>
                          <ExternalLink className="h-3 w-3 text-gray-400" />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Settlement Details */}
                  {lastSettlement && (
                    <div className="space-y-3">
                      <div className="bg-gray-50 rounded-lg p-3">
                        <div className="text-sm font-medium">Total Cost: {lastSettlement.totalCost.toFixed(4)} AVAX</div>
                        <div className="text-sm text-muted-foreground">New Balance: {balance.toFixed(4)} AVAX</div>
                      </div>
                      
                      <div className="space-y-1">
                        {lastSettlement.splits.map((split, index) => (
                          <div key={index} className="flex justify-between text-sm">
                            <span>{split.name}:</span>
                            <span>{split.amount.toFixed(4)} AVAX</span>
                          </div>
                        ))}
                      </div>

                      {/* Pie Chart */}
                      {pieData.length > 0 && (
                        <ChartPie data={pieData} />
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>

      {/* Bottom Row: History */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.5 }}
      >
        <Card>
          <CardHeader>
            <CardTitle>Recent Sessions</CardTitle>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                No sessions yet
              </div>
            ) : (
              <div className="space-y-2">
                {history.map((session, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                  >
                    <div className="flex items-center gap-4">
                      <span className="font-medium">{session.id}</span>
                      <span>{session.kWh.toFixed(1)} kWh</span>
                      <span className="text-sm text-muted-foreground">{session.timestamp}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{session.cost.toFixed(4)} AVAX</span>
                      {session.txHashes && (
                        <ExternalLink className="h-4 w-4 text-gray-400" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}
