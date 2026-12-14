import { useCallback, useEffect, useRef, useState } from "react";
import {
  defaults,
  readSettings,
  STORAGE_KEY,
  validateBackup,
} from "./model.js";
import { createWorkspaceQueue, workspaceRequest } from "./workspace-api.js";

function guestSettings() {
  try {
    return readSettings(window.localStorage);
  } catch {
    return defaults();
  }
}

export default function useWorkspace(auth) {
  const ownerId = auth.user?.id || null;
  const [settings, setSettings] = useState(defaults);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [hasGuestData, setHasGuestData] = useState(false);
  const queue = useRef(null);
  const initialized = useRef(-1);
  const guestSaved = useRef("");
  const currentSettings = useRef(settings);
  const currentAuth = useRef(auth);
  currentSettings.current = settings;
  currentAuth.current = auth;

  useEffect(() => {
    if (auth.status === "loading" || initialized.current === generation) return;
    const controller = new AbortController();
    queue.current?.dispose();
    queue.current = null;
    setLoaded(false);
    setStatus("loading");
    setError(null);
    async function load() {
      try {
        let data;
        if (ownerId) {
          data = await workspaceRequest({ ownerId, signal: controller.signal });
          if (controller.signal.aborted) return;
          queue.current = createWorkspaceQueue({
            settings: data.settings,
            version: data.version,
            put: (settings, version) =>
              workspaceRequest({
                ownerId,
                csrfToken: currentAuth.current.csrfToken,
                method: "PUT",
                body: JSON.stringify({ settings, version }),
              }),
            onStatus: (state, failure) => {
              setStatus(state);
              setError(failure || null);
            },
          });
          setHasGuestData(
            JSON.stringify(guestSettings()) !== JSON.stringify(defaults()),
          );
        } else {
          data = { settings: guestSettings() };
          guestSaved.current = JSON.stringify(data.settings);
        }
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
  }, [ownerId, auth.status, generation]);

  useEffect(() => () => queue.current?.dispose(), []);

  const flush = useCallback(async () => {
    if (!loaded) return false;
    if (ownerId) {
      if (!queue.current) return false;
      queue.current.update(currentSettings.current);
      try {
        await queue.current.flush();
        return true;
      } catch {
        return false;
      }
    }
    try {
      const serialized = JSON.stringify(currentSettings.current);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      guestSaved.current = serialized;
      setStatus("saved");
      setError(null);
      return true;
    } catch (failure) {
      setStatus("error");
      setError(failure);
      return false;
    }
  }, [ownerId, loaded]);

  useEffect(() => {
    if (!loaded) return;
    if (!ownerId) {
      if (JSON.stringify(settings) !== guestSaved.current) flush();
      return;
    }
    queue.current?.update(settings);
    const timer = setTimeout(() => {
      flush();
    }, 450);
    return () => clearTimeout(timer);
  }, [settings, ownerId, loaded, flush]);

  useEffect(() => {
    if (ownerId || !loaded) return;
    const changed = (event) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const data = validateBackup(JSON.parse(event.newValue));
        guestSaved.current = JSON.stringify(data);
        setSettings(data);
      } catch {
        /* Invalid changes must not replace valid data. */
      }
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, [ownerId, loaded]);

  const dirty =
    loaded &&
    (ownerId
      ? Boolean(queue.current?.dirty)
      : JSON.stringify(settings) !== guestSaved.current);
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
        "Substituir os dados desta conta pelos dados do modo visitante deste navegador?",
      )
    )
      return;
    setSettings(guestSettings());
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
