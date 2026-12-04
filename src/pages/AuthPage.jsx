import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/common/Icon';
import Logo from '../components/layout/Logo';
import { useLanguage } from '../context/LanguageContext';
import useTheme from '../hooks/useTheme';
import { useAuth } from '../context/AuthContext';
import { requestPasswordReset, updatePassword } from '../services/authService';
import '../styles/auth.css';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AuthPage({ mode = 'login' }) {
  const { language, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [values, setValues] = useState({ name: '', email: '', password: '', confirmPassword: '', accountType: 'CUSTOMER' });
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const isRegister = mode === 'register';
  const isForgot = mode === 'forgot';
  const isReset = mode === 'reset';

  const update = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setSubmitted(false);
  };

  const validate = () => {
    const next = {};
    if (isRegister && !values.name.trim()) next.name = t('auth.error.name');
    if (!isReset) {
      if (!values.email.trim()) next.email = t('auth.error.email_required');
      else if (!EMAIL_PATTERN.test(values.email.trim())) next.email = t('auth.error.email_invalid');
    }
    if (!isForgot) {
      if (!values.password) next.password = t('auth.error.password_required');
      else if (values.password.length < 8) next.password = t('auth.error.password_short');
      if ((isRegister || isReset) && values.password && values.password !== values.confirmPassword) {
        next.confirmPassword = t('auth.error.password_mismatch');
      }
    }
    return next;
  };

  const submit = async (event) => {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    setFormError('');
    setSubmitted(false);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      if (isRegister) {
        const result = await register(values);
        if (result.authenticated) {
          setSubmitted(true);
          navigate('/');
        } else {
          setSubmitted(true);
        }
      } else if (isForgot) {
        await requestPasswordReset(values.email);
        setSubmitted(true);
      } else if (isReset) {
        await updatePassword(values.password);
        setSubmitted(true);
        navigate('/login');
      } else {
        await login({ email: values.email, password: values.password });
        navigate('/');
      }
    } catch (error) {
      setFormError(error.message || t('auth.error.generic'));
    } finally {
      setBusy(false);
    }
  };

  const titleKey = isReset ? 'auth.reset.title' : isForgot ? 'auth.forgot.title' : isRegister ? 'auth.register.title' : 'auth.login.title';
  const subtitleKey = isReset ? 'auth.reset.subtitle' : isForgot ? 'auth.forgot.subtitle' : isRegister ? 'auth.register.subtitle' : 'auth.login.subtitle';
  const submitKey = isReset ? 'auth.reset.submit' : isForgot ? 'auth.forgot.submit' : isRegister ? 'auth.register.submit' : 'auth.login.submit';

  const field = (name, labelKey, type = 'text', autoComplete, extra = null) => (
    <div className="auth-field">
      <label htmlFor={`auth-${name}`}>{t(labelKey)}</label>
      <div className={`auth-field__control${errors[name] ? ' has-error' : ''}`}>
        <input
          id={`auth-${name}`}
          name={name}
          type={type}
          value={values[name]}
          onChange={update}
          autoComplete={autoComplete}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={errors[name] ? `auth-${name}-error` : undefined}
          required
        />
        {extra}
      </div>
      {errors[name] && <span className="auth-field__error" id={`auth-${name}-error`} role="alert">{errors[name]}</span>}
      {name === 'password' && isRegister && !errors[name] && <span className="auth-field__hint">{t('auth.password_hint')}</span>}
    </div>
  );

  return (
    <main className="auth-page">
      <section className={`auth-story${isRegister ? ' auth-story--register' : ''}`} aria-label={t('auth.brand_line')}>
        <div className="auth-story__image" />
        <div className="auth-story__shade" />
        <div className="auth-story__content">
          <Link className="auth-brand" to="/" aria-label="स्नेहbhoj home">
            <Logo /><span>स्नेहbhoj</span>
          </Link>
          <div className="auth-story__copy">
            <span className="auth-story__eyebrow">MUMBAI · SINCE 1890</span>
            <h1>{t('auth.brand_line')}</h1>
            <p>{t('brand.footer')}</p>
          </div>
          <span className="auth-story__caption">{t('footer.origin')}</span>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-tools">
          <div className="auth-language" role="group" aria-label={t('language.label')}>
            <button type="button" lang="hi" aria-pressed={language === 'hi'} onClick={() => setLanguage('hi')}>हिन्दी</button>
            <span aria-hidden="true">·</span>
            <button type="button" lang="en" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>English</button>
          </div>
          <button className="auth-theme" type="button" onClick={toggleTheme} aria-label={t(theme === 'dark' ? 'theme.light' : 'theme.dark')} title={t(theme === 'dark' ? 'theme.light' : 'theme.dark')}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
            <span>{t(theme === 'dark' ? 'theme.option.dark' : 'theme.option.light')}</span>
          </button>
        </div>

        <div className="auth-card-wrap">
          <div className="auth-card">
            <div className="auth-card__mobile-brand"><Logo /><strong>स्नेहbhoj</strong></div>
            <span className="auth-card__kicker">{t('auth.brand_line')}</span>
            <h2>{t(titleKey)}</h2>
            <p className="auth-card__subtitle">{t(subtitleKey)}</p>

            <form onSubmit={submit} noValidate>
              {isRegister && field('name', 'auth.name', 'text', 'name')}
              {!isReset && field('email', 'auth.email', 'email', 'email')}
              {!isForgot && field('password', 'auth.password', visible ? 'text' : 'password', (isRegister || isReset) ? 'new-password' : 'current-password', (
                <button className="auth-field__visibility" type="button" onClick={() => setVisible((current) => !current)} aria-label={t(visible ? 'auth.hide_password' : 'auth.show_password')}>
                  <Icon name="eye" size={18} />
                </button>
              ))}
              {(isRegister || isReset) && field('confirmPassword', 'auth.confirm_password', visible ? 'text' : 'password', 'new-password')}

              {isRegister && (
                <div className="auth-field">
                  <label htmlFor="auth-accountType">{t('auth.account_type')}</label>
                  <div className="auth-field__control">
                    <select id="auth-accountType" name="accountType" value={values.accountType} onChange={update}>
                      <option value="CUSTOMER">{t('auth.customer_account')}</option>
                      <option value="COLLECTOR_APPLICANT">{t('auth.collector_applicant')}</option>
                    </select>
                  </div>
                </div>
              )}

              {!isRegister && !isForgot && !isReset && (
                <div className="auth-form__options">
                  <label className="auth-check"><input type="checkbox" /> <span>{t('auth.remember')}</span></label>
                  <Link to="/forgot-password">{t('auth.forgot_link')}</Link>
                </div>
              )}

              {formError && <div className="auth-field__error" role="alert">{formError}</div>}
              {submitted && <div className="auth-notice" role="status">{t(isForgot ? 'auth.forgot.sent' : isRegister ? (values.accountType === 'COLLECTOR_APPLICANT' ? 'auth.register.application_sent' : 'auth.register.confirmation') : isReset ? 'auth.reset.done' : 'auth.login.done')}</div>}

              <button className="auth-submit" type="submit" disabled={busy}>
                {busy ? t('auth.working') : t(submitKey)} <Icon name="arrow" size={17} />
              </button>
            </form>

            <div className="auth-card__switch">
              {isForgot || isReset ? <Link to="/login">{t('auth.back_login')}</Link> : isRegister ? (
                <>{t('auth.have_account')} <Link to="/login">{t('auth.login.link')}</Link></>
              ) : (
                <>{t('auth.no_account')} <Link to="/register">{t('auth.register.link')}</Link></>
              )}
            </div>
            <p className="auth-card__footnote"><Icon name="info" size={15} />{t('auth.secure_note')}</p>
          </div>
        </div>
        <footer className="auth-panel__footer">{t('footer.tagline')} <span aria-hidden="true">·</span> {t('brand.footer')}</footer>
      </section>
    </main>
  );
}
