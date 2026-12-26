"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import {
  ArrowUp,
  BookOpen,
  BrainCircuit,
  Check,
  ChevronDown,
  CircleHelp,
  Database,
  FlaskConical,
  Globe2,
  LoaderCircle,
  Plus,
  Search,
  Sparkles,
  Telescope,
  X,
} from "lucide-react";
import { AssistantMarkdown } from "@/components/intelligence/assistant-markdown";

type AssistantSource = {
  title: string;
  uri: string;
};

type Message = {
  id: number;
  role: "user" | "assistant";
  content: string;
  sources?: AssistantSource[];
  think?: boolean;
  truncated?: boolean;
  fallbackUsed?: boolean;
  searchUnavailable?: boolean;
  model?: string;
  engine?: "nebula" | "gemini";
  knowledgeCount?: number;
};

type LiteraturePaper = {
  id: string;
  arxivId: string;
  title: string;
  authors: string[];
  abstract: string;
  published: string;
  updated: string;
  journalReference: string | null;
  doi: string | null;
  absUrl: string;
  pdfUrl: string;
  primaryCategory: string | null;
  categories: string[];
};

type LiteratureResponse = {
  success: boolean;
  query: string;
  page: number;
  pageSize: number;
  totalResults: number;
  hasMore: boolean;
  source: string;
  retrievedAt: string;
  results: LiteraturePaper[];
};

const prompts = [
  {
    icon: BookOpen,
    label: "Explain a difficult concept",
    prompt: "Explain the physics of black-hole accretion disks from first principles. Build the explanation progressively, define the important quantities, include the relevant equations, give a worked example where useful, and distinguish established results from open questions.",
  },
  {
    icon: Telescope,
    label: "Design an observation",
    prompt: "Help me design a practical astronomical observing plan. Identify the information required, explain how to calculate target visibility and field of view, then provide a step-by-step plan. Do not invent my location, equipment or sky conditions.",
  },
  {
    icon: Database,
    label: "Analyse scientific data",
    prompt: "Give me a rigorous workflow for analysing an astronomical dataset. Explain data quality checks, units, assumptions, statistical methods, uncertainty propagation, visualisation and reproducibility. Ask only for missing information that materially changes the method.",
  },
  {
    icon: FlaskConical,
    label: "Build a research proposal",
    prompt: "Help me turn an astronomy topic into a research-ready proposal. Develop a testable research question, hypothesis, objectives, dataset requirements, methodology, validation plan, expected outputs, confounders, limitations and a realistic work plan.",
  },
];

function validSource(source: AssistantSource) {
  try {
    const url = new URL(source.uri);
    return (url.protocol === "https:" || url.protocol === "http:") && source.title.trim().length > 0;
  } catch {
    return false;
  }
}

