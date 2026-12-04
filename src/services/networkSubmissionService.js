import { USE_MOCK } from './api';
import { mockDb } from './mockDb';
import { getSupabaseClient, throwIfSupabaseError } from './supabaseClient';
import { isGreaterMumbaiLocation, OUTSIDE_GREATER_MUMBAI_MESSAGE } from '../../shared/greaterMumbaiServiceArea.js';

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
  if (['ADDRESS', 'MISSING_LOCATION'].includes(payload.submission_type) && !isGreaterMumbaiLocation(payload)) {
    throw new Error(OUTSIDE_GREATER_MUMBAI_MESSAGE);
  }
  if (payload.submission_type === 'INCORRECT_ADDRESS' && payload.latitude != null && !isGreaterMumbaiLocation(payload)) {
    throw new Error(OUTSIDE_GREATER_MUMBAI_MESSAGE);
  }
  const client = getSupabaseClient();
  const user = await getAuthenticatedUser(client);
  if (payload.submission_type === 'ADDRESS') {
    if (USE_MOCK) return mockDb.locations.createCustomerAddress(payload);

    const { data, error } = await client.rpc('submit_customer_delivery_address', {
      p_name: payload.name,
      p_location_type: payload.location_type,
      p_address: payload.address,
      p_latitude: Number(payload.latitude),
      p_longitude: Number(payload.longitude),
    });
    throwIfSupabaseError(error);
    return data;
  }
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
