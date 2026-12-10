export class ForbiddenError extends Error {
  readonly code = "forbidden" as const;

  constructor(message = "Forbidden") {
    super(message);
    this.name = "ForbiddenError";
  }
}
