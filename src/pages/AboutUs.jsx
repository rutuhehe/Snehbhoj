import { Link } from 'react-router-dom';
import Icon from '../components/common/Icon';
import ImageTrail from '../components/dashboard/ImageTrail';
import { useLanguage } from '../context/LanguageContext';

const VALUES = [
  { icon: 'check', title: 'about.values.trust.title', text: 'about.values.trust.text' },
  { icon: 'clock', title: 'about.values.punctuality.title', text: 'about.values.punctuality.text' },
  { icon: 'user', title: 'about.values.teamwork.title', text: 'about.values.teamwork.text' },
  { icon: 'tiffin', title: 'about.values.responsibility.title', text: 'about.values.responsibility.text' },
];

export default function AboutUs() {
  const { language, t } = useLanguage();

  return (
    <article className="about-page" aria-labelledby="about-page-title">
      <header className="about-page__header" lang={language}>
        <p className="campaign-eyebrow">{t('about.eyebrow')}</p>
        <h1 id="about-page-title">{t('about.page_title')}</h1>
      </header>

      <section className="about-page__story" lang={language} aria-label={t('about.page_title')}>
        {language === 'hi' ? (
          <>
            <p>सन 1890 में मुंबई डब्बावाला की शुरुआत हुई। मुंबई डबेवाला यह एक ऐसे लोगो का समुह है भारत में जादातर मुंबई शहर में अपनी सेवा दे रहे है। शहर में काम करने वाले सरकारी और गैरसरकारी कर्मचारीयोको वक्त पर दोपहर का खाना कार्यस्थल पर पोहचाने का काम करते है। यह सेवा शहर में 130 साल से अपना विश्वास बनाए रखा है। इस सेवा के अंतर्गत काम करनेवाले कर्मचारी अपने काम को जिम्मेदारी की तोर पर निभाते है। इस दौरान डब्बावाला अपनी जिम्मेदारी भरा काम इस भागते दौडते शहर में दो लाख लोगो को घर का खाना वत्क पर पोहचाते है। इतना ही नही इस पुरी तरह प्रकिया को अपने समुह के साथ लेकर हर जगह वक्त पर डब्बा पोहचाना और वही डब्बा शाम तक घर पोहचाना यह जिम्मेदारी भरा काम इस भागते दौडते शहर में वो अच्छी तरह पुरा करते है।</p>
            <p>मुंबई शहर को सपनो का शहर कहा जाता है। इसी सपनो के शहर में लोंग अपने सपनो को पुरा करने के लिए मुंबई में हर रोज दो लाख लोग आते है। इनमें से कई लोग अपने घर के साथ ओर कई लोग दोस्तो के साथ आकर यहाँ काम करते है। इस दौरान भागदौड में कार्यस्थल और घरसे होने वाले अंतर में घर का खाने का स्वाद असंभव या फीर इसे एक समस्या समजकर लोग देखते है। आपके इसी समस्या को हमारी सेवा डब्बावाला के रूप में सुलझाती है। इस दौरान 60 से 70 किमी तक का सफर साइकिल और लोकल रेल के मदत से पुरा करते है। आपका भरोसा हमारी सेवा है। इस सेवा को हम अपनी जिम्मेदारी समजकर पुरा करते है।</p>
          </>
        ) : (
          <>
            <p>The Mumbai Dabbawala service began in 1890. It is a group of dedicated people who primarily provide their services in the city of Mumbai. They deliver lunch from people’s homes to government and private-sector employees at their workplaces, ensuring that meals reach them on time.</p>
            <p>For over 130 years, this service has maintained the trust of the people. The employees involved in this service consider their work a responsibility and perform it with dedication. In this fast-moving city, Dabbawalas ensure that home-cooked meals reach approximately two lakh people on time.</p>
            <p>Their responsibility does not end with delivering the lunchboxes. They also collect the empty boxes and return them to the customers’ homes by evening. They successfully complete this entire process as a coordinated team.</p>
            <p>Mumbai is known as the city of dreams. Every day, around two lakh people come to Mumbai to fulfil their dreams. Many live away from their families or stay with friends while working in the city.</p>
            <p>In the busy routine of daily life, the distance between home and workplace often makes it difficult for people to enjoy home-cooked food. Our Dabbawala service aims to solve this very problem by bringing the taste of home-cooked meals to your workplace.</p>
            <p>Dabbawalas travel approximately 60 to 70 kilometres using bicycles and local trains to complete their deliveries.</p>
            <p><strong>Your Trust Is Our Service. We Fulfil This Service as Our Responsibility.</strong></p>
          </>
        )}
      </section>

      <ImageTrail />

      <section className="about-values" aria-labelledby="about-values-title">
        <div className="orders-section-heading">
          <h2 id="about-values-title">{t('about.values.title')}</h2>
        </div>
        <div className="about-values__grid">
          {VALUES.map((value) => (
            <article className="about-value" key={value.title}>
              <span className="about-value__icon"><Icon name={value.icon} size={23} /></span>
              <h3>{t(value.title)}</h3>
              <p>{t(value.text)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="about-closing" aria-labelledby="about-closing-title">
        <h2 id="about-closing-title">{t('about.closing.title')}</h2>
        <Link className="orders-button orders-button--light" to="/tiffin-orders">
          {t('about.closing.link')} <Icon name="arrow" size={18} />
        </Link>
      </section>

      <figure className="about-page__illustration">
        <img
          src="/images/dabbawala-about.png"
          alt={t('about.illustration_alt')}
          loading="lazy"
        />
      </figure>
    </article>
  );
}
