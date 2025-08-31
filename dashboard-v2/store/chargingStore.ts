import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_CONFIG } from '@/lib/constants'

export interface Split {
  name: string
  address: string
  percent: number
}

export interface Session {
  id: string
  kWh: number
  cost: number
  timestamp: string
  txHashes?: {
    stopSession?: string
    settle?: string
  }
}

export interface Settlement {
  totalCost: number
  splits: Array<{
    name: string
    amount: number
  }>
  timestamp: string
}

export interface Health {
  ocpp: 'Connected' | 'Disconnected'
  api: 'Up' | 'Down'
  lastMeterTs: string
}

interface ChargingState {
  // Balance & Credits
  balance: number
  
  // Tariff Configuration
  rate: number
  timeOfDayEnabled: boolean
  dayRate: number
  nightRate: number
  
  // Splits Configuration
  splits: Split[]
  
  // Charging Session State
  status: 'idle' | 'charging'
  kWh: number
  startTs: string | null
  currentRate: number
  currentSessionId: number | null
  
  // Enhanced EV Charging States
  isPluggedIn: boolean
  isSessionActive: boolean
  rateAvaxPerKwh: number // AVAX per kWh (default 0.01)
  tickIntervalMs: number // Tick interval (default 5000ms)
  kwhPerTick: number // kWh increment per tick (default 0.0167 for ~0.2 kWh/min)
  sessionId: string | null // Backend session ID
  ownerAddress: string // Charger owner address for payments
  lastError: string | null
  currentCost: number // Live cost calculation
  tickIntervalRef: NodeJS.Timeout | null // Interval reference
  
  // History & Logs
  history: Session[]
  lastSettlement: Settlement | null
  logs: string[]
  
  // System Health
  health: Health
  
  // Site Metadata
  metadata: {
    siteName: string
    chargerId: string
    location: string
  }
  
  // Settlement Animation
  showSettlement: boolean
  settlementStep: 'none' | 'sending' | 'executed'
}

interface ChargingActions {
  // Balance Actions
  topUp: (amount?: number) => void
  
  // Tariff Actions
  setRate: (rate: number) => void
  setTimeOfDay: (enabled: boolean, dayRate?: number, nightRate?: number) => void
  
  // Splits Actions
  setSplits: (splits: Split[]) => void
  
  // Metadata Actions
  setMetadata: (metadata: Partial<ChargingState['metadata']>) => void
  
  // Enhanced EV Charging Actions
  plugIn: () => void
  unplug: () => void
  startSession: () => Promise<void>
  stopSession: () => Promise<void>
  setKWh: (kWh: number) => void
  setCurrentSessionId: (sessionId: number | null) => void
  setRateAvaxPerKwh: (rate: number) => void
  setOwnerAddress: (address: string) => void
  resetSession: () => void
  startMeterTicking: () => void
  stopMeterTicking: () => void
  
  // Logging Actions
  addLog: (message: string) => void
  
  // Health Actions
  setHealth: (health: Partial<Health>) => void
  
  // Settlement Actions
  showSettlementAnimation: () => void
  hideSettlement: () => void
  
  // Reset
  reset: () => void
}

type ChargingStore = ChargingState & ChargingActions

const initialState: ChargingState = {
  balance: DEFAULT_CONFIG.balance,
  rate: DEFAULT_CONFIG.rate,
  timeOfDayEnabled: DEFAULT_CONFIG.timeOfDayEnabled,
  dayRate: DEFAULT_CONFIG.dayRate,
  nightRate: DEFAULT_CONFIG.nightRate,
  splits: DEFAULT_CONFIG.splits,
  status: 'idle',
  kWh: 0,
  startTs: null,
  currentRate: DEFAULT_CONFIG.rate,
  currentSessionId: null,
  
  // Enhanced EV Charging States
  isPluggedIn: false,
  isSessionActive: false,
  rateAvaxPerKwh: 0.01, // 0.01 AVAX per kWh
  tickIntervalMs: 5000, // 5 seconds
  kwhPerTick: 0.0167, // ~0.2 kWh/min (0.0167 kWh per 5 seconds)
  sessionId: null,
  ownerAddress: '0x9876543210987654321098765432109876543210', // Default owner address
  lastError: null,
  currentCost: 0,
  tickIntervalRef: null,
  
  history: [],
  lastSettlement: null,
  logs: [],
  health: {
    ocpp: 'Disconnected',
    api: 'Down',
    lastMeterTs: new Date().toISOString()
  },
  metadata: DEFAULT_CONFIG.metadata,
  showSettlement: false,
  settlementStep: 'none'
}

