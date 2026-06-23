import { useState } from "react";
import { RAGResponse } from "../lib/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function RagPage() {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<RAGResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/rag/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, k: 4 }),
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
    } finally {
      setLoading(false);
    }
  }

  // Render answer with [N] citation markers highlighted
  function renderAnswer(answer: string) {
    const parts = answer.split(/(\[\d+\])/g);
    return parts.map((part, i) => {
      if (/^\[\d+\]$/.test(part)) {
        return (
          <span
            key={i}
            data-testid="citation-marker"
            style={{
              background: "#fff3cd",
              borderRadius: "3px",
              padding: "0 3px",
              fontWeight: "bold",
            }}
          >
            {part}
          </span>
        );
      }
      return <span key={i}>{part}</span>;
    });
  }

  return (
    <main>
      <h1>RAG — Cited Answer</h1>
      <input
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        placeholder="Ask a recipe question..."
        style={{ width: "400px" }}
      />
      <button onClick={submit} disabled={!question || loading}>
        {loading ? "Thinking..." : "Ask"}
      </button>

      {error && <p style={{ color: "red" }}>{error}</p>}

      {result && (
        <div>
          <h2>Answer</h2>
          <p>{renderAnswer(result.answer)}</p>
          <p>Confidence: {(result.confidence * 100).toFixed(1)}%</p>
          {result.citations.length > 0 && (
            <div>
              <h3>Citations</h3>
              <ul>
                {result.citations.map((c, i) => (
                  <li key={i}>
                    Chunk {c.chunk_id} — score {c.score.toFixed(3)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </main>
  );
}