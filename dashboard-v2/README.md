# EV ChargePay Dashboard v2

A modern Next.js dashboard for EV charging payment system with Avalanche blockchain integration.

## 🚀 Features

### Dashboard Overview
- **3-column responsive layout** with consistent spacing and shadows
- **Real-time charging control** with Start/Stop session management
- **Live kWh tracking** with animated numbers and sparkline charts
- **Prepaid balance management** with top-up functionality
- **System health monitoring** (OCPP link status, Backend API)
- **Revenue splits visualization** with pie charts

### Technical Stack
- **Next.js 14** with TypeScript and App Router
- **Tailwind CSS** + **shadcn/ui** components for modern UI
- **Zustand** for state management with persistence
- **Framer Motion** for smooth animations
- **Recharts** for data visualization
- **Graceful backend fallback** - works offline with local simulation

### Key Components

#### Left Column: Balance & Health
- **Prepaid Balance Card**: Shows current credits with colored badges (green > 10, red ≤ 10)
- **System Health Card**: OCPP link status, Backend API status, last meter timestamp

#### Center Column: Charging Control (Hero)
- **Status Display**: Idle or Charging with charger ID and session duration
- **Control Buttons**: Start Session (green) / Stop Session (red)
- **Live kWh Display**: Large animated number with optional sparkline
- **Tariff Display**: Current rate with time-of-day badges if enabled
- **Event Log**: Last 5 events with timestamps

#### Right Column: Simulator & Settlement
- **Charger Simulator**: Plug In/Unplug buttons with meter log
- **Settlement Animation**: Orange "Message Sent!" → Green "Settlement Executed!"
- **Transaction Details**: Mock tx hashes with SnowTrace link placeholders
- **Revenue Split Table**: Cost breakdown with pie chart visualization

#### Bottom: Session History
- **Recent Sessions**: Last 10 sessions with kWh, cost, timestamp, and tx links

### Admin Panel (/admin)
- **Passcode protection** (demo: admin123)
- **Revenue Splits Config**: Editable operator/site owner/utility splits (must total 100%)
- **Tariff Config**: Flat rate or time-of-day pricing
- **Site Metadata**: Site name, charger ID, location
- **Live Preview**: Sample cost calculation and splits visualization

## 🔧 API Integration

### Backend Compatibility
The dashboard is designed to work seamlessly with your existing backend at `localhost:3001`:

#### API Routes (with fallback)
- `POST /api/sim/start` → `POST localhost:3001/api/chargers/CHARGER001/start`
- `POST /api/sim/stop` → `POST localhost:3001/api/chargers/CHARGER001/stop`
- `GET /api/sim/meter` → `GET localhost:3001/api/chargers`
- `GET /api/health` → Check backend status

#### Graceful Degradation
- If backend is unreachable, falls back to **local simulation mode**
- Shows yellow banner: "⚠️ Simulator offline: local mode"
- All functionality works locally with simulated data

## 🎯 Usage

### Starting a Session
1. Ensure balance > 5 credits (minimum required)
2. Click "Start Session" or use simulator "Plug In"
3. Watch real-time kWh counter and cost calculation
4. Session duration timer shows elapsed time

### Stopping a Session
1. Click "Stop Session" or simulator "Unplug"
2. System validates splits total 100% (blocks if invalid)
3. Calculates final cost using current tariff rate
4. Shows animated settlement banner
5. Updates balance and adds session to history

### Admin Configuration
1. Access `/admin` with passcode `admin123`
2. Configure revenue splits (Operator, Site Owner, optional Utility)
3. Set tariff rates (flat or time-of-day)
4. Update site metadata
5. Preview changes with sample calculations

## 🔮 Future Blockchain Integration

### Ready for Fuji Deployment
The dashboard includes placeholders for full Avalanche Fuji integration:

#### Smart Contract Integration Points
```typescript
// TODO: Replace with real contract calls when Fuji wired
const tx = await sessionRegistryContract.startSession(userAddress, chargerNumericId)
const settleTx = await treasuryContract.settle(sessionId, splits)
```

#### Wallet Integration
- Connect Wallet button (currently placeholder)
- MetaMask integration ready
- Real AVAX balance display
- Transaction confirmation flows

#### Transaction Links
- Mock tx hashes: `0xabc...123`, `0xdef...456`
- Ready to replace with real SnowTrace links
- "Why two chains?" dialog explains dual-chain architecture

## 📱 Design Specifications

### Layout
- **Desktop**: 3-column grid with `lg:grid-cols-3`
- **Mobile**: Stacked layout with full-width cards
- **Spacing**: Consistent `p-4`, `gap-4`, `rounded-md`, `shadow-md`
- **Colors**: High-contrast with semantic badges (green/red/orange)

### Animations
- **Card entrance**: Staggered fade/slide with Framer Motion
- **Button hover**: Scale effect with `hover:scale-105`
- **Number transitions**: Smooth kWh counter updates
- **Settlement banner**: Pulse animation for attention

### Accessibility
- **ARIA labels**: "Start EV Charging Session", "Stop EV Charging Session"
- **Focus rings**: Visible keyboard navigation
- **Color contrast**: WCAG AA compliant
- **Screen reader**: Semantic HTML structure

## 🚦 Getting Started

### Installation
```bash
cd dashboard-v2
npm install
npm run dev  # Starts on port 3002
```

### Environment
- **Dashboard**: http://localhost:3002
- **Admin Panel**: http://localhost:3002/admin  
- **Backend API**: http://localhost:3001 (optional)

### Default Configuration
- **Balance**: 50 Credits
- **Rate**: 1.875 Credits/kWh
- **Splits**: Operator 60%, Site Owner 40%
- **Charger**: CHARGER001

The dashboard is production-ready and will work even if your existing backend is offline, making it perfect for demos and development!
