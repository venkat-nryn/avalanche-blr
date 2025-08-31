// Types for EV Charging Session Management

export interface SessionRecord {
  id: string
  startAt: string
  stopAt?: string
  rateAvaxPerKwh: number
  ownerAddress: string
  kwh: number
  cost: number
  lastTick?: string
  status: 'active' | 'stopped' | 'settled'
}

export interface HealthStatus {
  ocpp: 'Connected' | 'Disconnected'
  api: 'Up' | 'Down'
  lastMeterTs: string
  connectedChargers: number
}

export interface Settlement {
  sessionId: string
  totalCost: number
  ownerAddress: string
  txHash?: string
  timestamp: string
  status: 'pending' | 'completed' | 'failed'
}

export interface SessionStartRequest {
  rateAvaxPerKwh: number
  ownerAddress: string
}

export interface SessionStartResponse {
  sessionId: string
  status: 'started'
}

export interface SessionTickRequest {
  sessionId: string
  kwh: number
  cost: number
  timestamp: string
}

export interface SessionTickResponse {
  status: 'updated'
  kwh: number
  cost: number
}

export interface SessionStopRequest {
  sessionId: string
  kwh: number
  cost: number
}

export interface SessionStopResponse {
  sessionId: string
  kwh: number
  cost: number
  status: 'stopped'
}

export interface SessionSettleRequest {
  sessionId: string
  to: string
  valueAvax: number
}

export interface SessionSettleResponse {
  sessionId: string
  txHash: string
  status: 'settled' | 'pending'
  settlement?: {
    to: string
    valueAvax: number
    sessionId: string
  }
}
