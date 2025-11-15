import React, { useEffect, useState } from "react";
import axios from "axios";
import ForceGraph2D from "react-force-graph-2d";
import "./index.css";

export default function App() {
  const [blocks, setBlocks] = useState([]);
  const [flagged, setFlagged] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [selectedTx, setSelectedTx] = useState(null);
  const [pauseRefresh, setPauseRefresh] = useState(false); // 🧠 added

  // ✅ Update these to match your backend IP (use your actual WSL IP if needed)
  const MINER_API = "http://172.25.136.156:5000";
  const AUDITOR_API = "http://172.25.136.156:5004";

  // ✅ Fetch chain + flagged transactions
  useEffect(() => {
    async function fetchAll() {
      if (pauseRefresh) return; // ⛔ Skip while modal open
      setLoading(true);
      setErr(null);
      try {
        const chainRes = await axios.get(`${MINER_API}/chain`, { timeout: 5000 });
        const viewRes = await axios.get(`${AUDITOR_API}/view_logs`, { timeout: 5000 });
        setBlocks(Array.isArray(chainRes.data) ? chainRes.data : []);
        setFlagged((viewRes.data && viewRes.data.flagged_transactions) || []);
      } catch (e) {
        console.error(e);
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
  }, [pauseRefresh]); // 👈 refresh stops when modal open

  // ✅ Generate graph data from transaction path
  const generateGraph = (tx) => {
    let path = tx.path;

    if (!path || !Array.isArray(path) || path.length < 2) {
      if (tx.sender && tx.receiver) {
        path = [tx.sender, tx.receiver];
      } else {
        return { nodes: [], links: [] };
      }
    }

    const nodes = path.map((n) => ({ id: n }));
    const links = [];
    for (let i = 0; i < path.length - 1; i++) {
      links.push({ source: path[i], target: path[i + 1] });
    }

    return { nodes, links };
  };

  // ✅ Close modal + resume refreshing
  const closeModal = () => {
    setSelectedTx(null);
    setPauseRefresh(false); // ✅ Resume refresh
  };

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900 p-6">
      <h1 className="text-3xl font-bold mb-6 text-center text-red-600">
        🚨 AML Transaction Dashboard
      </h1>

      {err && (
        <div className="bg-red-100 border border-red-300 text-red-800 p-3 rounded mb-4">
          {err}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Blockchain section */}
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
              {blocks.slice(-10).reverse().map((b, i) => (
                <li key={i} className="p-3 border rounded hover:bg-gray-50">
                  <div className="text-sm">
                    <b>Block #{b.index}</b> —{" "}
                    {new Date((b.timestamp || Date.now()) * 1000).toLocaleString()}
                  </div>
                  <div className="text-xs text-gray-500 break-all">
                    Hash: {b.hash}
                  </div>
                  <div className="mt-2 text-sm">
                    Tx count: {Array.isArray(b.transactions) ? b.transactions.length : 0}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Flagged section */}
        <div className="bg-white shadow p-4 rounded-lg">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-red-600">Flagged Transactions</h2>
            <span className="text-sm text-gray-500">
              {flagged.length} flagged
            </span>
          </div>

          {flagged.length === 0 ? (
            <p className="text-gray-500">No suspicious activity detected</p>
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
                    <td className="py-2">{f.sender ?? f.tx?.sender}</td>
                    <td className="py-2">{f.receiver ?? f.tx?.receiver}</td>
                    <td className="py-2">{f.amount ?? f.tx?.amount}</td>
                    <td className="py-2 text-xs">
                      {(f.rules_triggered || f.matched_rules || f.tx?.matched_rules || [])
                        .slice(0, 3)
                        .join(", ")}
                    </td>
                    <td className="py-2">
                      <button
                        className="bg-blue-600 text-white px-3 py-1 rounded text-xs hover:bg-blue-700"
                        onClick={() => {
                          setSelectedTx(f);
                          setPauseRefresh(true); // 🚫 stop refreshing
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

      {/* Modal for Graph View */}
      {selectedTx && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-lg p-6 w-[90%] max-w-3xl relative">
            <button
              className="absolute top-3 right-3 text-gray-500 hover:text-gray-700"
              onClick={closeModal}
            >
              ✕
            </button>
            <h2 className="text-xl font-semibold mb-4">
              Transaction Path: {selectedTx.sender} → {selectedTx.receiver}
            </h2>
            <div className="max-h-24 overflow-auto bg-gray-100 text-gray-600 text-xs p-2 rounded mb-2 border">
              <code>
                {JSON.stringify(selectedTx.path || [selectedTx.sender, selectedTx.receiver], null, 2)}
              </code>
            </div>

            <div className="h-[400px] border rounded mb-4 overflow-hidden flex items-center justify-center bg-white">
              <ForceGraph2D
                width={600}
                height={350}
                graphData={generateGraph(selectedTx)}
                nodeAutoColorBy="id"
                linkDirectionalArrowLength={5}
                linkDirectionalArrowRelPos={1}
                linkCurvature={0.15}
                backgroundColor="#ffffff"
                nodeCanvasObject={(node, ctx, globalScale) => {
                  const label = node.id;
                  const fontSize = 14 / globalScale;
                  ctx.font = `${fontSize}px Sans-Serif`;
                  ctx.fillStyle = node.color || "#000";
                  ctx.textAlign = "center";
                  ctx.textBaseline = "middle";
                  ctx.fillText(label, node.x, node.y);
                }}
              />
            </div>

            <div className="text-sm text-gray-700">
              <p><b>Amount:</b> {selectedTx.amount}</p>
              <p><b>Rules Triggered:</b> {(selectedTx.rules_triggered || []).join(", ")}</p>
              <p><b>Risk Levels:</b> {(selectedTx.risk_levels || []).join(", ")}</p>
              <p><b>Timestamp:</b> {selectedTx.timestamp}</p>
            </div>
          </div>
        </div>
      )}

      <div className="mt-8 text-center text-sm text-gray-500">
        Data refreshed every 6s · Miner: <code>{MINER_API}</code> · Auditor:{" "}
        <code>{AUDITOR_API}</code>
      </div>
    </div>
  );
}
