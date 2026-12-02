import Icon from './Icon';
import { useLanguage } from '../../context/LanguageContext';

// variant: primary | secondary | danger | ghost     size: md | sm
export default function Button({
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  'aria-label': ariaLabel,
  title,
  ...rest
}) {
  const { t } = useLanguage();

  return (
    <button
      type={type}
      className={`btn btn--${variant} btn--${size} ${className}`.trim()}
      disabled={disabled || loading}
      aria-label={ariaLabel ? t(ariaLabel) : undefined}
      title={title ? t(title) : undefined}
      {...rest}
    >
      {loading ? <span className="spinner" aria-hidden="true" /> : icon ? <Icon name={icon} size={size === 'sm' ? 15 : 17} /> : null}
      {typeof children === 'string' ? t(children) : children}
    </button>
  );
}
