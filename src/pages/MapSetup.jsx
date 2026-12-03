import { useState } from 'react';
import { useAppData } from '../context/AppDataContext';
import { useToast } from '../context/ToastContext';
import useLocationLookup from '../hooks/useLocationLookup';
import PageLayout from '../components/layout/PageLayout';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import StatusBadge from '../components/common/StatusBadge';
import NetworkMap from '../components/map/NetworkMap';
import MapLegend from '../components/map/MapLegend';
import GoogleNetworkMap from '../components/map/GoogleNetworkMap';
import NetworkSubmissions from '../components/map/NetworkSubmissions';
import LocationForm from '../components/locations/LocationForm';
import LocationTable from '../components/locations/LocationTable';
import ConnectionForm from '../components/locations/ConnectionForm';
import ConnectionTable from '../components/locations/ConnectionTable';
import { addLocation, updateLocation, deleteLocation, addEdge, updateEdge, setEdgeBlocked, deleteEdge } from '../services/locationService';
import { tiffinLabel } from '../utils/format';
import { useLanguage } from '../context/LanguageContext';
import { GOOGLE_MAPS_CONFIGURED } from '../utils/googleMaps';

export default function MapSetup() {
  const { t } = useLanguage();
  const { locations, edges, tiffins, collectors, refresh } = useAppData();
  const { showToast } = useToast();
  const { locationName } = useLocationLookup();

  const [formTab, setFormTab] = useState('location'); // location | connection
  const [selectedId, setSelectedId] = useState(null);
  const [editingLocation, setEditingLocation] = useState(null);
  const [editingEdge, setEditingEdge] = useState(null);
  const [deleting, setDeleting] = useState(null); // { kind: 'location' | 'edge', item }

  const selected = locations.find((l) => l.id === selectedId) ?? null;
  const selectedEdges = selected ? edges.filter((e) => e.from_id === selected.id || e.to_id === selected.id) : [];
  const selectedTiffins = selected
    ? tiffins.filter((t) => t.pickup_id === selected.id || t.dest_id === selected.id)
    : [];
  const selectedCollectors = selected ? collectors.filter((c) => c.start_location_id === selected.id) : [];

  // ----- location actions -----
  const handleAddLocation = async (payload) => {
    await addLocation(payload);
    await refresh('locations');
    showToast(t('Location "{name}" added.', { name: payload.name }));
  };
  const handleEditLocation = async (payload) => {
    await updateLocation(editingLocation.id, payload);
    await refresh('locations');
    setEditingLocation(null);
    showToast(t('Location "{name}" updated.', { name: payload.name }));
  };

  // ----- connection actions -----
  const handleAddEdge = async (payload) => {
    await addEdge(payload);
    await refresh('edges');
    showToast(t('Connection added.'));
  };
  const handleEditEdge = async (payload) => {
    await updateEdge(editingEdge.id, payload);
    await refresh('edges');
    setEditingEdge(null);
    showToast(t('Connection updated.'));
  };
  const handleToggleBlocked = async (edge) => {
    try {
      await setEdgeBlocked(edge.id, !edge.blocked);
      await refresh('edges');
      showToast(edge.blocked ? t('Connection unblocked.') : t('Connection blocked. Re-run the optimiser to re-plan.'));
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  // ----- delete (shared confirmation) -----
  const confirmDelete = async () => {
    try {
      if (deleting.kind === 'location') {
        await deleteLocation(deleting.item.id);
        if (selectedId === deleting.item.id) setSelectedId(null);
        await refresh('locations', 'edges');
        showToast(t('Location "{name}" deleted.', { name: deleting.item.name }));
      } else {
        await deleteEdge(deleting.item.id);
        await refresh('edges');
        showToast(t('Connection deleted.'));
      }
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setDeleting(null);
    }
  };

  const deleteMessage =
    deleting?.kind === 'location'
      ? t('Delete "{name}"? Its connections will be removed too. This cannot be undone.', { name: deleting.item.name })
      : deleting
        ? t('Delete the connection {from} – {to}? This cannot be undone.', {
            from: locationName(deleting.item.from_id),
            to: locationName(deleting.item.to_id),
          })
        : '';

  return (
    <PageLayout
      title="Map Setup"
      description="Build the delivery network: places, and the travel times that connect them."
    >
      <div className="grid grid--map">
        <section className="card">
          <div className="card__header">
            <h2>{t('Network map')}</h2>
            <span className="muted">{t(GOOGLE_MAPS_CONFIGURED ? 'Interactive Google map · select a marker for details' : 'Illustrative diagram · select a node for details')}</span>
          </div>
            {GOOGLE_MAPS_CONFIGURED ? (
              <GoogleNetworkMap locations={locations} edges={edges} selectedLocationId={selectedId} onSelectLocation={setSelectedId} />
            ) : (
              <NetworkMap locations={locations} edges={edges} selectedId={selectedId} onSelect={setSelectedId} />
            )}
          {locations.length > 0 && <MapLegend />}
        </section>

        <div className="stack">
          <section className="card">
            <div className="tabs" role="tablist">
              <button type="button" role="tab" aria-selected={formTab === 'location'} className={`tabs__tab ${formTab === 'location' ? 'is-active' : ''}`} onClick={() => setFormTab('location')}>
                {t('Add location')}
              </button>
              <button type="button" role="tab" aria-selected={formTab === 'connection'} className={`tabs__tab ${formTab === 'connection' ? 'is-active' : ''}`} onClick={() => setFormTab('connection')}>
                {t('Add connection')}
              </button>
            </div>
            {formTab === 'location' ? (
              <LocationForm locations={locations} onSubmit={handleAddLocation} />
            ) : (
              <ConnectionForm locations={locations} edges={edges} onSubmit={handleAddEdge} />
            )}
          </section>

          {selected && (
            <section className="card node-info">
              <div className="card__header">
                <h2>{selected.name}</h2>
                <StatusBadge status={selected.type} />
              </div>
              <dl className="kv">
                {selected.address && <div><dt>{t('Address')}</dt><dd>{selected.address}</dd></div>}
                {selected.latitude != null && selected.longitude != null && (
                  <div><dt>{t('Coordinates')}</dt><dd>{selected.latitude}, {selected.longitude}</dd></div>
                )}
                <div>
                  <dt>{t('Position')}</dt>
                  <dd>
                    x {selected.x}, y {selected.y}
                  </dd>
                </div>
                <div>
                  <dt>{t('Connections')}</dt>
                  <dd>{selectedEdges.length}</dd>
                </div>
                <div>
                  <dt>{t('Tiffin orders')}</dt>
                  <dd>{selectedTiffins.length ? selectedTiffins.map((t) => tiffinLabel(t.id)).join(', ') : 'None'}</dd>
                </div>
                <div>
                  <dt>{t('Collectors starting here')}</dt>
                  <dd>{selectedCollectors.length ? selectedCollectors.map((c) => c.name).join(', ') : 'None'}</dd>
                </div>
              </dl>
              {selectedEdges.length > 0 && (
                <ul className="mini-list">
                  {selectedEdges.map((edge) => {
                    const otherId = edge.from_id === selected.id ? edge.to_id : edge.from_id;
                    return (
                      <li key={edge.id}>
                        <span>{locationName(otherId)}</span>
                        <span className="muted">
                          {edge.time_min} {t('min')} · {t(edge.mode.toLowerCase())}
                          {edge.blocked ? ` · ${t('blocked')}` : ''}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="form__actions">
                <Button size="sm" variant="secondary" icon="edit" onClick={() => setEditingLocation(selected)}>
                  Edit
                </Button>
                <Button size="sm" variant="secondary" icon="trash" onClick={() => setDeleting({ kind: 'location', item: selected })}>
                  Delete
                </Button>
              </div>
            </section>
          )}
        </div>
      </div>

      <NetworkSubmissions />

      <section className="card">
        <div className="card__header">
          <h2>{t('Locations')}</h2>
          <span className="muted">{locations.length} {t('total')}</span>
        </div>
        {locations.length ? (
          <LocationTable
            locations={locations}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onEdit={setEditingLocation}
            onDelete={(item) => setDeleting({ kind: 'location', item })}
          />
        ) : (
          <EmptyState icon="map" title="No locations yet" message="Add your first location using the form." />
        )}
      </section>

      <section className="card">
        <div className="card__header">
          <h2>{t('Connections')}</h2>
          <span className="muted">{edges.length} {t('total')} · {t('connections work in both directions')}</span>
        </div>
        {edges.length ? (
          <ConnectionTable
            edges={edges}
            locationName={locationName}
            onEdit={setEditingEdge}
            onToggleBlocked={handleToggleBlocked}
            onDelete={(item) => setDeleting({ kind: 'edge', item })}
          />
        ) : (
          <EmptyState icon="route" title="No connections yet" message="Connect two locations with a travel time and mode (walk, cycle or train)." />
        )}
      </section>

      {editingLocation && (
        <Modal title={t('Edit {name}', { name: editingLocation.name })} onClose={() => setEditingLocation(null)}>
          <LocationForm
            locations={locations}
            initialValues={editingLocation}
            onSubmit={handleEditLocation}
            onCancel={() => setEditingLocation(null)}
            submitLabel="Save changes"
          />
        </Modal>
      )}
      {editingEdge && (
        <Modal title={t('Edit connection')} onClose={() => setEditingEdge(null)}>
          <ConnectionForm
            locations={locations}
            edges={edges}
            initialValues={editingEdge}
            onSubmit={handleEditEdge}
            onCancel={() => setEditingEdge(null)}
            submitLabel="Save changes"
          />
        </Modal>
      )}
      {deleting && (
        <ConfirmDialog
          title={t(deleting.kind === 'location' ? 'Delete location?' : 'Delete connection?')}
          message={deleteMessage}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </PageLayout>
  );
}
