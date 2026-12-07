import { useI18n } from '../i18n.jsx';

export default function AuthLayout({ title, subtitle, children }) {
  const { t } = useI18n();
  return (
    <div className="auth">
      <aside className="auth-side">
        <div className="auth-brand">
          <span className="logo-mark" aria-hidden>
            🛠️
          </span>{' '}
          Kargo
        </div>
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <ul className="perks">
          <li>
            <span className="p-icon" aria-hidden>
              ⚡
            </span>{' '}
            {t('auth.perk1')}
          </li>
          <li>
            <span className="p-icon" aria-hidden>
              📞
            </span>{' '}
            {t('auth.perk2')}
          </li>
          <li>
            <span className="p-icon" aria-hidden>
              🆓
            </span>{' '}
            {t('auth.perk3')}
          </li>
        </ul>
      </aside>
      {children}
    </div>
  );
}
