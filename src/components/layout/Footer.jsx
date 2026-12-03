import { Link } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { ABOUT_ITEM, HOME_ITEM, ORDER_ITEM, ORDER_SUBITEMS } from '../../utils/navigation';
import Logo from './Logo';

const QUICK_LINKS = [HOME_ITEM, ORDER_ITEM, ...ORDER_SUBITEMS, ABOUT_ITEM];

export default function Footer() {
  const { language, t } = useLanguage();
  const footerRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const footer = footerRef.current;
    if (!footer || !('IntersectionObserver' in window)) {
      setIsVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.08 });

    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  return (
    <footer ref={footerRef} className={`site-footer${isVisible ? ' is-visible' : ''}`}>
      <div className="site-footer__content">
        <div className="site-footer__identity">
          <div className="site-footer__brand">
            <Logo />
            <strong>स्नेहbhoj</strong>
          </div>
          <p className="site-footer__tagline" lang={language}>{t('footer.tagline')}</p>
          <p>{t('footer.description')}</p>
        </div>
        <nav className="site-footer__links" aria-label={t('footer.quick_links')}>
          <h2>{t('footer.quick_links')}</h2>
          <div>
            {QUICK_LINKS.map((item) => (
              <Link key={item.to} to={item.to}>
                {t(item.label)}
              </Link>
            ))}
          </div>
        </nav>
      </div>
      <div className="site-footer__bottom">
        <span>© {new Date().getFullYear()} स्नेहbhoj. {t('footer.rights')}</span>
        <span>{t('footer.origin')}</span>
      </div>
    </footer>
  );
}
