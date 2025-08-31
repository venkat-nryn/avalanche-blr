'use client'

import { useState } from 'react'
import ChargingSession from '@/components/ChargingSession'
import Analytics from '@/components/Analytics'
import Settlement from '@/components/Settlement'
import { Button } from '@/components/ui/button'

export default function Home() {
  const [activeTab, setActiveTab] = useState<'session' | 'analytics' | 'settlement'>('session')

  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">⚡ EV Charging Station</h1>
              <p className="text-sm text-muted-foreground">
                Avalanche Fuji • Real blockchain settlement
              </p>
            </div>
            <div className="text-xs text-muted-foreground text-right">
              <div>Chain ID: 43113</div>
              <div>Network: Fuji Testnet</div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="border-b">
        <div className="container mx-auto px-4">
          <div className="flex space-x-8">
            <Button
              variant={activeTab === 'session' ? 'default' : 'ghost'}
              onClick={() => setActiveTab('session')}
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary"
            >
              🚗 Charging
            </Button>
            <Button
              variant={activeTab === 'analytics' ? 'default' : 'ghost'}
              onClick={() => setActiveTab('analytics')}
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary"
            >
              📊 Analytics
            </Button>
            <Button
              variant={activeTab === 'settlement' ? 'default' : 'ghost'}
              onClick={() => setActiveTab('settlement')}
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary"
            >
              🧾 Settlement
            </Button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-4 py-8">
        {activeTab === 'session' && <ChargingSession />}
        {activeTab === 'analytics' && <Analytics />}
        {activeTab === 'settlement' && <Settlement />}
      </div>
    </main>
  )
}
