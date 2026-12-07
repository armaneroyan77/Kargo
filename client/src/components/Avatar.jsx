import { initials } from '../api.js';

// Նկար, իսկ եթե չկա՝ անվան սկզբնատառերը
export default function Avatar({ name, src, size = '' }) {
  const cls = `avatar ${size}`.trim();
  if (src) return <img className={`${cls} avatar-img`} src={src} alt="" />;
  return (
    <span className={cls} aria-hidden>
      {initials(name)}
    </span>
  );
}
