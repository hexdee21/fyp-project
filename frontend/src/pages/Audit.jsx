import React, { useEffect, useState } from "react";
import axios from "axios";

export default function Audit() {
  const [logs, setLogs] = useState([]);
  const [err, setErr] = useState(null);

  const AUDITOR_API = "http://172.25.136.156:5004";

  useEffect(() => {
    async function fetchLogs() {
      try {
        const res = await axios.get(`${AUDITOR_API}/view_logs`);
        setLogs(res.data.flagged_transactions || []);
      } catch (e) {
        console.error(e);
        setErr("Error fetching audit logs");
      }
    }
    fetchLogs();
  }, []);

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900 p-6">
      <h1 className="text-3xl font-bold mb-6 text-center text-indigo-600">
        🧾 Audit Logs
      </h1>

      {err && <p className="text-red-600 mb-4">{err}</p>}

      {logs.length === 0 ? (
        <p className="text-gray-600 text-center">No audit logs found.</p>
      ) : (
        <table className="w-full bg-white shadow-md rounded-lg overflow-hidden">
          <thead>
            <tr className="bg-gray-200 text-gray-700">
              <th className="p-3">Sender</th>
              <th className="p-3">Receiver</th>
              <th className="p-3">Amount</th>
              <th className="p-3">Rules Triggered</th>
              <th className="p-3">Timestamp</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log, i) => (
              <tr key={i} className="border-t hover:bg-gray-50">
                <td className="p-3">{log.sender ?? log.tx?.sender}</td>
                <td className="p-3">{log.receiver ?? log.tx?.receiver}</td>
                <td className="p-3">{log.amount ?? log.tx?.amount}</td>
                <td className="p-3 text-xs text-gray-600">
                  {(log.rules_triggered || []).join(", ")}
                </td>
                <td className="p-3">{log.timestamp}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
