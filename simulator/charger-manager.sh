#!/bin/bash
# Reliable Charger Simulator Startup Script

SCRIPT_DIR="/home/venkat/avalanche-blr/simulator"
LOG_FILE="$SCRIPT_DIR/charger.log"
PID_FILE="$SCRIPT_DIR/charger.pid"

cd "$SCRIPT_DIR"

# Function to start charger
start_charger() {
    echo "🚀 Starting charger simulator..."
    nohup node simple_charger.js > "$LOG_FILE" 2>&1 &
    echo $! > "$PID_FILE"
    echo "✅ Charger simulator started with PID: $(cat $PID_FILE)"
    echo "📄 Logs: tail -f $LOG_FILE"
}

# Function to stop charger
stop_charger() {
    if [ -f "$PID_FILE" ]; then
        PID=$(cat "$PID_FILE")
        echo "🛑 Stopping charger simulator (PID: $PID)..."
        kill "$PID" 2>/dev/null
        rm -f "$PID_FILE"
        echo "✅ Charger simulator stopped"
    else
        echo "⚠️  No PID file found"
    fi
}

# Function to check status
check_status() {
    if [ -f "$PID_FILE" ]; then
        PID=$(cat "$PID_FILE")
        if ps -p "$PID" > /dev/null 2>&1; then
            echo "✅ Charger simulator is running (PID: $PID)"
            return 0
        else
            echo "❌ Charger simulator is not running (stale PID file)"
            rm -f "$PID_FILE"
            return 1
        fi
    else
        echo "❌ Charger simulator is not running"
        return 1
    fi
}

# Main script logic
case "$1" in
    start)
        if check_status > /dev/null 2>&1; then
            echo "⚠️  Charger simulator is already running"
        else
            start_charger
        fi
        ;;
    stop)
        stop_charger
        ;;
    restart)
        stop_charger
        sleep 2
        start_charger
        ;;
    status)
        check_status
        ;;
    logs)
        tail -f "$LOG_FILE"
        ;;
    *)
        echo "Usage: $0 {start|stop|restart|status|logs}"
        echo ""
        echo "Commands:"
        echo "  start   - Start the charger simulator"
        echo "  stop    - Stop the charger simulator" 
        echo "  restart - Restart the charger simulator"
        echo "  status  - Check if charger simulator is running"
        echo "  logs    - View live logs"
        exit 1
        ;;
esac
