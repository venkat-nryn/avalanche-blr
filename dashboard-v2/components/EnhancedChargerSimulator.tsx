'use client'

import { useState } from 'react'
import { useChargingStore } from '@/store/chargingStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { formatAvax, formatKwh } from '@/lib/web3'
import { 
  Settings, 
  Zap,
  User,
  DollarSign,
  Clock
} from 'lucide-react'

export function EnhancedChargerSimulator() {
  const {
    // Enhanced states
    rateAvaxPerKwh,
    ownerAddress,
    tickIntervalMs,
    kwhPerTick,
    isSessionActive,
    
    // Actions
    setRateAvaxPerKwh,
    setOwnerAddress,
    addLog
  } = useChargingStore()

  const [newRate, setNewRate] = useState(rateAvaxPerKwh.toString())
  const [newOwner, setNewOwner] = useState(ownerAddress)
  const [showSettings, setShowSettings] = useState(false)

  const handleUpdateRate = () => {
    const rate = parseFloat(newRate)
    if (rate > 0 && rate <= 1) {
      setRateAvaxPerKwh(rate)
      addLog(`⚙️ Rate updated to ${formatAvax(rate)}/kWh`)
    } else {
      addLog('❌ Invalid rate (must be between 0 and 1 AVAX/kWh)')
    }
  }

  const handleUpdateOwner = () => {
    if (newOwner.startsWith('0x') && newOwner.length === 42) {
      setOwnerAddress(newOwner)
      addLog(`⚙️ Owner address updated to ${newOwner.slice(0, 10)}...${newOwner.slice(-6)}`)
    } else {
      addLog('❌ Invalid Ethereum address')
    }
  }

  const calculateMetrics = () => {
    const kwhPerMinute = (kwhPerTick * 60000) / tickIntervalMs
    const kwhPerHour = kwhPerMinute * 60
    const costPerMinute = kwhPerMinute * rateAvaxPerKwh
    const costPerHour = kwhPerHour * rateAvaxPerKwh
    
    return {
      kwhPerMinute,
      kwhPerHour,
      costPerMinute,
      costPerHour
    }
  }

  const metrics = calculateMetrics()

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="h-5 w-5" />
          Charger Simulator
        </CardTitle>
        <div className="flex items-center gap-2">
          <Badge variant={isSessionActive ? "default" : "secondary"}>
            {isSessionActive ? "Active" : "Idle"}
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowSettings(!showSettings)}
          >
            <Settings className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        
        {/* Current Configuration */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3">
            <div className="p-3 bg-blue-50 rounded-lg">
              <div className="flex items-center gap-2 text-sm text-blue-700 mb-2">
                <DollarSign className="h-4 w-4" />
                Pricing Configuration
              </div>
              <div className="text-lg font-bold text-blue-900">{formatAvax(rateAvaxPerKwh)}/kWh</div>
            </div>
            
            <div className="p-3 bg-green-50 rounded-lg">
              <div className="flex items-center gap-2 text-sm text-green-700 mb-2">
                <User className="h-4 w-4" />
                Owner Address
              </div>
              <div className="text-sm font-mono text-green-900">
                {ownerAddress.slice(0, 10)}...{ownerAddress.slice(-6)}
              </div>
            </div>
          </div>
        </div>

        {/* Simulation Metrics */}
        <div className="p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center gap-2 text-sm text-gray-700 mb-3">
            <Clock className="h-4 w-4" />
            Simulation Rates
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-gray-500">Energy/min</div>
              <div className="font-bold">{formatKwh(metrics.kwhPerMinute)}</div>
            </div>
            <div>
              <div className="text-gray-500">Cost/min</div>
              <div className="font-bold">{formatAvax(metrics.costPerMinute)}</div>
            </div>
            <div>
              <div className="text-gray-500">Energy/hour</div>
              <div className="font-bold">{formatKwh(metrics.kwhPerHour)}</div>
            </div>
            <div>
              <div className="text-gray-500">Cost/hour</div>
              <div className="font-bold">{formatAvax(metrics.costPerHour)}</div>
            </div>
          </div>
        </div>

        {/* Settings Panel */}
        {showSettings && (
          <div className="space-y-4 p-4 border rounded-lg bg-white">
            <h4 className="font-semibold text-sm">Configuration Settings</h4>
            
            {/* Rate Setting */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Rate (AVAX per kWh)</label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  value={newRate}
                  onChange={(e) => setNewRate(e.target.value)}
                  placeholder="0.01"
                  step="0.001"
                  min="0.001"
                  max="1"
                  className="text-sm"
                />
                <Button 
                  size="sm" 
                  onClick={handleUpdateRate}
                  disabled={isSessionActive}
                >
                  Update
                </Button>
              </div>
              <div className="text-xs text-gray-500">
                Current: {formatAvax(rateAvaxPerKwh)}/kWh
              </div>
            </div>

            {/* Owner Address Setting */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Owner Address</label>
              <div className="flex gap-2">
                <Input
                  type="text"
                  value={newOwner}
                  onChange={(e) => setNewOwner(e.target.value)}
                  placeholder="0x..."
                  className="text-sm font-mono"
                />
                <Button 
                  size="sm" 
                  onClick={handleUpdateOwner}
                  disabled={isSessionActive}
                >
                  Update
                </Button>
              </div>
              <div className="text-xs text-gray-500">
                Payments will be sent to this address
              </div>
            </div>

            {isSessionActive && (
              <div className="text-xs text-amber-600 p-2 bg-amber-50 rounded">
                ⚠️ Settings cannot be changed during an active session
              </div>
            )}
          </div>
        )}

        {/* Quick Presets */}
        {!isSessionActive && (
          <div className="space-y-2">
            <div className="text-sm font-medium">Quick Presets</div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setNewRate('0.005')
                  setRateAvaxPerKwh(0.005)
                  addLog('⚙️ Preset: Economy rate (0.005 AVAX/kWh)')
                }}
                className="text-xs"
              >
                Economy
                <br />
                0.005 AVAX/kWh
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setNewRate('0.01')
                  setRateAvaxPerKwh(0.01)
                  addLog('⚙️ Preset: Standard rate (0.01 AVAX/kWh)')
                }}
                className="text-xs"
              >
                Standard
                <br />
                0.01 AVAX/kWh
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setNewRate('0.02')
                  setRateAvaxPerKwh(0.02)
                  addLog('⚙️ Preset: Premium rate (0.02 AVAX/kWh)')
                }}
                className="text-xs"
              >
                Premium
                <br />
                0.02 AVAX/kWh
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setNewRate('0.05')
                  setRateAvaxPerKwh(0.05)
                  addLog('⚙️ Preset: Fast rate (0.05 AVAX/kWh)')
                }}
                className="text-xs"
              >
                Fast
                <br />
                0.05 AVAX/kWh
              </Button>
            </div>
          </div>
        )}

      </CardContent>
    </Card>
  )
}
