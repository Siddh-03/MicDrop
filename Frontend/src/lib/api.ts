// Base URL of the MicDrop API. Set VITE_API_URL in the frontend .env file;
// without it we assume the backend is running locally on its default port.
const configuredUrl = import.meta.env.VITE_API_URL as string | undefined;

export const API_BASE_URL = (configuredUrl || "http://localhost:3000").replace(
  /\/+$/,
  ""
);

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

interface ApiOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

// Small fetch wrapper: sends the auth cookie, parses JSON and turns error
// responses into an ApiError carrying the server's message.
export async function apiFetch<T>(
  path: string,
  { method = "GET", body, signal }: ApiOptions = {}
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      credentials: "include",
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(
      "Can't reach the server. Check your connection and try again.",
      0
    );
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      (data && typeof data.message === "string" && data.message) ||
        "Something went wrong. Please try again.",
      response.status
    );
  }
  return data as T;
}

export const errorMessage = (error: unknown, fallback = "Something went wrong.") =>
  error instanceof Error && error.message ? error.message : fallback;
