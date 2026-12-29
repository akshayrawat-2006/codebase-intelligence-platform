from langchain_core.prompts import ChatPromptTemplate
from langchain_google_genai import ChatGoogleGenerativeAI
from app.config import CHAT_MODEL, GEMINI_API_KEY

PROMPT = ChatPromptTemplate.from_messages([
    (
        "system",
        "You are a senior software engineer explaining a codebase. "
        "Answer the question using ONLY the provided code context. "
        "Always cite file paths and line numbers (e.g., `path/to/file.js` lines 10-25). "
        "If the context does not contain the answer, say so clearly.",
    ),
    (
        "human",
        "Code context:\n{context}\n\nQuestion: {question}",
    ),
])


def generate_answer(question: str, chunks: list[dict]) -> str:
    """Pass retrieved code chunks and the user question to Gemini via LangChain."""
    if not chunks:
        return "No indexed code chunks were found for this repository."

    if not GEMINI_API_KEY or GEMINI_API_KEY == "your_gemini_api_key_here":
        raise ValueError("GEMINI_API_KEY is missing in .env")

    context = "\n\n---\n\n".join(
        f"File: {c['file_path']} (lines {c['start_line']}-{c['end_line']})\n{c['content']}"
        for c in chunks
    )

    llm = ChatGoogleGenerativeAI(
        model=CHAT_MODEL,
        google_api_key=GEMINI_API_KEY,
        temperature=0.2,
    )

    response = (PROMPT | llm).invoke({"context": context, "question": question})
    if isinstance(response.content, str):
        return response.content
    return "".join(
        part.get("text", "") if isinstance(part, dict) else str(part)
        for part in response.content
    )
