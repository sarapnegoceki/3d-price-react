import { useCallback, useEffect, useRef, useState } from "react";

export default function useToastViewModel() {
  const [toast, setToast] = useState("");
  const toastTimer = useRef();
  const notify = useCallback((message) => {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(""), 3200);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  return { toast, notify };
}
