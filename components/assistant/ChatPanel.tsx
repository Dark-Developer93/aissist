"use client";

import { Dispatch, SetStateAction, useCallback, useRef, useState } from "react";
import { useMutation } from "convex/react";

import { api } from "@/convex/_generated/api";
import {
  MAX_HISTORY_TURNS,
  MAX_TURN_LENGTH,
  type ChatEvent,
  type ChatTurn,
} from "@/convex/lib/assistant/protocol";
import type { Proposal } from "@/convex/lib/assistant/proposal";
import {
  useConvexAiToken,
  useNeonAiPassThrough,
} from "@/hooks/useAiToken";
import { describeAiError, streamChat } from "@/lib/ai/client";
import { isNeonDataBackend } from "@/lib/data/backend";
import { neonApi } from "@/lib/query/api-client";
import ChatThread from "./ChatThread";
import type { ChatMessage, ChatMode, ProposalItem } from "./types";

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : String(Date.now() + Math.random());

/** What the model sees of earlier turns, including what happened to its proposals. */
function toHistory(messages: ChatMessage[]): ChatTurn[] {
  return messages
    .map((message): ChatTurn => {
      const outcomes = message.proposals.map(
        (item) =>
          `- ${item.card.title}: ${item.status === "applied" ? "confirmed and applied" : item.status}`,
      );
      const text = [
        message.text,
        outcomes.length ? `[Proposals]\n${outcomes.join("\n")}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");
      return { role: message.role, text: text.slice(0, MAX_TURN_LENGTH) };
    })
    .filter((turn) => turn.text.trim().length > 0)
    .slice(-MAX_HISTORY_TURNS);
}

export interface ChatPanelProps {
  mode: ChatMode;
  /** Owned by the launcher so a thread survives closing the panel. */
  messages: ChatMessage[];
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  onNavigate?: () => void;
}

function ChatPanelView({
  mode,
  messages,
  setMessages,
  onNavigate,
  withToken,
  applyProposal,
}: ChatPanelProps & {
  withToken: <T>(run: (token: string) => Promise<T>) => Promise<T>;
  applyProposal: (
    proposal: ProposalItem["card"]["proposal"],
  ) => Promise<{ ok: true; message: string } | { ok: false; error: string }>;
}) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const patchMessage = useCallback(
    (id: string, update: (message: ChatMessage) => ChatMessage) =>
      setMessages((current) =>
        current.map((m) => (m.id === id ? update(m) : m)),
      ),
    [setMessages],
  );

  const patchProposal = useCallback(
    (messageId: string, proposalId: string, update: Partial<ProposalItem>) =>
      patchMessage(messageId, (message) => ({
        ...message,
        proposals: message.proposals.map((item) =>
          item.card.id === proposalId ? { ...item, ...update } : item,
        ),
      })),
    [patchMessage],
  );

  const send = async (text: string) => {
    const userMessage: ChatMessage = {
      id: newId(),
      role: "user",
      text,
      proposals: [],
    };
    const reply: ChatMessage = {
      id: newId(),
      role: "model",
      text: "",
      proposals: [],
      streaming: true,
    };
    const history = toHistory([...messages, userMessage]);
    setMessages((current) => [...current, userMessage, reply]);
    setDraft("");
    setBusy(true);

    const controller = new AbortController();
    abortRef.current = controller;
    const onEvent = (event: ChatEvent) => {
      patchMessage(reply.id, (message) => {
        switch (event.type) {
          case "text":
            return {
              ...message,
              text: message.text + event.delta,
              status: undefined,
            };
          case "status":
            return { ...message, status: event.label };
          case "proposal":
            return {
              ...message,
              proposals: [
                ...message.proposals,
                { card: event.card, status: "pending" },
              ],
            };
          case "sources":
            return { ...message, sources: event.sources };
          case "error":
            return {
              ...message,
              error: {
                code: event.code,
                message: event.message,
                retryAfterSeconds: event.retryAfterSeconds,
              },
            };
          case "done":
            return { ...message, streaming: false, status: undefined };
          default:
            return message;
        }
      });
    };

    try {
      await withToken((token) =>
        streamChat({
          token,
          signal: controller.signal,
          body: {
            mode,
            tzOffsetMinutes: new Date().getTimezoneOffset(),
            messages: history,
          },
          onEvent,
        }),
      );
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        patchMessage(reply.id, (message) => ({
          ...message,
          error: describeAiError(error),
        }));
      }
    } finally {
      patchMessage(reply.id, (message) => ({
        ...message,
        streaming: false,
        status: undefined,
      }));
      abortRef.current = null;
      setBusy(false);
    }
  };

  const confirm = async (messageId: string, proposalId: string) => {
    const item = messages
      .find((message) => message.id === messageId)
      ?.proposals.find((proposal) => proposal.card.id === proposalId);
    if (!item || item.status === "applying" || item.status === "applied")
      return;
    patchProposal(messageId, proposalId, {
      status: "applying",
      message: undefined,
    });
    try {
      const result = await applyProposal(item.card.proposal);
      patchProposal(
        messageId,
        proposalId,
        result.ok
          ? { status: "applied", message: result.message }
          : { status: "failed", message: result.error },
      );
    } catch {
      patchProposal(messageId, proposalId, {
        status: "failed",
        message: "Couldn't apply this change. Please try again.",
      });
    }
  };

  const confirmAll = async (messageId: string) => {
    const pending =
      messages
        .find((message) => message.id === messageId)
        ?.proposals.filter((item) => item.status === "pending") ?? [];
    await pending.reduce<Promise<void>>(
      (previous, item) => previous.then(() => confirm(messageId, item.card.id)),
      Promise.resolve(),
    );
  };

  return (
    <ChatThread
      mode={mode}
      messages={messages}
      draft={draft}
      busy={busy}
      onDraftChange={setDraft}
      onSend={send}
      onStop={() => abortRef.current?.abort()}
      onConfirm={confirm}
      onDismiss={(messageId, proposalId) =>
        patchProposal(messageId, proposalId, {
          status: "dismissed",
          message: undefined,
        })
      }
      onConfirmAll={confirmAll}
      onNavigate={onNavigate}
    />
  );
}

function ChatPanelConvex(props: ChatPanelProps) {
  const withToken = useConvexAiToken();
  const applyProposal = useMutation(api.assistant.mutations.applyProposal);
  return (
    <ChatPanelView
      {...props}
      withToken={withToken}
      applyProposal={(proposal) => applyProposal({ proposal })}
    />
  );
}

function ChatPanelNeon(props: ChatPanelProps) {
  const withToken = useNeonAiPassThrough();
  return (
    <ChatPanelView
      {...props}
      withToken={withToken}
      applyProposal={(proposal) => neonApi.ai.applyProposal(proposal)}
    />
  );
}

export default function ChatPanel(props: ChatPanelProps) {
  if (isNeonDataBackend()) return <ChatPanelNeon {...props} />;
  return <ChatPanelConvex {...props} />;
}
