"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

type DocumentRecord = {
  id: string;
  original_filename: string;
  file_extension: string;
  area?: string | null;
  subject?: string | null;
  source?: string | null;
  language?: string | null;
  status: string;
  duplicate_of?: string | null;
  summary?: string | null;
  keywords?: string | null;
  word_count: number;
  text_length: number;
  page_count?: number | null;
  row_count?: number | null;
  column_count?: number | null;
  created_at: string;
};

type SearchHit = {
  document_id: string;
  chunk_id: string;
  original_filename: string;
  area?: string | null;
  subject?: string | null;
  score: number;
  snippet: string;
};

type AskCitation = {
  document_id: string;
  original_filename: string;
  chunk_id: string;
  snippet: string;
};

type AskResponse = {
  question: string;
  answer: string;
  mode: string;
  citations: AskCitation[];
};

type GraphNode = {
  id: string;
  label: string;
  type: string;
  metadata: Record<string, unknown>;
};

type GraphEdge = {
  id: string;
  source: string;
  target: string;
  relationship: string;
  weight: number;
};

type PositionedGraphNode = GraphNode & {
  x: number;
  y: number;
  labelMode: "always" | "hover";
};

function getGraphNodeClass(type: string) {
  if (["brain", "area", "subject", "document", "entity"].includes(type)) return type;
  return "default";
}

