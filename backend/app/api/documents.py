import os
import uuid
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.document import Document, DocumentChunk, Entity
from app.schemas.document import (
    DocumentDetail,
    DocumentListResponse,
    DocumentRead,
    ExtractedTextResponse,
    ReprocessResponse,
    UploadResponse,
)
from app.services.chunking import chunk_text, count_words, normalize_text
from app.services.embeddings import embed_text
from app.services.extraction import ExtractionError, extract_text
from app.services.intelligence import (
    classify_area_subject,
    detect_language,
    extract_entities,
    extract_keywords,
    summarize_text,
)
from app.services.relationships import refresh_relationships
from app.services.storage import read_extracted_text, save_extracted_text, save_upload_file

router = APIRouter(prefix="/documents", tags=["documents"])


def _process_document(db: Session, document: Document, file_path: str) -> Document:
    try:
        raw_text, metadata = extract_text(file_path, document.file_extension)
        text = normalize_text(raw_text)
        language = detect_language(text)

        suggested_area, suggested_subject = classify_area_subject(text)
        if not document.area:
            document.area = suggested_area
        if not document.subject:
            document.subject = suggested_subject

        keywords = extract_keywords(text)
        entities = extract_entities(text)
        chunks = chunk_text(text)

        document.language = language
        document.summary = summarize_text(text)
        document.keywords = ", ".join(keywords)
        document.word_count = count_words(text)
        document.text_length = len(text)
        document.page_count = metadata.get("page_count")
        document.row_count = metadata.get("row_count")
        document.column_count = metadata.get("column_count")
        document.sheet_names = metadata.get("sheet_names")
        document.status = "processed"
        document.updated_at = datetime.utcnow()

        db.query(DocumentChunk).filter(DocumentChunk.document_id == document.id).delete()
        db.query(Entity).filter(Entity.document_id == document.id).delete()
        db.flush()

        for index, chunk in enumerate(chunks):
            db.add(DocumentChunk(
                id=str(uuid.uuid4()),
                document_id=document.id,
                chunk_index=index,
                text=chunk,
                word_count=count_words(chunk),
                embedding=embed_text(chunk),
            ))

        for entity in entities:
            db.add(Entity(
                id=str(uuid.uuid4()),
                document_id=document.id,
                label=entity["label"],
                entity_type=entity["entity_type"],
                occurrences=entity["occurrences"],
                confidence=entity["confidence"],
            ))

        save_extracted_text(document.id, text)
        db.add(document)
        db.commit()
        db.refresh(document)
        refresh_relationships(db, document)
        db.refresh(document)
        return document

    except ExtractionError as exc:
        document.status = "failed"
        document.summary = str(exc)
        document.updated_at = datetime.utcnow()
        db.add(document)
        db.commit()
        db.refresh(document)
        return document


@router.post("/upload", response_model=UploadResponse)
def upload_document(
    file: UploadFile = File(...),
    area: Optional[str] = Form(default=None),
    subject: Optional[str] = Form(default=None),
    source: Optional[str] = Form(default=None),
    db: Session = Depends(get_db),
):
    file_path, stored_filename, size_bytes, sha256 = save_upload_file(file)
    extension = os.path.splitext(file.filename or "")[1].lower().replace(".", "") or "bin"

    existing = db.query(Document).filter(
        Document.sha256 == sha256,
        Document.status != "duplicate",
    ).first()

    document = Document(
        id=str(uuid.uuid4()),
        original_filename=file.filename or stored_filename,
        stored_filename=stored_filename,
        file_extension=extension,
        mime_type=file.content_type,
        size_bytes=size_bytes,
        sha256=sha256,
        area=area,
        subject=subject,
        source=source,
        status="duplicate" if existing else "uploaded",
        duplicate_of=existing.id if existing else None,
    )
    db.add(document)
    db.commit()
    db.refresh(document)

    if existing:
        return UploadResponse(
            document=document,
            is_duplicate=True,
            message="Exact duplicate detected. The file was registered but not reprocessed.",
        )

    document = _process_document(db, document, file_path)
    return UploadResponse(
        document=document,
        is_duplicate=False,
        message="File uploaded and processed successfully.",
    )


@router.get("", response_model=DocumentListResponse)
def list_documents(db: Session = Depends(get_db)):
    documents = db.query(Document).order_by(Document.created_at.desc()).all()
    return DocumentListResponse(total=len(documents), documents=documents)


@router.get("/{document_id}", response_model=DocumentDetail)
def get_document(document_id: str, db: Session = Depends(get_db)):
    document = db.query(Document).filter(Document.id == document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    return document


@router.get("/{document_id}/text", response_model=ExtractedTextResponse)
def get_document_text(document_id: str, db: Session = Depends(get_db)):
    document = db.query(Document).filter(Document.id == document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    return ExtractedTextResponse(
        document_id=document.id,
        original_filename=document.original_filename,
        text=read_extracted_text(document.id),
    )


@router.post("/{document_id}/reprocess", response_model=ReprocessResponse)
def reprocess_document(document_id: str, db: Session = Depends(get_db)):
    document = db.query(Document).filter(Document.id == document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    if document.status == "duplicate":
        return ReprocessResponse(
            document_id=document.id,
            status=document.status,
            message="Duplicate documents are not reprocessed. Reprocess the original document instead.",
        )

    if not document.stored_filename:
        raise HTTPException(status_code=400, detail="Document has no stored file")

    from app.core.config import get_settings
    settings = get_settings()
    file_path = os.path.join(settings.upload_dir, document.stored_filename)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Stored file not found")

    _process_document(db, document, file_path)
    return ReprocessResponse(
        document_id=document.id,
        status=document.status,
        message="Document reprocessed successfully.",
    )
