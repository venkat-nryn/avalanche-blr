// avalanche-blr/simulator/start_charger.js
const WebSocket = require('ws');
const crypto = require('crypto');

class VirtualChargePoint {
  constructor(chargerId, centralSystemUrl) {
    this.chargerId = chargerId;
    this.centralSystemUrl = centralSystemUrl;
    this.ws = null;
    this.messageId = 1;
    this.isCharging = false;
    this.currentSession = null;
    this.currentKWh = 0;
  }

  generateMessageId() {
    return (this.messageId++).toString();
  }

  sendMessage(messageType, payload) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.log('❌ Cannot send message - WebSocket not connected');
      return;
    }

    const messageId = this.generateMessageId();
    const message = [2, messageId, messageType, payload];
    
    console.log(`📤 Sending ${messageType}:`, payload);
    this.ws.send(JSON.stringify(message));
    return messageId;
  }

  sendBootNotification() {
    return this.sendMessage('BootNotification', {
      chargePointVendor: 'AvalancheEV',
      chargePointModel: 'ChargePay-Pro',
      chargePointSerialNumber: this.chargerId,
      firmwareVersion: '1.0.0'
    });
  }

  sendHeartbeat() {
    return this.sendMessage('Heartbeat', {});
  }

  sendStatusNotification(status = 'Available') {
    return this.sendMessage('StatusNotification', {
      connectorId: 1,
      errorCode: 'NoError',
      status: status,
      timestamp: new Date().toISOString()
    });
  }

  sendStartTransaction(idTag) {
    this.currentSession = {
      transactionId: Math.floor(Math.random() * 100000),
      startTime: new Date(),
      startKWh: 0
    };
    
    return this.sendMessage('StartTransaction', {
      connectorId: 1,
      idTag: idTag,
      meterStart: 0,
      timestamp: new Date().toISOString()
    });
  }

  sendMeterValues() {
    if (!this.isCharging) return;
    
    this.currentKWh += 0.1; // Simulate 0.1 kWh consumption every update
    
    return this.sendMessage('MeterValues', {
      connectorId: 1,
      transactionId: this.currentSession?.transactionId,
      meterValue: [{
        timestamp: new Date().toISOString(),
        sampledValue: [{
          value: (this.currentKWh * 1000).toString(), // Convert to Wh
          context: 'Sample.Periodic',
          measurand: 'Energy.Active.Import.Register',
          unit: 'Wh'
        }]
      }]
    });
  }

  sendStopTransaction() {
    if (!this.currentSession) return;
    
    const stopMessage = this.sendMessage('StopTransaction', {
      transactionId: this.currentSession.transactionId,
      meterStop: Math.floor(this.currentKWh * 1000), // Convert to Wh
      timestamp: new Date().toISOString()
    });
    
    this.isCharging = false;
    this.currentSession = null;
    this.currentKWh = 0;
    
    return stopMessage;
  }

  connect() {
    return new Promise((resolve, reject) => {
      try {
        const wsUrl = `${this.centralSystemUrl}/${this.chargerId}`;
        console.log(`🔌 Connecting virtual charger '${this.chargerId}' to ${wsUrl}`);
        
        this.ws = new WebSocket(wsUrl, 'ocpp1.6');
        
        this.ws.on('open', () => {
          console.log(`✅ Virtual charger '${this.chargerId}' connected!`);
          
          // Send boot notification
          this.sendBootNotification();
          
          // Send initial status
          setTimeout(() => this.sendStatusNotification('Available'), 1000);
          
          // Start heartbeat
          setInterval(() => this.sendHeartbeat(), 30000);
          
          resolve();
        });

        this.ws.on('message', (data) => {
          try {
            const message = JSON.parse(data);
            this.handleMessage(message);
          } catch (error) {
            console.error('❌ Error parsing message:', error.message);
          }
        });

        this.ws.on('error', (error) => {
          console.error(`❌ WebSocket error: ${error.message}`);
          reject(error);
        });

        this.ws.on('close', (code, reason) => {
          console.log(`❌ Connection closed. Code: ${code}, Reason: ${reason}`);
        });

      } catch (error) {
        reject(error);
      }
    });
  }

  handleMessage(message) {
    const [messageType, messageId, action, payload] = message;
    
    console.log(`📥 Received ${action}:`, payload);
    
    switch (action) {
      case 'RemoteStartTransaction':
        this.handleRemoteStart(messageId, payload);
        break;
      case 'RemoteStopTransaction':
        this.handleRemoteStop(messageId, payload);
        break;
      case 'Reset':
        this.handleReset(messageId, payload);
        break;
      default:
        // Send generic acceptance
        this.sendResponse(messageId, { status: 'Accepted' });
    }
  }

  sendResponse(messageId, payload) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    
    const response = [3, messageId, payload];
    this.ws.send(JSON.stringify(response));
  }

  handleRemoteStart(messageId, payload) {
    console.log(`🚗 Remote start transaction requested for ID: ${payload.idTag}`);
    
    if (this.isCharging) {
      this.sendResponse(messageId, { status: 'Rejected' });
      return;
    }
    
    this.isCharging = true;
    this.sendResponse(messageId, { status: 'Accepted' });
    
    // Update status and start transaction
    setTimeout(() => {
      this.sendStatusNotification('Charging');
      this.sendStartTransaction(payload.idTag);
      
      // Start sending meter values every 10 seconds
      this.meterInterval = setInterval(() => {
        this.sendMeterValues();
      }, 10000);
    }, 2000);
  }

  handleRemoteStop(messageId, payload) {
    console.log(`🛑 Remote stop transaction requested for transaction: ${payload.transactionId}`);
    
    if (!this.isCharging) {
      this.sendResponse(messageId, { status: 'Rejected' });
      return;
    }
    
    this.sendResponse(messageId, { status: 'Accepted' });
    
    // Stop meter values and end transaction
    clearInterval(this.meterInterval);
    
    setTimeout(() => {
      this.sendStopTransaction();
      this.sendStatusNotification('Available');
    }, 2000);
  }

  handleReset(messageId, payload) {
    console.log(`🔄 Reset requested: ${payload.type}`);
    this.sendResponse(messageId, { status: 'Accepted' });
    
    if (this.isCharging) {
      this.sendStopTransaction();
    }
    
    setTimeout(() => {
      console.log('🔄 Resetting charger...');
      process.exit(0);
    }, 3000);
  }
}

// Configuration
const CHARGER_ID = 'Charger-001';
const CENTRAL_SYSTEM_URL = 'ws://localhost:8887';

async function main() {
  const chargePoint = new VirtualChargePoint(CHARGER_ID, CENTRAL_SYSTEM_URL);
  
  try {
    await chargePoint.connect();
    console.log(`🎯 Virtual charger '${CHARGER_ID}' is ready and connected!`);
    console.log('💡 The charger is now waiting for remote start/stop commands from the backend.');
  } catch (error) {
    console.error(`❌ Error connecting charger: ${error.message}`);
    console.log('💡 Make sure the backend server is running on port 8887');
    console.log('💡 Start it with: cd ../backend && node server.js');
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down virtual charger...');
  process.exit(0);
});

main();
