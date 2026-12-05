import { Link, Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { initials } from './api.js';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ListingDetail from './pages/ListingDetail.jsx';
import ListingForm from './pages/ListingForm.jsx';
import MyListings from './pages/MyListings.jsx';

function RequireAuth({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

function Logo() {
  return (
    <Link to="/" className="logo">
      <span className="logo-mark" aria-hidden>🛠️</span>
      <span className="logo-text">Գործ կա</span>
    </Link>
  );
}

export default function App() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <a href="#main" className="skip-link">Անցնել բովանդակությանը</a>
      <header className="header">
        <div className="container header-inner">
          <Logo />
          <nav className="nav" aria-label="Գլխավոր նավիգացիա">
            {user ? (
              <>
                <NavLink to="/my" className="nav-link" aria-label="Իմ հայտարարությունները">
                  <span className="hide-sm">Իմ հայտարարությունները</span>
                  <span className="show-sm" aria-hidden>📋</span>
                </NavLink>
                <NavLink to="/new" className="btn btn-primary" aria-label="Նոր հայտարարություն">
                  + <span className="hide-sm">Հայտարարություն</span>
                </NavLink>
                <div className="user-pill">
                  <span className="name">{user.name}</span>
                  <span className="avatar sm" aria-hidden>{initials(user.name)}</span>
                  <button
                    className="icon-btn"
                    title="Ելք" aria-label="Ելք"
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
                <NavLink to="/login" className="nav-link">Մուտք</NavLink>
                <NavLink to="/register" className="btn btn-primary">Գրանցում</NavLink>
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
          <Route
            path="*"
            element={
              <div className="notfound">
                <div className="big">404</div>
                <p className="muted">Էջը չի գտնվել</p>
                <Link to="/" className="btn btn-primary">Գլխավոր էջ</Link>
              </div>
            }
          />
        </Routes>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <Logo />
          <span className="muted">Գտիր աշխատանք կամ օգնական քո կողքին · © {new Date().getFullYear()}</span>
        </div>
      </footer>
    </>
  );
}
