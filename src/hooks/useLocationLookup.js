import { useMemo } from 'react';
import { useAppData } from '../context/AppDataContext';

// Fast id -> location lookups (a Map) plus a safe name helper.
export default function useLocationLookup() {
  const { locations } = useAppData();
  return useMemo(() => {
    const locationById = new Map(locations.map((l) => [l.id, l]));
    const locationName = (id) => locationById.get(id)?.name ?? `Location #${id}`;
    return { locationById, locationName };
  }, [locations]);
}
