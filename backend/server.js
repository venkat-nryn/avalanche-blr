// avalanche-blr/backend/server.js
const WebSocket = require('ws');
const express = require('express');
const cors = require('cors');
const path = require('path');
const { ethers } = require('ethers');
require('dotenv').config({ path: '../.env' });

// --- Blockchain Configuration ---
const RPC_URL = process.env.AVALANCHE_FUJI_RPC_URL;
const PRIVATE_KEY = process.env.PRIVATE_KEY;
const TREASURY_ADDRESS = process.env.TREASURY_CONTRACT_ADDRESS;
const SESSION_REGISTRY_ADDRESS = process.env.SESSION_REGISTRY_CONTRACT_ADDRESS;

// Initialize blockchain connection
let provider, wallet, treasuryContract, sessionRegistryContract;

if (RPC_URL && PRIVATE_KEY && PRIVATE_KEY !== 'your_private_key_here') {
  try {
    provider = new ethers.JsonRpcProvider(RPC_URL);
    wallet = new ethers.Wallet(PRIVATE_KEY, provider);
    
    // Contract ABIs (matching deployed contracts)
    const TREASURY_ABI = [
      "function lockForSession(uint256 sessionId, address user, uint256 amount) external",
      "function settle(uint256 sessionId, address chargePointOwner, address platform, uint256 chargePointAmount, uint256 platformAmount) external",
      "function userBalances(address) external view returns (uint256)",
      "function topUp() external payable",
      "function setSessionRegistryAddress(address _registryAddress) external"
    ];
    
    const SESSION_REGISTRY_ABI = [
      "function startSession(address user, uint256 chargerId) external",
      "function stopSession(uint256 sessionId, uint256 kWh, uint256 pricePerKWh, address chargePointOwner, uint8 platformFeePercent) external",
      "function nextSessionId() external view returns (uint256)",
      "function sessions(uint256) external view returns (address user, uint256 chargerId, uint256 startTime, uint256 stopTime, uint256 kWh, uint256 payableAmount, uint8 status)"
    ];
    
    if (TREASURY_ADDRESS && TREASURY_ADDRESS !== "0x...") {
      treasuryContract = new ethers.Contract(TREASURY_ADDRESS, TREASURY_ABI, wallet);
      sessionRegistryContract = new ethers.Contract(SESSION_REGISTRY_ADDRESS, SESSION_REGISTRY_ABI, wallet);
      console.log('🔗 Blockchain contracts initialized');
    } else {
      console.log('⚠️  Contract addresses not set, running in simulation mode');
    }
  } catch (error) {
    console.log('⚠️  Blockchain initialization failed:', error.message);
    console.log('🎭 Running in simulation mode');
  }
} else {
  console.log('⚠️  Blockchain credentials not configured, running in simulation mode');
}

// --- OCPP WebSocket Server Setup ---
console.log('🚀 Starting EV Charging Backend Server...');

const wss = new WebSocket.Server({
  port: 8887,
  handleProtocols: (protocols, request) => {
    console.log('📡 Client requested protocols:', protocols);
    return 'ocpp1.6';
  }
});

// Store connected chargers
const connectedChargers = new Map();
let messageId = 1;

// OCPP Message Types
const OCPP_MESSAGES = {
  CALL: 2,
  CALLRESULT: 3,
  CALLERROR: 4
};

function generateMessageId() {
  return (messageId++).toString();
}

function sendOCPPMessage(ws, action, payload) {
  const msgId = generateMessageId();
  const message = [OCPP_MESSAGES.CALL, msgId, action, payload];
  
  console.log(`📤 Sending ${action} to charger:`, payload);
  ws.send(JSON.stringify(message));
  return msgId;
}

function sendOCPPResponse(ws, messageId, payload) {
  const response = [OCPP_MESSAGES.CALLRESULT, messageId, payload];
  ws.send(JSON.stringify(response));
}

wss.on('connection', (ws, request) => {
  const url = request.url;
  const chargerId = url.substring(1); // Remove leading '/'
  
  console.log(`✅ Charger ${chargerId} connected from ${request.socket.remoteAddress}`);
  
  // Store the charger connection
  connectedChargers.set(chargerId, {
    ws: ws,
    id: chargerId,
    status: 'Available',
    isCharging: false,
    currentTransaction: null,
    connectedAt: new Date()
  });

  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data);
      await handleOCPPMessage(ws, chargerId, message);
    } catch (error) {
      console.error(`❌ Error handling message from ${chargerId}:`, error.message);
    }
  });

  ws.on('close', (code, reason) => {
    console.log(`❌ Charger ${chargerId} disconnected. Code: ${code}, Reason: ${reason}`);
    connectedChargers.delete(chargerId);
  });

  ws.on('error', (error) => {
    console.error(`❌ WebSocket error for ${chargerId}:`, error.message);
  });
});

