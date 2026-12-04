import { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import trailEnglishOne from '../../../images/trail-english (1).jpeg';
import trailEnglishTwo from '../../../images/trail-english (2).jpeg';
import trailEnglishThree from '../../../images/trail-english (3).jpeg';
import trailEnglishSix from '../../../images/trail-english (6).jpeg';
import trailEnglishSeven from '../../../images/trail-english (7).jpeg';
import trailEnglishEight from '../../../images/trail-english (8).jpeg';

const TRAIL_IMAGES = {
  hi: [
    { image: trailEnglishSix, description: 'trail.one.description', palette: 'peach' },
    { image: trailEnglishSeven, description: 'trail.two.description', palette: 'rose' },
    { image: trailEnglishEight, description: 'trail.three.description', palette: 'sage' },
  ],
  en: [
    { image: trailEnglishOne, description: 'trail.one.description', palette: 'peach' },
    { image: trailEnglishTwo, description: 'trail.two.description', palette: 'rose' },
    { image: trailEnglishThree, description: 'trail.three.description', palette: 'sage' },
  ],
};

export default function ImageTrail() {
  const { language, t } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(null);
  const images = TRAIL_IMAGES[language];

  return (
    <section className="image-trail" aria-labelledby="trail-title">
      <div className="home-section-heading home-section-heading--center">
        <h2 id="trail-title">{t('trail.title')}</h2>
        <p>{t('trail.description')}</p>
      </div>
      <div className="image-trail__row">
        {images.map((image, index) => {
          const selected = activeIndex === index;
          const description = t(image.description);

          return (
            <article
              key={image.image}
              className={`image-trail__item image-trail__item--${image.palette}${selected ? ' is-active' : ''}${activeIndex !== null && Math.abs(activeIndex - index) === 1 ? ' is-near' : ''}`}
              onMouseEnter={() => {
                if (window.matchMedia('(hover: hover)').matches) setActiveIndex(index);
              }}
              onMouseLeave={() => {
                if (window.matchMedia('(hover: hover)').matches) setActiveIndex(null);
              }}
            >
              <button
                type="button"
                className="image-trail__button"
                aria-pressed={selected}
                onFocus={() => {
                  if (window.matchMedia('(hover: hover)').matches) setActiveIndex(index);
                }}
                onBlur={() => {
                  if (window.matchMedia('(hover: hover)').matches) setActiveIndex(null);
                }}
                onClick={() => {
                  if (window.matchMedia('(hover: hover)').matches) setActiveIndex(index);
                  else setActiveIndex(selected ? null : index);
                }}
              >
                <span className="image-trail__art">
                  <img src={image.image} alt={description} loading="lazy" />
                </span>
              </button>
              <div className="image-trail__caption">
                <span>0{index + 1} / MUMBAI STORIES</span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
