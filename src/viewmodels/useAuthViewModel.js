import { useCallback, useEffect, useState } from "react";
import { authService } from "../services/authService.js";

const messages = {
  cancelled: "O login foi cancelado. Você pode tentar novamente quando quiser.",
  expired: "A tentativa de login expirou. Entre com o Google novamente.",
  failed: "Não foi possível entrar com o Google. Tente novamente.",
  unavailable: "O login com Google está indisponível neste momento.",
};

export default function useAuthViewModel({ service = authService } = {}) {
  const [session, setSession] = useState({
    user: null,
    csrfToken: null,
    googleEnabled: false,
    loginUrl: "",
  });
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const refresh = useCallback(
    async (signal) => {
      setStatus("loading");
      try {
        const data = await service.readSession(signal);
        if (!signal?.aborted) {
          setSession(data);
          setStatus("ready");
        }
        return data;
      } catch (failure) {
        if (failure.name !== "AbortError" && !signal?.aborted)
          setStatus("unavailable");
      }
    },
    [service],
  );
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has("auth_error")) {
      setError(messages[url.searchParams.get("auth_error")] || messages.failed);
      url.searchParams.delete("auth_error");
      window.history.replaceState(window.history.state, "", url);
    }
    const controller = new AbortController();
    refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);
  async function signOut() {
    setSigningOut(true);
    setError("");
    try {
      const result = await service.signOut(session.csrfToken);
      if (result.sessionChanged) {
        const updated = await refresh();
        if (updated?.user) setError("Sua sessão mudou. Tente sair novamente.");
        return;
      }
      setSession({
        user: null,
        csrfToken: null,
        googleEnabled: session.googleEnabled,
        loginUrl: session.loginUrl,
      });
    } catch {
      setError("Não foi possível sair da conta. Tente novamente.");
    } finally {
      setSigningOut(false);
    }
  }
  return {
    ...session,
    status,
    error,
    signingOut,
    signOut,
    retry: () => refresh(),
    dismissError: () => setError(""),
  };
}
