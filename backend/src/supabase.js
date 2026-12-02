import { createClient } from '@supabase/supabase-js';
import { HttpError } from './errors.js';

export function getSupabaseConfig(env = process.env) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured.');
  return { url, key };
}

export function createUserSupabaseClient(accessToken, env = process.env) {
  const { url, key } = getSupabaseConfig(env);
  return createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

export async function authenticateRequest(request, _response, next) {
  try {
    const authorization = request.get('authorization') || '';
    const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) throw new HttpError(401, 'A Supabase access token is required.');

    const supabase = createUserSupabaseClient(token);
    const { data: userData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !userData?.user) throw new HttpError(401, 'The Supabase access token is invalid or expired.');

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, full_name, role')
      .eq('id', userData.user.id)
      .maybeSingle();
    if (profileError) throw new HttpError(403, 'Could not verify the authenticated profile role.');
    if (!profile) throw new HttpError(403, 'An authenticated profile is required.');

    request.auth = { user: userData.user, profile, accessToken: token, supabase };
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAdmin(request, _response, next) {
  if (request.auth?.profile?.role !== 'ADMIN') return next(new HttpError(403, 'Administrator role is required.'));
  return next();
}
