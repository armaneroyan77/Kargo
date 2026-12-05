import { Link, Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { LangSwitcher, useI18n } from './i18n.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ListingDetail from './pages/ListingDetail.jsx';
import ListingForm from './pages/ListingForm.jsx';
import MyListings from './pages/MyListings.jsx';
import Profile from './pages/Profile.jsx';
import UserProfile from './pages/UserProfile.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import Avatar from './components/Avatar.jsx';

function RequireAuth({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

function Logo() {
  return (
    <Link to="/" className="logo">
      <span className="logo-mark" aria-hidden>🛠️</span>
      <span className="logo-text">Kargo</span>
    </Link>
  );
}

export default function App() {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();

  return (
    <>
      <a href="#main" className="skip-link">{t('nav.skip')}</a>
      <header className="header">
        <div className="container header-inner">
          <Logo />
          <nav className="nav" aria-label={t('nav.main')}>
            <LangSwitcher />
            {user ? (
              <>
                <NavLink to="/my" className="nav-link" aria-label={t('nav.myListings')}>
                  <span className="hide-sm">{t('nav.myListings')}</span>
                  <span className="show-sm" aria-hidden>📋</span>
                </NavLink>
                <NavLink to="/new" className="btn btn-primary" aria-label={t('nav.newListing')}>
                  + <span className="hide-sm">{t('nav.listing')}</span>
                </NavLink>
                <div className="user-pill">
                  <Link to="/profile" className="user-pill-link" title={t('nav.profile')} aria-label={t('nav.profile')}>
                    <span className="name">{user.name}</span>
                    <Avatar name={user.name} src={user.avatar} size="sm" />
                  </Link>
                  <button
                    className="icon-btn"
                    title={t('nav.logout')} aria-label={t('nav.logout')}
                    onClick={() => {
                      logout();
                      navigate('/');
                    }}
                  >
                    ⎋
                  </button>
                </div>
              </>
            ) : (
              <>
                <NavLink to="/login" className="nav-link">{t('nav.login')}</NavLink>
                <NavLink to="/register" className="btn btn-primary">{t('nav.register')}</NavLink>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main" className="container main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/listings/:id" element={<ListingDetail />} />
          <Route path="/new" element={<RequireAuth><ListingForm /></RequireAuth>} />
          <Route path="/listings/:id/edit" element={<RequireAuth><ListingForm /></RequireAuth>} />
          <Route path="/my" element={<RequireAuth><MyListings /></RequireAuth>} />
          <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
          <Route path="/users/:id" element={<UserProfile />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route
            path="*"
            element={
              <div className="notfound">
                <div className="big">404</div>
                <p className="muted">{t('notFound.text')}</p>
                <Link to="/" className="btn btn-primary">{t('notFound.home')}</Link>
              </div>
            }
          />
        </Routes>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <Logo />
          <span className="muted">{t('footer.tagline')} · © {new Date().getFullYear()}</span>
        </div>
      </footer>
    </>
  );
}
