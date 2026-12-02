import { USE_MOCK } from './api';
import { mockDb } from './mockDb';
import { getSupabaseClient, throwIfSupabaseError } from './supabaseClient';

export const getCollectors = async () => {
  if (USE_MOCK) return mockDb.collectors.list();
  const { data, error } = await getSupabaseClient().from('collectors').select('*').order('id');
  throwIfSupabaseError(error);
  return data;
};

export const addCollector = async (payload) => {
  if (USE_MOCK) return mockDb.collectors.create(payload);
  const client = getSupabaseClient();
  const { data: { user }, error: authError } = await client.auth.getUser();
  throwIfSupabaseError(authError);
  const { data, error } = await client.from('collectors').insert({ ...payload, created_by: user.id }).select().single();
  throwIfSupabaseError(error);
  return data;
};

export const updateCollector = async (id, payload) => {
  if (USE_MOCK) return mockDb.collectors.update(id, payload);
  const { data, error } = await getSupabaseClient().from('collectors').update(payload).eq('id', id).select().single();
  throwIfSupabaseError(error);
  return data;
};

export const deleteCollector = async (id) => {
  if (USE_MOCK) return mockDb.collectors.remove(id);
  const { error } = await getSupabaseClient().from('collectors').delete().eq('id', id);
  throwIfSupabaseError(error);
  return { deleted: true };
};

export async function getLinkableCollectorProfiles() {
  const client = getSupabaseClient();
  const [profilesResult, collectorsResult] = await Promise.all([
    client.from('profiles').select('id, full_name, phone, role').in('role', ['CUSTOMER', 'COLLECTOR']),
    client.from('collectors').select('profile_id'),
  ]);
  throwIfSupabaseError(profilesResult.error);
  throwIfSupabaseError(collectorsResult.error);
  const linked = new Set(collectorsResult.data.map((row) => row.profile_id).filter(Boolean));
  return profilesResult.data.filter((profile) => !linked.has(profile.id));
}

export async function linkCollectorProfile(collectorId, profileId) {
  const { error } = await getSupabaseClient().rpc('admin_link_collector_profile', {
    p_collector_id: Number(collectorId),
    p_profile_id: profileId,
  });
  throwIfSupabaseError(error);
}
