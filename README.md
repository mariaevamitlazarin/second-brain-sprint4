# 🍏 Eva's test of concept - Second Brain - Sprint 4

> 💡 _A lighthouse for developers, scientists & researchers — small tools that make the everyday a little brighter._

💖 **Welcome!** This is my main public repository: a growing collection of examples and functions to help with your day-to-day work as a **developer**, **scientist**, or **researcher**.

# <span style="color:FF2F92">This second brain (code) organize ideas for AI</span>

> [!note]
> All information is public and the dataset may, in some cases, be fictitious. 


> [!tip]
> Some resources, such as node_modules, need to be downloaded for the deployment to succeed. 



# Second Brain — Sprint 4

Sprint 4 upgrades the prototype from JSON/local registry to a real database architecture:

- FastAPI backend
- PostgreSQL database
- pgvector extension
- SQLAlchemy models
- Chunk storage
- Local deterministic embeddings by default
- Optional OpenAI embeddings and LLM answer synthesis
- Semantic search endpoint
- Ask My Brain endpoint with citations
- Graph API prepared for a professional graph renderer later

**main adds** 
Sprint 4 adds the product's first robust architecture:

```
text id="mnqztk"

1. PostgreSQL
2. pgvector
3. SQLAlchemy
4. Real tables for documents, chunks, entities, and relationships
5. Chunks with embeddings
6. Semantic search
7. Ask My Brain with quotes
8. Local mode without external API
9. Optional mode with OpenAI API
10. Graph API prepared for professional visualization later
```

## 1. Start PostgreSQL + pgvector

From the project root:

```bash
docker compose up -d db
```

Check the container:

```bash
docker ps
```

If you need a full reset:

```bash
docker compose down -v
docker compose up -d db
```

## 2. Start backend

```bash
cd backend
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

> [!note]
> (sorry guys... use google translate from portuguese to english in some sentences)


Open:

```text
http://127.0.0.1:8000/docs
```

Test:

```text
GET /health
```

Expected:

```json
{
  "status": "ok",
  "app": "Second Brain API",
  "database": "postgresql+pgvector"
}
```

## 3. Start frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open:

```text
http://localhost:3000
```

## 4. Test flow

1. Upload a TXT or MD file first.
2. Confirm status = `processed`.
3. Upload a PDF.
4. Confirm page count, summary, keywords and metadata.
5. Search for a term such as `smart cities`, `AI governance`, `finance`, or `healthcare`.
6. Ask a question in Ask My Brain.
7. Open `/api/graph` and confirm nodes and edges exist.
8. Upload the same file again and confirm duplicate detection.

## 5. Optional OpenAI mode

By default, Sprint 4 works without an external API key. It uses deterministic local embeddings and extractive answers.

To enable external AI behavior, edit `backend/.env`:

```env
OPENAI_API_KEY=your_api_key_here
```

When configured, the backend attempts to use OpenAI for embeddings and synthesized Ask My Brain responses. If the external call fails, the system falls back to local behavior.

## 6. Main endpoints

```text
GET  /health
GET  /api/documents
POST /api/documents/upload
GET  /api/documents/{document_id}
GET  /api/documents/{document_id}/text
POST /api/documents/{document_id}/reprocess
GET  /api/search?q=smart cities&semantic=true
GET  /api/ask?q=What does my brain say about smart cities?
GET  /api/graph
```

## 7. Architecture

```text
Frontend Next.js
    ↓
FastAPI backend
    ↓
PostgreSQL + pgvector
    ↓
Documents, chunks, entities, relationships
    ↓
Semantic search + Ask My Brain + Graph API
```

## 8. What changed from Sprint 3

Sprint 3 used local files and heuristic logic. Sprint 4 introduces a real persistence layer:

- documents table
- document_chunks table
- entities table
- document_relationships table
- vector column in document_chunks

This is the foundation for Sprint 5:

- professional Brain Graph with Cytoscape.js or Sigma.js
- manual taxonomy editor
- better document version control
- richer LLM summaries and citations
- authentication


# To RUN

Starting from the project's core:
```bash
cd ˜/second-brain-sprint4
docker compose up -d db
```

After...

```bash
cd backend
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Sprint 4 it's READY!!!!




## How RUN

From main project:

```bash id="gxzcqm"
cd ˜/second-brain-sprint4
docker compose up -d db
```

Depois backend:

```bash id="e3i5ez"
cd backend
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Open:

```text id="bqg0gt"
http://127.0.0.1:8000/docs
```

test:

```text id="7wvlp5"
GET /health
```

Expected:

```json id="xbk4n1"
{
  "status": "ok",
  "app": "Second Brain API",
  "database": "postgresql+pgvector"
}
```

Frontend:

```bash id="j8n8z0"
cd /Users/mariaevalazarin/Projects/class_project/second-brain-sprint4/frontend
npm install
npm run dev
```

Open:

```text id="a6elpc"
http://localhost:3000
```

## Suggested sequence to test:

```text id="qo5m2b"
1. Start the database using Docker
2. Run the backend
3. Confirm /health
4. Run the frontend
5. Upload a TXT or MD file
6. Upload a PDF
7. Search for smart cities, AI governance, finance, or healthcare
8. Test Ask My Brain
9. Check /api/graph
10. Upload the same file again to validate for duplicates
```

>[!tip]
>The Sprint 4 start with a clean database. It doesn't automatically migrate data from previous sprints. This is better at this point because we've now changed the structural basis of the system. And the subjects- such as 'smart cities', 'AI governance', 'finance', or 'healthcare'- were topics that I was using in my content and context tests.


# To intall Docker (MacOS)
(sorry guys... use google translate from portuguese to english)

## 1. Finalize o processo suspenso

No terminal atual, rode:

```bash
jobs
```

Se aparecer algo como:

```bash
[1]  + suspended  uvicorn app.main:app --reload --port 8000
```

Mate o processo:

```bash
kill %1
```

Se quiser conferir:

```bash
jobs
```

Agora deve estar limpo.

---

## 2. Verifique se o Docker existe no Mac

Rode:

```bash
ls /Applications | grep Docker
```

### Se aparecer `Docker.app`

Abra o Docker:

```bash
open -a Docker
```

Espere o Docker Desktop iniciar completamente. Depois teste:

```bash
docker --version
docker compose version
```

Se funcionar, volte para a raiz do projeto:

```bash
cd /Users/mariaevalazarin/projects/class_project/second-brain-sprint4
docker compose up -d db
```

---

## 3. Se não aparecer `Docker.app`

Instale com Homebrew:

```bash
brew install --cask docker
```

Depois abra:

```bash
open -a Docker
```

Espere o Docker Desktop iniciar e rode:

```bash
docker --version
docker compose version
```

Depois suba o banco:

```bash
cd /Users/mariaevalazarin/projects/class_project/second-brain-sprint4
docker compose up -d db
```

---

## 4. Quando o banco subir

Confira:

```bash
docker compose ps
```

O esperado é algo parecido com:

```text
db   running   0.0.0.0:5432->5432/tcp
```

Então rode o backend:

```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload --port 8000
```



