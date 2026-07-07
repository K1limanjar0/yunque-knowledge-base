let authToken: string | null =
  typeof window !== "undefined" ? window.localStorage.getItem("authToken") : null;

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(status: number, message: string, detail: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export function getAuthToken(): string | null {
  return authToken;
}

export function setAuthToken(token: string | null): void {
  authToken = token;
  if (typeof window === "undefined") {
    return;
  }

  if (token) {
    window.localStorage.setItem("authToken", token);
  } else {
    window.localStorage.removeItem("authToken");
  }
}

function normalizeBody(body: BodyInit | null | undefined, headers: Headers): BodyInit | undefined {
  if (body == null) {
    return undefined;
  }

  if (body instanceof FormData) {
    headers.delete("Content-Type");
    return body;
  }

  if (typeof body === "string" || body instanceof Blob || body instanceof URLSearchParams) {
    return body;
  }

  headers.set("Content-Type", "application/json");
  return JSON.stringify(body);
}

async function readErrorDetail(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }

  const text = await response.text();
  return text || null;
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const body = normalizeBody(options.body as BodyInit | null | undefined, headers);

  if (authToken) {
    headers.set("Authorization", `Bearer ${authToken}`);
  }

  const response = await fetch(path, {
    ...options,
    body,
    headers,
  });

  if (!response.ok) {
    const detail = await readErrorDetail(response);
    const message =
      typeof detail === "string"
        ? detail
        : typeof detail === "object" && detail !== null && "detail" in detail
          ? String(detail.detail)
          : `HTTP ${response.status}`;
    throw new ApiError(response.status, message, detail);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return (await response.text()) as T;
  }

  return (await response.json()) as T;
}
