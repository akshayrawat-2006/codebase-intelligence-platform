import re
import time
from langchain_google_genai import GoogleGenerativeAIEmbeddings
from app.config import EMBEDDING_DIM, EMBEDDING_MODEL, GEMINI_API_KEY

BATCH_SIZE = 20
MAX_RETRIES = 4


def get_embeddings_model() -> GoogleGenerativeAIEmbeddings:
    if not GEMINI_API_KEY or GEMINI_API_KEY == "your_gemini_api_key_here":
        raise ValueError("GEMINI_API_KEY is missing in .env")
    return GoogleGenerativeAIEmbeddings(
        model=EMBEDDING_MODEL,
        google_api_key=GEMINI_API_KEY,
        output_dimensionality=EMBEDDING_DIM,
    )


def _with_retry(fn):
    """Retry Gemini embedding calls if the free-tier 429 rate limit is hit."""
    for attempt in range(MAX_RETRIES):
        try:
            return fn()
        except Exception as exc:
            message = str(exc)
            is_rate_limit = "429" in message or "RESOURCE_EXHAUSTED" in message
            if not is_rate_limit or attempt == MAX_RETRIES - 1:
                raise

            # Use the retry delay suggested by Gemini if present, else wait 60s
            match = re.search(r"retry in (\d+(?:\.\d+)?)s", message, re.IGNORECASE)
            wait_seconds = int(float(match.group(1))) + 2 if match else 60
            print(f"[embeddings] Rate limit hit, waiting {wait_seconds}s before retry...")
            time.sleep(wait_seconds)


def embed_documents(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []

    model = get_embeddings_model()
    all_vectors: list[list[float]] = []

    for i in range(0, len(texts), BATCH_SIZE):
        batch = texts[i : i + BATCH_SIZE]
        vectors = _with_retry(lambda b=batch: model.embed_documents(b))
        all_vectors.extend(vectors)

        # Small pause between batches to stay within free-tier tokens/min
        if i + BATCH_SIZE < len(texts):
            time.sleep(2)

    return all_vectors


def embed_query(question: str) -> list[float]:
    model = get_embeddings_model()
    return _with_retry(lambda: model.embed_query(question))
