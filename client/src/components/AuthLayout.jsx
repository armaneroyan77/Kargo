export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="auth">
      <aside className="auth-side">
        <div className="auth-brand">
          <span className="logo-mark" aria-hidden>🛠️</span> Գործ կա
        </div>
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <ul className="perks">
          <li><span className="p-icon" aria-hidden>⚡</span> Հայտարարությունը տեղադրեք մեկ րոպեում</li>
          <li><span className="p-icon" aria-hidden>📞</span> Կապվեք անմիջապես՝ առանց միջնորդի</li>
          <li><span className="p-icon" aria-hidden>🆓</span> Ամբողջովին անվճար</li>
        </ul>
      </aside>
      {children}
    </div>
  );
}
