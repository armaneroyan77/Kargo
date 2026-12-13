import { Link, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { useI18n } from './i18n.jsx';
import LangSwitcher from './components/LangSwitcher.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';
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
import UserMenu from './components/UserMenu.jsx';
import AdminReports from './pages/AdminReports.jsx';

function RequireAuth({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

// միայն UI-ի համար. իրական ստուգումը սերվերում է (adminOnly)
function RequireAdmin({ children }) {
  const { user } = useAuth();
  return user?.isAdmin ? children : <Navigate to="/" replace />;
}

function Logo() {
  return (
    <Link to="/" className="logo">
      <span className="logo-mark" aria-hidden>
        🛠️
      </span>
      <span className="logo-text">Kargo</span>
    </Link>
  );
}

export default function App() {
  const { user } = useAuth();
  const { t } = useI18n();

  return (
    <>
      <a href="#main" className="skip-link">
        {t('nav.skip')}
      </a>
      <header className="header">
        <div className="container header-inner">
          <Logo />
          <nav className="nav" aria-label={t('nav.main')}>
            <ThemeToggle />
            <LangSwitcher />
            {user ? (
              // նոր հայտարարություն ավելացնում են «Իմ հայտարարությունները» էջից (menu-ից)
              <UserMenu />
            ) : (
              <NavLink to="/login" className="btn btn-primary">
                {t('nav.login')}
              </NavLink>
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
          <Route
            path="/new"
            element={
              <RequireAuth>
                <ListingForm />
              </RequireAuth>
            }
          />
          <Route
            path="/listings/:id/edit"
            element={
              <RequireAuth>
                <ListingForm />
              </RequireAuth>
            }
          />
          <Route
            path="/my"
            element={
              <RequireAuth>
                <MyListings />
              </RequireAuth>
            }
          />
          <Route
            path="/profile"
            element={
              <RequireAuth>
                <Profile />
              </RequireAuth>
            }
          />
          <Route path="/users/:id" element={<UserProfile />} />
          <Route
            path="/admin/reports"
            element={
              <RequireAdmin>
                <AdminReports />
              </RequireAdmin>
            }
          />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route
            path="*"
            element={
              <div className="notfound">
                <div className="big">404</div>
                <p className="muted">{t('notFound.text')}</p>
                <Link to="/" className="btn btn-primary">
                  {t('notFound.home')}
                </Link>
              </div>
            }
          />
        </Routes>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <Logo />
          <span className="muted">
            {t('footer.tagline')} · © {new Date().getFullYear()}
          </span>
        </div>
      </footer>
    </>
  );
}
