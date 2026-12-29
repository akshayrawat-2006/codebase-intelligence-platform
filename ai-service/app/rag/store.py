import uuid
from langchain_core.documents import Document
from pgvector import Vector
from app.db import get_connection


def save_chunks(
    repository_id: str,
    chunks: list[Document],
    embeddings: list[list[float]],
) -> tuple[int, int]:
    """Store files and their pgvector embeddings in PostgreSQL."""
    file_ids: dict[str, str] = {}

    with get_connection() as conn:
        with conn.cursor() as cur:
            # Remove previous files/chunks for clean re-indexing
            cur.execute(
                "DELETE FROM files WHERE repository_id = %s",
                (repository_id,),
            )

            for chunk, vector in zip(chunks, embeddings):
                file_path = chunk.metadata["file_path"]
                if file_path not in file_ids:
                    file_id = str(uuid.uuid4())
                    file_ids[file_path] = file_id
                    cur.execute(
                        """
                        INSERT INTO files (id, path, language, size, repository_id)
                        VALUES (%s, %s, %s, %s, %s)
                        """,
                        (
                            file_id,
                            file_path,
                            chunk.metadata.get("language"),
                            chunk.metadata.get("file_size", 0),
                            repository_id,
                        ),
                    )

                cur.execute(
                    """
                    INSERT INTO code_chunks
                        (id, content, start_line, end_line, embedding, file_id, repository_id)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        str(uuid.uuid4()),
                        chunk.page_content,
                        chunk.metadata["start_line"],
                        chunk.metadata["end_line"],
                        Vector(vector),
                        file_ids[file_path],
                        repository_id,
                    ),
                )

            cur.execute(
                "UPDATE repositories SET status = 'READY', updated_at = NOW() WHERE id = %s",
                (repository_id,),
            )
        conn.commit()

    return len(file_ids), len(chunks)


def similarity_search(
    repository_id: str,
    query_vector: list[float],
    top_k: int = 5,
) -> list[dict]:
    """Retrieve the top-K most similar code chunks using pgvector cosine distance."""
    vec = Vector(query_vector)
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    f.path,
                    c.start_line,
                    c.end_line,
                    c.content,
                    1 - (c.embedding <=> %s) AS score
                FROM code_chunks c
                JOIN files f ON f.id = c.file_id
                WHERE c.repository_id = %s
                  AND c.embedding IS NOT NULL
                ORDER BY c.embedding <=> %s
                LIMIT %s
                """,
                (vec, repository_id, vec, top_k),
            )
            rows = cur.fetchall()

    return [
        {
            "file_path": row[0],
            "start_line": row[1],
            "end_line": row[2],
            "content": row[3],
            "score": float(row[4]),
        }
        for row in rows
    ]
