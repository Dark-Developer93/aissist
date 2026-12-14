"use client";

import { FormEvent, KeyboardEvent, useEffect, useRef } from "react";
import {
  AlertTriangle,
  ArrowUp,
  Loader2,
  Sparkles,
  Square,
} from "lucide-react";
import clsx from "clsx";

import { Button } from "@/components/ui/button";
import ProposalCardView from "./ProposalCardView";
import SourceList from "./SourceList";
import type { ChatMessage, ChatMode } from "./types";

export interface ChatThreadProps {
  mode: ChatMode;
  messages: ChatMessage[];
  draft: string;
  busy: boolean;
  onDraftChange: (value: string) => void;
  onSend: (text: string) => void;
  onStop: () => void;
  onConfirm: (messageId: string, proposalId: string) => void;
  onDismiss: (messageId: string, proposalId: string) => void;
  onConfirmAll: (messageId: string) => void;
  onNavigate?: () => void;
}

const COPY: Record<
  ChatMode,
  { intro: string; placeholder: string; examples: string[] }
> = {
  assistant: {
    intro:
      "Ask me to plan, reschedule or tidy up your tasks. I'll propose each change and nothing happens until you confirm it.",
    placeholder: "e.g. Move everything due Friday to Monday",
    examples: [
      "What's overdue?",
      "Move everything due Friday to Monday",
      "Make the client tasks high priority",
    ],
  },
  ask: {
    intro:
      "Ask a question about your own tasks. Answers come only from your tasks, with sources you can open.",
    placeholder: "e.g. What did I promise the design team?",
    examples: [
      "What did I promise the design team?",
      "What's left for the launch?",
    ],
  },
};

const ChatThread = ({
  mode,
  messages,
  draft,
  busy,
  onDraftChange,
  onSend,
  onStop,
  onConfirm,
  onDismiss,
  onConfirmAll,
  onNavigate,
}: ChatThreadProps) => {
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const copy = COPY[mode];
  const inputId = `chat-input-${mode}`;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    onSend(text);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        role="log"
        aria-live="polite"
        aria-busy={busy}
        aria-label={
          mode === "ask" ? "Answers about your tasks" : "Assistant conversation"
        }
        className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4"
      >
        {messages.length === 0 && (
          <div className="rounded-xl border border-dashed border-brand-ink/15 bg-brand-paper/70 p-4">
            <p className="text-sm leading-relaxed text-brand-muted">
              {copy.intro}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {copy.examples.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    onDraftChange(example);
                    inputRef.current?.focus();
                  }}
                  className="rounded-full border border-brand-ink/10 bg-brand-paper px-3 py-1 text-xs text-brand-ink hover:border-brand-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message) =>
          message.role === "user" ? (
            <div key={message.id} className="flex justify-end">
              <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-brand-ink px-3.5 py-2 text-sm text-brand-cream">
                <span className="sr-only">You: </span>
                {message.text}
              </p>
            </div>
          ) : (
            <div key={message.id} className="flex gap-2">
              <span
                aria-hidden
                className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-accent/20 text-brand-accentDark"
              >
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <span className="sr-only">Assistant: </span>
                {message.text && (
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-brand-ink">
                    {message.text}
                  </p>
                )}
                {message.streaming && (
                  <p className="flex items-center gap-1.5 text-xs text-brand-muted">
                    <Loader2 aria-hidden className="h-3 w-3 animate-spin" />
                    {message.status ?? "Thinking"}
                  </p>
                )}
                {message.proposals.length > 0 && (
                  <div className="space-y-2">
                    {message.proposals.map((item) => (
                      <ProposalCardView
                        key={item.card.id}
                        item={item}
                        onConfirm={() => onConfirm(message.id, item.card.id)}
                        onDismiss={() => onDismiss(message.id, item.card.id)}
                      />
                    ))}
                    {!message.streaming &&
                      message.proposals.filter(
                        (item) => item.status === "pending",
                      ).length > 1 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 w-full border-brand-ink/15"
                          onClick={() => onConfirmAll(message.id)}
                        >
                          Confirm all{" "}
                          {
                            message.proposals.filter(
                              (item) => item.status === "pending",
                            ).length
                          }{" "}
                          changes
                        </Button>
                      )}
                  </div>
                )}
                {message.sources && (
                  <SourceList
                    sources={message.sources}
                    onNavigate={onNavigate}
                  />
                )}
                {message.error && (
                  <div
                    role="alert"
                    className={clsx(
                      "flex gap-2 rounded-lg border px-3 py-2 text-xs",
                      message.error.code === "rate_limited" ||
                        message.error.code === "quota_exceeded" ||
                        message.error.code === "daily_limit"
                        ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                        : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
                    )}
                  >
                    <AlertTriangle
                      aria-hidden
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    />
                    <span>
                      {message.error.message}
                      {message.error.code === "rate_limited" &&
                      message.error.retryAfterSeconds
                        ? ` (about ${message.error.retryAfterSeconds}s)`
                        : ""}
                      {message.error.code === "quota_exceeded" &&
                      message.error.resetsAt
                        ? ` Resets ${new Date(message.error.resetsAt).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })}.`
                        : ""}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ),
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={submit}
        className="border-t border-brand-ink/10 bg-brand-paper p-3"
      >
        <label htmlFor={inputId} className="sr-only">
          {mode === "ask" ? "Ask about your tasks" : "Message the assistant"}
        </label>
        <div className="flex items-end gap-2 rounded-xl border border-brand-ink/15 bg-brand-paper px-3 py-2 focus-within:border-brand-accent focus-within:ring-2 focus-within:ring-brand-accent/30">
          <textarea
            id={inputId}
            ref={inputRef}
            rows={1}
            value={draft}
            maxLength={4000}
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={copy.placeholder}
            className="max-h-32 min-h-[24px] flex-1 resize-none bg-transparent text-sm text-brand-ink placeholder:text-brand-muted/70 focus:outline-none"
          />
          {busy ? (
            <Button
              type="button"
              size="icon"
              onClick={onStop}
              className="h-8 w-8 shrink-0 rounded-lg bg-brand-ink text-brand-cream hover:bg-brand-ink/90"
              aria-label="Stop generating"
            >
              <Square aria-hidden className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon"
              disabled={!draft.trim()}
              className="h-8 w-8 shrink-0 rounded-lg bg-brand-accent text-brand-ink hover:bg-brand-accentLight"
              aria-label="Send"
            >
              <ArrowUp aria-hidden className="h-4 w-4" />
            </Button>
          )}
        </div>
        <p className="mt-1.5 text-[11px] text-brand-muted">
          Gemini on the free tier. Enter to send, Shift+Enter for a new line.
        </p>
      </form>
    </div>
  );
};

export default ChatThread;