export function ResearchAssistant() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [context, setContext] = useState("");
  const [contextOpen, setContextOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [think, setThink] = useState(false);
  const [engine, setEngine] = useState<"nebula" | "gemini">("nebula");
  const [webSearch, setWebSearch] = useState(true);
  const [nebulaStatus, setNebulaStatus] = useState<{
    configured: boolean;
    connected: boolean;
    checked: boolean;
    model?: string;
  }>({ configured: false, connected: false, checked: false });
  const [literatureOpen, setLiteratureOpen] = useState(false);
  const [paperQuery, setPaperQuery] = useState("");
  const [paperSort, setPaperSort] = useState<"relevance" | "submittedDate">("relevance");
  const [papers, setPapers] = useState<LiteraturePaper[]>([]);
  const [paperLoading, setPaperLoading] = useState(false);
  const [paperError, setPaperError] = useState("");
  const [paperTotal, setPaperTotal] = useState(0);
  const [paperPage, setPaperPage] = useState(1);
  const [paperHasMore, setPaperHasMore] = useState(false);
  const [paperSearchPerformed, setPaperSearchPerformed] = useState(false);
  const [addedPaperIds, setAddedPaperIds] = useState<string[]>([]);
  const [copiedMessageId, setCopiedMessageId] = useState<number | null>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  useEffect(() => {
    let active = true;
    const refreshNebulaStatus = async () => {
      try {
        const response = await fetch("/api/assistant/status", { cache: "no-store" });
        if (!response.ok) return;
        const status = await response.json() as {
          configured?: boolean;
          connected?: boolean;
          model?: string;
          engine?: "nebula" | "gemini";
          knowledgeCount?: number;
        };
        if (active) {
          setNebulaStatus({
            configured: Boolean(status.configured),
            connected: Boolean(status.connected),
            checked: true,
            model: status.model,
          });
        }
      } catch {
        if (active) setNebulaStatus((current) => ({ ...current, connected: false, checked: true }));
      }
    };
    void refreshNebulaStatus();
    const timer = window.setInterval(refreshNebulaStatus, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = input.trim();
    if (!question || sending) return;

    const userMessage: Message = {
      id: Date.now() * 2,
      role: "user",
      content: question,
    };
    const assistantId = userMessage.id + 1;
    const conversation = [...messages, userMessage].slice(-16).map((message) => ({
      role: message.role,
      content: message.content,
    }));

    setMessages((current) => [
      ...current,
      userMessage,
      { id: assistantId, role: "assistant", content: "", think, engine },
    ]);
    setInput("");
    setError("");
    setSending(true);
    if (textareaRef.current) textareaRef.current.style.height = "auto";

    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/x-ndjson",
        },
        body: JSON.stringify({
          message: question,
          history: conversation,
          context: context.trim(),
          think,
          webSearch,
          engine,
        }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(payload.error || "The research assistant could not respond.");
      }
      if (!response.body) {
        throw new Error("The response stream was unavailable. Please retry.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let streamError = "";
      let receivedDone = false;

      const handleLine = (line: string) => {
        if (!line.trim()) return;
        let event: {
          type?: string;
          text?: string;
          error?: string;
          sources?: AssistantSource[];
          finishReason?: string | null;
          fallbackUsed?: boolean;
          webSearchRequested?: boolean;
          webSearchAvailable?: boolean;
          model?: string;
          engine?: "nebula" | "gemini";
          knowledgeCount?: number;
        };
        try {
          event = JSON.parse(line) as typeof event;
        } catch {
          streamError = "The assistant returned an unreadable stream event. Please retry.";
          return;
        }

        if (event.type === "delta" && typeof event.text === "string") {
          setMessages((current) => current.map((message) =>
            message.id === assistantId
              ? { ...message, content: message.content + event.text }
              : message
          ));
        } else if (event.type === "sources" && Array.isArray(event.sources)) {
          const sources = event.sources.filter(validSource);
          setMessages((current) => current.map((message) =>
            message.id === assistantId ? { ...message, sources } : message
          ));
        } else if (event.type === "status") {
          setMessages((current) => current.map((message) =>
            message.id === assistantId
              ? {
                  ...message,
                  fallbackUsed: Boolean(event.fallbackUsed),
                  searchUnavailable: Boolean(event.webSearchRequested && !event.webSearchAvailable),
                  model: event.model,
                  engine: event.engine === "gemini" ? "gemini" : "nebula",
                  knowledgeCount: typeof event.knowledgeCount === "number" ? event.knowledgeCount : undefined,
                }
              : message
          ));
        } else if (event.type === "error") {
          streamError = event.error || "The AI response stream failed.";
        } else if (event.type === "done") {
          receivedDone = true;
          if (event.finishReason === "MAX_TOKENS") {
            setMessages((current) => current.map((message) =>
              message.id === assistantId ? { ...message, truncated: true } : message
            ));
          }
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) handleLine(line);
        if (done) break;
      }
      if (buffer.trim()) handleLine(buffer);

      if (streamError) throw new Error(streamError);
      if (!receivedDone) {
        throw new Error("The connection ended before SKYTRACE AI completed its answer. Please retry.");
      }
    } catch (cause) {
      // Keep the failed question in the composer so a demo operator can retry
      // without retyping it or losing the research prompt.
      setMessages((current) => current.filter((message) =>
        message.id !== assistantId && message.id !== userMessage.id
      ));
      setInput(question);
      setError(cause instanceof Error
        ? cause.message
        : "The research service could not complete this answer. Your question is ready to retry.");
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  }

  function startNewConversation() {
    if (sending) return;
    setMessages([]);
    setInput("");
    setContext("");
    setContextOpen(false);
    setAddedPaperIds([]);
    setError("");
    setThink(false);
    setEngine("nebula");
    textareaRef.current?.focus();
  }

  async function runLiteratureSearch(targetPage = 1, sortOverride = paperSort) {
    const query = paperQuery.trim();
    if (query.length < 2 || paperLoading) return;

    setPaperLoading(true);
    setPaperError("");
    setPaperSearchPerformed(true);

    try {
      const params = new URLSearchParams({
        q: query,
        page: String(targetPage),
        sort: sortOverride,
      });
      const response = await fetch("/api/research/papers?" + params.toString(), {
        cache: "no-store",
      });
      const payload = await response.json() as LiteratureResponse & { error?: string };

      if (!response.ok) {
        throw new Error(payload.error || "The arXiv literature search could not be completed.");
      }

      setPapers(Array.isArray(payload.results) ? payload.results : []);
      setPaperTotal(payload.totalResults ?? 0);
      setPaperPage(payload.page ?? targetPage);
      setPaperHasMore(Boolean(payload.hasMore));
    } catch (cause) {
      setPapers([]);
      setPaperTotal(0);
      setPaperHasMore(false);
      setPaperError(cause instanceof Error ? cause.message : "Unable to retrieve literature records.");
    } finally {
      setPaperLoading(false);
    }
  }

  function submitLiteratureSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runLiteratureSearch(1);
  }

  function addPaperToContext(paper: LiteraturePaper) {
    const marker = "arXiv: " + paper.arxivId;
    setContextOpen(true);

    if (context.includes(marker)) {
      setAddedPaperIds((current) => current.includes(paper.id) ? current : [...current, paper.id]);
      return;
    }

    const record = [
      "[LITERATURE RECORD]",
      marker,
      "Title: " + paper.title,
      "Authors: " + paper.authors.join(", "),
      "Submitted: " + paper.published,
      "Updated: " + paper.updated,
      "Journal reference supplied by arXiv: " + (paper.journalReference || "None supplied"),
      "DOI: " + (paper.doi || "Not supplied"),
      "Primary category: " + (paper.primaryCategory || "Not supplied"),
      "Record: " + paper.absUrl,
      "Abstract: " + paper.abstract,
    ].join("\n");

    const combined = [context.trim(), record].filter(Boolean).join("\n\n");
    if (combined.length > 12000) {
      setPaperError("Your research context has reached its 12,000-character limit. Shorten the existing context before adding this record.");
      return;
    }

    setContext(combined);
    setAddedPaperIds((current) => current.includes(paper.id) ? current : [...current, paper.id]);
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  async function copyAnswer(message: Message) {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedMessageId(message.id);
      window.setTimeout(() => setCopiedMessageId((current) => current === message.id ? null : current), 1600);
    } catch {
      setError("The browser did not allow copying this answer. Select the text and copy it manually.");
    }
  }

  return (
    <div className="st-research-chat">
      <header className="st-chat-header">
        <div className="st-chat-header__identity">
          <div className="st-chat-header__avatar"><BrainCircuit size={19} /></div>
          <div>
            <h1>Research Assistant</h1>
            <p>SKYTRACE INTELLIGENCE <span /> SCIENTIFIC WORKSPACE</p>
          </div>
        </div>
        <div className="st-chat-header__actions">
          <div className="st-chat-engine-switch" role="group" aria-label="Choose research engine">
            <button
              type="button"
              className={"st-chat-engine-option" + (engine === "nebula" ? " is-active" : "")}
              onClick={() => setEngine("nebula")}
              aria-pressed={engine === "nebula"}
            >
              <Sparkles size={14} />
              <span>NEBULA</span>
              <small>{!nebulaStatus.checked ? "LOCAL · CHECKING" : nebulaStatus.connected ? "LOCAL · READY" : nebulaStatus.configured ? "LOCAL · OFFLINE" : "LOCAL · SETUP"}</small>
            </button>
            <button
              type="button"
              className={"st-chat-engine-option" + (engine === "gemini" ? " is-active" : "")}
              onClick={() => setEngine("gemini")}
              aria-pressed={engine === "gemini"}
            >
              <Globe2 size={14} />
              <span>GEMINI 3</span>
              <small>ONLINE</small>
            </button>
          </div>
          <button type="button" className="st-chat-new" onClick={startNewConversation} disabled={sending}>
            <Plus size={15} /> New chat
          </button>
        </div>
      </header>

      {engine === "nebula" && nebulaStatus.checked && !nebulaStatus.connected && (
        <div className="st-chat-engine-notice">
          <div className="st-chat-engine-notice__mark"><Sparkles size={16} /></div>
          <div>
            <strong>NEBULA is being connected to this workspace</strong>
            <p>The local model server is not online yet. No Gemini API call will be made in NEBULA mode. Select Gemini 3 for an optional online session, or start the private NEBULA inference server.</p>
          </div>
          <button type="button" onClick={() => setEngine("gemini")}>Use Gemini 3</button>
        </div>
      )}

      <div className="st-chat-main">
        <div className="st-chat-transcript" ref={transcriptRef} aria-live="polite">
          {messages.length === 0 ? (
            <div className="st-chat-welcome">
              <div className="st-chat-welcome__symbol"><Sparkles size={22} /></div>
              <p className="st-chat-eyebrow">ASTRONOMY · PHYSICS · RESEARCH</p>
              <h2>What are we<br /><em>investigating today?</em></h2>
              <p className="st-chat-welcome__description">
                Your space-science research partner. Ask, investigate, calculate and explore. NEBULA is the local-first engine; select Gemini 3 only when you want the optional online research engine.
              </p>
              <div className="st-chat-prompts">
                {prompts.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      type="button"
                      className="st-chat-prompt"
                      key={item.label}
                      onClick={() => {
                        setInput(item.prompt);
                        textareaRef.current?.focus();
                      }}
                    >
                      <Icon size={17} />
                      <span>{item.label}</span>
                      <ArrowUp size={13} />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="st-chat-messages">
              {messages.map((message) => (
                <article
                  key={message.id}
                  className={"st-chat-message st-chat-message--" + message.role}
                >
                  {message.role === "assistant" ? (
                    <div className="st-chat-message__avatar"><BrainCircuit size={17} /></div>
                  ) : null}
                  <div className="st-chat-message__body">
                    <div className="st-chat-message__meta">
                      <strong>{message.role === "assistant" ? "SKYTRACE" : "YOU"}</strong>
                      {message.role === "assistant" && message.engine === "nebula" && message.knowledgeCount !== undefined && (
                        <span className="st-chat-tag">{message.knowledgeCount} LOCAL SOURCES</span>
                      )}
                      {message.role === "assistant" && message.think && <span className="st-chat-tag st-chat-tag--think">THINK · HIGH</span>}
                      {message.role === "assistant" && message.fallbackUsed && <span className="st-chat-tag st-chat-tag--fallback">BACKUP MODEL</span>}
                      {message.role === "assistant" && message.content && <button type="button" onClick={() => void copyAnswer(message)} className="st-chat-copy">{copiedMessageId === message.id ? <Check size={13} /> : <span>Copy</span>}{copiedMessageId === message.id ? "Copied" : ""}</button>}
                    </div>
                    {message.role === "user" ? (
                      <div className="st-chat-user-text">{message.content}</div>
                    ) : message.content ? (
                      <>
                        <AssistantMarkdown content={message.content} />
                        {message.fallbackUsed && (
                          <p className="st-chat-fallback-note">
                            The primary AI model was busy, so SKYTRACE completed this answer with its backup model.
                          </p>
                        )}
                        {message.searchUnavailable && (
                          <p className="st-chat-fallback-note">
                            Live web search was unavailable for this response. This answer is not web-grounded; verify important claims against primary sources.
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="st-chat-live-status"><LoaderCircle size={15} className="st-chat-spinner" /> {message.think ? "Thinking through the research problem…" : "Preparing a research answer…"}</div>
                    )}
                    {message.truncated && (
                      <p className="st-chat-truncated">The provider reached its output limit. Ask “continue” to carry on from this point.</p>
                    )}
                    {message.sources && message.sources.length > 0 && (
                      <div className="st-chat-sources">
                        <div className="st-chat-sources__title"><Globe2 size={13} /> SOURCES USED</div>
                        <div className="st-chat-sources__list">
                          {message.sources.map((source, index) => (
                            <a key={source.uri} href={source.uri} target="_blank" rel="noreferrer">
                              <span>{index + 1}</span>
                              <strong>{source.title}</strong>
                              <span className="st-chat-source-arrow">↗</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              ))}
              {sending && messages[messages.length - 1]?.content && (
                <div className="st-chat-streaming"><span /> Generating response</div>
              )}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {error && (
          <div className="st-chat-error" role="alert">
            <CircleHelp size={15} />
            <span>{error}</span>
            {input.trim() && (
              <button
                type="button"
                className="st-chat-error__retry"
                onClick={() => {
                  setError("");
                  textareaRef.current?.form?.requestSubmit();
                }}
              >
                Try again
              </button>
            )}
            <button type="button" onClick={() => setError("")} aria-label="Dismiss error"><X size={14} /></button>
          </div>
        )}

        <section className="st-chat-tools">
          <div className="st-chat-tool-row">
            <button
              type="button"
              className={"st-chat-tool" + (think ? " is-active" : "")}
              onClick={() => setThink((value) => !value)}
              aria-pressed={think}
              title="Use high reasoning for complex, multi-step research questions"
            >
              <BrainCircuit size={15} />
              <span>Think</span>
              <small>{think ? "HIGH" : "OFF"}</small>
            </button>
            {engine === "gemini" ? (
              <button
                type="button"
                className={"st-chat-tool" + (webSearch ? " is-active" : "")}
                onClick={() => setWebSearch((value) => !value)}
                aria-pressed={webSearch}
                title="Use Google Search grounding for this Gemini 3 conversation"
              >
                <Globe2 size={15} />
                <span>Live web</span>
                <small>{webSearch ? "ON" : "OFF"}</small>
              </button>
            ) : (
              <span className="st-chat-local-note">
                <Sparkles size={14} /> LOCAL MODEL · NO GEMINI API REQUIRED
              </span>
            )}
            <button
              type="button"
              className={"st-chat-tool" + (contextOpen ? " is-active" : "")}
              onClick={() => setContextOpen((value) => !value)}
              aria-expanded={contextOpen}
            >
              <Database size={15} />
              <span>Attach context</span>
              <small>{context.trim() ? "ADDED" : "OPTIONAL"}</small>
              <ChevronDown size={13} className={contextOpen ? "is-open" : ""} />
            </button>
            <button
              type="button"
              className={"st-chat-tool" + (literatureOpen ? " is-active" : "")}
              onClick={() => setLiteratureOpen((value) => !value)}
              aria-expanded={literatureOpen}
            >
              <BookOpen size={15} />
              <span>Literature search</span>
              <ChevronDown size={13} className={literatureOpen ? "is-open" : ""} />
            </button>
          </div>

          {contextOpen && (
            <div className="st-chat-context">
              <div className="st-chat-context__heading">
                <div><strong>Research context</strong><span>Evidence supplied by you is passed with your next question.</span></div>
                <span>{context.length.toLocaleString()} / 12,000</span>
              </div>
              <textarea
                value={context}
                onChange={(event) => setContext(event.target.value)}
                maxLength={12000}
                rows={4}
                placeholder="Paste a paper excerpt, catalogue row, observation log, measurements or methodology…"
                aria-label="Research context"
              />
            </div>
          )}

          {literatureOpen && (
            <div className="st-chat-literature">
              <div className="st-chat-literature__intro">
                <div><strong>Search astronomy literature</strong><span>Discover arXiv records and attach abstracts to your conversation.</span></div>
                <span>ARXIV · METADATA + ABSTRACTS</span>
              </div>
              <form className="st-chat-literature__form" onSubmit={submitLiteratureSearch}>
                <label className="sr-only" htmlFor="literature-query">Search astronomy literature</label>
                <input
                  id="literature-query"
                  type="search"
                  value={paperQuery}
                  onChange={(event) => setPaperQuery(event.target.value)}
                  placeholder="Exoplanet atmospheres, gravitational waves, stellar evolution…"
                  minLength={2}
                  maxLength={160}
                />
                <label className="sr-only" htmlFor="literature-sort">Sort results</label>
                <select
                  id="literature-sort"
                  value={paperSort}
                  onChange={(event) => {
                    const nextSort = event.target.value as "relevance" | "submittedDate";
                    setPaperSort(nextSort);
                    if (paperSearchPerformed && paperQuery.trim().length >= 2) void runLiteratureSearch(1, nextSort);
                  }}
                >
                  <option value="relevance">Most relevant</option>
                  <option value="submittedDate">Newest</option>
                </select>
                <button type="submit" disabled={paperLoading || paperQuery.trim().length < 2}>
                  {paperLoading ? <LoaderCircle size={14} className="st-chat-spinner" /> : <Search size={14} />}
                  {paperLoading ? "Searching" : "Search papers"}
                </button>
              </form>
              {paperError && <p className="st-chat-literature__error" role="alert">{paperError}</p>}
              {paperLoading && <p className="st-chat-literature__status"><LoaderCircle size={14} className="st-chat-spinner" /> Retrieving records from arXiv…</p>}
              {!paperLoading && paperSearchPerformed && papers.length === 0 && !paperError && (
                <p className="st-chat-literature__status">No records were returned. Try a broader phrase.</p>
              )}
              {papers.length > 0 && (
                <div className="st-chat-paper-list">
                  <div className="st-chat-paper-list__heading">{paperTotal.toLocaleString()} MATCHING RECORDS · PAGE {paperPage}</div>
                  {papers.map((paper) => (
                    <article key={paper.id} className="st-chat-paper">
                      <div className="st-chat-paper__meta">
                        <span>{paper.primaryCategory || "ARXIV"}</span>
                        <span>{paper.published.slice(0, 10)}</span>
                      </div>
                      <h3>{paper.title}</h3>
                      <p>{paper.authors.slice(0, 5).join(", ")}{paper.authors.length > 5 ? " et al." : ""}</p>
                      <div className="st-chat-paper__abstract">{paper.abstract}</div>
                      <div className="st-chat-paper__actions">
                        <a href={paper.absUrl} target="_blank" rel="noreferrer">Open arXiv record ↗</a>
                        <a href={paper.pdfUrl} target="_blank" rel="noreferrer">PDF ↗</a>
                        <button type="button" onClick={() => addPaperToContext(paper)} disabled={addedPaperIds.includes(paper.id)}>
                          {addedPaperIds.includes(paper.id) ? <Check size={12} /> : <Plus size={12} />}
                          {addedPaperIds.includes(paper.id) ? "Added to context" : "Add to context"}
                        </button>
                      </div>
                    </article>
                  ))}
                  <div className="st-chat-paper-pagination">
                    <button type="button" disabled={paperLoading || paperPage <= 1} onClick={() => void runLiteratureSearch(paperPage - 1)}>Previous</button>
                    <span>Page {paperPage}</span>
                    <button type="button" disabled={paperLoading || !paperHasMore} onClick={() => void runLiteratureSearch(paperPage + 1)}>Next</button>
                  </div>
                </div>
              )}
              <p className="st-chat-literature__note">arXiv records may be preprints. The assistant receives the metadata and abstract you attach, not the complete paper. Check the publisher record for publication and peer-review details.</p>
            </div>
          )}
        </section>

        <form className="st-chat-composer" onSubmit={submit}>
          <label className="sr-only" htmlFor="assistant-question">Message SKYTRACE Research Assistant</label>
          <textarea
            ref={textareaRef}
            id="assistant-question"
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              event.currentTarget.style.height = "auto";
              event.currentTarget.style.height = Math.min(event.currentTarget.scrollHeight, 220) + "px";
            }}
            onKeyDown={handleComposerKeyDown}
            placeholder="Ask SKYTRACE anything about astronomy, physics or your research…"
            rows={1}
            maxLength={6000}
            disabled={sending}
          />
          <div className="st-chat-composer__footer">
            <span>{engine === "nebula" ? "NEBULA LOCAL" : "GEMINI 3 ONLINE"} <i /> {think ? "DEEP THINKING" : "BALANCED"}</span>
            <span>SHIFT + ENTER FOR NEW LINE</span>
            <button type="submit" disabled={!input.trim() || sending} aria-label="Send message">
              {sending ? <LoaderCircle size={17} className="st-chat-spinner" /> : <ArrowUp size={18} />}
            </button>
          </div>
        </form>
        <p className="st-chat-disclaimer">
          <CircleHelp size={13} />
          Research guidance can still be wrong. Web search provides source links when grounding data is returned; verify important scientific claims against primary literature and original datasets. Never treat generated text as a substitute for instrument calibration or peer review.
        </p>
      </div>
    </div>
  );
}
