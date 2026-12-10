export class UnauthorizedError extends Error {
  readonly code = "unauthorized" as const;

  constructor(message = "You need to be signed in") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export { ForbiddenError } from "@/lib/admin/forbidden";
