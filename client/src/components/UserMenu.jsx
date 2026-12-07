import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { useI18n } from '../i18n.jsx';
import Avatar from './Avatar.jsx';

// Օգտատիրոջ menu header-ում. պրոֆիլ, իմ հայտարարությունները, ելք։
// Աշխատում է LangSwitcher-ի նման՝ դրսում սեղմելիս, Escape-ով կամ Tab-ով փակվում է
export default function UserMenu() {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const itemRefs = useRef([]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    itemRefs.current[0]?.focus();
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const close = () => setOpen(false);

  const onMenuKey = (e) => {
    const items = itemRefs.current.filter(Boolean);
    const i = items.indexOf(document.activeElement);
    const focus = (n) => items[(n + items.length) % items.length].focus();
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
      focus(items.length - 1);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
      buttonRef.current.focus();
    } else if (e.key === 'Tab') close();
  };

  const doLogout = () => {
    close();
    logout();
    navigate('/');
  };

  return (
    <div className="user-menu-root" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={open ? 'user-pill open' : 'user-pill'}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={user.name}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <Avatar name={user.name} src={user.avatar} size="sm" />
        <span className="name">{user.name}</span>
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
        <div className="user-menu" role="menu" aria-label={user.name} onKeyDown={onMenuKey}>
          <Link ref={(el) => (itemRefs.current[0] = el)} to="/profile" role="menuitem" className="user-menu-item" onClick={close}>
            {t('nav.profile')}
          </Link>
          <Link ref={(el) => (itemRefs.current[1] = el)} to="/my" role="menuitem" className="user-menu-item" onClick={close}>
            {t('nav.myListings')}
          </Link>
          {user.isAdmin && (
            <Link
              ref={(el) => (itemRefs.current[2] = el)}
              to="/admin/reports"
              role="menuitem"
              className="user-menu-item"
              onClick={close}
            >
              {t('nav.admin')}
            </Link>
          )}
          <div className="user-menu-sep" role="separator" />
          <button
            ref={(el) => (itemRefs.current[3] = el)}
            type="button"
            role="menuitem"
            className="user-menu-item danger"
            onClick={doLogout}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
              <path
                d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {t('nav.logout')}
          </button>
        </div>
      )}
    </div>
  );
}
