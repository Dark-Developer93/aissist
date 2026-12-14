"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ImageUp,
  Loader2,
  Mic,
  Square,
} from "lucide-react";
import clsx from "clsx";

import { api } from "@/convex/_generated/api";
import { dueDateToIsoDate, isoDateToDueDate } from "@/convex/lib/dates";
import {
  CAPTURE_IMAGE_TYPES,
  CAPTURE_MAX_AUDIO_SECONDS,
  CAPTURE_MAX_BYTES,
  checkCaptureUpload,
  type CaptureResponse,
} from "@/convex/lib/assistant/protocol";
import { useConvexAiToken, useNeonAiPassThrough } from "@/hooks/useAiToken";
import {
  AiRequestError,
  describeAiError,
  uploadCapture,
} from "@/lib/ai/client";
import {
  pickRecorderMimeType,
  preparePhoto,
  toSpeechWav,
} from "@/lib/ai/media";
import { Button } from "@/components/ui/button";
import { isNeonDataBackend } from "@/lib/data/backend";
import { neonApi } from "@/lib/query/api-client";
import { useNeonProjects } from "@/lib/query/hooks";
import CaptureReview, { type DraftTask } from "./CaptureReview";

type Phase =
  | { name: "idle" }
  | { name: "recording"; seconds: number }
  | { name: "processing"; label: string }
  | { name: "review"; summary: string }
  | { name: "saving"; summary: string }
  | { name: "done"; created: number };

const todayIso = () =>
  dueDateToIsoDate(Date.now(), new Date().getTimezoneOffset());

export function toDrafts(response: CaptureResponse): DraftTask[] {
  return response.tasks.map((task, index) => ({
    key: `${Date.now()}-${index}`,
    include: true,
    title: task.title,
    dueDate: task.dueDate ?? todayIso(),
    priority: task.priority,
    projectId: task.projectId ?? "",
    projectGuess: task.projectGuess,
  }));
}

