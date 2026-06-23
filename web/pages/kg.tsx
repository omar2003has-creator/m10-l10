import { useState } from "react";
import { KGResponse } from "../lib/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function KgPage() {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<KGResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setResult(null);
    try {
      const res = await fetch(`${API_URL}/kg/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      if (res.status === 422) {
        const data = await res.json();
        const detail = data.detail;
        if (detail?.supported_patterns) {
          setError(
            `Unsupported question. Supported patterns:\n${detail.supported_patterns.join("\n")}`
          );
        } else {
          setError(`Validation error: ${JSON.stringify(detail)}`);
        }
        return;
      }
      if (res.status === 503) {
        setError("The backend is starting up — please try again in a moment.");
        return;
      }
      if (!res.ok) {
        setError("Unexpected error.");
        return;
      }
      setResult(await res.json());
    } catch {
      setError("Could not reach the backend.");
    }
  }

  const columns =
    result && result.rows.length > 0 ? Object.keys(result.rows[0]) : [];

  return (
    <main>
      <h1>Knowledge Graph — Recipe Query</h1>
      <input
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        placeholder="e.g. Find Sichuan recipes"
        style={{ width: "400px" }}
      />
      <button onClick={submit} disabled={!question}>Ask</button>

      {error && <pre style={{ color: "red" }}>{error}</pre>}

      {result && (
        <div>
          <h2>Cypher</h2>
          <pre>{result.cypher}</pre>
          <h2>Results ({result.count})</h2>
          {result.rows.length === 0 ? (
            <p>No results.</p>
          ) : (
            <table border={1} cellPadding={6}>
              <thead>
                <tr>{columns.map((c) => <th key={c}>{c}</th>)}</tr>
              </thead>
              <tbody>
                {result.rows.map((row, i) => (
                  <tr key={i} data-testid="kg-row">
                    {columns.map((c) => <td key={c}>{String(row[c])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </main>
  );
}