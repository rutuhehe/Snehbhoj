import { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';

const FIELDS = [
  { name: 'customerName', label: 'orders.form.customer_name', type: 'text', autoComplete: 'name' },
  { name: 'mobileNumber', label: 'orders.form.mobile_number', type: 'tel', autoComplete: 'tel' },
  { name: 'pickupAddress', label: 'orders.form.pickup_address', type: 'text', autoComplete: 'street-address' },
  { name: 'deliveryAddress', label: 'orders.form.delivery_address', type: 'text' },
  { name: 'pickupTime', label: 'orders.form.pickup_time', type: 'time' },
  { name: 'deliveryTime', label: 'orders.form.delivery_time', type: 'time' },
];

export default function OrderRequestForm() {
  const { t } = useLanguage();
  const [notice, setNotice] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    setNotice('orders.request.not_sent');
  };

  return (
    <form className="order-request__form" onSubmit={handleSubmit}>
      <div className="order-request__fields">
        {FIELDS.map((field) => (
          <div className={`order-request__field${field.name.includes('Address') ? ' order-request__field--wide' : ''}`} key={field.name}>
            <label htmlFor={`order-${field.name}`}>{t(field.label)}</label>
            <input
              id={`order-${field.name}`}
              name={field.name}
              type={field.type}
              autoComplete={field.autoComplete}
              required
            />
          </div>
        ))}
        <div className="order-request__field">
          <label htmlFor="order-tiffinType">{t('orders.form.tiffin_type')}</label>
          <select id="order-tiffinType" name="tiffinType" required defaultValue="">
            <option value="" disabled>{t('orders.form.tiffin_type_placeholder')}</option>
            <option value="standard">{t('orders.form.type_standard')}</option>
            <option value="vegetarian">{t('orders.form.type_vegetarian')}</option>
            <option value="jain">{t('orders.form.type_jain')}</option>
            <option value="other">{t('orders.form.type_other')}</option>
          </select>
        </div>
        <div className="order-request__field order-request__field--wide">
          <label htmlFor="order-instructions">{t('orders.form.instructions')}</label>
          <textarea
            id="order-instructions"
            name="instructions"
            rows="4"
            placeholder={t('orders.form.instructions_placeholder')}
          />
        </div>
      </div>
      <p className="order-request__note">{t('orders.request.preview')}</p>
      <button className="orders-button orders-button--primary" type="submit">{t('orders.form.submit')}</button>
      {notice && <p className="order-request__notice" role="status">{t(notice)}</p>}
    </form>
  );
}
