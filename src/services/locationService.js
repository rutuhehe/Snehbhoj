import { USE_MOCK } from './api';
import { mockDb } from './mockDb';
import { getSupabaseClient, throwIfSupabaseError } from './supabaseClient';
import { isGreaterMumbaiLocation, OUTSIDE_GREATER_MUMBAI_MESSAGE } from '../../shared/greaterMumbaiServiceArea.js';

const normalizeEdge = (edge) => ({ ...edge, blocked: Boolean(edge.blocked) });

export const getLocations = async () => {
  if (USE_MOCK) return mockDb.locations.list();
  const { data, error } = await getSupabaseClient().from('locations').select('*').order('id');
  throwIfSupabaseError(error);
  return data;
};

export const addLocation = async (payload) => {
  validateServiceAreaCoordinates(payload);
  if (USE_MOCK) return mockDb.locations.create(payload);
  const client = getSupabaseClient();
  const { data: { user }, error: authError } = await client.auth.getUser();
  throwIfSupabaseError(authError);
  const { data, error } = await client.from('locations').insert({ ...payload, created_by: user.id }).select().single();
  throwIfSupabaseError(error);
  return data;
};

export const updateLocation = async (id, payload) => {
  validateServiceAreaCoordinates(payload);
  if (USE_MOCK) return mockDb.locations.update(id, payload);
  const { data, error } = await getSupabaseClient().from('locations').update(payload).eq('id', id).select().single();
  throwIfSupabaseError(error);
  return data;
};

function validateServiceAreaCoordinates(payload) {
  const hasLatitude = payload.latitude != null && payload.latitude !== '';
  const hasLongitude = payload.longitude != null && payload.longitude !== '';
  if (!hasLatitude && !hasLongitude) throw new Error('Choose a map location inside Greater Mumbai.');
  if (hasLatitude !== hasLongitude) throw new Error('Enter both latitude and longitude, or leave both empty.');
  if (hasLatitude && !isGreaterMumbaiLocation(payload)) throw new Error(OUTSIDE_GREATER_MUMBAI_MESSAGE);
}

export const deleteLocation = async (id) => {
  if (USE_MOCK) return mockDb.locations.remove(id);
  const { error } = await getSupabaseClient().from('locations').delete().eq('id', id);
  throwIfSupabaseError(error);
  return { deleted: true };
};

export const getEdges = async () => {
  if (USE_MOCK) return (await mockDb.edges.list()).map(normalizeEdge);
  const { data, error } = await getSupabaseClient().from('connections').select('*').order('id');
  throwIfSupabaseError(error);
  return data.map(normalizeEdge);
};

export const addEdge = async (payload) => {
  if (USE_MOCK) return normalizeEdge(await mockDb.edges.create(payload));
  const client = getSupabaseClient();
  const { data: { user }, error: authError } = await client.auth.getUser();
  throwIfSupabaseError(authError);
  const { data, error } = await client.from('connections').insert({ ...payload, created_by: user.id }).select().single();
  throwIfSupabaseError(error);
  return normalizeEdge(data);
};

export const updateEdge = async (id, payload) => {
  if (USE_MOCK) return normalizeEdge(await mockDb.edges.update(id, payload));
  const { data, error } = await getSupabaseClient().from('connections').update(payload).eq('id', id).select().single();
  throwIfSupabaseError(error);
  return normalizeEdge(data);
};

export const setEdgeBlocked = (id, blocked) => updateEdge(id, { blocked });

export const deleteEdge = async (id) => {
  if (USE_MOCK) return mockDb.edges.remove(id);
  const { error } = await getSupabaseClient().from('connections').delete().eq('id', id);
  throwIfSupabaseError(error);
  return { deleted: true };
};
