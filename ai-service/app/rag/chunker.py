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


def _split_document(
    repository_id: str,
    rel_path: str,
    full_text: str,
    file_size: int,
    splitter: RecursiveCharacterTextSplitter,
) -> list[Document]:
    """Split a single source file into line-tracked LangChain Document chunks."""
    ext = Path(rel_path).suffix.lstrip(".") or None
    doc = Document(page_content=full_text, metadata={"source": rel_path})
    chunks = splitter.split_documents([doc])

    for chunk in chunks:
        start_idx = chunk.metadata.get("start_index", 0)
        start_line = full_text[:start_idx].count("\n") + 1
        end_line = start_line + chunk.page_content.count("\n")
        chunk.metadata.update({
            "repository_id": repository_id,
            "file_path": rel_path,
            "language": ext,
            "file_size": file_size,
            "start_line": start_line,
            "end_line": end_line,
        })

    return chunks


def _is_supported_path(path: Path) -> bool:
    if any(part in SKIP_DIRS for part in path.parts):
        return False
    if path.name in SKIP_FILES or path.name.endswith((".min.js", ".min.css")):
        return False
    return path.suffix.lower() in CODE_EXTENSIONS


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
        if not path.is_file() or not _is_supported_path(path):
            continue

        file_size = path.stat().st_size
        if file_size == 0 or file_size > MAX_FILE_BYTES:
            continue

        try:
            docs = TextLoader(str(path), encoding="utf-8").load()
        except Exception:
            continue

        rel_path = str(path.relative_to(root))
        all_chunks.extend(
            _split_document(
                repository_id,
                rel_path,
                docs[0].page_content,
                file_size,
                splitter,
            )
        )

    return all_chunks


def split_uploaded_files(repository_id: str, uploaded_files: list) -> list[Document]:
    """Split files uploaded directly from the browser into line-tracked chunks."""
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=200,
        add_start_index=True,
    )

    all_chunks: list[Document] = []

    for item in uploaded_files:
        rel_path = item.path.lstrip("/")
        path = Path(rel_path)
        if not rel_path or not _is_supported_path(path):
            continue

        content = item.content
        file_size = len(content.encode("utf-8"))
        if file_size == 0 or file_size > MAX_FILE_BYTES:
            continue

        all_chunks.extend(
            _split_document(repository_id, rel_path, content, file_size, splitter)
        )

    return all_chunks
