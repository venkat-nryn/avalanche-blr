'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useChargingStore } from '@/store/chargingStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ChartPie } from '@/components/ChartPie'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Settings, Save, Eye, AlertTriangle } from 'lucide-react'
import Link from 'next/link'

export default function AdminPage() {
  const {
    rate,
    timeOfDayEnabled,
    dayRate,
    nightRate,
    splits,
    metadata,
    setRate,
    setTimeOfDay,
    setSplits,
    setMetadata
  } = useChargingStore()

  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [passcode, setPasscode] = useState('')
  const [tempRate, setTempRate] = useState(rate)
  const [tempTimeOfDay, setTempTimeOfDay] = useState(timeOfDayEnabled)
  const [tempDayRate, setTempDayRate] = useState(dayRate)
  const [tempNightRate, setTempNightRate] = useState(nightRate)
  const [tempSplits, setTempSplits] = useState(splits)
  const [tempMetadata, setTempMetadata] = useState(metadata)
  const [showToast, setShowToast] = useState(false)

  useEffect(() => {
    // Check if already authenticated this session
    const sessionAuth = sessionStorage.getItem('adminAuth')
    if (sessionAuth === 'true') {
      setIsAuthenticated(true)
    }
  }, [])

  const handleAuth = () => {
    // Simple passcode check (in real app, use proper authentication)
    if (passcode === 'admin123') {
      setIsAuthenticated(true)
      sessionStorage.setItem('adminAuth', 'true')
    } else {
      alert('Invalid passcode')
    }
  }

  const handleSaveSplits = () => {
    const totalPercent = tempSplits.reduce((sum, split) => sum + split.percent, 0)
    if (totalPercent !== 100) {
      alert('Split percentages must total 100%')
      return
    }
    setSplits(tempSplits)
    showSuccessToast()
  }

  const handleSaveTariff = () => {
    setRate(tempRate)
    setTimeOfDay(tempTimeOfDay, tempDayRate, tempNightRate)
    showSuccessToast()
  }

  const handleSaveMetadata = () => {
    setMetadata(tempMetadata)
    showSuccessToast()
  }

  const showSuccessToast = () => {
    setShowToast(true)
    setTimeout(() => setShowToast(false), 3000)
  }

  const updateSplit = (index: number, field: string, value: any) => {
    const newSplits = [...tempSplits]
    newSplits[index] = { ...newSplits[index], [field]: value }
    setTempSplits(newSplits)
  }

  const addSplit = () => {
    if (tempSplits.length < 3) {
      setTempSplits([...tempSplits, { name: 'Utility', address: '0x...', percent: 0 }])
    }
  }

  const removeSplit = (index: number) => {
    if (tempSplits.length > 2) {
      setTempSplits(tempSplits.filter((_, i) => i !== index))
    }
  }

  const totalPercent = tempSplits.reduce((sum, split) => sum + split.percent, 0)

  // Preview data for pie chart
  const previewData = tempSplits.map((split, index) => ({
    name: split.name,
    value: (3.2 * tempRate * split.percent) / 100, // Sample 3.2 kWh
    color: index === 0 ? '#3b82f6' : index === 1 ? '#eab308' : '#22c55e'
  }))

  if (!isAuthenticated) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-center">Admin Access</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Input
                type="password"
                placeholder="Enter admin passcode"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAuth()}
              />
              <Button onClick={handleAuth} className="w-full">
                Access Admin Panel
              </Button>
              <p className="text-xs text-muted-foreground text-center">
                Demo passcode: admin123
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Success Toast */}
      {showToast && (
        <motion.div
          initial={{ opacity: 0, y: -50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -50 }}
          className="fixed top-4 right-4 bg-green-500 text-white px-4 py-2 rounded-lg shadow-lg z-50"
        >
          ✅ Settings saved successfully!
        </motion.div>
      )}

      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Admin Dashboard</h1>
        <Link href="/">
          <Button variant="outline">
            <Eye className="h-4 w-4 mr-2" />
            Open Dashboard to Test
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Splits Configuration */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Revenue Splits Configuration
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {tempSplits.map((split, index) => (
                  <div key={index} className="space-y-2 p-3 border rounded-lg">
                    <div className="flex justify-between items-center">
                      <Input
                        placeholder="Name"
                        value={split.name}
                        onChange={(e) => updateSplit(index, 'name', e.target.value)}
                        className="flex-1 mr-2"
                      />
                      {tempSplits.length > 2 && (
                        <Button 
                          variant="destructive" 
                          size="sm"
                          onClick={() => removeSplit(index)}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                    <Input
                      placeholder="Address"
                      value={split.address}
                      onChange={(e) => updateSplit(index, 'address', e.target.value)}
                    />
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        placeholder="Percent"
                        value={split.percent}
                        onChange={(e) => updateSplit(index, 'percent', Number(e.target.value))}
                        className="flex-1"
                      />
                      <span className="text-sm text-muted-foreground">%</span>
                    </div>
                  </div>
                ))}
                
                <div className="flex justify-between items-center">
                  {tempSplits.length < 3 && (
                    <Button variant="outline" onClick={addSplit}>
                      Add Utility Split
                    </Button>
                  )}
                  <div className="flex items-center gap-2">
                    <span className="text-sm">Total:</span>
                    <Badge variant={totalPercent === 100 ? 'success' : 'destructive'}>
                      {totalPercent}%
                    </Badge>
                  </div>
                </div>
                
                {totalPercent !== 100 && (
                  <div className="flex items-center gap-2 text-yellow-600">
                    <AlertTriangle className="h-4 w-4" />
                    <span className="text-sm">Must total 100% to enable stopping sessions</span>
                  </div>
                )}
                
                <Button onClick={handleSaveSplits} className="w-full">
                  <Save className="h-4 w-4 mr-2" />
                  Save Splits Config
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Tariff Configuration */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Tariff Configuration</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Flat Rate</label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      step="0.001"
                      value={tempRate}
                      onChange={(e) => setTempRate(Number(e.target.value))}
                      className="flex-1"
                    />
                    <span className="text-sm text-muted-foreground">Credits/kWh</span>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={tempTimeOfDay}
                    onChange={(e) => setTempTimeOfDay(e.target.checked)}
                    className="rounded"
                  />
                  <label className="text-sm font-medium">Enable Time of Day Pricing</label>
                </div>
                
                {tempTimeOfDay && (
                  <div className="space-y-3 pl-6">
                    <div>
                      <label className="text-sm">Day Rate (6 AM - 10 PM)</label>
                      <Input
                        type="number"
                        step="0.001"
                        value={tempDayRate}
                        onChange={(e) => setTempDayRate(Number(e.target.value))}
                      />
                    </div>
                    <div>
                      <label className="text-sm">Night Rate (10 PM - 6 AM)</label>
                      <Input
                        type="number"
                        step="0.001"
                        value={tempNightRate}
                        onChange={(e) => setTempNightRate(Number(e.target.value))}
                      />
                    </div>
                  </div>
                )}
                
                <Button onClick={handleSaveTariff} className="w-full">
                  <Save className="h-4 w-4 mr-2" />
                  Save Tariff Config
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Site Metadata */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Site Metadata</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Site Name</label>
                  <Input
                    value={tempMetadata.siteName}
                    onChange={(e) => setTempMetadata({...tempMetadata, siteName: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Charger ID</label>
                  <Input
                    value={tempMetadata.chargerId}
                    onChange={(e) => setTempMetadata({...tempMetadata, chargerId: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Location</label>
                  <Input
                    value={tempMetadata.location}
                    onChange={(e) => setTempMetadata({...tempMetadata, location: e.target.value})}
                  />
                </div>
                <Button onClick={handleSaveMetadata} className="w-full">
                  <Save className="h-4 w-4 mr-2" />
                  Save Metadata
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Preview */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Preview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="text-center">
                  <div className="text-lg font-semibold">Sample Cost for 3.2 kWh</div>
                  <div className="text-2xl font-bold text-blue-600">
                    {(3.2 * tempRate).toFixed(3)} Credits
                  </div>
                </div>
                
                {previewData.length > 0 && totalPercent === 100 && (
                  <div>
                    <div className="text-sm font-medium mb-2">Revenue Split Preview</div>
                    <ChartPie data={previewData} />
                  </div>
                )}
                
                <div className="text-xs text-muted-foreground space-y-1">
                  <div>Site: {tempMetadata.siteName}</div>
                  <div>Charger: {tempMetadata.chargerId}</div>
                  <div>Location: {tempMetadata.location}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Future Integration Notice */}
      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="pt-6">
          <div className="text-sm text-blue-800">
            <strong>Future Integration:</strong> Add "Push to Chain" buttons here to call updateSplitConfig() and updateTariff() smart contract functions when Fuji integration is complete.
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
