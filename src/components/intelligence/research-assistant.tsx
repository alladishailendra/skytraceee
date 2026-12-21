"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUp, BookOpen, BrainCircuit, Check, ChevronDown, CircleHelp,
  Compass, Database, FlaskConical, LoaderCircle, MessageSquareText,
  Plus, Sparkles, Telescope,
} from "lucide-react";

type Message = {
  id: number;
  role: "user" | "assistant";
  content: string;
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
      id: Date.now(),
      role: "user",
      content: question,
    };

    setMessages((current) => [...current, userMessage]);
    setInput("");
    setError("");
    setSending(true);

    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: question,
          context: context.trim(),
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "The research assistant could not respond.");
      }
      if (typeof payload.answer !== "string" || !payload.answer.trim()) {
        throw new Error("The AI provider returned an empty response.");
      }
      setMessages((current) => [
        ...current,
        { id: Date.now() + 1, role: "assistant", content: payload.answer },
      ]);
    } catch (cause) {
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
                  <p>{message.content}</p>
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
          AI-generated guidance can contain errors. This assistant uses the question and optional context you provide; it does not currently retrieve live literature or verify external citations. It does not have access to your observatory telemetry unless you include it.
        </p>
      </section>
    </div>
  );
}
