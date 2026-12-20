import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

/** Live notifications for the signed-in user (Supabase Realtime + RLS). */
export function useNotifications() {
  const { user } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState([]);

  const load = useCallback(async () => {
    if (!user) return setItems([]);
    const { data } = await supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(30);
    setItems(data || []);
  }, [user]);

  useEffect(() => {
    load();
    if (!user) return undefined;
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, (payload) => {
        setItems((list) => [payload.new, ...list].slice(0, 30));
        toast(payload.new.body || '', 'info', payload.new.title);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, load, toast]);

  const markAllRead = async () => {
    const now = new Date().toISOString();
    setItems((list) => list.map((n) => ({ ...n, read_at: n.read_at || now })));
    await supabase.from('notifications').update({ read_at: now }).eq('user_id', user.id).is('read_at', null);
  };

  const markRead = async (id) => {
    const now = new Date().toISOString();
    setItems((list) => list.map((n) => (n.id === id ? { ...n, read_at: n.read_at || now } : n)));
    await supabase.from('notifications').update({ read_at: now }).eq('id', id).is('read_at', null);
  };

  return { items, unread: items.filter((n) => !n.read_at).length, markAllRead, markRead, reload: load };
}
