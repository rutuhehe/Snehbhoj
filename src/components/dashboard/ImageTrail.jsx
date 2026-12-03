import { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import bicyclePortrait from '../../../images/trail-bicycle-portrait.jpg';
import waterfrontJourney from '../../../images/trail-waterfront-journey.jpg';

const TRAIL_IMAGES = [
  { image: bicyclePortrait, description: 'trail.one.description', palette: 'peach' },
  { image: waterfrontJourney, description: 'trail.two.description', palette: 'rose' },
];

export default function ImageTrail() {
  const { t } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(null);
  const images = TRAIL_IMAGES;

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
