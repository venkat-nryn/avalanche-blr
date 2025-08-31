import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// Types for the simplified EV charging dApp
export interface SessionPoint {
  t: number // timestamp
  kwh: number
}

export interface SessionHistory {
  id: string
  startAt: number
  stopAt: number
  kwh: number
  cost: number
  txHash?: string
}

interface ChargingState {
  // Core session state
  isPluggedIn: boolean
  isActive: boolean
  kwh: number
  rateAvaxPerKwh: number
  tickMs: number
  kwhPerTick: number
  startAt?: number
  stopAt?: number
  
  // Configuration
  ownerAddress: string
  prepaidBalance: number
  
  // Session data
  lastTxHash?: string
  events: string[]
  points: SessionPoint[]
  history: SessionHistory[]
  
  // Internal state
  tickInterval?: NodeJS.Timeout
}

interface ChargingActions {
  // Basic controls
  plugIn: () => void
  unplug: () => void
  
  // Configuration
  setRate: (rate: number) => void
  setOwnerAddress: (address: string) => void
  topUpAvax: (amount: number) => void
  
  // Events and logging
  appendEvent: (msg: string) => void
  
  // Session management
  startSession: () => boolean
  tick: () => void
  stopSession: (settle: (cost: number) => Promise<string>) => Promise<void>
  resetSession: () => void
  addHistory: (entry: SessionHistory) => void
  
  // Utilities
  getCurrentCost: () => number
  canStart: () => boolean
}

type ChargingStore = ChargingState & ChargingActions

const initialState: ChargingState = {
  isPluggedIn: false,
  isActive: false,
  kwh: 0,
  rateAvaxPerKwh: Number(process.env.NEXT_PUBLIC_DEFAULT_RATE) || 0.01,
  tickMs: 5000, // 5 seconds
  kwhPerTick: 0.0167, // ~0.2 kWh/min
  ownerAddress: process.env.NEXT_PUBLIC_DEFAULT_OWNER || '0x9876543210987654321098765432109876543210',
  prepaidBalance: 0.7000,
  events: [],
  points: [],
  history: []
}

