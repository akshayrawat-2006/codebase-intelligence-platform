import os
from pathlib import Path
import re
import tempfile
import urllib.error
import urllib.request
import zipfile
from fastapi import FastAPI, HTTPException

from app.db import get_connection
from app.embeddings.gemini import embed_documents, embed_query
from app.rag.chunker import load_and_split_repo, split_uploaded_files
from app.rag.store import save_chunks, similarity_search
from app.rag.qa import generate_answer
from app.schemas import (
    IngestRequest, IngestResponse,
    AskRequest, AskResponse
)

app = FastAPI(title="CIP AI Service")

GITHUB_URL_RE = re.compile(
    r"^https://github\.com/([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+?)(?:\.git)?/?$"
)


def download_github_repo(url: str, dest_dir: str) -> str:
    """Download and extract a GitHub repo ZIP into dest_dir."""
    match = GITHUB_URL_RE.match(url.strip())
    if not match:
        raise ValueError("Invalid GitHub repository URL")

    owner, repo = match.group(1), match.group(2)
    zip_path = Path(dest_dir) / "repo.zip"

    github_token = os.getenv("GITHUB_TOKEN", "").strip()
    if github_token:
        # Authenticated API supports private repos + high rate limit
        zip_url = f"https://api.github.com/repos/{owner}/{repo}/zipball"
        headers = {
            "User-Agent": "CIP-AI-Service",
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {github_token}",
        }
    else:
        # Direct archive URL avoids api.github.com's 60 req/hr shared-IP rate limit on Render
        zip_url = f"https://github.com/{owner}/{repo}/archive/HEAD.zip"
        headers = {"User-Agent": "CIP-AI-Service"}

    req = urllib.request.Request(zip_url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=60) as resp, open(zip_path, "wb") as out:
            out.write(resp.read())
    except urllib.error.HTTPError as exc:
        if exc.code == 404 or exc.code == 401:
            raise ValueError(
                f"GitHub repository '{owner}/{repo}' not found or is private. "
                "Check the URL spelling, make the repository public, or configure GITHUB_TOKEN."
            )
        if exc.code == 403:
            raise ValueError(
                "GitHub rate limit exceeded (HTTP 403). Configure GITHUB_TOKEN or try again shortly."
            )
        raise

    extract_dir = Path(dest_dir) / "extracted"
    with zipfile.ZipFile(zip_path, "r") as zf:
        zf.extractall(extract_dir)

    subdirs = [p for p in extract_dir.iterdir() if p.is_dir()]
    return str(subdirs[0]) if len(subdirs) == 1 else str(extract_dir)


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
        if request.files:
            chunks = split_uploaded_files(request.repository_id, request.files)
        elif request.local_path and Path(request.local_path).is_dir():
            chunks = load_and_split_repo(request.repository_id, request.local_path)
        elif request.url:
            with tempfile.TemporaryDirectory() as tmp_dir:
                repo_dir = download_github_repo(request.url, tmp_dir)
                chunks = load_and_split_repo(request.repository_id, repo_dir)
        else:
            raise ValueError("Provide uploaded files, a GitHub url, or a valid local_path")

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

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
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
