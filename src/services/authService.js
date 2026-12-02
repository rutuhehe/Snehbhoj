import { getSupabaseClient, throwIfSupabaseError } from './supabaseClient';

function normalizeUser(authUser, profile, application = null) {
  return {
    id: authUser.id,
    email: authUser.email,
    full_name: profile.full_name,
    phone: profile.phone,
    roles: [profile.role],
    collector_application_status: application?.status ?? null,
  };
}

async function ensureCollectorApplication(authUser) {
  if (authUser.user_metadata?.registration_type !== 'COLLECTOR_APPLICANT') return null;
  const supabase = getSupabaseClient();
  const { data: profile, error: profileError } = await supabase.from('profiles').select('role').eq('id', authUser.id).single();
  throwIfSupabaseError(profileError);
  if (profile.role !== 'CUSTOMER') return null;
  const { data: existing, error: lookupError } = await supabase
    .from('collector_registration_applications')
    .select('id, status')
    .eq('user_id', authUser.id)
    .order('submitted_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  throwIfSupabaseError(lookupError);
  if (existing) return existing;
  const { data, error } = await supabase
    .from('collector_registration_applications')
    .insert({ user_id: authUser.id, status: 'PENDING' })
    .select('id, status')
    .single();
  if (error?.code === '23505') {
    const { data: concurrentApplication, error: concurrentError } = await supabase
      .from('collector_registration_applications')
      .select('id, status')
      .eq('user_id', authUser.id)
      .eq('status', 'PENDING')
      .maybeSingle();
    throwIfSupabaseError(concurrentError);
    if (concurrentApplication) return concurrentApplication;
  }
  throwIfSupabaseError(error);
  return data;
}

async function loadUser(authUser) {
  if (!authUser) return null;
  const supabase = getSupabaseClient();
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, role')
    .eq('id', authUser.id)
    .single();
  throwIfSupabaseError(error);

  let application = null;
  if (profile.role === 'CUSTOMER') {
    const { data, error: applicationError } = await supabase
      .from('collector_registration_applications')
      .select('id, status')
      .eq('user_id', authUser.id)
      .order('submitted_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    throwIfSupabaseError(applicationError);
    application = data;
  }
  return normalizeUser(authUser, profile, application);
}

export async function login({ email, password }) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  throwIfSupabaseError(error);
  await ensureCollectorApplication(data.user);
  return { user: await loadUser(data.user) };
}

export async function register({ name, email, password, accountType = 'CUSTOMER' }) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        full_name: name.trim(),
        // This asks for an application only; it never sets a role or grants permissions.
        registration_type: accountType === 'COLLECTOR_APPLICANT' ? 'COLLECTOR_APPLICANT' : 'CUSTOMER',
      },
    },
  });
  throwIfSupabaseError(error);
  if (!data.user) throw new Error('Supabase did not return an account.');
  if (!data.session) return { user: null, authenticated: false, needsEmailConfirmation: true };
  await ensureCollectorApplication(data.user);
  return { user: await loadUser(data.user), authenticated: true, needsEmailConfirmation: false };
}

export async function getCurrentUser() {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  await ensureCollectorApplication(data.user);
  return loadUser(data.user);
}

export async function logout() {
  const { error } = await getSupabaseClient().auth.signOut();
  throwIfSupabaseError(error);
}

export async function requestPasswordReset(email) {
  const redirectTo = `${window.location.origin}/reset-password`;
  const { error } = await getSupabaseClient().auth.resetPasswordForEmail(email.trim(), { redirectTo });
  throwIfSupabaseError(error);
}

export async function updatePassword(password) {
  const { error } = await getSupabaseClient().auth.updateUser({ password });
  throwIfSupabaseError(error);
}

export function onAuthStateChange(callback) {
  const { data } = getSupabaseClient().auth.onAuthStateChange((_event, session) => callback(session?.user ?? null));
  return () => data.subscription.unsubscribe();
}

export async function getAccessToken() {
  const { data, error } = await getSupabaseClient().auth.getSession();
  throwIfSupabaseError(error);
  return data.session?.access_token ?? null;
}
