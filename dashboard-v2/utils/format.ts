// Utility functions for formatting values in the EV charging dApp

/**
 * Format AVAX amount with 4-6 decimal places
 */
export function formatAvax(amount: number | undefined): string {
  if (!amount || amount === 0) return '0.0000 AVAX'
  if (amount < 0.0001) return amount.toFixed(6) + ' AVAX'
  return amount.toFixed(4) + ' AVAX'
}

/**
 * Format kWh amount with 1-2 decimal places
 */
export function formatKwh(amount: number | undefined): string {
  if (!amount || amount === 0) return '0.0 kWh'
  if (amount < 0.1) return amount.toFixed(2) + ' kWh'
  return amount.toFixed(1) + ' kWh'
}

/**
 * Shorten Ethereum address for display
 */
export function shortAddress(address: string): string {
  if (!address || address.length < 10) return address
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

/**
 * Shorten transaction hash for display
 */
export function shortTxHash(hash: string): string {
  if (!hash || hash.length < 16) return hash
  return `${hash.slice(0, 10)}...${hash.slice(-6)}`
}

/**
 * Format timestamp to HH:mm:ss
 */
export function formatTime(timestamp: number | string | undefined): string {
  if (!timestamp) return '--:--:--'
  const date = typeof timestamp === 'number' ? new Date(timestamp) : new Date(timestamp)
  return date.toLocaleTimeString('en-US', { 
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

/**
 * Format duration in seconds to HH:mm:ss
 */
export function formatDuration(seconds: number | undefined): string {
  if (!seconds || seconds === 0) return '00:00:00'
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

/**
 * Create Avalanche Fuji SnowTrace URL for transaction
 */
export function getSnowTraceUrl(txHash: string): string {
  if (!txHash) return '#'
  return `https://testnet.snowtrace.io/tx/${txHash}`
}

/**
 * Calculate session cost
 */
export function calculateCost(kwh: number | undefined, rateAvaxPerKwh: number | undefined): number {
  if (!kwh || !rateAvaxPerKwh) return 0
  return Number((kwh * rateAvaxPerKwh).toFixed(6))
}

/**
 * Generate CSV content from session history
 */
export function generateSessionCSV(history: Array<{
  id: string
  startAt: number
  stopAt: number
  kwh: number
  cost: number
  txHash?: string
}>): string {
  const headers = ['Session ID', 'Start Time', 'Stop Time', 'Duration (min)', 'Energy (kWh)', 'Cost (AVAX)', 'Transaction Hash']
  
  const rows = history.map(session => [
    session.id,
    new Date(session.startAt).toISOString(),
    new Date(session.stopAt).toISOString(),
    ((session.stopAt - session.startAt) / 60000).toFixed(1), // minutes
    formatKwh(session.kwh),
    formatAvax(session.cost),
    session.txHash || 'N/A'
  ])

  return [headers, ...rows].map(row => row.join(',')).join('\n')
}

/**
 * Download CSV file
 */
export function downloadCSV(content: string, filename: string = 'charging-sessions.csv'): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  
  if (link.download !== undefined) {
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', filename)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }
}