export const useChargingStore = create<ChargingStore>()(
  persist(
    (set, get) => ({
      ...initialState,
      
      topUp: (amount = 0.1) => {
        // Real balance updates happen in the dashboard via updateRealBalance()
        // This is just for logging
        get().addLog(`💰 Balance will be updated from blockchain`)
      },
      
      setRate: (rate: number) => {
        set({ rate, currentRate: rate })
      },
      
      setTimeOfDay: (enabled: boolean, dayRate?: number, nightRate?: number) => {
        const updates: Partial<ChargingState> = { timeOfDayEnabled: enabled }
        if (dayRate !== undefined) updates.dayRate = dayRate
        if (nightRate !== undefined) updates.nightRate = nightRate
        
        // Update current rate based on time of day
        if (enabled) {
          const hour = new Date().getHours()
          updates.currentRate = (hour >= 6 && hour < 22) ? (dayRate || get().dayRate) : (nightRate || get().nightRate)
        } else {
          updates.currentRate = get().rate
        }
        
        set(updates)
      },
      
      setSplits: (splits: Split[]) => {
        set({ splits })
      },
      
      setMetadata: (metadata: Partial<ChargingState['metadata']>) => {
        set((state) => ({
          metadata: { ...state.metadata, ...metadata }
        }))
      },
      
      // Enhanced EV Charging Actions
      plugIn: () => {
        set({ isPluggedIn: true, lastError: null })
        get().addLog('🔌 Plugged in')
      },
      
      unplug: () => {
        const state = get()
        
        // Stop session if active
        if (state.isSessionActive) {
          get().stopSession()
        }
        
        set({ 
          isPluggedIn: false, 
          isSessionActive: false,
          lastError: null 
        })
        get().addLog('🔌 Unplugged')
      },
      
      startSession: async () => {
        const state = get()
        
        // Validation checks
        if (!state.isPluggedIn) {
          const error = 'Cannot start session: Vehicle not plugged in'
          set({ lastError: error })
          get().addLog(`❌ ${error}`)
          return
        }
        
        if (state.health.ocpp !== 'Connected' || state.health.api !== 'Up') {
          const error = 'Cannot start session: System health check failed'
          set({ lastError: error })
          get().addLog(`❌ ${error}`)
          return
        }
        
        const minCredits = 0.05 // 0.05 AVAX minimum (5 kWh * 0.01 AVAX/kWh)
        if (state.balance < minCredits) {
          const error = `Insufficient balance (minimum ${minCredits} AVAX)`
          set({ lastError: error })
          get().addLog(`❌ ${error}`)
          return
        }
        
        try {
          // Call backend to start session
          const response = await fetch('/api/session/start', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              rateAvaxPerKwh: state.rateAvaxPerKwh,
              ownerAddress: state.ownerAddress
            })
          })
          
          if (!response.ok) {
            throw new Error(`Backend error: ${response.statusText}`)
          }
          
          const { sessionId } = await response.json()
          
          set({
            isSessionActive: true,
            status: 'charging',
            startTs: new Date().toISOString(),
            kWh: 0,
            currentCost: 0,
            sessionId,
            lastError: null
          })
          
          get().addLog(`🚗 Session started (ID: ${sessionId})`)
          get().startMeterTicking()
          
        } catch (error) {
          const errorMsg = `Session start failed: ${(error as Error).message}`
          set({ lastError: errorMsg })
          get().addLog(`❌ ${errorMsg}`)
        }
      },
      
      stopSession: async () => {
        const state = get()
        
        if (!state.isSessionActive) {
          get().addLog('⚠️ No active session to stop')
          return
        }
        
        try {
          // Stop the meter first
          get().stopMeterTicking()
          
          // Call backend to stop session
          const stopResponse = await fetch('/api/session/stop', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sessionId: state.sessionId,
              kwh: state.kWh,
              cost: state.currentCost
            })
          })
          
          if (!stopResponse.ok) {
            throw new Error(`Stop session error: ${stopResponse.statusText}`)
          }
          
          const { kwh, cost } = await stopResponse.json()
          
          get().addLog(`🛑 Session stopped: ${kwh.toFixed(1)} kWh, ${cost.toFixed(4)} AVAX`)
          
        // Now settle the payment
        const settleResponse = await fetch('/api/session/settle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: state.sessionId,
            to: state.ownerAddress,
            valueAvax: cost
          })
        })
        
        if (!settleResponse.ok) {
          throw new Error(`Settlement error: ${settleResponse.statusText}`)
        }
        
        const settleData = await settleResponse.json()
        
        // If settlement returns pending status, execute client-side payment
        if (settleData.status === 'pending' && settleData.settlement) {
          get().addLog('💳 Executing payment...')
          
          // Import and use the sendAvax function
          const { sendAvax } = await import('@/lib/web3')
          const paymentResult = await sendAvax({
            to: settleData.settlement.to,
            valueAvax: settleData.settlement.valueAvax
          })
          
          if (!paymentResult.success) {
            throw new Error(paymentResult.error || 'Payment failed')
          }
          
          // Confirm settlement with backend
          await fetch('/api/session/settle', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sessionId: state.sessionId,
              txHash: paymentResult.hash
            })
          })
          
          const txHash = paymentResult.hash
          
          // Update balance and create session record
          const newBalance = Math.max(0, state.balance - cost)
          
          const session: Session = {
            id: state.sessionId || `#${state.history.length + 1}`,
            kWh: kwh,
            cost,
            timestamp: new Date().toLocaleTimeString(),
            txHashes: {
              stopSession: txHash,
              settle: txHash
            }
          }
          
          set({
            isSessionActive: false,
            status: 'idle',
            balance: newBalance,
            kWh: 0,
            currentCost: 0,
            startTs: null,
            sessionId: null,
            lastError: null,
            history: [session, ...state.history.slice(0, 9)]
          })
          
          get().addLog(`✅ Settled ${cost.toFixed(4)} AVAX → ${state.ownerAddress.slice(0, 6)}...${state.ownerAddress.slice(-4)}`)
          get().addLog(`💰 Tx: ${txHash.slice(0, 10)}...${txHash.slice(-6)}`)
          get().showSettlementAnimation()
        }        } catch (error) {
          const errorMsg = `Session stop failed: ${(error as Error).message}`
          set({ lastError: errorMsg })
          get().addLog(`❌ ${errorMsg}`)
          
          // Still stop locally but mark as needing retry
          set({
            isSessionActive: false,
            status: 'idle',
            lastError: 'Settlement pending - please retry'
          })
          get().stopMeterTicking()
        }
      },
      
      startMeterTicking: () => {
        const state = get()
        
        // Clear any existing interval
        if (state.tickIntervalRef) {
          clearInterval(state.tickIntervalRef)
        }
        
        const intervalRef = setInterval(async () => {
          const currentState = get()
          
          if (!currentState.isSessionActive || !currentState.isPluggedIn) {
            get().stopMeterTicking()
            return
          }
          
          const newKwh = currentState.kWh + currentState.kwhPerTick
          const newCost = newKwh * currentState.rateAvaxPerKwh
          
          // Auto-stop if cost exceeds balance
          if (newCost > currentState.balance) {
            get().addLog('⚠️ Auto-stopping: Insufficient balance')
            get().stopSession()
            return
          }
          
          set({
            kWh: newKwh,
            currentCost: newCost
          })
          
          // Call backend tick endpoint
          try {
            await fetch('/api/session/tick', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                sessionId: currentState.sessionId,
                kwh: newKwh,
                cost: newCost,
                timestamp: new Date().toISOString()
              })
            })
          } catch (error) {
            // Don't block UI on tick errors, just log
            console.warn('Tick update failed:', error)
          }
          
        }, state.tickIntervalMs)
        
        set({ tickIntervalRef: intervalRef })
      },
      
      stopMeterTicking: () => {
        const state = get()
        if (state.tickIntervalRef) {
          clearInterval(state.tickIntervalRef)
          set({ tickIntervalRef: null })
        }
      },
      
      setRateAvaxPerKwh: (rate: number) => {
        set({ rateAvaxPerKwh: rate })
      },
      
      setOwnerAddress: (address: string) => {
        set({ ownerAddress: address })
      },
      
      resetSession: () => {
        get().stopMeterTicking()
        set({
          isSessionActive: false,
          status: 'idle',
          kWh: 0,
          currentCost: 0,
          startTs: null,
          sessionId: null,
          lastError: null
        })
      },

      
      setKWh: (kWh: number) => {
        set({ kWh, currentCost: kWh * get().rateAvaxPerKwh })
      },
      
      setCurrentSessionId: (sessionId: number | null) => {
        set({ currentSessionId: sessionId })
      },
      
      addLog: (message: string) => {
        const timestamp = new Date().toLocaleTimeString()
        set((state) => ({
          logs: [`${timestamp}: ${message}`, ...state.logs.slice(0, 4)] // Keep last 5
        }))
      },
      
      setHealth: (health: Partial<Health>) => {
        set((state) => ({
          health: { ...state.health, ...health }
        }))
      },
      
      showSettlementAnimation: () => {
        set({ showSettlement: true, settlementStep: 'sending' })
        
        // Step 1: Sending (orange)
        setTimeout(() => {
          set({ settlementStep: 'executed' })
          
          // Step 2: Executed (green) - hide after 3 seconds
          setTimeout(() => {
            set({ showSettlement: false, settlementStep: 'none' })
          }, 3000)
        }, 1500)
      },
      
      hideSettlement: () => {
        set({ showSettlement: false, settlementStep: 'none' })
      },
      
      reset: () => {
        set(initialState)
      }
    }),
    {
      name: 'charging-store',
      partialize: (state) => ({
        balance: state.balance,
        rate: state.rate,
        timeOfDayEnabled: state.timeOfDayEnabled,
        dayRate: state.dayRate,
        nightRate: state.nightRate,
        splits: state.splits,
        metadata: state.metadata,
        history: state.history
      })
    }
  )
)
