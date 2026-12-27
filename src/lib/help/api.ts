import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth/AuthContext';
import type { HelpCenter } from './model';
export const EMPTY_HELP: HelpCenter = { sections: [], articles: [], faqs: [] };
export function useHelpCenter(language: string) {
  const { user, roles } = useAuth();
  return useQuery({ queryKey: ['help-center', language, user?.id || 'public', roles.includes('super_admin')], queryFn: async () => {
    const { data, error } = await supabase.rpc('get_help_center', { _lang: language });
    if (error) throw error;
    return (data || EMPTY_HELP) as unknown as HelpCenter;
  }, staleTime: 60000 });
}
export function useHelpAdmin() {
  return useQuery({ queryKey: ['help-admin'], queryFn: async () => {
    const [s, a, f] = await Promise.all([
      supabase.from('help_sections').select('*').order('position').limit(1000),
      supabase.from('help_articles').select('*').order('position').limit(1000),
      supabase.from('help_faqs').select('*').order('category').order('position').limit(1000)
    ]);
    if (s.error || a.error || f.error) throw s.error || a.error || f.error;
    return { sections: s.data, articles: a.data, faqs: f.data };
  } });
}
