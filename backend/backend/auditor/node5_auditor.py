from flask import Flask, jsonify, request
import requests
from web3 import Web3
import json, os
from flask_cors import CORS
from clustering_engine import cluster_wallets
from rules_engine import analyze_transactions  # ✅ Optional: For rule engine integration

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

# --- Configuration ---
MINER = "http://127.0.0.1:5000"
BESU_RPC = "http://127.0.0.1:8555"

# --- Connect to Besu blockchain ---
w3 = Web3(Web3.HTTPProvider(BESU_RPC))
if w3.is_connected():
    print("[🔗] Connected to Besu blockchain (Auditor)")
else:
    print("[⚠️] Could not connect to Besu blockchain. Check port 8555.")

# --- Load contract data ---
if os.path.exists("contract_data.json"):
    with open("contract_data.json", "r") as f:
        contract_data = json.load(f)
    contract_address = Web3.to_checksum_address(contract_data["address"])
    contract_abi = contract_data["abi"]
    contract = w3.eth.contract(address=contract_address, abi=contract_abi)
else:
    contract = None
    print("[⚠️] contract_data.json not found. On-chain log viewing disabled.")


# ==========================================================
# 📡 ROUTE 1 — Observe Blockchain Summary
# ==========================================================
@app.route("/observe", methods=["GET"])
def observe():
    """View blockchain summary (local Flask chain)."""
    try:
        chain = requests.get(f"{MINER}/chain").json()
        return jsonify({"audited_blocks": len(chain), "latest": chain[-1]}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ==========================================================
# 📜 ROUTE 2 — View On-Chain Logs
# ==========================================================
@app.route("/view_logs", methods=["GET"])
def view_logs():
    """View flagged transactions directly from Besu smart contract."""
    if not contract:
        return jsonify({"error": "Contract not loaded."}), 500

    try:
        flagged_logs = contract.functions.getAllFlaggedTxs().call()

        parsed_logs = []
        for entry in flagged_logs:
            try:
                parsed_logs.append(json.loads(entry))
            except Exception:
                parsed_logs.append({"raw": entry})

        return jsonify({
            "on_chain_flagged_count": len(parsed_logs),
            "flagged_transactions": parsed_logs
        }), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ==========================================================
# 🧠 ROUTE 3 — Analyze Transactions (Rule Engine + Clustering)
# ==========================================================
@app.route("/analyze", methods=["POST"])
def analyze():
    """
    Analyze transactions for AML rule violations and cluster related wallets.
    Request JSON:
    {
        "transactions": [
            {"from": "0xabc", "to": "0xdef", "value": 3.2},
            {"from": "0xdef", "to": "0xghi", "value": 1.1}
        ]
    }
    """
    try:
        data = request.get_json()
        if not data or "transactions" not in data:
            return jsonify({"error": "Missing 'transactions' field"}), 400

        transactions = data["transactions"]

        # ✅ Step 1: Run rule engine
        flagged_results = analyze_transactions(transactions)

        # ✅ Step 2: Run clustering
        clusters = cluster_wallets(transactions)

        # ✅ Step 3: Combine both results
        response = {
            "flagged_transactions": flagged_results,
            "clusters": clusters,
            "total_clusters": len(clusters)
        }

        return jsonify(response), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ==========================================================
# 🕸️ ROUTE 4 — Cluster Wallets Directly (Standalone)
# ==========================================================
@app.route("/cluster", methods=["POST"])
def cluster_endpoint():
    """
    Clusters related wallets using graph-based heuristics.
    Request JSON:
    {
        "transactions": [
            {"from": "0xabc", "to": "0xdef", "value": 2.5},
            {"from": "0xdef", "to": "0xghi", "value": 1.1}
        ]
    }
    """
    try:
        data = request.get_json()
        if not data or "transactions" not in data:
            return jsonify({"error": "Missing 'transactions' field"}), 400

        clusters = cluster_wallets(data["transactions"])
        return jsonify({
            "total_clusters": len(clusters),
            "clusters": clusters
        }), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ==========================================================
# 🚀 ENTRY POINT
# ==========================================================
if __name__ == "__main__":
    print("Auditor running on port 5004 (Now with Clustering + On-Chain Viewer)")
    app.run(port=5004, host="0.0.0.0")
