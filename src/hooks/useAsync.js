import { useCallback, useEffect, useRef, useState } from 'react';
import { friendlyError } from '../lib/supabase';

/**
 * Run an async loader and track { data, loading, error }. Re-runs when deps change.
 * `reload()` runs it again without clearing the current data.
 */
export function useAsync(loader, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const seq = useRef(0);

  const run = useCallback(async (keepData = false) => {
    const id = ++seq.current;
    setState((s) => ({ data: keepData ? s.data : null, loading: true, error: null }));
    try {
      const data = await loader();
      if (id === seq.current) setState({ data, loading: false, error: null });
    } catch (e) {
      if (id === seq.current) setState((s) => ({ data: s.data, loading: false, error: friendlyError(e) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    run();
  }, [run]);

  return { ...state, reload: () => run(true), setData: (d) => setState((s) => ({ ...s, data: typeof d === 'function' ? d(s.data) : d })) };
}