async function handleOCPPMessage(ws, chargerId, message) {
  const [messageType, messageId, action, payload] = message;
  
  console.log(`📥 Received ${action} from ${chargerId}:`, payload);
  
  const charger = connectedChargers.get(chargerId);
  if (!charger) return;

  switch (action) {
    case 'BootNotification':
      sendOCPPResponse(ws, messageId, {
        status: 'Accepted',
        currentTime: new Date().toISOString(),
        interval: 60
      });
      console.log(`🔋 Charger ${chargerId} booted successfully`);
      break;

    case 'Heartbeat':
      sendOCPPResponse(ws, messageId, {
        currentTime: new Date().toISOString()
      });
      break;

    case 'StatusNotification':
      charger.status = payload.status;
      sendOCPPResponse(ws, messageId, {});
      console.log(`📊 Charger ${chargerId} status: ${payload.status}`);
      
      // Broadcast status update to dashboard
      broadcastToClients({ 
        type: 'charger_status',
        chargerId,
        status: payload.status,
        timestamp: new Date().toISOString()
      });
      break;

    case 'StartTransaction':
      charger.isCharging = true;
      charger.currentTransaction = {
        transactionId: Math.floor(Math.random() * 100000),
        idTag: payload.idTag,
        startTime: new Date(),
        startMeter: payload.meterStart
      };
      
      sendOCPPResponse(ws, messageId, {
        transactionId: charger.currentTransaction.transactionId,
        idTagInfo: { status: 'Accepted' }
      });
      
      console.log(`🚗 Transaction started on ${chargerId}: ID ${charger.currentTransaction.transactionId}`);
      
      // Trigger blockchain transaction here
      await handleStartTransaction(chargerId, charger.currentTransaction);
      break;

    case 'MeterValues':
      if (payload.meterValue && payload.meterValue[0] && payload.meterValue[0].sampledValue) {
        const energyValue = payload.meterValue[0].sampledValue[0].value;
        console.log(`⚡ Meter reading from ${chargerId}: ${energyValue} Wh`);
        
        // Broadcast meter update to dashboard
        broadcastToClients({
          type: 'meter_update',
          chargerId,
          energyWh: parseInt(energyValue),
          timestamp: new Date().toISOString()
        });
      }
      sendOCPPResponse(ws, messageId, {});
      break;

    case 'StopTransaction':
      const transaction = charger.currentTransaction;
      charger.isCharging = false;
      charger.currentTransaction = null;
      
      sendOCPPResponse(ws, messageId, {
        idTagInfo: { status: 'Accepted' }
      });
      
      console.log(`🛑 Transaction stopped on ${chargerId}: ID ${payload.transactionId}`);
      
      // Trigger blockchain settlement here
      await handleStopTransaction(chargerId, transaction, payload);
      break;

    default:
      // Send generic acceptance for unknown messages
      sendOCPPResponse(ws, messageId, {});
  }
}

// --- Blockchain Integration Functions ---

// Helper function to convert charger ID string to number
function getChargerNumericId(chargerId) {
  // Simple mapping: CHARGER001 -> 1, CHARGER002 -> 2, etc.
  const match = chargerId.match(/CHARGER(\d+)/);
  return match ? parseInt(match[1]) : 1; // Default to 1 if no match
}

// Store for session tracking
let currentSessionId = null;

