import { useCallback, useState } from 'react';
import { hasErrors } from '../utils/validators';

// Shared form logic: controlled values, validation, async submit and server error display.
//   validate(values)  -> { field: message }
//   toPayload(values) -> object sent to onSubmit (strings converted to numbers etc.)
//   onSubmit(payload) -> async; throw an Error to show its message in the form
export default function useFormState({ initialValues, validate, toPayload, onSubmit, resetOnSuccess = false }) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const handleChange = useCallback((event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => (current[name] ? { ...current, [name]: undefined } : current));
  }, []);

  const setFieldValue = useCallback((name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => (current[name] ? { ...current, [name]: undefined } : current));
  }, []);

  const reset = useCallback(() => {
    setValues(initialValues);
    setErrors({});
    setSubmitError('');
  }, [initialValues]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (hasErrors(found)) return;

    setSaving(true);
    setSubmitError('');
    try {
      await onSubmit(toPayload(values));
      if (resetOnSuccess) {
        setValues(initialValues);
        setErrors({});
      }
    } catch (error) {
      setSubmitError(error.message || 'Something went wrong. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return { values, errors, saving, submitError, handleChange, handleSubmit, reset, setFieldValue };
}
