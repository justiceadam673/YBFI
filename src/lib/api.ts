import { CHUNK_BYTES, type UploadKind } from "@/lib/uploads";

export type Result<T> = { data: T; error: null } | { data: null; error: Error };

async function call<T>(method: string, path: string, body?: unknown): Promise<Result<T>> {
  try {
    const raw = body instanceof Blob;
    const response = await fetch(`/api/${path}`, {
      method,
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": raw ? "application/octet-stream" : "application/json" },
      body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) return { data: null, error: new Error(data?.error || "Something went wrong. Please try again.") };
    return { data, error: null };
  } catch {
    return { data: null, error: new Error("Could not reach the server. Check your internet connection.") };
  }
}

/**
 * The site's own backend (src/app/api). Every call returns { data, error }
 * and never throws.
 */
export const api = {
  get: <T = any>(path: string) => call<T>("GET", path),
  post: <T = any>(path: string, body: unknown = {}) => call<T>("POST", path, body),
  put: <T = any>(path: string, body: unknown) => call<T>("PUT", path, body),
  patch: <T = any>(path: string, body: unknown) => call<T>("PATCH", path, body),
  remove: <T = any>(path: string, body?: unknown) => call<T>("DELETE", path, body),
};

/** Uploads a file in pieces and returns the address to store with the record. */
export async function uploadFile(
  file: Blob,
  kind: UploadKind,
  options: { name?: string; onProgress?: (percent: number) => void } = {},
): Promise<Result<string>> {
  const name = options.name ?? (file instanceof File ? file.name : "file");
  const started = await api.post<{ id: string; chunks: number }>("files", { kind, name, type: file.type, size: file.size });
  if (started.error) return started;
  const { id, chunks } = started.data;
  for (let n = 0; n < chunks; n += 1) {
    const piece = file.slice(n * CHUNK_BYTES, (n + 1) * CHUNK_BYTES);
    let sent = await api.put(`files/${id}/${n}`, piece);
    // Mobile connections drop; one piece is cheap to send again.
    for (let retry = 1; sent.error && retry <= 3; retry += 1) {
      await new Promise((resolve) => setTimeout(resolve, retry * 1000));
      sent = await api.put(`files/${id}/${n}`, piece);
    }
    if (sent.error) return sent;
    options.onProgress?.(Math.round(((n + 1) / chunks) * 100));
  }
  const finished = await api.post<{ url: string }>(`files/${id}/finish`);
  return finished.error ? finished : { data: finished.data.url, error: null };
}
