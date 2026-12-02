import { getSupabaseClient, throwIfSupabaseError } from './supabaseClient';

export async function getCollectorApplications() {
  const client = getSupabaseClient();
  const { data: applications, error } = await client
    .from('collector_registration_applications')
    .select('*')
    .order('submitted_at', { ascending: false });
  throwIfSupabaseError(error);
  if (!applications.length) return [];
  const ids = [...new Set(applications.flatMap((row) => [row.user_id, row.reviewed_by]).filter(Boolean))];
  const { data: profiles, error: profileError } = await client.from('profiles').select('id, full_name, phone').in('id', ids);
  throwIfSupabaseError(profileError);
  return joinProfiles(applications, profiles);
}

function joinProfiles(applications, profiles = []) {
  const byId = new Map(profiles.map((profile) => [profile.id, profile]));
  return applications.map((application) => ({
    ...application,
    applicant: byId.get(application.user_id) ?? null,
    reviewer: byId.get(application.reviewed_by) ?? null,
  }));
}

export async function reviewCollectorApplication({ applicationId, decision, capacity, startLocationId, collectorId = null }) {
  const { data, error } = await getSupabaseClient().rpc('admin_review_collector_application', {
    p_application_id: Number(applicationId),
    p_decision: decision,
    p_capacity: capacity == null ? null : Number(capacity),
    p_start_location_id: startLocationId == null ? null : Number(startLocationId),
    p_collector_id: collectorId == null ? null : Number(collectorId),
  });
  throwIfSupabaseError(error);
  return data;
}
