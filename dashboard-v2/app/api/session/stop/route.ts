import { NextRequest, NextResponse } from 'next/server'
import { SessionStopRequest, SessionStopResponse } from '@/types/session'
import { getSession, setSession } from '@/lib/sessionStorage'

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const { sessionId, kwh, cost }: SessionStopRequest = await request.json()
    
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
        { error: 'Session already stopped' },
        { status: 400 }
      )
    }
    
    // Update session with final values
    session.kwh = kwh
    session.cost = cost
    session.stopAt = new Date().toISOString()
    session.status = 'stopped'
    
    setSession(sessionId, session)
    
    console.log(`Session stopped: ${sessionId}`)
    console.log(`Final: ${kwh.toFixed(2)} kWh, ${cost.toFixed(4)} AVAX`)
    
    const response: SessionStopResponse = {
      sessionId,
      kwh,
      cost,
      status: 'stopped'
    }
    
    return NextResponse.json(response)
    
  } catch (error) {
    console.error('Session stop error:', error)
    return NextResponse.json(
      { error: 'Failed to stop session' },
      { status: 500 }
    )
  }
}
