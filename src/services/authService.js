export const authService = {
  async readSession(signal) {
    const response = await fetch("/api/auth/session", {
      credentials: "same-origin",
      cache: "no-store",
      signal,
    });
    if (!response.ok) throw new Error("Session unavailable");
    return response.json();
  },
  async signOut(csrfToken) {
    const response = await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "X-CSRF-Token": csrfToken || "" },
    });
    if (response.status === 403) return { sessionChanged: true };
    if (!response.ok) throw new Error("Logout failed");
    return { sessionChanged: false };
  },
};
