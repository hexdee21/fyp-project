#!/bin/bash
# -----------------------------------------------
# 🚀 Start All Blockchain + Flask Nodes (WSL)
# Author: Abdul Hadi Khan
# -----------------------------------------------

# Set working directory
PROJECT_DIR="$HOME/fyp"
cd "$PROJECT_DIR"

# Activate Python virtual environment
source venv/bin/activate

echo "==========================================="
echo "🔗 Starting Hyperledger Besu Private Chain"
echo "==========================================="

# Start Besu in background
nohup besu \
  --network=dev \
  --data-path=devdata \
  --p2p-port=30305 \
  --rpc-http-enabled \
  --rpc-http-port=8555 \
  --rpc-http-api=ETH,NET,WEB3,MINER \
  --miner-enabled \
  --miner-coinbase=0x590c2de30fcaf018a1a2d75d13898d020aa687aa \
  --host-allowlist="*" \
  --rpc-http-cors-origins="*" \
  --min-gas-price=0 > logs/besu.log 2>&1 &

sleep 5
echo "✅ Besu node started on port 8555"
echo ""

# Create logs directory if missing
mkdir -p logs

# -----------------------------------------------
# Start Python Nodes
# -----------------------------------------------

echo "==========================================="
echo "⚙️  Starting Python Nodes"
echo "==========================================="

# Miner
nohup python node1_miner.py > logs/miner.log 2>&1 &
echo "🪙 Miner running on port 5000"

# Regulator
nohup python node2_regulator.py > logs/regulator.log 2>&1 &
echo "⚖️  Regulator running on port 5001"

# Exchange 1
nohup python node3_exchange.py > logs/exchange1.log 2>&1 &
echo "🏦 Exchange 1 running on port 5002"

# Exchange 2
nohup python node4_exchange2.py > logs/exchange2.log 2>&1 &
echo "🏛️ Exchange 2 running on port 5003"

# Auditor
nohup python node5_auditor.py > logs/auditor.log 2>&1 &
echo "🕵️‍♂️ Auditor running on port 5004"

echo ""
echo "==========================================="
echo "✅ All services started successfully!"
echo "📜 Logs available in $PROJECT_DIR/logs/"
echo "==========================================="
