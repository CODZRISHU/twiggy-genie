export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const Errors = {
  badRequest: (code: string, message: string, details?: unknown) =>
    new AppError(400, code, message, details),
  unauthorized: (message = "Authentication required", code = "UNAUTHORIZED") =>
    new AppError(401, code, message),
  forbidden: (message = "You do not have permission to access this resource", code = "FORBIDDEN") =>
    new AppError(403, code, message),
  notFound: (code: string, message: string) => new AppError(404, code, message),
  conflict: (code: string, message: string, details?: unknown) =>
    new AppError(409, code, message, details),
  gone: (code: string, message: string) => new AppError(410, code, message),
  unprocessable: (code: string, message: string, details?: unknown) =>
    new AppError(422, code, message, details),
  preconditionRequired: (code: string, message: string, details?: unknown) =>
    new AppError(428, code, message, details),
};
