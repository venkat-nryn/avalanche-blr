import { NextRequest, NextResponse } from 'next/server'
import { SessionTickRequest, SessionTickResponse } from '@/types/session'
import { getSession, setSession } from '@/lib/sessionStorage'

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  try {
    const { sessionId, kwh, cost, timestamp }: SessionTickRequest = await request.json()
    
    // Validate input
    if (!sessionId) {
      return NextResponse.json(
        { error: 'Session ID required' },
        { status: 400 }
      )
    }
    
    // Get session
    const session = getSession(sessionId)
    if (!session) {
      return NextResponse.json(
        { error: 'Session not found' },
        { status: 404 }
      )
    }
    
    if (session.status !== 'active') {
      return NextResponse.json(
        { error: 'Session not active' },
        { status: 400 }
      )
    }
    
    // Update session with latest values
    session.kwh = kwh
    session.cost = cost
    session.lastTick = timestamp
    
    setSession(sessionId, session)
    
    // Log every 10 ticks to avoid spam
    const tickCount = Math.floor(kwh / session.rateAvaxPerKwh * 100) // Rough tick estimation
    if (tickCount % 10 === 0) {
      console.log(`Session ${sessionId}: ${kwh.toFixed(2)} kWh, ${cost.toFixed(4)} AVAX`)
    }
    
    const response: SessionTickResponse = {
      status: 'updated',
      kwh,
      cost
    }
    
    return NextResponse.json(response)
    
  } catch (error) {
    console.error('Session tick error:', error)
    return NextResponse.json(
      { error: 'Failed to update session' },
      { status: 500 }
    )
  }
}
