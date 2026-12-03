import useFormState from '../../hooks/useFormState';
import { validateTiffin } from '../../utils/validators';
import { USE_MOCK } from '../../services/api';
import FormField from '../common/FormField';
import Button from '../common/Button';
import Banner from '../common/Banner';
import { tiffinLabel } from '../../utils/format';
import { useLanguage } from '../../context/LanguageContext';
import { isGreaterMumbaiLocation } from '../../../shared/greaterMumbaiServiceArea.js';

const EMPTY = { pickup_id: '', dest_id: '', deadline_min: '' };

export default function TiffinForm({ locations, locationById, initialValues, onSubmit, onCancel, submitLabel = 'Add tiffin' }) {
  const { t } = useLanguage();
  const editingId = initialValues?.id ?? null;
  const form = useFormState({
    initialValues: initialValues
      ? { pickup_id: String(initialValues.pickup_id), dest_id: String(initialValues.dest_id), deadline_min: String(initialValues.deadline_min) }
      : EMPTY,
    validate: (values) => validateTiffin(values, locationById),
    toPayload: (v) => ({ pickup_id: Number(v.pickup_id), dest_id: Number(v.dest_id), deadline_min: Number(v.deadline_min) }),
    onSubmit,
    resetOnSuccess: !editingId,
  });

  const { values, errors, handleChange } = form;
  const locationLabel = (location) => `${location.name}${location.address ? ` — ${location.address}` : ''}`;
  const homeOptions = locations.filter((l) => l.type === 'HOME' && isGreaterMumbaiLocation(l)).map((l) => ({ value: l.id, label: locationLabel(l) }));
  const officeOptions = locations.filter((l) => l.type === 'OFFICE' && isGreaterMumbaiLocation(l)).map((l) => ({ value: l.id, label: locationLabel(l) }));
  const missingLocations = !homeOptions.length || !officeOptions.length;

  return (
    <form className="form" onSubmit={form.handleSubmit} noValidate>
      {form.submitError && <Banner tone="error">{form.submitError}</Banner>}
      <FormField
        label="Tiffin ID"
        name="id"
        value={editingId ? tiffinLabel(editingId) : USE_MOCK ? t('Auto-generated') : t('Assigned by the server')}
        disabled
        readOnly
      />
      <FormField label="Pickup home" name="pickup_id" as="select" options={homeOptions} placeholder="Select a home…" value={values.pickup_id} onChange={handleChange} error={errors.pickup_id} />
      <FormField label="Destination office" name="dest_id" as="select" options={officeOptions} placeholder="Select an office…" value={values.dest_id} onChange={handleChange} error={errors.dest_id} />
      <FormField
        label="Delivery deadline (minutes)"
        name="deadline_min"
        type="number"
        min="1"
        value={values.deadline_min}
        onChange={handleChange}
        error={errors.deadline_min}
        hint="Minutes after the run starts"
      />
      <div className="form__actions">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={form.saving}>
            Cancel
          </Button>
        )}
        <Button type="submit" icon={editingId ? 'check' : 'plus'} loading={form.saving} disabled={missingLocations}>
          {submitLabel}
        </Button>
      </div>
      {missingLocations && <p className="field__hint">{t('You need at least one geocoded HOME and one geocoded OFFICE inside Greater Mumbai first (see Map Setup).')}</p>}
    </form>
  );
}
