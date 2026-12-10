import {
  AI_LABEL_NAME,
  DEFAULT_LABEL_NAME,
} from "./systemData";

/** Names that must never be deleted (default inbox label and AI filing label). */
export function isProtectedLabelName(name: string): boolean {
  return name === DEFAULT_LABEL_NAME || name === AI_LABEL_NAME;
}
