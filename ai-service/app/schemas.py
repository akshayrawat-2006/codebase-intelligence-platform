from pydantic import BaseModel, Field


class UploadedFile(BaseModel):
    path: str
    content: str


class IngestRequest(BaseModel):
    repository_id: str
    local_path: str | None = None
    url: str | None = None
    files: list[UploadedFile] | None = None


class IngestResponse(BaseModel):
    repository_id: str
    files_indexed: int
    chunks_created: int


class AskRequest(BaseModel):
    repository_id: str
    question: str
    top_k: int = Field(default=5, ge=1, le=20)


class SourceReference(BaseModel):
    file_path: str
    start_line: int
    end_line: int
    snippet: str
    score: float


class AskResponse(BaseModel):
    answer: str
    sources: list[SourceReference]
