import { NextRequest, NextResponse } from 'next/server'
import { BACKEND_URL } from '@/lib/constants'

export async function POST(request: NextRequest) {
  try {
    // Try to call the existing backend
    const response = await fetch(`${BACKEND_URL}/api/chargers/CHARGER001/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(5000) // 5 second timeout
    })

    if (response.ok) {
      const data = await response.json()
      return NextResponse.json({ ok: true, data, mode: 'backend' })
    } else {
      // Backend returned error, fall back to local mode
      return NextResponse.json({ ok: true, mode: 'local' })
    }
  } catch (error) {
    // Backend is unreachable, return local mode
    return NextResponse.json({ ok: true, mode: 'local' })
  }
}
