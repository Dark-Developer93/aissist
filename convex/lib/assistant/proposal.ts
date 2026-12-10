import { v, type Infer } from "convex/values";

// A write the assistant wants to make. Proposals are only *described* to
// the user while the model streams; nothing is written until the user
// confirms the card, which calls `assistant/mutations:applyProposal`. That
// mutation re-checks every field and ownership, so a forged or stale
// proposal can't do more than the user could do by hand.

export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 2000;
export const MAX_PROPOSALS_PER_TURN = 20;

export const targetValidator = v.union(v.literal("task"), v.literal("subtask"));
export type TaskTarget = Infer<typeof targetValidator>;

export const taskChangesValidator = v.object({
  title: v.optional(v.string()),
  description: v.optional(v.string()),
  dueDate: v.optional(v.number()),
  priority: v.optional(v.number()),
  projectId: v.optional(v.string()),
  labelId: v.optional(v.string()),
});
export type TaskChanges = Infer<typeof taskChangesValidator>;

export const proposalValidator = v.union(
  v.object({
    action: v.literal("create_task"),
    title: v.string(),
    description: v.optional(v.string()),
    dueDate: v.number(),
    priority: v.number(),
    projectId: v.optional(v.string()),
    labelId: v.optional(v.string()),
  }),
  v.object({
    action: v.literal("create_subtask"),
    parentTaskId: v.string(),
    title: v.string(),
    description: v.optional(v.string()),
    dueDate: v.number(),
    priority: v.number(),
  }),
  v.object({
    action: v.literal("update_task"),
    target: targetValidator,
    taskId: v.string(),
    changes: taskChangesValidator,
  }),
  v.object({
    action: v.literal("set_completed"),
    target: targetValidator,
    taskId: v.string(),
    completed: v.boolean(),
  }),
  v.object({
    action: v.literal("delete_task"),
    target: targetValidator,
    taskId: v.string(),
  }),
);
export type Proposal = Infer<typeof proposalValidator>;
export type ProposalAction = Proposal["action"];

export interface ProposalDetail {
  label: string;
  before?: string;
  after: string;
}

/** What the chat panel renders for a proposal. */
export interface ProposalCard {
  id: string;
  proposal: Proposal;
  title: string;
  details: ProposalDetail[];
  destructive: boolean;
}

export type ApplyResult =
  | { ok: true; message: string }
  | { ok: false; error: string };
