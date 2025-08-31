import { NextRequest, NextResponse } from 'next/server'
import { BACKEND_URL } from '@/lib/constants'

export async function GET(request: NextRequest) {
  try {
    // Check OCPP connection status
    const ocppResponse = await fetch(`${BACKEND_URL}/api/status`, {
      signal: AbortSignal.timeout(5000)
    })
    
    // Check chargers status
    const chargersResponse = await fetch(`${BACKEND_URL}/api/chargers`, {
      signal: AbortSignal.timeout(5000)
    })

    if (ocppResponse.ok && chargersResponse.ok) {
      const chargersData = await chargersResponse.json()
      const chargers = chargersData.chargers || []
      const hasConnectedCharger = chargers.length > 0 && chargers.some((c: any) => c.connectedAt)
      
      return NextResponse.json({
        ocpp: hasConnectedCharger ? 'Connected' : 'Disconnected',
        api: 'Up',
        lastMeterTs: new Date().toISOString()
      })
    } else {
      return NextResponse.json({
        ocpp: 'Disconnected',
        api: 'Down',
        lastMeterTs: new Date().toISOString()
      })
    }
  } catch (error) {
    // Backend is unreachable
    return NextResponse.json({
      ocpp: 'Disconnected',
      api: 'Down',
      lastMeterTs: new Date().toISOString()
    })
  }
}
