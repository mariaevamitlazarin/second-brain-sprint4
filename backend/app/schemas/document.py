from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel


class EntityRead(BaseModel):
    id: str
    label: str
    entity_type: str
    occurrences: int
    confidence: float

    class Config:
        orm_mode = True


class ChunkRead(BaseModel):
    id: str
    document_id: str
    chunk_index: int
    text: str
    word_count: int

    class Config:
        orm_mode = True


class DocumentRead(BaseModel):
    id: str
    original_filename: str
    stored_filename: Optional[str]
    file_extension: str
    mime_type: Optional[str]
    size_bytes: int
    sha256: str
    area: Optional[str]
    subject: Optional[str]
    source: Optional[str]
    language: Optional[str]
    status: str
    duplicate_of: Optional[str]
    summary: Optional[str]
    keywords: Optional[str]
    word_count: int
    text_length: int
    page_count: Optional[int]
    row_count: Optional[int]
    column_count: Optional[int]
    sheet_names: Optional[str]
    created_at: datetime
    updated_at: datetime

    class Config:
        orm_mode = True


class DocumentDetail(DocumentRead):
    entities: List[EntityRead] = []


class UploadResponse(BaseModel):
    document: DocumentRead
    is_duplicate: bool
    message: str


class DocumentListResponse(BaseModel):
    total: int
    documents: List[DocumentRead]


class ExtractedTextResponse(BaseModel):
    document_id: str
    original_filename: str
    text: str


class ReprocessResponse(BaseModel):
    document_id: str
    status: str
    message: str
