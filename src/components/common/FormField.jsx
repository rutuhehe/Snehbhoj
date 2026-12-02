import { useLanguage } from '../../context/LanguageContext';

// A labelled input or select with an inline error.
//   as="input" (default) | as="select" with options=[{ value, label }]
export default function FormField({
  label,
  name,
  as = 'input',
  options = [],
  placeholder,
  error,
  hint,
  ...rest
}) {
  const { t } = useLanguage();
  const id = `field-${name}`;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={`field ${error ? 'field--error' : ''}`}>
      <label htmlFor={id}>{t(label)}</label>
      {as === 'select' ? (
        <select id={id} name={name} aria-invalid={Boolean(error)} aria-describedby={describedBy} {...rest}>
          <option value="">{t(placeholder ?? 'Select…')}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {t(option.label)}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          name={name}
          placeholder={placeholder ? t(placeholder) : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          {...rest}
        />
      )}
      {error ? (
        <p className="field__error" id={`${id}-error`}>
          {t(error)}
        </p>
      ) : hint ? (
        <p className="field__hint" id={`${id}-hint`}>
          {t(hint)}
        </p>
      ) : null}
    </div>
  );
}
