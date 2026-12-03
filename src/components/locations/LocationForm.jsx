import { useState } from 'react';
import useFormState from '../../hooks/useFormState';
import { validateLocation } from '../../utils/validators';
import { LOCATION_TYPES, TYPE_LABELS, MAP_SIZE, MAP_PADDING } from '../../utils/constants';
import FormField from '../common/FormField';
import Button from '../common/Button';
import Banner from '../common/Banner';
import LeafletMap from '../map/LeafletMapLoader';

const EMPTY = { name: '', type: 'HOME', x: '', y: '', address: '', latitude: '', longitude: '' };

const typeOptions = LOCATION_TYPES.map((type) => ({ value: type, label: `${type} – ${TYPE_LABELS[type]}` }));

// Used both to add (no initialValues) and to edit (initialValues = existing location).
export default function LocationForm({ locations, initialValues, onSubmit, onCancel, submitLabel = 'Add location' }) {
  const [mapPickError, setMapPickError] = useState('');
  const editingId = initialValues?.id ?? null;
  const form = useFormState({
    initialValues: initialValues
      ? {
          name: initialValues.name,
          type: initialValues.type,
          x: String(initialValues.x),
          y: String(initialValues.y),
          address: initialValues.address ?? '',
          latitude: initialValues.latitude == null ? '' : String(initialValues.latitude),
          longitude: initialValues.longitude == null ? '' : String(initialValues.longitude),
        }
      : EMPTY,
    validate: (values) => validateLocation(values, locations, editingId),
    toPayload: (v) => ({
      name: v.name.trim(),
      type: v.type,
      x: Number(v.x),
      y: Number(v.y),
      address: v.address.trim() || null,
      latitude: v.latitude === '' ? null : Number(v.latitude),
      longitude: v.longitude === '' ? null : Number(v.longitude),
    }),
    onSubmit,
    resetOnSuccess: !editingId,
  });

  const { values, errors, handleChange, setFieldValue } = form;
  const handleMapPick = ({ latitude, longitude }) => {
    setMapPickError('');
    setFieldValue('latitude', String(latitude));
    setFieldValue('longitude', String(longitude));
    setFieldValue('x', String(Math.max(20, Math.min(880, Math.round(20 + (longitude - 72.6) * 1433.333)))));
    setFieldValue('y', String(Math.max(20, Math.min(540, Math.round(20 + (19.35 - latitude) * 866.667)))));
  };

  return (
    <form className="form" onSubmit={form.handleSubmit} noValidate>
      {form.submitError && <Banner tone="error">{form.submitError}</Banner>}
      <FormField label="Location name" name="name" value={values.name} onChange={handleChange} error={errors.name} placeholder="e.g. Andheri Home C" />
      <FormField label="Location type" name="type" as="select" options={typeOptions} value={values.type} onChange={handleChange} error={errors.type} />
      <FormField label="Address" name="address" value={values.address} onChange={handleChange} placeholder="Street address or landmark" />
      <p className="muted">Click the OpenStreetMap map to set latitude and longitude. The address field remains manual.</p>
      <LeafletMap
        locations={locations}
        selectedLocationId={editingId}
        selectedCoordinates={values.latitude !== '' && values.longitude !== ''
          ? { latitude: Number(values.latitude), longitude: Number(values.longitude) }
          : null}
        onMapPick={handleMapPick}
        onMapPickRejected={setMapPickError}
        height={240}
        className="location-form__map"
      />
      {mapPickError && <p className="text-danger" role="alert">{mapPickError}</p>}
      <div className="form__row">
        <FormField
          label="X position"
          name="x"
          type="number"
          value={values.x}
          onChange={handleChange}
          error={errors.x}
          hint={`${MAP_PADDING} – ${MAP_SIZE.width - MAP_PADDING}`}
        />
        <FormField
          label="Y position"
          name="y"
          type="number"
          value={values.y}
          onChange={handleChange}
          error={errors.y}
          hint={`${MAP_PADDING} – ${MAP_SIZE.height - MAP_PADDING}`}
        />
      </div>
      <div className="form__row">
        <FormField label="Latitude" name="latitude" type="number" step="any" min="-90" max="90" value={values.latitude} onChange={handleChange} error={errors.latitude} hint="Required: choose a point inside Greater Mumbai" />
        <FormField label="Longitude" name="longitude" type="number" step="any" min="-180" max="180" value={values.longitude} onChange={handleChange} error={errors.longitude} hint="Required: choose a point inside Greater Mumbai" />
      </div>
      <div className="form__actions">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={form.saving}>
            Cancel
          </Button>
        )}
        <Button type="submit" icon={editingId ? 'check' : 'plus'} loading={form.saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
