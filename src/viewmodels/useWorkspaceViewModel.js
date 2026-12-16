import { useCallback, useEffect, useRef, useState } from "react";
import { defaults } from "../../shared/workspace.js";
import { createWorkspaceQueue } from "../models/workspaceQueue.js";
import { workspaceRepository } from "../services/workspaceService.js";

export default function useWorkspaceViewModel(
  auth,
  { repository = workspaceRepository } = {},
) {
  const ownerId = auth.user?.id || null;
  const [settings, setSettings] = useState(defaults);
  const [status, setStatus] = useState(ownerId ? "loading" : "temporary");
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(!ownerId);
  const [generation, setGeneration] = useState(0);
  const [hasGuestData, setHasGuestData] = useState(false);
  const queue = useRef(null);
  const initialized = useRef(-1);
  const currentSettings = useRef(settings);
  const currentAuth = useRef(auth);
  currentSettings.current = settings;
  currentAuth.current = auth;

  useEffect(() => {
    if (
      !ownerId ||
      auth.status === "loading" ||
      initialized.current === generation
    )
      return;
    const controller = new AbortController();
    queue.current?.dispose();
    queue.current = null;
    setLoaded(false);
    setStatus("loading");
    setError(null);
    async function load() {
      try {
        const data = await repository.load({
          ownerId,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        queue.current = createWorkspaceQueue({
          settings: data.settings,
          version: data.version,
          put: (settings, version) =>
            repository.save({
              ownerId,
              csrfToken: currentAuth.current.csrfToken,
              settings,
              version,
            }),
          onStatus: (state, failure) => {
            setStatus(state);
            setError(failure || null);
          },
        });
        setHasGuestData(
          JSON.stringify(repository.readLegacySettings()) !==
            JSON.stringify(defaults()),
        );
        initialized.current = generation;
        setSettings(data.settings);
        setLoaded(true);
        setStatus("saved");
      } catch (failure) {
        if (controller.signal.aborted) return;
        setError(failure);
        setStatus("error");
      }
    }
    load();
    return () => controller.abort();
  }, [ownerId, auth.status, generation, repository]);

  useEffect(() => () => queue.current?.dispose(), []);

  const flush = useCallback(async () => {
    if (!ownerId || !loaded || !queue.current) return false;
    queue.current.update(currentSettings.current);
    try {
      await queue.current.flush();
      return true;
    } catch {
      return false;
    }
  }, [ownerId, loaded]);

  useEffect(() => {
    if (!ownerId || !loaded) return;
    queue.current?.update(settings);
    const timer = setTimeout(() => {
      flush();
    }, 450);
    return () => clearTimeout(timer);
  }, [settings, ownerId, loaded, flush]);

  const dirty = Boolean(ownerId && loaded && queue.current?.dirty);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function reload() {
    if (!ownerId) return;
    if (
      dirty &&
      !window.confirm(
        "Recarregar os dados da conta descartará as alterações ainda não salvas nesta aba. Exporte um backup antes, se precisar. Continuar?",
      )
    )
      return;
    await currentAuth.current.retry();
    setGeneration((value) => value + 1);
  }
  function importGuest() {
    if (
      !ownerId ||
      !loaded ||
      !window.confirm(
        "Substituir os dados desta conta pelos dados antigos salvos neste navegador?",
      )
    )
      return;
    setSettings(repository.readLegacySettings());
    setHasGuestData(false);
  }
  return {
    settings,
    setSettings,
    status,
    error,
    loaded,
    dirty,
    ownerId,
    hasGuestData,
    flush,
    reload,
    importGuest,
    retry: () => (loaded ? flush() : setGeneration((value) => value + 1)),
  };
}
