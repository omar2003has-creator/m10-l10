import { useState } from "react";
import { ExtractResponse } from "../lib/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function ExtractPage() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<ExtractResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setResult(null);
    try {
      const res = await fetch(`${API_URL}/extract`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (res.status === 422) {
        const data = await res.json();
        setError(`Validation error: ${JSON.stringify(data.detail)}`);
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

  return (
    <main>
      <h1>Extract — Named Entity Recognition</h1>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        cols={60}
        placeholder="Enter text to extract entities..."
      />
      <br />
      <button onClick={submit} disabled={!text}>Extract</button>

      {error && <p style={{ color: "red" }}>{error}</p>}

      {result && (
        <div>
          <h2>Entities</h2>
          {result.entities.length === 0 ? (
            <p>No entities found.</p>
          ) : (
            result.entities.map((ent, i) => (
              <span
                key={i}
                data-testid="entity-span"
                style={{
                  display: "inline-block",
                  margin: "4px",
                  padding: "2px 6px",
                  background: "#e0f0ff",
                  borderRadius: "4px",
                }}
              >
                {ent.text} <strong>[{ent.label}]</strong>
              </span>
            ))
          )}
        </div>
      )}
    </main>
  );
}