async function handleStartTransaction(chargerId, transaction) {
  try {
    console.log(`🔗 Starting blockchain transaction for ${chargerId}...`);
    
    if (sessionRegistryContract) {
      // Real blockchain integration
      const userAddress = "0x1ef3Bab8792Db3429A8609FC0da33f35F4D155E4"; // Use the actual wallet address from env
      const chargerNumericId = getChargerNumericId(chargerId);
      
      // Get the next session ID before starting
      const nextId = await sessionRegistryContract.nextSessionId();
      currentSessionId = nextId;
      
      const tx = await sessionRegistryContract.startSession(userAddress, chargerNumericId);
      console.log(`📝 Blockchain tx sent: ${tx.hash}`);
      await tx.wait();
      console.log(`✅ Blockchain session confirmed for ${chargerId} with session ID: ${currentSessionId}`);
      
      // Note: Fund locking would need to be implemented separately
      // The current SessionRegistry contract doesn't handle treasury interactions
      console.log(`� Session started, treasury interactions handled separately`);
      
    } else {
      // Simulation mode
      console.log(`🎭 Simulating blockchain transaction for ${chargerId}`);
      currentSessionId = Math.floor(Math.random() * 1000000); // Random session ID for simulation
    }
    
    broadcastToClients({
      type: 'blockchain_transaction',
      action: 'start_session',
      chargerId,
      transactionId: transaction.transactionId,
      sessionId: currentSessionId,
      timestamp: new Date().toISOString()
    });
    
    console.log(`✅ Blockchain session started for ${chargerId}`);
  } catch (error) {
    console.error(`❌ Blockchain start transaction failed:`, error.message);
    // Set simulation session ID if blockchain fails
    currentSessionId = Math.floor(Math.random() * 1000000);
  }
}

async function handleStopTransaction(chargerId, transaction, stopData) {
  try {
    console.log(`🔗 Stopping blockchain transaction for ${chargerId}...`);
    
    const energyConsumed = (stopData.meterStop - transaction.startMeter) / 1000; // Convert to kWh
    const energyConsumedScaled = Math.floor(energyConsumed * 1000); // Scale for contract
    
    if (sessionRegistryContract && currentSessionId !== null) {
      // Real blockchain settlement
      const pricePerKWh = ethers.parseEther("0.01"); // 0.01 AVAX per kWh
      const chargePointOwner = "0x9876543210987654321098765432109876543210"; // Charger owner address
      const platformFeePercent = 5; // 5% platform fee
      
      console.log(`📊 Settlement details: Session ${currentSessionId}, Energy: ${energyConsumedScaled} (scaled kWh), Price: ${ethers.formatEther(pricePerKWh)} AVAX/kWh`);
      
      try {
        const tx = await sessionRegistryContract.stopSession(
          currentSessionId,
          energyConsumedScaled,
          pricePerKWh,
          chargePointOwner,
          platformFeePercent
        );
        
        console.log(`📝 Settlement tx sent: ${tx.hash}`);
        await tx.wait();
        console.log(`💰 Session stopped on blockchain: ${energyConsumed} kWh = ${energyConsumed * 0.01} AVAX`);
        
        // Calculate settlement amounts for logging
        const totalCost = (BigInt(energyConsumedScaled) * pricePerKWh) / BigInt(1000);
        const platformAmount = (totalCost * BigInt(platformFeePercent)) / BigInt(100);
        const chargePointAmount = totalCost - platformAmount;
        
        console.log(`🛑 Settlement: total cost ${ethers.formatEther(totalCost)}, Operator ${ethers.formatEther(chargePointAmount)}, Site Owner ${ethers.formatEther(platformAmount)}`);
        
        // Note: Treasury settlement would need to be implemented separately
        // The current contracts are designed for simple session tracking
        console.log(`� Session completed, treasury settlement would be handled separately`);
        
      } catch (blockchainError) {
        console.error(`❌ Blockchain settlement failed: ${blockchainError.message}`);
        // Log the settlement details for simulation
        const totalCost = energyConsumed * 0.01;
        const platformAmount = totalCost * 0.05;
        const chargePointAmount = totalCost * 0.95;
        console.log(`🛑 Settlement: total cost ${totalCost.toFixed(3)}, Operator ${chargePointAmount.toFixed(3)}, Site Owner ${platformAmount.toFixed(3)}`);
      }
      
    } else {
      // Simulation mode
      console.log(`🎭 Simulating settlement for ${chargerId}: ${energyConsumed} kWh`);
      const totalCost = energyConsumed * 0.01;
      const platformAmount = totalCost * 0.05;
      const chargePointAmount = totalCost * 0.95;
      console.log(`🛑 Settlement: total cost ${totalCost.toFixed(3)}, Operator ${chargePointAmount.toFixed(3)}, Site Owner ${platformAmount.toFixed(3)}`);
    }
    
    broadcastToClients({
      type: 'blockchain_transaction',
      action: 'stop_session',
      chargerId,
      transactionId: transaction.transactionId,
      sessionId: currentSessionId,
      energyKWh: energyConsumed,
      cost: energyConsumed * 0.01,
      timestamp: new Date().toISOString()
    });
    
    console.log(`✅ Blockchain settlement completed for ${chargerId}: ${energyConsumed} kWh`);
    
    // Reset session ID
    currentSessionId = null;
    
  } catch (error) {
    console.error(`❌ Blockchain stop transaction failed:`, error.message);
    currentSessionId = null;
  }
}