function getRingConfig(type: string) {
  if (type === "brain") return { radiusX: 0, radiusY: 0, labelMode: "always" as const };
  if (type === "area") return { radiusX: 18, radiusY: 16, labelMode: "always" as const };
  if (type === "subject") return { radiusX: 31, radiusY: 26, labelMode: "always" as const };
  if (type === "document") return { radiusX: 42, radiusY: 34, labelMode: "hover" as const };
  if (type === "entity") return { radiusX: 47, radiusY: 39, labelMode: "hover" as const };
  return { radiusX: 45, radiusY: 36, labelMode: "hover" as const };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function layoutGraphNodes(nodes: GraphNode[]): PositionedGraphNode[] {
  const priority: Record<string, number> = { brain: 0, area: 1, subject: 2, document: 3, entity: 4 };
  const sorted = [...nodes].sort((a, b) => {
    const p = (priority[a.type] ?? 9) - (priority[b.type] ?? 9);
    if (p !== 0) return p;
    return a.label.localeCompare(b.label);
  });

  const byType = sorted.reduce<Record<string, GraphNode[]>>((acc, node) => {
    const key = node.type || "default";
    acc[key] = acc[key] || [];
    acc[key].push(node);
    return acc;
  }, {});

  const positioned: PositionedGraphNode[] = [];
  const typeOrder = ["brain", "area", "subject", "document", "entity", "default"];

  for (const type of typeOrder) {
    const group = byType[type] || [];
    const config = getRingConfig(type);

    if (type === "brain") {
      for (const node of group) positioned.push({ ...node, x: 50, y: 50, labelMode: config.labelMode });
      continue;
    }

    const count = Math.max(group.length, 1);
    const angleOffset = type === "area" ? -Math.PI / 2 : type === "subject" ? -Math.PI / 3 : type === "document" ? -Math.PI / 5 : 0;

    group.forEach((node, index) => {
      const angle = angleOffset + (2 * Math.PI * index) / count;
      const wave = count > 12 ? (index % 3) * 2.6 : 0;
      const x = clamp(50 + (config.radiusX + wave) * Math.cos(angle), 4, 96);
      const y = clamp(50 + (config.radiusY + wave) * Math.sin(angle), 6, 94);
      positioned.push({ ...node, x, y, labelMode: config.labelMode });
    });
  }

  const knownTypes = new Set(typeOrder);
  const leftovers = Object.keys(byType).filter((type) => !knownTypes.has(type)).flatMap((type) => byType[type]);
  leftovers.forEach((node, index) => {
    const angle = (2 * Math.PI * index) / Math.max(leftovers.length, 1);
    positioned.push({ ...node, x: clamp(50 + 45 * Math.cos(angle), 4, 96), y: clamp(50 + 36 * Math.sin(angle), 6, 94), labelMode: "hover" });
  });

  return positioned;
}


export default function Home() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [area, setArea] = useState("");
  const [subject, setSubject] = useState("");
  const [source, setSource] = useState("");
  const [uploadMessage, setUploadMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchHit[]>([]);
  const [question, setQuestion] = useState("");
  const [askResponse, setAskResponse] = useState<AskResponse | null>(null);
  const [graph, setGraph] = useState<{ nodes: GraphNode[]; edges: GraphEdge[] }>({ nodes: [], edges: [] });
  const [isGraphOpen, setIsGraphOpen] = useState(true);

  async function refreshDocuments() {
    const response = await fetch(`${API_URL}/api/documents`);
    const data = await response.json();
    setDocuments(data.documents || []);
  }

  async function refreshGraph() {
    const response = await fetch(`${API_URL}/api/graph`);
    const data = await response.json();
    setGraph(data);
  }

  useEffect(() => {
    refreshDocuments();
    refreshGraph();
  }, []);

  const positionedNodes = useMemo(() => layoutGraphNodes(graph.nodes), [graph.nodes]);
  const nodeMap = useMemo(() => new Map(positionedNodes.map((node) => [node.id, node])), [positionedNodes]);
  const visibleEdges = useMemo(
    () => graph.edges.filter((edge) => nodeMap.has(edge.source) && nodeMap.has(edge.target)),
    [graph.edges, nodeMap]
  );

  async function handleUpload(event: FormEvent) {
    event.preventDefault();
    if (!file) {
      setUploadMessage("Choose a file first.");
      return;
    }

    setLoading(true);
    setUploadMessage("Processing file...");

    const formData = new FormData();
    formData.append("file", file);
    if (area) formData.append("area", area);
    if (subject) formData.append("subject", subject);
    if (source) formData.append("source", source);

    try {
      const response = await fetch(`${API_URL}/api/documents/upload`, {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      setUploadMessage(data.message || "Upload completed.");
      setFile(null);
      await refreshDocuments();
      await refreshGraph();
    } catch (error) {
      setUploadMessage("Upload failed. Check if the backend is running.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch(event: FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    const response = await fetch(`${API_URL}/api/search?q=${encodeURIComponent(query)}&semantic=true`);
    const data = await response.json();
    setSearchResults(data.results || []);
  }

  async function handleAsk(event: FormEvent) {
    event.preventDefault();
    if (!question.trim()) return;
    const response = await fetch(`${API_URL}/api/ask?q=${encodeURIComponent(question)}`);
    const data = await response.json();
    setAskResponse(data);
  }

  return (
    <main className="pageShell">
      <section className="heroCard">
        <div>
          <p className="eyebrow">Second Brain · Sprint 4</p>
          <h1>Private knowledge graph with PostgreSQL, pgvector and semantic search.</h1>
          <p className="heroText">
            Upload files, extract knowledge, store chunks in PostgreSQL, generate embeddings, search semantically and ask your knowledge base.
          </p>
        </div>
        <div className="statusPill">Sprint 4 running</div>
      </section>

      <section className="panel brainPanelWide">
        <div className="panelHeader graphHeader">
          <div>
            <h2>Brain Graph</h2>
            <p className="muted">Full-width graph area with visible connections. It can be opened only when you want to inspect the knowledge network.</p>
          </div>
          <div className="graphActions">
            <button type="button" onClick={refreshGraph}>Refresh</button>
            <button type="button" className="secondaryButton" onClick={() => setIsGraphOpen((value) => !value)}>
              {isGraphOpen ? "Close graph" : "Open graph"}
            </button>
          </div>
        </div>
        <div className="graphStats">
          <span>{graph.nodes.length} nodes</span>
          <span>{graph.edges.length} edges</span>
          <span>{visibleEdges.length} visible connections</span>
        </div>
        {isGraphOpen && (
          <div className="graphStage" aria-label="Second Brain knowledge graph visualization">
            <svg className="graphLines" viewBox="0 0 100 100" preserveAspectRatio="none">
              {visibleEdges.map((edge) => {
                const sourceNode = nodeMap.get(edge.source);
                const targetNode = nodeMap.get(edge.target);
                if (!sourceNode || !targetNode) return null;
                return (
                  <line
                    key={edge.id}
                    x1={sourceNode.x}
                    y1={sourceNode.y}
                    x2={targetNode.x}
                    y2={targetNode.y}
                    className={`graphEdge ${edge.relationship.toLowerCase().replace(/_/g, "-")}`}
                  />
                );
              })}
            </svg>
            {positionedNodes.map((node) => (
              <div
                key={node.id}
                className={`graphNode ${getGraphNodeClass(node.type)} ${node.labelMode === "always" ? "labelAlways" : "labelHover"}`}
                style={{ left: `${node.x}%`, top: `${node.y}%` }}
                title={`${node.label} · ${node.type}`}
              >
                <span>{node.label.length > 32 ? `${node.label.slice(0, 32)}...` : node.label}</span>
              </div>
            ))}
          </div>
        )}
        <div className="graphLegend">
          <span><i className="legendDot brain" /> Brain</span>
          <span><i className="legendDot area" /> Area</span>
          <span><i className="legendDot subject" /> Subject</span>
          <span><i className="legendDot document" /> Document</span>
          <span><i className="legendDot entity" /> Entity</span>
        </div>
      </section>

      <section className="grid twoColumns">
        <form className="panel" onSubmit={handleUpload}>
          <h2>Upload content</h2>
          <p className="muted">PDF, MD, TXT, CSV, XLSX and XLS.</p>
          <label className="fileDrop">
            <input
              type="file"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
              accept=".pdf,.md,.txt,.csv,.xlsx,.xls"
            />
            <span>{file ? file.name : "Choose file"}</span>
          </label>
          <div className="formRow">
            <input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Area, optional" />
            <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject, optional" />
          </div>
          <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source, optional" />
          <button disabled={loading}>{loading ? "Processing..." : "Upload and process"}</button>
          {uploadMessage && <p className="message">{uploadMessage}</p>}
        </form>

        <section className="panel brainSummaryPanel">
          <h2>Graph Structure</h2>
          <p className="muted">The graph API is active and feeds the full-width Brain Graph above.</p>
          <div className="graphStats stackedStats">
            <span>{graph.nodes.length} total nodes</span>
            <span>{graph.edges.length} total edges</span>
            <span>{graph.nodes.filter((node) => node.type === "document").length} documents</span>
            <span>{graph.nodes.filter((node) => node.type === "entity").length} entities</span>
          </div>
        </section>
      </section>

      <section className="grid twoColumns">
        <form className="panel" onSubmit={handleSearch}>
          <h2>Semantic Search</h2>
          <p className="muted">Uses pgvector over document chunks. Without an API key, it uses local deterministic embeddings.</p>
          <div className="searchRow">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your knowledge..." />
            <button>Search</button>
          </div>
          <div className="resultsList">
            {searchResults.map((result) => (
              <article key={result.chunk_id} className="resultCard">
                <strong>{result.original_filename}</strong>
                <small>{result.area || "No area"} · {result.subject || "No subject"} · score {result.score.toFixed(3)}</small>
                <p>{result.snippet}</p>
              </article>
            ))}
          </div>
        </form>

        <form className="panel" onSubmit={handleAsk}>
          <h2>Ask My Brain</h2>
          <p className="muted">Retrieves relevant chunks and answers with local extractive mode or optional LLM mode.</p>
          <div className="searchRow">
            <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask a question..." />
            <button>Ask</button>
          </div>
          {askResponse && (
            <article className="answerBox">
              <strong>Mode: {askResponse.mode}</strong>
              <p>{askResponse.answer}</p>
              <h3>Citations</h3>
              {askResponse.citations.map((citation) => (
                <small key={citation.chunk_id}>{citation.original_filename}: {citation.snippet.slice(0, 180)}...</small>
              ))}
            </article>
          )}
        </form>
      </section>

      <section className="panel">
        <div className="panelHeader">
          <div>
            <h2>Documents</h2>
            <p className="muted">Stored in PostgreSQL, with extracted text and chunks.</p>
          </div>
          <button type="button" onClick={refreshDocuments}>Refresh</button>
        </div>
        <div className="documentGrid">
          {documents.map((document) => (
            <article key={document.id} className="documentCard">
              <div className="documentTop">
                <strong>{document.original_filename}</strong>
                <span className={`status ${document.status}`}>{document.status}</span>
              </div>
              <p>{document.summary || "No summary yet."}</p>
              <div className="metaLine">
                <span>{document.area || "Unclassified"}</span>
                <span>{document.subject || "No subject"}</span>
                <span>{document.word_count} words</span>
                {document.page_count ? <span>{document.page_count} pages</span> : null}
              </div>
              {document.keywords && <small>Keywords: {document.keywords}</small>}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
