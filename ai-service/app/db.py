import psycopg
from pgvector.psycopg import register_vector
from app.config import DATABASE_URL


def get_connection():
    """Open a PostgreSQL connection with pgvector support registered."""
    if not DATABASE_URL:
        raise ValueError("DATABASE_URL is not configured in .env")
    conn = psycopg.connect(DATABASE_URL)
    register_vector(conn)
    return conn