// --- Express API for Dashboard ---
const app = express();
app.use(cors());
app.use(express.json());

// Serve static dashboard file
app.use(express.static('../'));

// Default route - redirect to new dashboard
app.get('/', (req, res) => {
  res.redirect('http://localhost:3002');
});

// Store WebSocket clients for dashboard updates
const dashboardClients = new Set();

// WebSocket server for dashboard real-time updates
const dashboardWss = new WebSocket.Server({ port: 8888 });

dashboardWss.on('connection', (ws) => {
  console.log('📱 Dashboard client connected');
  dashboardClients.add(ws);
  
  // Send current charger status
  const chargerStatuses = Array.from(connectedChargers.values()).map(charger => ({
    id: charger.id,
    status: charger.status,
    isCharging: charger.isCharging,
    connectedAt: charger.connectedAt
  }));
  
  ws.send(JSON.stringify({
    type: 'charger_list',
    chargers: chargerStatuses
  }));
  
  ws.on('close', () => {
    dashboardClients.delete(ws);
    console.log('📱 Dashboard client disconnected');
  });
});

function broadcastToClients(data) {
  dashboardClients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(data));
    }
  });
}

// API Routes
app.get('/api/chargers', (req, res) => {
  const chargers = Array.from(connectedChargers.values()).map(charger => ({
    id: charger.id,
    status: charger.status,
    isCharging: charger.isCharging,
    currentTransaction: charger.currentTransaction,
    connectedAt: charger.connectedAt
  }));
  
  res.json({ chargers });
});

app.post('/api/chargers/:chargerId/start', (req, res) => {
  const { chargerId } = req.params;
  const { idTag } = req.body;
  
  const charger = connectedChargers.get(chargerId);
  if (!charger) {
    return res.status(404).json({ error: 'Charger not found' });
  }
  
  if (charger.isCharging) {
    return res.status(400).json({ error: 'Charger is already in use' });
  }
  
  // Send remote start transaction
  const messageId = sendOCPPMessage(charger.ws, 'RemoteStartTransaction', {
    idTag: idTag || 'user123',
    connectorId: 1
  });
  
  res.json({ 
    success: true, 
    message: 'Remote start command sent',
    messageId 
  });
});

app.post('/api/chargers/:chargerId/stop', (req, res) => {
  const { chargerId } = req.params;
  
  const charger = connectedChargers.get(chargerId);
  if (!charger) {
    return res.status(404).json({ error: 'Charger not found' });
  }
  
  if (!charger.isCharging || !charger.currentTransaction) {
    return res.status(400).json({ error: 'No active transaction to stop' });
  }
  
  // Send remote stop transaction
  const messageId = sendOCPPMessage(charger.ws, 'RemoteStopTransaction', {
    transactionId: charger.currentTransaction.transactionId
  });
  
  res.json({ 
    success: true, 
    message: 'Remote stop command sent',
    messageId 
  });
});

app.get('/api/status', (req, res) => {
  res.json({
    server: 'running',
    ocppPort: 8887,
    apiPort: 3001,
    dashboardPort: 8888,
    connectedChargers: connectedChargers.size,
    uptime: process.uptime()
  });
});

// Start API server
app.listen(3001, () => {
  console.log('🌐 Dashboard API running on port 3001');
});

console.log('📡 OCPP Central System running on port 8887');
console.log('📱 Dashboard WebSocket running on port 8888');
console.log('🎯 Ready to accept charger connections!');
console.log('');
console.log('💡 To start the virtual charger:');
console.log('   cd ../simulator && node simple_charger.js');
console.log('');
console.log('💡 API endpoints:');
console.log('   GET  /api/chargers - List all chargers');
console.log('   POST /api/chargers/:id/start - Start charging');
console.log('   POST /api/chargers/:id/stop - Stop charging');
console.log('   GET  /api/status - Server status');
