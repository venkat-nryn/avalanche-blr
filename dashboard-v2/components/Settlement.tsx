'use client'

import { useChargingStore } from '@/store/useChargingStore'
import { formatAvax, formatKwh, formatTime, formatDuration, shortTxHash, getSnowTraceUrl, generateSessionCSV, downloadCSV } from '@/utils/format'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

export default function Settlement() {
  const { lastTxHash, history, stopAt, startAt, kwh, getCurrentCost } = useChargingStore()

  // Get the most recent completed session
  const lastSession = history.length > 0 ? history[0] : null
  const hasRecentSession = lastSession && stopAt

  const handleDownloadCSV = () => {
    if (history.length === 0) return
    
    const csv = generateSessionCSV(history)
    downloadCSV(csv, `ev-charging-sessions-${new Date().toISOString().split('T')[0]}.csv`)
  }

  const handleViewOnExplorer = (txHash: string) => {
    window.open(getSnowTraceUrl(txHash), '_blank')
  }

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6">
      {/* Last Session Receipt */}
      {hasRecentSession && lastSession && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>⚡ Session Receipt</span>
              <Badge variant="default" className="bg-green-600">
                ✅ Paid
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Session Summary */}
            <div className="bg-muted/50 p-4 rounded-lg space-y-3">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-muted-foreground">Session Start</div>
                  <div className="font-mono">{formatTime(lastSession.startAt)}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Session End</div>
                  <div className="font-mono">{formatTime(lastSession.stopAt)}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Duration</div>
                  <div className="font-mono">{formatDuration(lastSession.stopAt - lastSession.startAt)}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Energy Delivered</div>
                  <div className="font-mono text-lg">{formatKwh(lastSession.kwh)}</div>
                </div>
              </div>
              
              <div className="border-t pt-3">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Total Cost</span>
                  <span className="font-mono text-xl font-bold text-green-600">
                    {formatAvax(lastSession.cost)}
                  </span>
                </div>
              </div>
            </div>

            {/* Transaction Details */}
            {lastSession.txHash && (
              <div className="space-y-2">
                <div className="text-sm font-medium">Blockchain Transaction</div>
                <div className="bg-muted/30 p-3 rounded border-l-4 border-green-500">
                  <div className="grid grid-cols-1 gap-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Transaction Hash:</span>
                      <span className="font-mono">{shortTxHash(lastSession.txHash)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Network:</span>
                      <span>Avalanche Fuji (43113)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Status:</span>
                      <Badge variant="default" className="bg-green-600">Confirmed</Badge>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full mt-3"
                    onClick={() => handleViewOnExplorer(lastSession.txHash!)}
                  >
                    🔍 View on SnowTrace
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Session History */}
      {history.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>📋 Session History</span>
              <Button variant="outline" size="sm" onClick={handleDownloadCSV}>
                📥 Download CSV
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {history.map((session, index) => (
                <div
                  key={session.id}
                  className="flex items-center justify-between p-3 bg-muted/30 rounded-lg"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <span>Session #{history.length - index}</span>
                      <Badge variant="secondary" className="text-xs">
                        {formatTime(session.startAt)}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {formatKwh(session.kwh)} • {formatDuration(session.stopAt - session.startAt)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm font-medium">
                      {formatAvax(session.cost)}
                    </div>
                    {session.txHash && (
                      <button
                        onClick={() => handleViewOnExplorer(session.txHash!)}
                        className="text-xs text-blue-600 hover:text-blue-800 font-mono"
                      >
                        {shortTxHash(session.txHash)}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* History Summary */}
            <div className="mt-4 pt-4 border-t">
              <div className="grid grid-cols-3 gap-4 text-center text-sm">
                <div>
                  <div className="text-muted-foreground">Total Sessions</div>
                  <div className="font-mono font-medium">{history.length}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Total Energy</div>
                  <div className="font-mono font-medium">
                    {formatKwh(history.reduce((sum, s) => sum + s.kwh, 0))}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">Total Paid</div>
                  <div className="font-mono font-medium text-green-600">
                    {formatAvax(history.reduce((sum, s) => sum + s.cost, 0))}
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty State */}
      {history.length === 0 && (
        <Card>
          <CardContent className="py-8">
            <div className="text-center text-muted-foreground">
              <div className="text-4xl mb-4">🧾</div>
              <div className="text-lg font-medium mb-2">No Sessions Yet</div>
              <div className="text-sm">Complete a charging session to see payment receipts</div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Settlement Info */}
      <Card>
        <CardHeader>
          <CardTitle>ℹ️ Settlement Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex items-start gap-2">
            <span className="text-muted-foreground">•</span>
            <span>Payments are settled directly on Avalanche Fuji testnet (Chain ID: 43113)</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-muted-foreground">•</span>
            <span>All transactions are verifiable on SnowTrace block explorer</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-muted-foreground">•</span>
            <span>Session data is stored locally in your browser</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-muted-foreground">•</span>
            <span>Export session history as CSV for your records</span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
