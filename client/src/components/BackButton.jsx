import { useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n.jsx';

// «Հետ» կոճակ. եթե կայքի ներսում նախորդ էջ կա՝ վերադառնում է այնտեղ,
// իսկ եթե էջը բացվել է ուղիղ հղումով (նոր tab)՝ գնում է fallback հասցեով
export default function BackButton({ fallback = '/', label }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useI18n();

  const goBack = () => {
    // 'default' key-ը նշանակում է, որ սա պատմության առաջին էջն է
    if (location.key !== 'default') navigate(-1);
    else navigate(fallback);
  };

  return (
    <button type="button" className="back" onClick={goBack}>
      {label || t('nav.back')}
    </button>
  );
}
