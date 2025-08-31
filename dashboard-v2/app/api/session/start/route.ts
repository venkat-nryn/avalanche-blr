import { NextRequest, NextResponse } from 'next/server'
import { SessionRecord, SessionStartRequest, SessionStartResponse } from '@/types/session'
import { setSession } from '@/lib/sessionStorage'

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const { rateAvaxPerKwh, ownerAddress }: SessionStartRequest = await request.json()
    
    // Validate input
    if (!rateAvaxPerKwh || rateAvaxPerKwh <= 0) {
      return NextResponse.json(
        { error: 'Invalid rate per kWh' },
        { status: 400 }
      )
    }
    
    if (!ownerAddress || !ownerAddress.startsWith('0x')) {
      return NextResponse.json(
        { error: 'Invalid owner address' },
        { status: 400 }
      )
    }
    
    // Create session ID
    const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    
    // Create session record
    const session: SessionRecord = {
      id: sessionId,
      startAt: new Date().toISOString(),
      rateAvaxPerKwh,
      ownerAddress,
      kwh: 0,
      cost: 0,
      status: 'active'
    }
    
    // Store session
    setSession(sessionId, session)
    
    console.log(`Session started: ${sessionId}`)
    console.log(`Rate: ${rateAvaxPerKwh} AVAX/kWh, Owner: ${ownerAddress}`)
    
    const response: SessionStartResponse = {
      sessionId,
      status: 'started'
    }
    
    return NextResponse.json(response)
    
  } catch (error) {
    console.error('Session start error:', error)
    return NextResponse.json(
      { error: 'Failed to start session' },
      { status: 500 }
    )
  }
}
