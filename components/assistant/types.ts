import type {
  AiErrorCode,
  ChatMode,
  SourceRef,
} from "@/convex/lib/assistant/protocol";
import type { ProposalCard } from "@/convex/lib/assistant/proposal";

export type ProposalStatus =
  | "pending"
  | "applying"
  | "applied"
  | "dismissed"
  | "failed";

export interface ProposalItem {
  card: ProposalCard;
  status: ProposalStatus;
  message?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  /** Live progress line ("Searching your tasks") while streaming. */
  status?: string;
  proposals: ProposalItem[];
  sources?: SourceRef[];
  error?: {
    code: AiErrorCode;
    message: string;
    retryAfterSeconds?: number;
    resetsAt?: string;
  };
  streaming?: boolean;
}

export type { ChatMode };
