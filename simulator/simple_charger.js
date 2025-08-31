// Simple OCPP 1.6 Charger Simulator
const WebSocket = require('ws');

class SimpleCharger {
  constructor(chargerId = 'CHARGER001') {
    this.chargerId = chargerId;
    this.messageId = 1;
    this.isCharging = false;
    this.transactionId = null;
    this.ws = null;
  }

  generateMessageId() {
    return (this.messageId++).toString();
  }

  sendMessage(action, payload) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.log('❌ WebSocket not connected');
      return;
    }

    const messageId = this.generateMessageId();
    const message = [2, messageId, action, payload]; // CALL message
    
    console.log(`📤 Sending ${action}:`, JSON.stringify(payload, null, 2));
    this.ws.send(JSON.stringify(message));
    return messageId;
  }

  sendResponse(messageId, payload) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    
    const response = [3, messageId, payload]; // CALLRESULT
    this.ws.send(JSON.stringify(response));
    console.log(`📤 Response sent for message ${messageId}:`, payload);
  }

  connect() {
    const url = `ws://localhost:8887/${this.chargerId}`;
    console.log(`🔌 Connecting to ${url}`);
    
    this.ws = new WebSocket(url, 'ocpp1.6');

    this.ws.on('open', () => {
      console.log(`✅ ${this.chargerId} connected!`);
      
      // Send BootNotification
      this.sendMessage('BootNotification', {
        chargePointVendor: 'AvalancheEV',
        chargePointModel: 'Demo-Charger',
        chargePointSerialNumber: this.chargerId,
        firmwareVersion: '1.0.0'
      });

      // Send status notification
      setTimeout(() => {
        this.sendMessage('StatusNotification', {
          connectorId: 1,
          errorCode: 'NoError',
          status: 'Available'
        });
      }, 1000);

      // Start heartbeat every 30 seconds and store interval
      this.heartbeatInterval = setInterval(() => {
        this.sendMessage('Heartbeat', {});
      }, 30000);
    });

    this.ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        console.log('📥 Received:', JSON.stringify(message, null, 2));
        
        const [messageType, messageId, actionOrPayload, payload] = message;
        
        if (messageType === 3) { // CALLRESULT
          console.log(`✅ Response received for message ${messageId}`);
        } else if (messageType === 2) { // CALL (remote command)
          const action = actionOrPayload;
          console.log(`📋 Remote command: ${action}`);
          this.handleRemoteCommand(action, payload, messageId);
        }
      } catch (error) {
        console.error('❌ Parse error:', error.message);
        console.log('Raw data:', data.toString());
      }
    });

    this.ws.on('close', (code, reason) => {
      console.log(`❌ Connection closed (${code}): ${reason}`);
      console.log('🔄 Attempting to reconnect in 5 seconds...');
      
      // Clear intervals to prevent memory leaks
      if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
      if (this.meterInterval) clearInterval(this.meterInterval);
      
      // Auto-reconnect after 5 seconds
      setTimeout(() => {
        console.log('🔄 Reconnecting...');
        this.connect();
      }, 5000);
    });

    this.ws.on('error', (error) => {
      console.error('❌ WebSocket error:', error.message);
    });
  }

  handleRemoteCommand(action, payload, messageId) {
    console.log(`📋 Handling remote command: ${action}`, payload);
    
    switch (action) {
      case 'RemoteStartTransaction':
        if (!this.isCharging) {
          this.isCharging = true;
          this.transactionId = Math.floor(Math.random() * 10000);
          
          // Send acceptance
          this.sendResponse(messageId, { status: 'Accepted' });
          
          // Start transaction
          setTimeout(() => {
            this.sendMessage('StartTransaction', {
              connectorId: 1,
              idTag: payload.idTag || 'DEMO_TAG',
              meterStart: 0,
              timestamp: new Date().toISOString()
            });
            
            // Update status
            this.sendMessage('StatusNotification', {
              connectorId: 1,
              errorCode: 'NoError',
              status: 'Charging'
            });
            
            // Start sending meter values
            this.startMeterValues();
          }, 1000);
        } else {
          this.sendResponse(messageId, { status: 'Rejected' });
        }
        break;
        
      case 'RemoteStopTransaction':
        if (this.isCharging && this.transactionId) {
          this.sendResponse(messageId, { status: 'Accepted' });
          this.stopCharging();
        } else {
          this.sendResponse(messageId, { status: 'Rejected' });
        }
        break;
        
      default:
        this.sendResponse(messageId, { status: 'Accepted' });
    }
  }

  startMeterValues() {
    if (!this.isCharging) return;
    
    let meterValue = 0;
    this.meterInterval = setInterval(() => {
      if (!this.isCharging) {
        clearInterval(this.meterInterval);
        return;
      }
      
      meterValue += Math.random() * 5000; // Random energy increment
      
      this.sendMessage('MeterValues', {
        connectorId: 1,
        meterValue: [{
          timestamp: new Date().toISOString(),
          sampledValue: [{
            value: Math.floor(meterValue).toString(),
            measurand: 'Energy.Active.Import.Register',
            unit: 'Wh'
          }]
        }]
      });
    }, 10000); // Every 10 seconds
  }

  stopCharging() {
    if (!this.isCharging) return;
    
    this.isCharging = false;
    
    if (this.meterInterval) {
      clearInterval(this.meterInterval);
    }
    
    // Send stop transaction
    this.sendMessage('StopTransaction', {
      transactionId: this.transactionId,
      meterStop: Math.floor(Math.random() * 50000),
      timestamp: new Date().toISOString()
    });
    
    // Update status to available
    setTimeout(() => {
      this.sendMessage('StatusNotification', {
        connectorId: 1,
        errorCode: 'NoError',
        status: 'Available'
      });
    }, 1000);
    
    this.transactionId = null;
  }
  
  // Cleanup method to clear all intervals
  cleanup() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    if (this.meterInterval) {
      clearInterval(this.meterInterval);
      this.meterInterval = null;
    }
  }

  // Manual controls for testing
  startCharging() {
    console.log('🚗 Manually starting charging session...');
    this.handleRemoteCommand('RemoteStartTransaction', { idTag: 'MANUAL_START' }, 'manual');
  }

  stopChargingManual() {
    console.log('⏹️ Manually stopping charging session...');
    this.stopCharging();
  }
}

// Create and connect charger
const charger = new SimpleCharger('CHARGER001');
charger.connect();

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down charger...');
  charger.cleanup();
  if (charger.ws) {
    charger.ws.close();
  }
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Received SIGTERM, shutting down charger...');
  charger.cleanup();
  if (charger.ws) {
    charger.ws.close();
  }
  process.exit(0);
});

// Demo: Auto-start charging after 10 seconds, keep running indefinitely
setTimeout(() => {
  console.log('\n🔄 Demo: Starting charging session in 10 seconds...');
  setTimeout(() => {
    charger.startCharging();
    
    // Auto-stop after 3 minutes, then restart after 1 minute (continuous demo)
    setTimeout(() => {
      console.log('\n⏹️ Demo: Auto-stopping session (charger stays connected)...');
      charger.stopCharging();
      
      // Restart charging after 1 minute for continuous demo
      setTimeout(() => {
        console.log('\n🔄 Demo: Restarting charging session...');
        charger.startCharging();
      }, 60000); // 1 minute break
    }, 180000); // 3 minutes charging
  }, 10000);
}, 2000);

// Keep charger running indefinitely - never disconnect
console.log('📟 Charger simulator started. Will run continuously with auto-reconnect.');
