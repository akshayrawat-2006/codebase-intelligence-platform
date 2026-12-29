from pathlib import Path
from langchain_community.document_loaders import TextLoader
from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter

SKIP_DIRS = {
    ".git",
    "node_modules",
    ".venv",
    "venv",
    "__pycache__",
    ".next",
    "dist",
    "build",
}

SKIP_FILES = {
    "package-lock.json",
    "yarn.lock",
    "pnpm-lock.yaml",
    "poetry.lock",
    "Cargo.lock",
}

CODE_EXTENSIONS = {
    ".js", ".jsx", ".mjs", ".cjs",
    ".ts", ".tsx",
    ".py", ".sql", ".prisma",
    ".json", ".md", ".yml", ".yaml",
    ".css", ".html", ".sh",
}

MAX_FILE_BYTES = 200_000


def load_and_split_repo(repository_id: str, local_path: str) -> list[Document]:
    """Load source files with LangChain TextLoader and split into line-tracked chunks."""
    root = Path(local_path).resolve()
    if not root.is_dir():
        raise ValueError(f"Repository path does not exist: {local_path}")

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=200,
        add_start_index=True,
    )

    all_chunks: list[Document] = []

    for path in sorted(root.rglob("*")):
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        if not path.is_file() or path.name in SKIP_FILES:
            continue
        if path.name.endswith((".min.js", ".min.css")):
            continue
        if path.suffix.lower() not in CODE_EXTENSIONS:
            continue

        file_size = path.stat().st_size
        if file_size == 0 or file_size > MAX_FILE_BYTES:
            continue

        try:
            docs = TextLoader(str(path), encoding="utf-8").load()
        except Exception:
            continue

        rel_path = str(path.relative_to(root))
        full_text = docs[0].page_content
        chunks = splitter.split_documents(docs)

        for chunk in chunks:
            start_idx = chunk.metadata.get("start_index", 0)
            start_line = full_text[:start_idx].count("\n") + 1
            end_line = start_line + chunk.page_content.count("\n")

            chunk.metadata.update({
                "repository_id": repository_id,
                "file_path": rel_path,
                "language": path.suffix.lstrip(".") or None,
                "file_size": file_size,
                "start_line": start_line,
                "end_line": end_line,
            })
            all_chunks.append(chunk)

    return all_chunks
