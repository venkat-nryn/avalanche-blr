import { NextRequest, NextResponse } from 'next/server'
import { BACKEND_URL } from '@/lib/constants'

export async function GET(request: NextRequest) {
  try {
    // Try to get meter data from existing backend
    const response = await fetch(`${BACKEND_URL}/api/chargers`, {
      signal: AbortSignal.timeout(5000) // 5 second timeout
    })

    if (response.ok) {
      const chargers = await response.json()
      const charger = chargers.find((c: any) => c.id === 'CHARGER001')
      
      return NextResponse.json({
        kWh: charger?.kWh || 0,
        logs: [`${new Date().toLocaleTimeString()}: ${charger?.kWh || 0} kWh`],
        mode: 'backend'
      })
    } else {
      // Backend returned error, return local data
      return NextResponse.json({
        kWh: 0,
        logs: [`${new Date().toLocaleTimeString()}: Local mode - no backend data`],
        mode: 'local'
      })
    }
  } catch (error) {
    // Backend is unreachable, return local data
    return NextResponse.json({
      kWh: 0,
      logs: [`${new Date().toLocaleTimeString()}: Backend offline`],
      mode: 'local'
    })
  }
}