function CapturePanelView({
  withToken,
  projects,
  createTasks,
}: {
  withToken: <T>(run: (token: string) => Promise<T>) => Promise<T>;
  projects: { id: string; name: string }[];
  createTasks: (
    tasks: Array<{
      title: string;
      description?: string;
      dueDate: number;
      priority: number;
      projectId?: string;
    }>,
  ) => Promise<{ ok: true; created: number } | { ok: false; error: string }>;
}) {
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const [drafts, setDrafts] = useState<DraftTask[]>([]);
  const [error, setError] = useState<ReturnType<typeof describeAiError> | null>(
    null,
  );
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);

  const stopTimer = () => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
  };

  useEffect(
    () => () => {
      stopTimer();
      recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  const send = async (file: Blob) => {
    const check = checkCaptureUpload(file.type, file.size);
    if (!check.ok) {
      setError({ code: check.code, message: check.message });
      setPhase({ name: "idle" });
      return;
    }
    setPhase({
      name: "processing",
      label:
        check.kind === "audio"
          ? "Listening to your note"
          : "Reading your photo",
    });
    try {
      const response = await withToken((token) =>
        uploadCapture({ token, file }),
      );
      setDrafts(toDrafts(response));
      setPhase({ name: "review", summary: response.summary });
    } catch (caught) {
      setError(describeAiError(caught));
      setPhase({ name: "idle" });
    }
  };

  const startRecording = async () => {
    setError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setError({
        code: "unsupported_type",
        message: "This browser can't record audio.",
      });
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError({
        code: "bad_request",
        message:
          "Microphone access was blocked. Allow it in your browser settings to record.",
      });
      return;
    }
    const mimeType = pickRecorderMimeType();
    const recorder = new MediaRecorder(
      stream,
      mimeType ? { mimeType } : undefined,
    );
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onstop = async () => {
      stopTimer();
      stream.getTracks().forEach((track) => track.stop());
      const recording = new Blob(chunks, { type: recorder.mimeType });
      setPhase({ name: "processing", label: "Preparing audio" });
      try {
        await send(await toSpeechWav(recording));
      } catch {
        setError({
          code: "unsupported_type",
          message: "Couldn't process that recording. Please try again.",
        });
        setPhase({ name: "idle" });
      }
    };
    recorderRef.current = recorder;
    recorder.start();
    setPhase({ name: "recording", seconds: 0 });
    const startedAt = Date.now();
    timerRef.current = window.setInterval(() => {
      const seconds = Math.floor((Date.now() - startedAt) / 1000);
      if (seconds >= CAPTURE_MAX_AUDIO_SECONDS) {
        recorder.stop();
        return;
      }
      setPhase({ name: "recording", seconds });
    }, 250);
  };

  const onPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // eslint-disable-next-line no-param-reassign
    event.target.value = "";
    if (!file) return;
    setError(null);
    setPhase({ name: "processing", label: "Preparing photo" });
    try {
      await send(await preparePhoto(file));
    } catch (caught) {
      setError(
        describeAiError(
          caught instanceof AiRequestError
            ? caught
            : new AiRequestError("bad_request", "Couldn't read that photo."),
        ),
      );
      setPhase({ name: "idle" });
    }
  };

  const submit = async () => {
    if (phase.name !== "review") return;
    const tz = new Date().getTimezoneOffset();
    const selected = drafts.filter((task) => task.include && task.title.trim());
    const tasks = selected.map((task) => ({
      title: task.title.trim(),
      dueDate:
        isoDateToDueDate(task.dueDate, tz) ?? isoDateToDueDate(todayIso(), tz)!,
      priority: task.priority,
      projectId: task.projectId || undefined,
    }));
    setPhase({ name: "saving", summary: phase.summary });
    try {
      const result = await createTasks(tasks);
      if (result.ok) {
        setDrafts([]);
        setPhase({ name: "done", created: result.created });
      } else {
        setError({ code: "bad_request", message: result.error });
        setPhase({ name: "review", summary: phase.summary });
      }
    } catch {
      setError({
        code: "internal",
        message: "Couldn't create the tasks. Please try again.",
      });
      setPhase({ name: "review", summary: phase.summary });
    }
  };

  const recording = phase.name === "recording";
  const reviewing = phase.name === "review" || phase.name === "saving";

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
      <p className="text-sm leading-relaxed text-brand-muted">
        Record a voice note or snap a whiteboard. Gemini turns it into tasks you
        can edit before anything is created.
      </p>

      {!reviewing && (
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <Button
            type="button"
            onClick={
              recording ? () => recorderRef.current?.stop() : startRecording
            }
            disabled={phase.name === "processing"}
            aria-pressed={recording}
            className={clsx(
              "h-auto flex-col gap-1 py-4",
              recording
                ? "bg-red-600 text-white hover:bg-red-700"
                : "bg-brand-ink text-brand-cream hover:bg-brand-ink/90",
            )}
          >
            {recording ? (
              <Square aria-hidden className="h-5 w-5" />
            ) : (
              <Mic aria-hidden className="h-5 w-5" />
            )}
            <span>{recording ? "Stop recording" : "Record voice note"}</span>
            {recording && (
              <span className="font-mono text-xs" aria-live="off">
                {phase.seconds}s / {CAPTURE_MAX_AUDIO_SECONDS}s
              </span>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => cameraRef.current?.click()}
            disabled={recording || phase.name === "processing"}
            className="h-auto flex-col gap-1 border-brand-ink/15 py-4"
          >
            <Camera aria-hidden className="h-5 w-5" />
            Take photo
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => uploadRef.current?.click()}
            disabled={recording || phase.name === "processing"}
            className="h-auto flex-col gap-1 border-brand-ink/15 py-4"
          >
            <ImageUp aria-hidden className="h-5 w-5" />
            Upload photo
          </Button>
          <input
            ref={cameraRef}
            type="file"
            accept={CAPTURE_IMAGE_TYPES.join(",")}
            capture="environment"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={onPhoto}
          />
          <input
            ref={uploadRef}
            type="file"
            accept={CAPTURE_IMAGE_TYPES.join(",")}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={onPhoto}
          />
        </div>
      )}
      <p className="mt-2 text-[11px] text-brand-muted">
        Photos: JPEG, PNG, WebP or HEIC up to{" "}
        {CAPTURE_MAX_BYTES / (1024 * 1024)} MB. Voice notes up to{" "}
        {CAPTURE_MAX_AUDIO_SECONDS} seconds.
      </p>

      <div aria-live="polite" className="mt-4 space-y-3">
        {phase.name === "processing" && (
          <p className="flex items-center gap-2 text-sm text-brand-muted">
            <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
            {phase.label}
          </p>
        )}
        {error && (
          <div
            role="alert"
            className={clsx(
              "flex gap-2 rounded-lg border px-3 py-2 text-xs",
              error.code === "rate_limited" ||
                error.code === "daily_limit" ||
                error.code === "quota_exceeded"
                ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
            )}
          >
            <AlertTriangle
              aria-hidden
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
            />
            <span>{error.message}</span>
          </div>
        )}
        {phase.name === "done" && (
          <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
            <CheckCircle2 aria-hidden className="h-4 w-4" />
            Created {phase.created} task{phase.created === 1 ? "" : "s"}.
          </p>
        )}
        {reviewing && (
          <CaptureReview
            summary={phase.summary}
            tasks={drafts}
            projects={projects}
            saving={phase.name === "saving"}
            onChange={(key, update) =>
              setDrafts((current) =>
                current.map((task) =>
                  task.key === key ? { ...task, ...update } : task,
                ),
              )
            }
            onRemove={(key) =>
              setDrafts((current) => current.filter((task) => task.key !== key))
            }
            onSubmit={submit}
            onDiscard={() => {
              setDrafts([]);
              setPhase({ name: "idle" });
            }}
          />
        )}
      </div>
    </div>
  );
}

function CapturePanelConvex() {
  const withToken = useConvexAiToken();
  const projects = useQuery(api.queries.projects.getProjects) ?? [];
  const createTasks = useMutation(api.assistant.mutations.createCapturedTasks);
  return (
    <CapturePanelView
      withToken={withToken}
      projects={projects.map((project) => ({
        id: project._id,
        name: project.name,
      }))}
      createTasks={(tasks) => createTasks({ tasks })}
    />
  );
}

function CapturePanelNeon() {
  const withToken = useNeonAiPassThrough();
  const projects = useNeonProjects();
  return (
    <CapturePanelView
      withToken={withToken}
      projects={(projects.data ?? []).map((project) => ({
        id: project._id,
        name: project.name,
      }))}
      createTasks={(tasks) => neonApi.ai.createCapturedTasks(tasks)}
    />
  );
}

export default function CapturePanel() {
  if (isNeonDataBackend()) return <CapturePanelNeon />;
  return <CapturePanelConvex />;
}
