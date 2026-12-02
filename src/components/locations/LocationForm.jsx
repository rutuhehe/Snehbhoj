import useFormState from '../../hooks/useFormState';
import { validateLocation } from '../../utils/validators';
import { LOCATION_TYPES, TYPE_LABELS, MAP_SIZE, MAP_PADDING } from '../../utils/constants';
import FormField from '../common/FormField';
import Button from '../common/Button';
import Banner from '../common/Banner';

const EMPTY = { name: '', type: 'HOME', x: '', y: '' };

const typeOptions = LOCATION_TYPES.map((type) => ({ value: type, label: `${type} – ${TYPE_LABELS[type]}` }));

// Used both to add (no initialValues) and to edit (initialValues = existing location).
export default function LocationForm({ locations, initialValues, onSubmit, onCancel, submitLabel = 'Add location' }) {
  const editingId = initialValues?.id ?? null;
  const form = useFormState({
    initialValues: initialValues
      ? { name: initialValues.name, type: initialValues.type, x: String(initialValues.x), y: String(initialValues.y) }
      : EMPTY,
    validate: (values) => validateLocation(values, locations, editingId),
    toPayload: (v) => ({ name: v.name.trim(), type: v.type, x: Number(v.x), y: Number(v.y) }),
    onSubmit,
    resetOnSuccess: !editingId,
  });

  const { values, errors, handleChange } = form;

  return (
    <form className="form" onSubmit={form.handleSubmit} noValidate>
      {form.submitError && <Banner tone="error">{form.submitError}</Banner>}
      <FormField label="Location name" name="name" value={values.name} onChange={handleChange} error={errors.name} placeholder="e.g. Andheri Home C" />
      <FormField label="Location type" name="type" as="select" options={typeOptions} value={values.type} onChange={handleChange} error={errors.type} />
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
