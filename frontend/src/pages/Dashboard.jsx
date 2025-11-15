import React, { useEffect, useState } from "react";
import axios from "axios";
import ForceGraph2D from "react-force-graph-2d";
import Navbar from "../components/Navbar";
import "../index.css";

export default function Dashboard() {
  const [blocks, setBlocks] = useState([]);
  const [flagged, setFlagged] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [selectedTx, setSelectedTx] = useState(null);
  const [pauseRefresh, setPauseRefresh] = useState(false);

  // ⚙️ Update these IPs based on your setup
  const MINER_API = "http://172.25.136.156:5000";
  const AUDITOR_API = "http://172.25.136.156:5004";

  // 🔄 Fetch blockchain + flagged transactions
  useEffect(() => {
    async function fetchAll() {
      if (pauseRefresh) return; // ⛔ skip fetch while graph is open
      setLoading(true);
      setErr(null);
      try {
        const chainRes = await axios.get(`${MINER_API}/chain`, { timeout: 5000 });
        const viewRes = await axios.get(`${AUDITOR_API}/view_logs`, { timeout: 5000 });

        console.log("🧩 Chain fetched:", chainRes.data);
        console.log("🧩 Flagged fetched:", viewRes.data);

        setBlocks(Array.isArray(chainRes.data) ? chainRes.data : []);
        setFlagged((viewRes.data && viewRes.data.flagged_transactions) || []);
      } catch (e) {
        console.error("❌ Fetch error:", e);
        setErr(e.message || "Failed to fetch data");
        setBlocks([]);
        setFlagged([]);
      } finally {
        setLoading(false);
      }
    }

    fetchAll();
    const t = setInterval(fetchAll, 6000);
    return () => clearInterval(t);
  }, [pauseRefresh]);

  // 🔗 Generate graph from transaction path
  const generateGraph = (tx) => {
    // Unwrap if nested (auditor style)
    if (tx.tx) tx = tx.tx;
  
    // ✅ CASE 1 — Rule 35 coordinated chain (directly from flagged logs)
    if (
      Array.isArray(tx.linked_chain_members) &&
      tx.linked_chain_members.length >= 4 &&
      tx.linked_chain_common_receiver
    ) {
      const members = tx.linked_chain_members;
      const receiver = tx.linked_chain_common_receiver;
  
      // Guess origin: any member except receiver (first in list works fine)
      const origin = members.find((m) => m !== receiver);
  
      const nodes = members.map((id) => ({
        id,
        color:
          id === receiver
            ? "#dc2626" // 🔴 aggregator
            : id === origin
            ? "#16a34a" // 🟢 disperser
            : "#2563eb", // 🟦 intermediaries
      }));
  
      const links = [];
  
      // Fan-out from origin → intermediaries (excluding receiver)
      members
        .filter((m) => m !== origin && m !== receiver)
        .forEach((m) => links.push({ source: origin, target: m }));
  
      // Fan-in from intermediaries → receiver
      members
        .filter((m) => m !== origin && m !== receiver)
        .forEach((m) => links.push({ source: m, target: receiver }));
  
      return { nodes, links };
    }
  
    // ✅ CASE 2 — Simple path
    let path = tx.path;
    if (!path || !Array.isArray(path) || path.length < 2) {
      if (tx.sender && tx.receiver) path = [tx.sender, tx.receiver];
      else return { nodes: [], links: [] };
    }
  
    const nodes = path.map((n) => ({ id: n, color: "#2563eb" }));
    const links = [];
    for (let i = 0; i < path.length - 1; i++) {
      links.push({ source: path[i], target: path[i + 1] });
    }
  
    return { nodes, links };
  };
  
  
  

  const closeGraph = () => {
    setSelectedTx(null);
    setPauseRefresh(false);
  };

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900">
      <Navbar />

      <div className="p-6">
        <h1 className="text-3xl font-bold mb-6 text-center text-red-600">
          🚨 AML Transaction Dashboard
        </h1>

        {err && (
          <div className="bg-red-100 border border-red-300 text-red-800 p-3 rounded mb-4">
            {err}
          </div>
        )}

        {/* 🧱 Main Dashboard */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Blockchain Section */}
          <div className="bg-white shadow p-4 rounded-lg">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold">Blockchain Blocks</h2>
              <span className="text-sm text-gray-500">
                {loading ? "Loading..." : `${blocks.length} blocks`}
              </span>
            </div>

            {blocks.length === 0 ? (
              <p className="text-gray-500">No blocks yet</p>
            ) : (
              <ul className="space-y-3 max-h-[500px] overflow-y-auto">
                {blocks
                  .slice(-10)
                  .reverse()
                  .map((b, i) => (
                    <li key={i} className="p-3 border rounded hover:bg-gray-50">
                      <div className="text-sm">
                        <b>Block #{b.index}</b> —{" "}
                        {new Date(
                          (b.timestamp || Date.now()) * 1000
                        ).toLocaleString()}
                      </div>
                      <div className="text-xs text-gray-500 break-all">
                        Hash: {b.hash}
                      </div>

                      {/* 🧾 Show transactions under each block */}
                      <div className="mt-2 text-sm">
                        <div className="font-semibold mb-1">
                          Transactions (
                          {Array.isArray(b.transactions)
                            ? b.transactions.length
                            : 0}
                          )
                        </div>

                        {Array.isArray(b.transactions) &&
                        b.transactions.length > 0 ? (
                          <ul className="pl-4 list-disc text-gray-700 text-xs space-y-1">
                            {b.transactions.map((tx, j) => (
                              <li
                                key={j}
                                className="cursor-pointer hover:underline"
                                onClick={() => {
                                  setSelectedTx(tx);
                                  setPauseRefresh(true);
                                }}
                              >
                                <span className="font-medium">
                                  {tx.sender}
                                </span>{" "}
                                →{" "}
                                <span className="font-medium">
                                  {tx.receiver}
                                </span>{" "}
                                ({tx.amount ?? tx.value ?? "?"})
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-gray-400 text-xs italic">
                            No transactions
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
              </ul>
            )}
          </div>

          {/* Flagged Transactions Section */}
          <div className="bg-white shadow p-4 rounded-lg">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-red-600">
                Flagged Transactions
              </h2>
              <span className="text-sm text-gray-500">
                {flagged.length} flagged
              </span>
            </div>

            {flagged.length === 0 ? (
              <p className="text-gray-500">
                No suspicious activity detected
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-600 border-b">
                    <th className="pb-2">Sender</th>
                    <th className="pb-2">Receiver</th>
                    <th className="pb-2">Amount</th>
                    <th className="pb-2">Rules</th>
                    <th className="pb-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {flagged.map((f, idx) => (
                    <tr key={idx} className="border-t hover:bg-gray-50">
                      <td className="py-2">
                        {f.sender ?? f.tx?.sender}
                      </td>
                      <td className="py-2">
                        {f.receiver ?? f.tx?.receiver}
                      </td>
                      <td className="py-2">
                        {f.amount ?? f.tx?.amount}
                      </td>
                      <td className="py-2 text-xs">
                        {(f.rules_triggered ||
                          f.matched_rules ||
                          f.tx?.matched_rules ||
                          [])
                          .slice(0, 3)
                          .join(", ")}
                      </td>
                      <td className="py-2">
                        <button
                          className="bg-blue-600 text-white px-3 py-1 rounded text-xs hover:bg-blue-700"
                          onClick={() => {
                            setSelectedTx(f);
                            setPauseRefresh(true);
                          }}
                        >
                          View Graph
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* 🌐 Fullscreen Graph */}
        {selectedTx && (
          <div className="fixed inset-0 bg-black bg-opacity-80 z-50 flex flex-col items-center justify-center">
            <button
              className="absolute top-6 right-8 text-white text-2xl font-bold hover:text-gray-300"
              onClick={closeGraph}
            >
              ✕
            </button>

            <div className="text-center text-white mb-4">
              <h2 className="text-2xl font-semibold">
                Transaction Path: {selectedTx.sender} →{" "}
                {selectedTx.receiver}
              </h2>
              <p className="text-gray-300 text-sm mt-1">
                Amount: <b>{selectedTx.amount ?? selectedTx.value}</b>
              </p>
            </div>

            <div className="w-[95vw] h-[80vh] bg-white rounded-lg shadow-lg overflow-hidden">
            <ForceGraph2D
  graphData={generateGraph(selectedTx)}
  width={window.innerWidth * 0.95}
  height={window.innerHeight * 0.8}
  backgroundColor="#ffffff"
  linkDirectionalArrowLength={14}
  linkDirectionalArrowRelPos={1}
  linkWidth={3.5}
  linkCurvature={0.12}
  onEngineInit={(engine) => {
    // 🧠 Drastically increase spacing between nodes
    engine.d3Force("charge").strength(-2200);

    // 🧩 Make connections longer so graph expands out
    engine.d3Force("link").distance(900);

    // 💨 Keep a gentle centering force (so graph doesn't drift off-screen)
    engine.d3Force("center").strength(0.3);

    // 🎯 Keep slight gravity on both axes to maintain structure
    engine.d3Force("x", d3.forceX().strength(0.04));
    engine.d3Force("y", d3.forceY().strength(0.04));
  }}
  nodeRelSize={10}
  cooldownTicks={100}
  nodeCanvasObject={(node, ctx, globalScale) => {
    const label = node.id;
    const fontSize = 30 / globalScale;
    ctx.font = `bold ${fontSize}px Sans-Serif`;
    ctx.fillStyle = node.color || "#111827";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, node.x, node.y);
  }}
/>



            </div>
          </div>
        )}

        <div className="mt-8 text-center text-sm text-gray-500">
          Data refreshed every 6s · Miner: <code>{MINER_API}</code> ·
          Auditor: <code>{AUDITOR_API}</code>
        </div>
      </div>
    </div>
  );
}
