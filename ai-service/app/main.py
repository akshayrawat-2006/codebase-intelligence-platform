
import json
import re
import tempfile
import urllib.request
import zipfile
from pathlib import Path
from urllib.parse import urlparse
import os
from fastapi import FastAPI, HTTPException

from app.db import get_connection
from app.embeddings.gemini import embed_documents, embed_query
from app.rag.chunker import load_and_split_repo
from app.rag.store import save_chunks, similarity_search
from app.rag.qa import generate_answer
from app.schemas import (
    IngestRequest,
    IngestResponse,
    AskRequest,
    AskResponse,
)

app = FastAPI(title="CIP AI Service")



def download_github_repo(url: str, destination: Path) -> Path:
    parsed = urlparse(url)
    parts = parsed.path.strip("/").split("/")

    if (
        parsed.scheme != "https"
        or parsed.netloc != "github.com"
        or len(parts) != 2
        or not all(parts)
    ):
        raise ValueError("Invalid GitHub repository URL")

    owner, repo = parts
    repo = repo.removesuffix(".git")

    if not re.fullmatch(r"[A-Za-z0-9_.-]+", owner) or not re.fullmatch(
        r"[A-Za-z0-9_.-]+", repo
    ):
        raise ValueError("Invalid GitHub owner or repository name")

    token = os.getenv("GITHUB_TOKEN")

    if not token:
        raise ValueError("GITHUB_TOKEN is missing")

    api_url = f"https://api.github.com/repos/{owner}/{repo}"

    api_request = urllib.request.Request(
        api_url,
        headers={
            "User-Agent": "CIP-AI-Service",
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
        },
    )

    with urllib.request.urlopen(api_request, timeout=30) as response:
        metadata = json.loads(response.read().decode("utf-8"))

    branch = metadata["default_branch"]

    archive_url = (
        f"https://codeload.github.com/{owner}/{repo}/zip/refs/heads/{branch}"
    )

    archive_request = urllib.request.Request(
        archive_url,
        headers={
            "User-Agent": "CIP-AI-Service",
            "Authorization": f"Bearer {token}",
        },
    )

    archive_path = destination / "repository.zip"

    with urllib.request.urlopen(archive_request, timeout=120) as response:
        archive_path.write_bytes(response.read())

    with zipfile.ZipFile(archive_path) as archive:
        root = destination.resolve()

        for member in archive.infolist():
            target = (destination / member.filename).resolve()

            if not target.is_relative_to(root):
                raise ValueError("Unsafe path found in GitHub archive")

        archive.extractall(destination)

    archive_path.unlink()

    folders = [
        path for path in destination.iterdir()
        if path.is_dir()
    ]

    if not folders:
        raise ValueError("Downloaded repository is empty")

    return folders[0]


@app.get("/health")
def health():
    try:
        conn = get_connection()
        conn.close()
        return {"status": "ok", "database": "connected"}
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed",
        )


@app.post("/ingest", response_model=IngestResponse)
def ingest(request: IngestRequest):
    try:
        with tempfile.TemporaryDirectory() as temp_dir:
            repo_path = download_github_repo(
                request.url,
                Path(temp_dir),
            )

            chunks = load_and_split_repo(
                request.repository_id,
                str(repo_path),
            )

            if not chunks:
                raise ValueError("No supported code files found in repository")

            vectors = embed_documents(
                [chunk.page_content for chunk in chunks]
            )

            files, total_chunks = save_chunks(
                request.repository_id,
                chunks,
                vectors,
            )

            return IngestResponse(
                repository_id=request.repository_id,
                files_indexed=files,
                chunks_created=total_chunks,
            )

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ask", response_model=AskResponse)
def ask(request: AskRequest):
    try:
        vector = embed_query(request.question)

        chunks = similarity_search(
            request.repository_id,
            vector,
            request.top_k,
        )

        answer = generate_answer(request.question, chunks)

        sources = [
            {
                "file_path": chunk["file_path"],
                "start_line": chunk["start_line"],
                "end_line": chunk["end_line"],
                "snippet": chunk["content"][:300],
                "score": round(chunk["score"], 4),
            }
            for chunk in chunks
        ]

        return AskResponse(answer=answer, sources=sources)

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