export const useChargingStore = create<ChargingStore>()(
  persist(
    (set, get) => ({
      ...initialState,
      
      // Basic controls
      plugIn: () => {
        if (get().isActive) return
        set({ isPluggedIn: true })
        get().appendEvent('🔌 Vehicle plugged in')
      },
      
      unplug: () => {
        const state = get()
        if (state.isActive) {
          get().appendEvent('⚠️ Cannot unplug during active session')
          return
        }
        set({ isPluggedIn: false })
        get().appendEvent('🔌 Vehicle unplugged')
      },
      
      // Configuration
      setRate: (rate: number) => {
        if (get().isActive) return
        set({ rateAvaxPerKwh: rate })
        get().appendEvent(`⚙️ Rate set to ${rate.toFixed(4)} AVAX/kWh`)
      },
      
      setOwnerAddress: (address: string) => {
        if (get().isActive) return
        set({ ownerAddress: address })
        get().appendEvent(`⚙️ Owner address updated`)
      },
      
      topUpAvax: (amount: number) => {
        const newBalance = get().prepaidBalance + amount
        set({ prepaidBalance: newBalance })
        get().appendEvent(`💰 Topped up ${amount.toFixed(4)} AVAX`)
      },
      
      // Events and logging
      appendEvent: (msg: string) => {
        const timestamp = new Date().toLocaleTimeString('en-US', { 
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        })
        set(state => ({
          events: [`${timestamp}: ${msg}`, ...state.events.slice(0, 19)] // Keep last 20
        }))
      },
      
      // Session management
      startSession: () => {
        const state = get()
        
        // Validation guards
        if (!state.isPluggedIn) {
          get().appendEvent('❌ Vehicle must be plugged in')
          return false
        }
        
        if (!get().canStart()) {
          get().appendEvent('❌ Cannot start: check wallet and balance')
          return false
        }
        
        if (state.isActive) {
          get().appendEvent('❌ Session already active')
          return false
        }
        
        // Start session
        const now = Date.now()
        set({
          isActive: true,
          kwh: 0,
          startAt: now,
          stopAt: undefined,
          points: [{ t: now, kwh: 0 }]
        })
        
        // Start ticking
        const interval = setInterval(() => {
          get().tick()
        }, state.tickMs)
        
        set({ tickInterval: interval })
        get().appendEvent('🚗 Charging session started')
        return true
      },
      
      tick: () => {
        const state = get()
        if (!state.isActive || !state.isPluggedIn) return
        
        const newKwh = state.kwh + state.kwhPerTick
        const newCost = get().getCurrentCost() + (state.kwhPerTick * state.rateAvaxPerKwh)
        
        // Auto-stop if cost would exceed balance
        if (newCost > state.prepaidBalance) {
          get().appendEvent('⚠️ Auto-stopping: insufficient balance')
          if (state.tickInterval) {
            clearInterval(state.tickInterval)
          }
          set({ 
            isActive: false,
            stopAt: Date.now(),
            tickInterval: undefined
          })
          return
        }
        
        // Update kWh and add point
        set({
          kwh: Number(newKwh.toFixed(3)),
          points: [...state.points, { t: Date.now(), kwh: newKwh }]
        })
      },
      
      stopSession: async (settle: (cost: number) => Promise<string>) => {
        const state = get()
        if (!state.isActive) return
        
        // Stop ticking
        if (state.tickInterval) {
          clearInterval(state.tickInterval)
        }
        
        const stopTime = Date.now()
        const finalCost = get().getCurrentCost()
        
        set({
          isActive: false,
          stopAt: stopTime,
          tickInterval: undefined
        })
        
        get().appendEvent(`🛑 Session stopped: ${state.kwh.toFixed(2)} kWh`)
        
        try {
          // Execute settlement
          get().appendEvent('💳 Processing payment...')
          const txHash = await settle(finalCost)
          
          // Update state with settlement
          set({
            lastTxHash: txHash,
            prepaidBalance: Math.max(0, state.prepaidBalance - finalCost)
          })
          
          // Add to history
          const sessionEntry: SessionHistory = {
            id: `session_${Date.now()}`,
            startAt: state.startAt!,
            stopAt: stopTime,
            kwh: state.kwh,
            cost: finalCost,
            txHash
          }
          
          get().addHistory(sessionEntry)
          get().appendEvent(`✅ Payment sent: ${finalCost.toFixed(4)} AVAX`)
          get().appendEvent(`📝 Tx: ${txHash.slice(0, 10)}...${txHash.slice(-6)}`)
          
        } catch (error) {
          get().appendEvent(`❌ Settlement failed: ${(error as Error).message}`)
          // Keep session data for potential retry
        }
      },
      
      resetSession: () => {
        const state = get()
        if (state.tickInterval) {
          clearInterval(state.tickInterval)
        }
        set({
          isActive: false,
          kwh: 0,
          startAt: undefined,
          stopAt: undefined,
          points: [],
          tickInterval: undefined
        })
        get().appendEvent('🔄 Session reset')
      },
      
      addHistory: (entry: SessionHistory) => {
        set(state => ({
          history: [entry, ...state.history.slice(0, 9)] // Keep last 10
        }))
      },
      
      // Utilities
      getCurrentCost: () => {
        const state = get()
        return Number((state.kwh * state.rateAvaxPerKwh).toFixed(6))
      },
      
      canStart: () => {
        const state = get()
        const estimatedCost = 0.05 // Minimum estimated cost
        return state.isPluggedIn && 
               state.prepaidBalance >= estimatedCost &&
               !state.isActive &&
               state.ownerAddress.length === 42
      }
    }),
    {
      name: 'charging-store',
      partialize: (state) => ({
        rateAvaxPerKwh: state.rateAvaxPerKwh,
        ownerAddress: state.ownerAddress,
        prepaidBalance: state.prepaidBalance,
        history: state.history
      })
    }
  )
)
