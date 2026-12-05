import { useId } from 'react';

// Լեզուների դրոշներ (SVG, որ բոլոր համակարգերում նույնը երևան)
export default function Flag({ lang }) {
  const id = useId();
  const common = { className: 'flag', viewBox: '0 0 60 40', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': true };

  if (lang === 'hy')
    return (
      <svg {...common}>
        <rect width="60" height="13.34" fill="#D90012" />
        <rect y="13.33" width="60" height="13.34" fill="#0033A0" />
        <rect y="26.66" width="60" height="13.34" fill="#F2A800" />
      </svg>
    );

  if (lang === 'ru')
    return (
      <svg {...common}>
        <rect width="60" height="13.34" fill="#FFFFFF" />
        <rect y="13.33" width="60" height="13.34" fill="#0039A6" />
        <rect y="26.66" width="60" height="13.34" fill="#D52B1E" />
      </svg>
    );

  // en — Մեծ Բրիտանիա
  return (
    <svg {...common} viewBox="0 0 60 30">
      <clipPath id={`${id}t`}>
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <rect width="60" height="30" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
      <path d="M0,0 L60,30 M60,0 L0,30" clipPath={`url(#${id}t)`} stroke="#C8102E" strokeWidth="4" />
      <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
      <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
    </svg>
  );
}
