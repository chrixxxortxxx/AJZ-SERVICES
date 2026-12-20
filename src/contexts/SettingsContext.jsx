import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const SettingsContext = createContext({ settings: {}, loading: true, reload: () => {} });

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const { data, error } = await supabase.from('website_settings').select('setting_key, setting_value');
    if (!error && data) setSettings(Object.fromEntries(data.map((r) => [r.setting_key, r.setting_value])));
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return <SettingsContext.Provider value={{ settings, loading, reload }}>{children}</SettingsContext.Provider>;
}

/** Read settings. `s('phone')` returns the value or null. */
export function useSettings() {
  const ctx = useContext(SettingsContext);
  const s = (key, fallback = null) => {
    const v = ctx.settings[key];
    return v === undefined || v === null || v === '' ? fallback : v;
  };
  return { ...ctx, s };
}
