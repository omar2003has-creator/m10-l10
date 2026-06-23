"""RAG composer — retrieve → assemble → generate → cite → grounding check."""
import re
from typing import Tuple

PROMPT_TEMPLATE = """\
You are answering a recipe question. Use ONLY the numbered sources below.
Cite each claim with the source number in square brackets, e.g. [1].
If the sources do not contain the answer, say: I cannot answer this from the available sources.

Sources:
{sources}

Question: {question}
Answer:"""

SENTINEL = "I cannot answer this from the available sources"
CITATION_PATTERN = re.compile(r"\[(\d+)\]")


def assemble_prompt(question: str, chunks: list[dict]) -> Tuple[str, dict[int, dict]]:
    numbered = {}
    source_lines = []
    for i, chunk in enumerate(chunks, start=1):
        numbered[i] = chunk
        source_lines.append(f"[{i}] {chunk['text']}")
    sources = "\n".join(source_lines)
    prompt = PROMPT_TEMPLATE.format(sources=sources, question=question)
    return prompt, numbered


def extract_citations(answer: str, numbered: dict[int, dict]) -> list[dict]:
    seen = set()
    citations = []
    for match in CITATION_PATTERN.finditer(answer):
        idx = int(match.group(1))
        if idx in numbered and idx not in seen:
            seen.add(idx)
            chunk = numbered[idx]
            distance = chunk.get("_additional", {}).get("distance", 0.0)
            score = max(0.0, min(1.0, 1.0 - distance))
            citations.append({"chunk_id": chunk["chunk_id"], "score": score})
    return citations


def compose_rag(question: str, embedder, weaviate_client, generator, k: int = 4) -> dict:
    # 1. Encode and retrieve
    vector = embedder.encode(question).tolist()
    result = (
        weaviate_client.query
        .get("Chunk", ["text", "chunk_id"])
        .with_near_vector({"vector": vector})
        .with_additional(["distance"])
        .with_limit(k)
        .do()
    )
    chunks = result.get("data", {}).get("Get", {}).get("Chunk", [])

    # 2. Empty retrieval sentinel
    if not chunks:
        return {"answer": SENTINEL, "citations": [], "confidence": 0.0}

    # 3. Assemble prompt
    prompt, numbered = assemble_prompt(question, chunks)

    # 4. Generate
    raw = generator(prompt, max_new_tokens=256, do_sample=False)[0]["generated_text"]

    # 5. Extract citations
    citations = extract_citations(raw, numbered)

    # 6. No citations → sentinel
    if not citations:
        return {"answer": SENTINEL, "citations": [], "confidence": 0.0}

    # 7. Confidence = mean of citation scores
    confidence = sum(c["score"] for c in citations) / len(citations)
    confidence = max(0.0, min(1.0, confidence))

    return {"answer": raw, "citations": citations, "confidence": confidence}