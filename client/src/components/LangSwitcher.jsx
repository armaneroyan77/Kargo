import { useEffect, useRef, useState } from 'react';
import { LANGS, useI18n } from '../i18n.jsx';
import Flag from './Flag.jsx';

const CODES = Object.keys(LANGS);

export default function LangSwitcher() {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const itemRefs = useRef([]);

  // դրսում սեղմելիս կամ Escape-ով փակվում է
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    itemRefs.current[CODES.indexOf(lang)]?.focus();
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const choose = (code) => {
    setLang(code);
    setOpen(false);
    buttonRef.current.focus();
  };

  const onMenuKey = (e) => {
    const i = itemRefs.current.indexOf(document.activeElement);
    const focus = (n) => itemRefs.current[(n + CODES.length) % CODES.length].focus();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      focus(i + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      focus(i - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      focus(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      focus(CODES.length - 1);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      buttonRef.current.focus();
    } else if (e.key === 'Tab') setOpen(false);
  };

  return (
    <div className="lang" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={open ? 'lang-btn open' : 'lang-btn'}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t('nav.language')}: ${LANGS[lang].label}`}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <Flag lang={lang} />
        <span className="lang-code">{LANGS[lang].short}</span>
        <svg className="lang-caret" viewBox="0 0 10 6" aria-hidden>
          <path
            d="M1 1l4 4 4-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div className="lang-menu" role="menu" aria-label={t('nav.language')} onKeyDown={onMenuKey}>
          {CODES.map((code, i) => (
            <button
              key={code}
              ref={(el) => (itemRefs.current[i] = el)}
              type="button"
              role="menuitemradio"
              aria-checked={code === lang}
              lang={code}
              className={code === lang ? 'lang-item active' : 'lang-item'}
              onClick={() => choose(code)}
            >
              <Flag lang={code} />
              <span className="lang-label">{LANGS[code].label}</span>
              {code === lang && (
                <span className="lang-check" aria-hidden>
                  ✓
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
