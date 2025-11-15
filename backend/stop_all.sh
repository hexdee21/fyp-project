#!/bin/bash
pkill -f besu
pkill -f node1_miner.py
pkill -f node2_regulator.py
pkill -f node3_exchange.py
pkill -f node4_exchange2.py
pkill -f node5_auditor.py
echo "🛑 All blockchain and Flask nodes stopped."
