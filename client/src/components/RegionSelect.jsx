import { REGION_KEYS } from '../api.js';
import { useI18n } from '../i18n.jsx';

// Մարզերի ցուցակ. placeholder-ը կամ «Ընտրեք...» է (ձևերում), կամ «Ամբողջ Հայաստանը» (ֆիլտրում)
export default function RegionSelect({ value, onChange, placeholder, ...rest }) {
  const { t } = useI18n();
  return (
    <select value={value} onChange={onChange} {...rest}>
      <option value="">{placeholder ?? t('region.choose')}</option>
      {REGION_KEYS.map((k) => (
        <option key={k} value={k}>
          {t(`region.${k}`)}
        </option>
      ))}
    </select>
  );
}
