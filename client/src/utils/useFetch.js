import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api/client.js';

/** GET with loading/error state. Pass url = null to skip. Stale responses are ignored. */
export function useFetch(url, params) {
  const key = url ? `${url}|${JSON.stringify(params ?? {})}` : null;
  const [state, setState] = useState({ key: null, data: null, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!key) return undefined;
    let active = true;
    const [path, query] = key.split(/\|(.*)/s);
    api.get(path, { params: JSON.parse(query) })
      .then((res) => active && setState({ key, data: res.data, error: null }))
      .catch((error) => active && setState({ key, data: null, error: errorMessage(error) }));
    return () => { active = false; };
  }, [key, version]);

  const current = state.key === key;
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data: current ? state.data : null, error: current ? state.error : null, loading: Boolean(key) && !current, reload };
}
