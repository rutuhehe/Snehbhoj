import { USE_MOCK } from './api';
import { mockDb } from './mockDb';
import { getSupabaseClient, throwIfSupabaseError } from './supabaseClient';

async function getAuthenticatedUser(client) {
  const { data: { user }, error } = await client.auth.getUser();
  throwIfSupabaseError(error);
  if (!user) throw new Error('Sign in before submitting a network report.');
  return user;
}

export async function getNetworkSubmissions({ mine = false } = {}) {
  const client = getSupabaseClient();
  const user = await getAuthenticatedUser(client);
  if (USE_MOCK) return mockDb.submissions.list({ submitterId: mine ? user.id : null });

  let query = client.from('network_submissions').select('*').order('submitted_at', { ascending: false });
  if (mine) query = query.eq('submitted_by', user.id);
  const { data, error } = await query;
  throwIfSupabaseError(error);
  return data ?? [];
}

export async function submitNetworkSubmission(payload) {
  const client = getSupabaseClient();
  const user = await getAuthenticatedUser(client);
  if (USE_MOCK) return mockDb.submissions.create({ ...payload, submitted_by: user.id });

  const { data, error } = await client.from('network_submissions')
    .insert({ ...payload, submitted_by: user.id })
    .select()
    .single();
  throwIfSupabaseError(error);
  return data;
}

export async function reviewNetworkSubmission(id, decision, reviewNote = '') {
  const client = getSupabaseClient();
  const user = await getAuthenticatedUser(client);
  if (USE_MOCK) {
    return mockDb.submissions.review(id, decision, { reviewerId: user.id, reviewNote });
  }

  const { data, error } = await client.rpc('admin_review_network_submission', {
    p_submission_id: Number(id),
    p_decision: decision,
    p_review_note: reviewNote || null,
  });
  throwIfSupabaseError(error);
  return data;
}
