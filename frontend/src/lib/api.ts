export function apiUrl(path: string): string {
    const apiBase = process.env.NEXT_PUBLIC_API_URL;
    if (!apiBase) throw new Error("NEXT_PUBLIC_API_URL is not configured.");
    const API_BASE = apiBase.replace(/\/$/, "");
    return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

export function apiFetch(
    path: string,
    token: string | null,
    init: RequestInit = {},
): Promise<Response> {
    const headers = new Headers(init.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return fetch(apiUrl(path), { ...init, headers });
}

export async function errorMessage(response: Response): Promise<string> {
    const payload = await response.json().catch(() => null);
    if (typeof payload?.detail === "string") return payload.detail;
    if (Array.isArray(payload?.detail)) {
        const messages = payload.detail
            .map((item: { msg?: unknown }) => item?.msg)
            .filter((message: unknown): message is string => typeof message === "string");
        if (messages.length) return messages.join("; ");
    }
    return `Request failed (${response.status})`;
}
