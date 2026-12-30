
from fastapi import FastAPI, HTTPException

from app.db import get_connection
from app.embeddings.gemini import embed_documents, embed_query
from app.rag.chunker import load_and_split_repo
from app.rag.store import save_chunks, similarity_search
from app.rag.qa import generate_answer
from app.schemas import (
    IngestRequest, IngestResponse,
    AskRequest, AskResponse
)

app = FastAPI(title="CIP AI Service")


# 1. Check whether service and database are working
@app.get("/health")
def health():
    try:
        conn = get_connection()
        conn.close()

        return {"status": "ok", "database": "connected"}

    except Exception:
        raise HTTPException(status_code=500, detail="Database connection failed")


# 2. Read repository and store its embeddings
@app.post("/ingest", response_model=IngestResponse)
def ingest(request: IngestRequest):
    try:
        # Read files and split them into chunks
        chunks = load_and_split_repo(
            request.repository_id,
            request.local_path
        )

        # Convert chunks into embeddings
        vectors = embed_documents([chunk.page_content for chunk in chunks])

        # Save chunks and embeddings in PostgreSQL
        files, total_chunks = save_chunks(
            request.repository_id,
            chunks,
            vectors
        )

        return IngestResponse(
            repository_id=request.repository_id,
            files_indexed=files,
            chunks_created=total_chunks
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# 3. Answer user's question
@app.post("/ask", response_model=AskResponse)
def ask(request: AskRequest):
    try:
        # Convert question into embedding
        vector = embed_query(request.question)

        # Find matching code chunks
        chunks = similarity_search(
            request.repository_id,
            vector,
            request.top_k
        )

        # Send matching chunks and question to Gemini
        answer = generate_answer(request.question, chunks)

        # Return answer and source information
        sources = [
            {
                "file_path": chunk["file_path"],
                "start_line": chunk["start_line"],
                "end_line": chunk["end_line"],
                "snippet": chunk["content"][:300],
                "score": round(chunk["score"], 4)
            }
            for chunk in chunks
        ]

        return AskResponse(answer=answer, sources=sources)

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
