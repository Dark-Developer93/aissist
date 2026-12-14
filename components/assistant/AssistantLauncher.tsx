"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import clsx from "clsx";
import {
  BookOpenText,
  Camera,
  MessageSquareText,
  Sparkles,
} from "lucide-react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { useOptionalAddTask } from "@/components/add-tasks/AddTaskProvider";
import { isNeonDataBackend } from "@/lib/data/backend";

import AssistantTabs, { type TabDef } from "./AssistantTabs";
import type { ChatMessage, ChatMode } from "./types";
import { useChatHistory } from "./useChatHistory";

// The panels (and the Gemini/recording code behind them) load the first
// time the sheet opens, so they don't weigh on every logged-in page.
const panelFallback = () => (
  <p className="px-4 py-6 text-sm text-brand-muted">Loading…</p>
);
const ChatPanel = dynamic(() => import("./ChatPanel"), {
  ssr: false,
  loading: panelFallback,
});
const CapturePanel = dynamic(() => import("./CapturePanel"), {
  ssr: false,
  loading: panelFallback,
});

type Tab = "assistant" | "ask" | "capture";

const ALL_TABS: TabDef<Tab>[] = [
  {
    id: "assistant",
    label: "Assistant",
    icon: <MessageSquareText aria-hidden className="h-3.5 w-3.5" />,
  },
  {
    id: "ask",
    label: "Ask",
    icon: <BookOpenText aria-hidden className="h-3.5 w-3.5" />,
  },
  {
    id: "capture",
    label: "Capture",
    icon: <Camera aria-hidden className="h-3.5 w-3.5" />,
  },
];

// Voice/photo capture isn't ported to the Neon backend yet, so hide the
// tab there instead of showing a "not enabled" error.
const TABS = ALL_TABS.filter(
  (tab) => tab.id !== "capture" || !isNeonDataBackend(),
);

const ID_PREFIX = "ai-panel";

/**
 * Floating entry point to the AI tools, available on every logged-in page.
 * Opens with the button or Ctrl/⌘ + J. Chat threads live here, so they
 * survive closing the panel (and a reply keeps streaming meanwhile), and
 * are saved for the tab so a refresh doesn't lose them.
 */
const AssistantLauncher = () => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("assistant");
  const addTask = useOptionalAddTask();
  const [threads, setThreads] = useChatHistory();
  const setThread = useCallback(
    (mode: ChatMode) =>
      (update: ChatMessage[] | ((current: ChatMessage[]) => ChatMessage[])) =>
        setThreads((current) => ({
          ...current,
          [mode]: typeof update === "function" ? update(current[mode]) : update,
        })),
    [],
  );

  const setAssistantOpen = addTask?.setAssistantOpen;

  const handleOpenChange = useCallback(
    (next: boolean) => {
      setOpen(next);
      setAssistantOpen?.(next);
    },
    [setAssistantOpen],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "j") {
        event.preventDefault();
        setOpen((value) => {
          const next = !value;
          setAssistantOpen?.(next);
          return next;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setAssistantOpen]);

  return (
    <>
      <button
        type="button"
        onClick={() => handleOpenChange(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-keyshortcuts="Control+J Meta+J"
        className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-brand-ink px-4 py-3 text-sm font-medium text-brand-cream shadow-lg shadow-brand-ink/20 transition hover:bg-brand-ink/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 sm:bottom-6 sm:right-6"
      >
        <Sparkles aria-hidden className="h-4 w-4 text-brand-accent" />
        <span>Ask AI</span>
        <kbd className="hidden rounded border border-brand-cream/20 px-1.5 font-mono text-[10px] text-brand-mutedOnInk sm:inline">
          ⌘J
        </kbd>
      </button>

      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 bg-brand-cream p-0 sm:max-w-md"
        >
          <div className="space-y-3 border-b border-brand-ink/10 px-4 pb-3 pt-4">
            <div className="pr-8">
              <SheetTitle className="flex items-center gap-2 font-display text-lg text-brand-ink">
                <Sparkles
                  aria-hidden
                  className="h-4 w-4 text-brand-accentDark"
                />
                aissist AI
              </SheetTitle>
              <SheetDescription className="text-xs text-brand-muted">
                Changes are proposed first. Nothing is saved until you confirm.
              </SheetDescription>
            </div>
            <AssistantTabs
              tabs={TABS}
              active={tab}
              onChange={setTab}
              idPrefix={ID_PREFIX}
            />
          </div>
          {TABS.map(({ id }) => (
            <div
              key={id}
              id={`${ID_PREFIX}-panel-${id}`}
              role="tabpanel"
              aria-labelledby={`${ID_PREFIX}-tab-${id}`}
              hidden={tab !== id}
              className={clsx("min-h-0 flex-1", tab === id && "flex flex-col")}
            >
              {id === "capture" ? (
                <CapturePanel />
              ) : (
                <ChatPanel
                  mode={id}
                  messages={threads[id]}
                  setMessages={setThread(id)}
                  onNavigate={() => handleOpenChange(false)}
                />
              )}
            </div>
          ))}
        </SheetContent>
      </Sheet>
    </>
  );
};

export default AssistantLauncher;
