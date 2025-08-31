#!/bin/bash

# Start the EV ChargePay Dashboard v2
echo "🚀 Starting EV ChargePay Dashboard v2..."
echo "📍 Running on: http://localhost:3002"
echo "⚙️  Admin panel: http://localhost:3002/admin"
echo ""

cd /home/venkat/avalanche-blr/dashboard-v2

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Start the development server
echo "🔧 Starting Next.js development server..."
./node_modules/.bin/next dev -p 3002
