import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api.js";

// Loads `path` (re-loads when it or `query` change) and ignores responses that
// arrive after a newer request started.
export function useResource(path, { query, delay = 0, enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [version, setVersion] = useState(0);
  const queryKey = JSON.stringify(query ?? {});

  useEffect(() => {
    if (!enabled) return undefined;
    let stale = false;
    setLoading(true);
    const timer = setTimeout(() => {
      api(path, { query })
        .then((d) => !stale && (setData(d), setError(null)))
        .catch((e) => !stale && setError(e))
        .finally(() => !stale && setLoading(false));
    }, delay);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, queryKey, version, enabled]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, setData, error, loading, reload };
}
