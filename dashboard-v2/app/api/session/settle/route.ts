import { NextRequest, NextResponse } from 'next/server'
import { SessionSettleRequest, SessionSettleResponse } from '@/types/session'
import { getSession, setSession } from '@/lib/sessionStorage'

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const { sessionId, to, valueAvax, txHash }: SessionSettleRequest & { txHash?: string } = await request.json()
    
    // Validate input
    if (!sessionId) {
      return NextResponse.json(
        { error: 'Session ID required' },
        { status: 400 }
      )
    }
    
    // If txHash is provided, this is a confirmation of successful payment
    if (txHash) {
      const session = getSession(sessionId)
      if (session) {
        session.status = 'settled'
        const sessionWithTx = {
          ...session,
          txHash,
          settledAt: new Date().toISOString()
        }
        setSession(sessionId, sessionWithTx)
        
        console.log(`Settlement confirmed: ${sessionId} - ${txHash}`)
        
        return NextResponse.json({
          sessionId,
          txHash,
          status: 'settled'
        })
      }
    }
    
    if (!to || !to.startsWith('0x')) {
      return NextResponse.json(
        { error: 'Invalid recipient address' },
        { status: 400 }
      )
    }
    
    if (!valueAvax || valueAvax <= 0) {
      return NextResponse.json(
        { error: 'Invalid value amount' },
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
    
    if (session.status !== 'stopped') {
      return NextResponse.json(
        { error: 'Session must be stopped before settlement' },
        { status: 400 }
      )
    }
    
    // Check if already settled
    if (session.status === 'settled') {
      return NextResponse.json(
        { error: 'Session already settled' },
        { status: 400 }
      )
    }
    
    console.log(`Ready to settle session ${sessionId}: ${valueAvax.toFixed(4)} AVAX → ${to}`)
    
    // Return settlement details for client-side execution
    const response: SessionSettleResponse = {
      sessionId,
      txHash: '', // Will be filled by client
      status: 'pending', // Client needs to execute transaction
      settlement: {
        to,
        valueAvax,
        sessionId
      }
    }
    
    return NextResponse.json(response)
    
  } catch (error) {
    console.error('Session settlement error:', error)
    return NextResponse.json(
      { error: 'Settlement failed: ' + (error as Error).message },
      { status: 500 }
    )
  }
}
