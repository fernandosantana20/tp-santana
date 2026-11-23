import Constants from 'expo-constants';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Script } from '@/types';

const extra = (Constants.expoConfig?.extra ?? {}) as {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
};

const SUPABASE_URL = extra.supabaseUrl || process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const SUPABASE_ANON_KEY =
  extra.supabaseAnonKey || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

let client: SupabaseClient | null = null;

/**
 * Supabase is strictly optional. The app works 100% locally with SQLite
 * and never transmits scripts or videos without explicit user authorization.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}

/**
 * Optional future cloud sync for scripts (only triggered when explicitly enabled by the user).
 */
export async function syncScriptsToCloud(scripts: Script[]): Promise<{
  synced: number;
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { synced: 0, error: 'Supabase não configurado.' };
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user?.id;
  if (!userId) {
    return { synced: 0, error: 'Faça login para sincronizar roteiros na nuvem.' };
  }

  const payload = scripts.map((s) => ({
    id: s.id,
    user_id: userId,
    title: s.title,
    content: s.content,
    category: s.category,
    word_count: s.wordCount,
    estimated_seconds: s.estimatedSeconds,
    updated_at: new Date(s.updatedAt).toISOString(),
  }));

  const { error } = await supabase.from('scripts').upsert(payload, { onConflict: 'id' });
  if (error) {
    return { synced: 0, error: error.message };
  }
  return { synced: payload.length };
}
