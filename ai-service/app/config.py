import os
from pathlib import Path
from dotenv import load_dotenv

# Load the shared root .env file (CIP/.env)
ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(ROOT_ENV)

RAW_DATABASE_URL = os.getenv("DATABASE_URL", "")
# psycopg does not accept Prisma's "?schema=public" query parameter
DATABASE_URL = RAW_DATABASE_URL.split("?")[0]

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
EMBEDDING_MODEL = os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001")
CHAT_MODEL = os.getenv("GEMINI_CHAT_MODEL", "gemini-3.5-flash-lite")
EMBEDDING_DIM = 768
