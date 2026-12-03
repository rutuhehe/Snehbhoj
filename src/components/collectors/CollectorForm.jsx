import useFormState from '../../hooks/useFormState';
import { validateCollector } from '../../utils/validators';
import FormField from '../common/FormField';
import Button from '../common/Button';
import Banner from '../common/Banner';
import { useLanguage } from '../../context/LanguageContext';
import { isGreaterMumbaiLocation } from '../../../shared/greaterMumbaiServiceArea.js';

const EMPTY = { name: '', capacity: '', start_location_id: '', status: 'ACTIVE' };
const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

export default function CollectorForm({ locations, locationById, initialValues, onSubmit, onCancel, submitLabel = 'Add collector' }) {
  const { t } = useLanguage();
  const editingId = initialValues?.id ?? null;
  const form = useFormState({
    initialValues: initialValues
      ? {
          name: initialValues.name,
          capacity: String(initialValues.capacity),
          start_location_id: String(initialValues.start_location_id),
          status: initialValues.status ?? 'ACTIVE',
        }
      : EMPTY,
    validate: (values) => validateCollector(values, locationById),
    toPayload: (v) => ({
      name: v.name.trim(),
      capacity: Number(v.capacity),
      start_location_id: Number(v.start_location_id),
      status: v.status,
    }),
    onSubmit,
    resetOnSuccess: !editingId,
  });

  const { values, errors, handleChange } = form;
  const options = locations.filter(isGreaterMumbaiLocation).map((location) => ({
    value: location.id,
    label: `${location.name} (${t(location.type.toLowerCase())})`,
  }));

  return (
    <form className="form" onSubmit={form.handleSubmit} noValidate>
      {form.submitError && <Banner tone="error">{form.submitError}</Banner>}
      <FormField label="Collector name" name="name" value={values.name} onChange={handleChange} error={errors.name} placeholder="e.g. Ramesh Bhosale" />
      <FormField
        label="Carrying capacity"
        name="capacity"
        type="number"
        min="1"
        value={values.capacity}
        onChange={handleChange}
        error={errors.capacity}
        hint="Number of tiffins per trip"
      />
      <FormField label="Account status" name="status" as="select" options={STATUS_OPTIONS} value={values.status} onChange={handleChange} error={errors.status} />
      <FormField label="Starting location" name="start_location_id" as="select" options={options} value={values.start_location_id} onChange={handleChange} error={errors.start_location_id} />
      <div className="form__actions">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={form.saving}>
            Cancel
          </Button>
        )}
        <Button type="submit" icon={editingId ? 'check' : 'plus'} loading={form.saving} disabled={!options.length}>
          {submitLabel}
        </Button>
      </div>
      {!options.length && <p className="field__hint">Add a location with coordinates inside Greater Mumbai first (see Map Setup).</p>}
    </form>
  );
}
