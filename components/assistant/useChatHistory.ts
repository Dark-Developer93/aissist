"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { useSession } from "next-auth/react";

import { authClient } from "@/lib/auth-client";
import { isNeonDataBackend } from "@/lib/data/backend";

import type { ChatMessage, ChatMode } from "./types";

export type ChatThreads = Record<ChatMode, ChatMessage[]>;

const EMPTY: ChatThreads = { assistant: [], ask: [] };
const MAX_MESSAGES_PER_THREAD = 50;
const INTERRUPTED =
  "This reply was interrupted when the page reloaded. Send your message again.";

export function chatStorageKey(ownerId: string): string {
  return `aissist:chat:v1:${ownerId}`;
}

/**
 * Makes a saved thread safe to show again: a reply that was still
 * streaming when the page reloaded is closed with a note, and a change
 * that was being applied goes back to "pending" so it can be confirmed.
 */
export function restoreThreads(raw: string | null): ChatThreads {
  if (!raw) return EMPTY;
  try {
    const parsed = JSON.parse(raw) as Partial<ChatThreads>;
    const clean = (messages: unknown): ChatMessage[] =>
      (Array.isArray(messages) ? (messages as ChatMessage[]) : [])
        .slice(-MAX_MESSAGES_PER_THREAD)
        .map((message) => {
          const proposals = (message.proposals ?? []).map((item) =>
            item.status === "applying"
              ? { ...item, status: "pending" as const }
              : item,
          );
          if (!message.streaming) return { ...message, proposals };
          return {
            ...message,
            proposals,
            streaming: false,
            status: undefined,
            error:
              message.text || message.error
                ? message.error
                : { code: "internal", message: INTERRUPTED },
          };
        });
    return { assistant: clean(parsed.assistant), ask: clean(parsed.ask) };
  } catch {
    return EMPTY;
  }
}

function useNeonOwnerId(): string | undefined {
  return authClient.useSession().data?.user?.id;
}

function useConvexOwnerId(): string | undefined {
  return useSession().data?.user?.email ?? undefined;
}

// The backend is fixed at build time, so this always calls the same hook.
const useOwnerId = isNeonDataBackend() ? useNeonOwnerId : useConvexOwnerId;

/**
 * Chat threads that survive a page refresh. Kept in this tab's
 * sessionStorage, keyed by the signed-in user, so another account on the
 * same browser never sees them and closing the tab clears them.
 */
export function useChatHistory(): [
  ChatThreads,
  Dispatch<SetStateAction<ChatThreads>>,
] {
  const ownerId = useOwnerId();
  const [threads, setThreads] = useState<ChatThreads>(EMPTY);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId || loadedFor === ownerId) return;
    let saved: string | null = null;
    try {
      saved = window.sessionStorage.getItem(chatStorageKey(ownerId));
    } catch {
      saved = null;
    }
    setThreads(restoreThreads(saved));
    setLoadedFor(ownerId);
  }, [ownerId, loadedFor]);

  useEffect(() => {
    if (!ownerId || loadedFor !== ownerId) return;
    try {
      window.sessionStorage.setItem(
        chatStorageKey(ownerId),
        JSON.stringify({
          assistant: threads.assistant.slice(-MAX_MESSAGES_PER_THREAD),
          ask: threads.ask.slice(-MAX_MESSAGES_PER_THREAD),
        }),
      );
    } catch {
      // Storage full or blocked: the chat still works for this page view.
    }
  }, [threads, ownerId, loadedFor]);

  return [threads, setThreads];
}
