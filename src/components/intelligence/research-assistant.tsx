"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUp, BookOpen, BrainCircuit, Check, ChevronDown, CircleHelp,
  Compass, Database, FlaskConical, LoaderCircle,
  Plus, Search, Sparkles, Telescope,
} from "lucide-react";

type Message = {
  id: number;
  role: "user" | "assistant";
  content: string;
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
    label: "Build my understanding",
    prompt: "Teach me how stellar evolution works, from a molecular cloud to a stellar remnant. Build the explanation progressively and distinguish established physics from open questions.",
  },
  {
    icon: Telescope,
    label: "Plan an observation",
    prompt: "Help me design an astronomical observing plan. Ask for the target, observing location, date, equipment and sky conditions you need before recommending a plan.",
  },
  {
    icon: Database,
    label: "Interpret catalogue data",
    prompt: "Explain how to interpret Gaia DR3 astrometric and photometric measurements, including parallax, proper motion, RUWE and the limitations of inferred stellar parameters.",
  },
  {
    icon: FlaskConical,
    label: "Develop a research question",
    prompt: "Help me turn an astronomy topic into a testable research question. Suggest a measurable hypothesis, data requirements, method, confounders and limitations.",
  },
];

export function ResearchAssistant() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [context, setContext] = useState("");
  const [contextOpen, setContextOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [paperQuery, setPaperQuery] = useState("");
  const [paperSort, setPaperSort] = useState<"relevance" | "submittedDate">("relevance");
  const [papers, setPapers] = useState<LiteraturePaper[]>([]);
  const [paperLoading, setPaperLoading] = useState(false);
  const [paperError, setPaperError] = useState("");
  const [paperTotal, setPaperTotal] = useState(0);
  const [paperPage, setPaperPage] = useState(1);
  const [paperHasMore, setPaperHasMore] = useState(false);
  const [paperSearchPerformed, setPaperSearchPerformed] = useState(false);
  const [literatureOpen, setLiteratureOpen] = useState(true);
  const [addedPaperIds, setAddedPaperIds] = useState<string[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "end" });
  }, [messages, sending, reduceMotion]);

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
    const conversation = [...messages, userMessage].slice(-12).map((message) => ({
      role: message.role,
      content: message.content,
    }));

    setMessages((current) => [
      ...current,
      userMessage,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setInput("");
    setError("");
    setSending(true);

    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
        body: JSON.stringify({
          message: question,
          history: conversation,
          context: context.trim(),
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
        const event = JSON.parse(line) as {
          type?: string;
          text?: string;
          error?: string;
        };

        if (event.type === "delta" && typeof event.text === "string") {
          setMessages((current) => current.map((message) =>
            message.id === assistantId
              ? { ...message, content: message.content + event.text }
              : message
          ));
        } else if (event.type === "error") {
          streamError = event.error || "The AI response stream failed.";
        } else if (event.type === "done") {
          receivedDone = true;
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
      if (!receivedDone) throw new Error("The connection ended before SKYTRACE AI completed its answer. Please retry.");
    } catch (cause) {
      setMessages((current) => current.filter((message) =>
        message.id !== assistantId || message.content.trim().length > 0
      ));
      setError(cause instanceof Error ? cause.message : "An unexpected error occurred.");
    } finally {
      setSending(false);
    }
  }

  function startNewConversation() {
    setMessages([]);
    setInput("");
    setError("");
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
    setLiteratureOpen(true);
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

  return (
    <div className="st-assistant">
      <section className="st-assistant-hero">
        <div className="st-assistant-orbit st-assistant-orbit--one" />
        <div className="st-assistant-orbit st-assistant-orbit--two" />
        <div className="st-assistant-hero__content">
          <div className="st-assistant-eyebrow"><span /> SKYTRACE INTELLIGENCE / RESEARCH DESK</div>
          <div className="st-assistant-title-row">
            <div>
              <p className="st-assistant-pretitle">ASK BETTER QUESTIONS</p>
              <h1>Think beyond<br /><em>the known.</em></h1>
              <p className="st-assistant-description">
                A working astronomy assistant for learning, observation planning
                and research thinking. Bring a question, a dataset excerpt or a
                scientific problem worth investigating.
              </p>
            </div>
            <div className="st-assistant-sigil" aria-hidden="true">
              <span className="st-assistant-sigil__ring st-assistant-sigil__ring--outer" />
              <span className="st-assistant-sigil__ring st-assistant-sigil__ring--inner" />
              <span className="st-assistant-sigil__core"><BrainCircuit size={30} strokeWidth={1.2} /></span>
              <span className="st-assistant-sigil__node" />
            </div>
          </div>
          <div className="st-assistant-capabilities">
            <span><BookOpen size={13} /> LEARN</span>
            <span><Compass size={13} /> PLAN</span>
            <span><FlaskConical size={13} /> INVESTIGATE</span>
          </div>
        </div>
      </section>

      <section className="st-assistant-workspace">
        <div className="st-assistant-workspace__intro">
          <div>
            <span className="st-assistant-section-label">01 / RESEARCH CONVERSATION</span>
            <h2>Your next question starts here.</h2>
            <p>Ask in your own words. Add source material when you want the response to work from specific evidence.</p>
          </div>
          <button type="button" className="st-assistant-new" onClick={startNewConversation}>
            <Plus size={14} /> New conversation
          </button>
        </div>

        <section className="st-literature" aria-label="Astronomical literature search">
          <div className="st-literature__heading">
            <div>
              <span className="st-assistant-section-label">02 / SOURCE DISCOVERY</span>
              <h2>Search the research record.</h2>
              <p>Find astronomy and astrophysics papers in the arXiv archive, inspect their abstracts and attach selected records to your research conversation.</p>
            </div>
            <button
              type="button"
              className="st-literature__toggle"
              onClick={() => setLiteratureOpen((open) => !open)}
              aria-expanded={literatureOpen}
            >
              {literatureOpen ? "COLLAPSE" : "OPEN SEARCH"}
              <ChevronDown className={literatureOpen ? "is-open" : ""} size={14} />
            </button>
          </div>

          {literatureOpen && (
            <>
              <form className="st-literature__form" onSubmit={submitLiteratureSearch}>
                <label className="sr-only" htmlFor="literature-query">Search astronomy literature</label>
                <input
                  id="literature-query"
                  type="search"
                  value={paperQuery}
                  onChange={(event) => setPaperQuery(event.target.value)}
                  placeholder="Try: exoplanet atmospheres, gravitational waves, stellar evolution…"
                  minLength={2}
                  maxLength={160}
                />
                <label className="sr-only" htmlFor="literature-sort">Sort literature results</label>
                <select
                  id="literature-sort"
                  value={paperSort}
                  onChange={(event) => {
                    const nextSort = event.target.value as "relevance" | "submittedDate";
                    setPaperSort(nextSort);
                    if (paperSearchPerformed && paperQuery.trim().length >= 2) {
                      void runLiteratureSearch(1, nextSort);
                    }
                  }}
                >
                  <option value="relevance">Most relevant</option>
                  <option value="submittedDate">Newest submissions</option>
                </select>
                <button type="submit" disabled={paperLoading || paperQuery.trim().length < 2}>
                  {paperLoading ? <LoaderCircle size={14} className="st-assistant-spinner" /> : <Search size={14} />}
                  {paperLoading ? "SEARCHING" : "SEARCH PAPERS"}
                </button>
              </form>

              <div className="st-literature__provenance">
                <span>ARXIV API</span>
                <span>ASTRONOMY & ASTROPHYSICS ARCHIVE</span>
                <span>ABSTRACTS & METADATA · NOT FULL-TEXT INDEXING</span>
              </div>

              {paperError && <p className="st-literature__error" role="alert">{paperError}</p>}
              {paperLoading && (
                <div className="st-literature__loading" role="status">
                  <LoaderCircle size={16} className="st-assistant-spinner" />
                  Retrieving records from arXiv…
                </div>
              )}

              {!paperLoading && paperSearchPerformed && papers.length === 0 && !paperError && (
                <p className="st-literature__empty">No records were returned for this phrase. Try a broader astronomy term or a different wording.</p>
              )}

              {papers.length > 0 && (
                <div className="st-literature__results">
                  <div className="st-literature__results-head">
                    <span>{paperTotal.toLocaleString()} RECORDS MATCHED · SHOWING PAGE {paperPage}</span>
                    <span>RESULTS FROM ARXIV</span>
                  </div>
                  {papers.map((paper, index) => (
                    <article className="st-literature__result" key={paper.id}>
                      <div className="st-literature__result-index">{String((paperPage - 1) * 20 + index + 1).padStart(2, "0")}</div>
                      <div className="st-literature__result-main">
                        <div className="st-literature__result-tags">
                          <span>{paper.primaryCategory || "ARXIV RECORD"}</span>
                          <span>{paper.published.slice(0, 10) || "DATE NOT SUPPLIED"}</span>
                          {paper.journalReference && <span>JOURNAL REFERENCE LISTED</span>}
                        </div>
                        <h3>{paper.title}</h3>
                        <p className="st-literature__authors">{paper.authors.slice(0, 6).join(", ")}{paper.authors.length > 6 ? " et al." : ""}</p>
                        <p className="st-literature__abstract">{paper.abstract}</p>
                        <div className="st-literature__metadata">
                          <span>arXiv:{paper.arxivId}</span>
                          {paper.journalReference && <span>Journal: {paper.journalReference}</span>}
                          {paper.doi && <span>DOI: {paper.doi}</span>}
                        </div>
                        <div className="st-literature__actions">
                          <a href={paper.absUrl} target="_blank" rel="noreferrer">
                            <BookOpen size={13} /> OPEN ARXIV RECORD
                          </a>
                          <a href={paper.pdfUrl} target="_blank" rel="noreferrer">
                            <ArrowUp size={12} /> PDF
                          </a>
                          <button
                            type="button"
                            onClick={() => addPaperToContext(paper)}
                            disabled={addedPaperIds.includes(paper.id)}
                          >
                            {addedPaperIds.includes(paper.id) ? <Check size={13} /> : <Plus size={13} />}
                            {addedPaperIds.includes(paper.id) ? "ADDED TO CONTEXT" : "ADD TO RESEARCH CONTEXT"}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                  <div className="st-literature__pagination">
                    <button type="button" disabled={paperLoading || paperPage <= 1} onClick={() => void runLiteratureSearch(paperPage - 1)}>
                      PREVIOUS
                    </button>
                    <span>PAGE {paperPage}</span>
                    <button type="button" disabled={paperLoading || !paperHasMore} onClick={() => void runLiteratureSearch(paperPage + 1)}>
                      NEXT
                    </button>
                  </div>
                </div>
              )}

              <p className="st-literature__note">
                arXiv is a preprint repository. A journal reference or DOI is displayed only when supplied in the arXiv record; it is not an independent peer-review verification. Open the publisher record to confirm publication details.
              </p>
            </>
          )}
        </section>

        {messages.length === 0 ? (
          <div className="st-assistant-start">
            <div className="st-assistant-start__mark"><Sparkles size={18} /></div>
            <div>
              <h3>What are you curious about?</h3>
              <p>Start with one of these research directions, or write a question of your own.</p>
            </div>
            <div className="st-assistant-prompts">
              {prompts.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    type="button"
                    className="st-assistant-prompt"
                    key={item.label}
                    onClick={() => setInput(item.prompt)}
                  >
                    <Icon size={16} />
                    <span>{item.label}</span>
                    <ArrowUp size={13} />
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="st-assistant-transcript" aria-live="polite">
            <AnimatePresence initial={false}>
              {messages.map((message) => (
                <motion.article
                  key={message.id}
                  className={"st-assistant-message st-assistant-message--" + message.role}
                  initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: reduceMotion ? 0 : 0.25 }}
                >
                  <div className="st-assistant-message__identity">
                    {message.role === "assistant" ? <BrainCircuit size={15} /> : <span>YOU</span>}
                    <strong>{message.role === "assistant" ? "SKYTRACE INTELLIGENCE" : "YOUR QUESTION"}</strong>
                  </div>
                  <p className="whitespace-pre-wrap">{message.content}</p>
                </motion.article>
              ))}
            </AnimatePresence>
            {sending && (
              <div className="st-assistant-thinking">
                <LoaderCircle size={15} className="st-assistant-spinner" />
                <span>Working through the question…</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}

        {error && <div className="st-assistant-error" role="alert">{error}</div>}

        <div className="st-assistant-context">
          <button type="button" onClick={() => setContextOpen((value) => !value)} aria-expanded={contextOpen}>
            <Database size={14} />
            <span>Attach research context</span>
            <small>{context.trim() ? "CONTEXT ADDED" : "OPTIONAL"}</small>
            <ChevronDown className={contextOpen ? "is-open" : ""} size={15} />
          </button>
          <AnimatePresence initial={false}>
            {contextOpen && (
              <motion.div
                className="st-assistant-context__body"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.22 }}
              >
                <label htmlFor="assistant-context">Paste catalogue values, an observation description, a paper excerpt or other material.</label>
                <textarea
                  id="assistant-context"
                  value={context}
                  onChange={(event) => setContext(event.target.value)}
                  maxLength={12000}
                  placeholder="Add source material here…"
                  rows={5}
                />
                <span>{context.length.toLocaleString()} / 12,000 characters · Context is sent with your next question.</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <form className="st-assistant-composer" onSubmit={submit}>
          <label className="sr-only" htmlFor="assistant-question">Your astronomy question</label>
          <textarea
            id="assistant-question"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Ask an astronomy question, explore an idea or describe a research problem…"
            rows={2}
            maxLength={6000}
            disabled={sending}
          />
          <div className="st-assistant-composer__footer">
            <span>ENTER TO SEND · SHIFT + ENTER FOR A NEW LINE</span>
            <button type="submit" disabled={!input.trim() || sending} aria-label="Send question">
              {sending ? <LoaderCircle size={16} className="st-assistant-spinner" /> : <ArrowUp size={17} />}
            </button>
          </div>
        </form>

        <p className="st-assistant-disclosure">
          <CircleHelp size={13} />
          AI-generated guidance can contain errors. Literature Search retrieves arXiv metadata and abstracts separately; attach records to the research context before asking the assistant to interpret them. The assistant does not independently retrieve publisher full text or verify peer-review status, and it cannot access observatory telemetry unless you include it.
        </p>
      </section>
    </div>
  );
}
