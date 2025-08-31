'use client'

import { useState } from 'react'
import { useChargingStore } from '@/store/chargingStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatAvax, formatKwh } from '@/lib/web3'
import { 
  Play, 
  Square, 
  Plug, 
  PlugZap,
  Battery,
  Zap,
  Clock
} from 'lucide-react'

export function EnhancedChargingControl() {
  const {
    // Enhanced states
    isPluggedIn,
    isSessionActive,
    rateAvaxPerKwh,
    ownerAddress,
    currentCost,
    lastError,
    
    // Original states
    balance,
    status,
    kWh,
    startTs,
    health,
    
    // Actions
    plugIn,
    unplug,
    startSession,
    stopSession,
    addLog
  } = useChargingStore()

  const [sessionDuration, setSessionDuration] = useState('00:00:00')

  // Calculate session duration
  const updateDuration = () => {
    if (isSessionActive && startTs) {
      const start = new Date(startTs)
      const now = new Date()
      const diff = now.getTime() - start.getTime()
      const hours = Math.floor(diff / (1000 * 60 * 60))
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
      const seconds = Math.floor((diff % (1000 * 60)) / 1000)
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
    }
    return '00:00:00'
  }

  // Health check for start session
  const canStartSession = () => {
    return isPluggedIn && 
           !isSessionActive && 
           balance >= 0.05 && 
           health.ocpp === 'Connected' && 
           health.api === 'Up'
  }

  const getHealthBadge = () => {
    if (health.ocpp === 'Connected' && health.api === 'Up') {
      return <Badge variant="default" className="bg-green-100 text-green-800">System OK</Badge>
    }
    return <Badge variant="destructive">System Down</Badge>
  }

  const getConnectionStatus = () => {
    if (!isPluggedIn) {
      return <Badge variant="outline">Not Connected</Badge>
    }
    if (isSessionActive) {
      return <Badge variant="default" className="bg-blue-100 text-blue-800">Active Session</Badge>
    }
    return <Badge variant="secondary">Connected</Badge>
  }

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PlugZap className="h-5 w-5" />
          Enhanced Charging Control
        </CardTitle>
        <div className="flex items-center gap-2">
          {getConnectionStatus()}
          {getHealthBadge()}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        
        {/* Connection Controls */}
        <div className="grid grid-cols-2 gap-2">
          <Button
            onClick={plugIn}
            disabled={isPluggedIn}
            variant={isPluggedIn ? "secondary" : "outline"}
            className="flex items-center gap-2"
          >
            <Plug className="h-4 w-4" />
            {isPluggedIn ? "Connected" : "Plug In"}
          </Button>
          
          <Button
            onClick={unplug}
            disabled={!isPluggedIn}
            variant="outline"
            className="flex items-center gap-2"
          >
            <PlugZap className="h-4 w-4" />
            Unplug
          </Button>
        </div>

        {/* Session Controls */}
        <div className="grid grid-cols-2 gap-2">
          <Button
            onClick={() => startSession()}
            disabled={!canStartSession()}
            variant={isSessionActive ? "secondary" : "default"}
            className="flex items-center gap-2"
          >
            <Play className="h-4 w-4" />
            Start Session
          </Button>
          
          <Button
            onClick={() => stopSession()}
            disabled={!isSessionActive}
            variant={isSessionActive ? "destructive" : "secondary"}
            className="flex items-center gap-2"
          >
            <Square className="h-4 w-4" />
            Stop Session
          </Button>
        </div>

        {/* Session Metrics */}
        {isSessionActive && (
          <div className="space-y-3 p-3 bg-blue-50 rounded-lg">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-gray-500">Energy Consumed</div>
                <div className="font-bold text-lg">{formatKwh(kWh)}</div>
              </div>
              <div>
                <div className="text-gray-500">Current Cost</div>
                <div className="font-bold text-lg text-blue-600">{formatAvax(currentCost)}</div>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-gray-500">Rate</div>
                <div className="font-mono">{formatAvax(rateAvaxPerKwh)}/kWh</div>
              </div>
              <div>
                <div className="text-gray-500">Duration</div>
                <div className="font-mono flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {updateDuration()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Balance Check */}
        <div className="p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">Prepaid Balance</span>
            <div className="flex items-center gap-1">
              <Battery className="h-4 w-4" />
              <span className="font-bold">{formatAvax(balance)}</span>
            </div>
          </div>
          {balance < 0.05 && (
            <div className="text-xs text-red-600 mt-1">
              ⚠️ Low balance - minimum 0.05 AVAX required
            </div>
          )}
        </div>

        {/* Error Display */}
        {lastError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
            <div className="text-sm text-red-700">{lastError}</div>
          </div>
        )}

        {/* Session Requirements */}
        {!canStartSession() && isPluggedIn && (
          <div className="text-xs text-gray-500 space-y-1">
            <div>Session Requirements:</div>
            <ul className="list-disc list-inside ml-2 space-y-1">
              {!isPluggedIn && <li>Vehicle must be plugged in</li>}
              {balance < 0.05 && <li>Minimum 0.05 AVAX balance required</li>}
              {health.ocpp !== 'Connected' && <li>OCPP connection required</li>}
              {health.api !== 'Up' && <li>Backend API must be online</li>}
            </ul>
          </div>
        )}

      </CardContent>
    </Card>
  )
}
