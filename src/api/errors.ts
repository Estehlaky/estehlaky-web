import { ERROR_CODES, type ErrorCode } from './errorCodes';

export type FieldErrors = Record<string, string[]>;

export class ApiError extends Error {
  /** HTTP status; 0 means the request never reached the server. */
  readonly status: number;
  readonly code?: ErrorCode;
  readonly fieldErrors: FieldErrors;

  constructor(status: number, init: { code?: ErrorCode; detail?: string; fieldErrors?: FieldErrors } = {}) {
    super(init.detail ?? init.code ?? `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = init.code;
    this.fieldErrors = init.fieldErrors ?? {};
  }
}

function lowerFirst(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

function parseFieldErrors(value: unknown): FieldErrors {
  const out: FieldErrors = {};
  const add = (field: string, messages: unknown) => {
    const key = lowerFirst(field);
    const list = Array.isArray(messages) ? messages.map(String) : [String(messages)];
    out[key] = [...(out[key] ?? []), ...list];
  };

  if (Array.isArray(value)) {
    for (const item of value) {
      if (item && typeof item === 'object') {
        const o = item as Record<string, unknown>;
        const field = o.field ?? o.name ?? o.propertyName;
        const message = o.message ?? o.error ?? o.errors;
        if (field !== undefined && message !== undefined) add(String(field), message);
      }
    }
  } else if (value && typeof value === 'object') {
    for (const [field, messages] of Object.entries(value)) add(field, messages);
  }
  return out;
}

/**
 * The spec does not publish the ProblemDetails schema, so this is deliberately
 * tolerant: it looks for a known error code anywhere in the body and for
 * `fieldErrors` (documented on validation failures) or `errors`.
 */
export function parseProblem(status: number, body: unknown): ApiError {
  const obj = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const text = body ? JSON.stringify(body) : '';
  // The API puts a stable `code` at the top level of every problem response; scanning is only a fallback.
  const direct = typeof obj.code === 'string' ? obj.code : undefined;
  const code = ERROR_CODES.find((c) => c === direct) ?? ERROR_CODES.find((c) => text.includes(c));
  const detail = typeof obj.detail === 'string' ? obj.detail : typeof obj.title === 'string' ? obj.title : undefined;
  const fieldErrors = parseFieldErrors(obj.fieldErrors ?? obj.errors);
  return new ApiError(status, { code, detail, fieldErrors });
}
