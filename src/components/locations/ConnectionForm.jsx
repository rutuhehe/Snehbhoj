import useFormState from '../../hooks/useFormState';
import { validateConnection } from '../../utils/validators';
import { TRAVEL_MODES, MODE_LABELS } from '../../utils/constants';
import FormField from '../common/FormField';
import Button from '../common/Button';
import Banner from '../common/Banner';
import { useLanguage } from '../../context/LanguageContext';

const EMPTY = { from_id: '', to_id: '', time_min: '', mode: 'WALK' };

const modeOptions = TRAVEL_MODES.map((m) => ({ value: m, label: `${m} – ${MODE_LABELS[m]}` }));

export default function ConnectionForm({ locations, edges, initialValues, onSubmit, onCancel, submitLabel = 'Add connection' }) {
  const { t } = useLanguage();
  const editingId = initialValues?.id ?? null;
  const form = useFormState({
    initialValues: initialValues
      ? {
          from_id: String(initialValues.from_id),
          to_id: String(initialValues.to_id),
          time_min: String(initialValues.time_min),
          mode: initialValues.mode,
        }
      : EMPTY,
    validate: (values) => validateConnection(values, locations, edges, editingId),
    toPayload: (v) => ({ from_id: Number(v.from_id), to_id: Number(v.to_id), time_min: Number(v.time_min), mode: v.mode }),
    onSubmit,
    resetOnSuccess: !editingId,
  });

  const { values, errors, handleChange } = form;
  const locationOptions = locations.map((location) => ({
    value: location.id,
    label: `${location.name} (${t(location.type.toLowerCase())})`,
  }));

  return (
    <form className="form" onSubmit={form.handleSubmit} noValidate>
      {form.submitError && <Banner tone="error">{form.submitError}</Banner>}
      <FormField label="From location" name="from_id" as="select" options={locationOptions} value={values.from_id} onChange={handleChange} error={errors.from_id} />
      <FormField label="To location" name="to_id" as="select" options={locationOptions} value={values.to_id} onChange={handleChange} error={errors.to_id} />
      <div className="form__row">
        <FormField label="Travel time (min)" name="time_min" type="number" min="1" value={values.time_min} onChange={handleChange} error={errors.time_min} />
        <FormField label="Travel mode" name="mode" as="select" options={modeOptions} value={values.mode} onChange={handleChange} error={errors.mode} />
      </div>
      <div className="form__actions">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={form.saving}>
            Cancel
          </Button>
        )}
        <Button type="submit" icon={editingId ? 'check' : 'plus'} loading={form.saving} disabled={locations.length < 2}>
          {submitLabel}
        </Button>
      </div>
      {locations.length < 2 && <p className="field__hint">Add at least two locations before creating a connection.</p>}
    </form>
  );
}
