import { USE_MOCK } from './api';
import { mockDb } from './mockDb';
import { getSupabaseClient, throwIfSupabaseError } from './supabaseClient';

export const getTiffins = async () => {
  if (USE_MOCK) return mockDb.tiffins.list();
  const { data, error } = await getSupabaseClient().from('tiffin_orders').select('*').order('id');
  throwIfSupabaseError(error);
  return data;
};

export const addTiffin = async (payload) => {
  if (USE_MOCK) return mockDb.tiffins.create(payload);
  const client = getSupabaseClient();
  const { data: { user }, error: authError } = await client.auth.getUser();
  throwIfSupabaseError(authError);
  const { data, error } = await client.from('tiffin_orders').insert({
    ...payload, customer_id: user.id, collector_id: null, status: 'PENDING',
  }).select().single();
  throwIfSupabaseError(error);
  return data;
};

export const updateTiffin = async (id, payload) => {
  if (USE_MOCK) return mockDb.tiffins.update(id, payload);
  const { data, error } = await getSupabaseClient().from('tiffin_orders').update(payload).eq('id', id).select().single();
  throwIfSupabaseError(error);
  return data;
};

export const assignTiffin = async (id, collectorId) => {
  if (USE_MOCK) return mockDb.tiffins.update(id, { collector_id: collectorId ? Number(collectorId) : null, status: collectorId ? 'ASSIGNED' : 'PENDING' });
  return updateTiffin(id, collectorId
    ? { collector_id: Number(collectorId), status: 'ASSIGNED' }
    : { collector_id: null, status: 'PENDING' });
};

export const deleteTiffin = async (id) => {
  if (USE_MOCK) return mockDb.tiffins.remove(id);
  const { error } = await getSupabaseClient().from('tiffin_orders').delete().eq('id', id);
  throwIfSupabaseError(error);
  return { deleted: true };
};
