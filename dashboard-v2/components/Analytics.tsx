'use client'

import { useEffect, useRef } from 'react'
import { useChargingStore } from '@/store/useChargingStore'
import { formatAvax, formatKwh, formatTime } from '@/utils/format'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

// Simple chart component using Canvas API instead of Chart.js
function SimpleLineChart({ data, title }: { data: { x: number, y: number }[], title: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || data.length === 0) return
    
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    
    const { width, height } = canvas
    ctx.clearRect(0, 0, width, height)
    
    // Find min/max for scaling
    const yValues = data.map(d => d.y)
    const minY = Math.min(...yValues)
    const maxY = Math.max(...yValues)
    const range = maxY - minY || 1
    
    // Draw grid
    ctx.strokeStyle = '#e2e8f0'
    ctx.lineWidth = 1
    for (let i = 0; i <= 5; i++) {
      const y = (height * i) / 5
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
      ctx.stroke()
    }
    
    // Draw line
    if (data.length > 1) {
      ctx.strokeStyle = '#22c55e'
      ctx.lineWidth = 2
      ctx.beginPath()
      
      data.forEach((point, index) => {
        const x = (width * index) / (data.length - 1)
        const y = height - ((point.y - minY) / range) * height
        
        if (index === 0) {
          ctx.moveTo(x, y)
        } else {
          ctx.lineTo(x, y)
        }
      })
      
      ctx.stroke()
      
      // Draw points
      ctx.fillStyle = '#22c55e'
      data.forEach((point, index) => {
        const x = (width * index) / (data.length - 1)
        const y = height - ((point.y - minY) / range) * height
        
        ctx.beginPath()
        ctx.arc(x, y, 3, 0, 2 * Math.PI)
        ctx.fill()
      })
    }
  }, [data])
  
  return (
    <div className="space-y-2">
      <h4 className="text-sm font-medium">{title}</h4>
      <canvas 
        ref={canvasRef} 
        width={300} 
        height={150} 
        className="w-full h-32 border rounded"
      />
    </div>
  )
}

export default function Analytics() {
  const { points, isActive, startAt, kwh, getCurrentCost, history } = useChargingStore()

  // Prepare chart data
  const liveEnergyData = points.map((p, index) => ({ x: index, y: p.kwh }))
  const liveCostData = points.map((p, index) => ({ 
    x: index, 
    y: p.kwh * useChargingStore.getState().rateAvaxPerKwh 
  }))
  
  const historyEnergyData = history.slice().reverse().map((session, index) => ({ 
    x: index, 
    y: session.kwh 
  }))
  
  const historyCostData = history.slice().reverse().map((session, index) => ({ 
    x: index, 
    y: session.cost 
  }))

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      {/* Live Session Chart */}
      {isActive && points.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Live Charging Session</CardTitle>
            <div className="text-sm text-muted-foreground">
              Started: {startAt ? formatTime(startAt) : 'Unknown'} • 
              Energy: {formatKwh(kwh)} • 
              Cost: {formatAvax(getCurrentCost())}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <SimpleLineChart 
                data={liveEnergyData} 
                title="Energy Delivered (kWh)" 
              />
              <SimpleLineChart 
                data={liveCostData} 
                title="Cost Accrued (AVAX)" 
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Session History Chart */}
      {history.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Session History</CardTitle>
            <div className="text-sm text-muted-foreground">
              {history.length} session{history.length !== 1 ? 's' : ''} • 
              Total Energy: {formatKwh(history.reduce((sum, s) => sum + s.kwh, 0))} • 
              Total Cost: {formatAvax(history.reduce((sum, s) => sum + s.cost, 0))}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <SimpleLineChart 
                data={historyEnergyData} 
                title="Session Energy (kWh)" 
              />
              <SimpleLineChart 
                data={historyCostData} 
                title="Session Cost (AVAX)" 
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Statistics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Current Session Stats */}
        {isActive && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Current Session</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Duration:</span>
                  <span className="font-mono">
                    {startAt ? Math.floor((Date.now() - startAt) / 60000) : 0} min
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Energy:</span>
                  <span className="font-mono">{formatKwh(kwh)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Cost:</span>
                  <span className="font-mono text-green-600">{formatAvax(getCurrentCost())}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Power:</span>
                  <span className="font-mono">
                    {points.length > 1 
                      ? `${((kwh / ((Date.now() - (startAt || 0)) / 3600000)) || 0).toFixed(1)} kW`
                      : '0.0 kW'
                    }
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* All-Time Stats */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">All-Time Stats</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Sessions:</span>
                <span className="font-mono">{history.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Energy:</span>
                <span className="font-mono">{formatKwh(history.reduce((sum, s) => sum + s.kwh, 0))}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Cost:</span>
                <span className="font-mono">{formatAvax(history.reduce((sum, s) => sum + s.cost, 0))}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Avg Cost:</span>
                <span className="font-mono">
                  {history.length > 0 
                    ? formatAvax(history.reduce((sum, s) => sum + s.cost, 0) / history.length)
                    : formatAvax(0)
                  }
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Recent Session */}
        {history.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Last Session</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Date:</span>
                  <span className="font-mono">{formatTime(history[0].startAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Duration:</span>
                  <span className="font-mono">
                    {Math.floor((history[0].stopAt - history[0].startAt) / 60000)} min
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Energy:</span>
                  <span className="font-mono">{formatKwh(history[0].kwh)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Cost:</span>
                  <span className="font-mono text-green-600">{formatAvax(history[0].cost)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Empty State */}
      {!isActive && history.length === 0 && (
        <Card>
          <CardContent className="py-8">
            <div className="text-center text-muted-foreground">
              <div className="text-4xl mb-4">📊</div>
              <div className="text-lg font-medium mb-2">No Data Yet</div>
              <div className="text-sm">Start a charging session to see analytics</div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}