const base = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
export async function api(path, options = {}) {
  const response = await fetch(base + "/api" + path, {
    credentials: "include",
    ...options,
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...options.headers,
    },
    body:
      options.body instanceof FormData
        ? options.body
        : options.body === undefined
          ? undefined
          : JSON.stringify(options.body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error(data?.error?.message || "Không thể kết nối máy chủ.");
    err.status = response.status;
    err.code = data?.error?.code;
    throw err;
  }
  return data;
}
export const imageUrl = (url) => (url?.startsWith("/api/") ? base + url : url);
