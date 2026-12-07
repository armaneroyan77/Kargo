import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useI18n } from '../i18n.jsx';

// Մոդերացիա. բաց բողոքներ (խմբավորված ըստ թիրախի) + թաքցված/արգելափակվածների ցանկ։
// Մուտքը ստուգվում է սերվերում (adminOnly), այստեղ՝ միայն պարզ UI
export default function AdminReports() {
  const { t, formatDate } = useI18n();
  const [groups, setGroups] = useState(null);
  const [moderated, setModerated] = useState({ hiddenListings: [], bannedUsers: [] });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () =>
    Promise.all([api('/admin/reports'), api('/admin/moderated')])
      .then(([g, m]) => {
        setGroups(g);
        setModerated(m);
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  // ամեն գործողությունից հետո ցուցակը թարմացնում ենք
  const run = async (path, body) => {
    setBusy(true);
    setError('');
    try {
      await api(path, { method: 'POST', body });
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const ban = (userId, name) => {
    const reason = window.prompt(t('admin.banReasonPrompt', { name }));
    if (reason === null) return; // չեղարկված
    if (!window.confirm(t('admin.banConfirm', { name }))) return;
    run(`/admin/users/${userId}/ban`, { reason });
  };

  const targetLink = (g) =>
    !g.exists ? (
      <span className="muted">{t('admin.deleted')}</span>
    ) : g.targetType === 'listing' ? (
      <Link to={`/listings/${g.targetId}`} className="text-link">
        {g.title}
      </Link>
    ) : (
      <Link to={`/users/${g.targetId}`} className="text-link">
        {g.title}
      </Link>
    );

  if (error && !groups)
    return (
      <div className="alert" role="alert">
        {error}
      </div>
    );
  if (!groups) return <p className="muted">{t('detail.loading')}</p>;

  return (
    <div className="admin">
      <div className="page-head">
        <h1>{t('admin.title')}</h1>
      </div>
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}

      <h2 className="admin-h2">
        {t('admin.openReports')} <span className="count-pill">{groups.length}</span>
      </h2>
      {groups.length === 0 ? (
        <p className="muted">{t('admin.noReports')}</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{t('admin.target')}</th>
                <th>{t('admin.owner')}</th>
                <th>{t('admin.reasons')}</th>
                <th>{t('admin.count')}</th>
                <th>{t('admin.date')}</th>
                <th>{t('admin.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={`${g.targetType}-${g.targetId}`}>
                  <td>
                    <span className="admin-type">{t(`admin.type.${g.targetType}`)}</span>
                    {targetLink(g)}
                    {g.hidden && <span className="status status-hidden">{t('status.hidden')}</span>}
                  </td>
                  <td>
                    {g.ownerId ? (
                      <Link to={`/users/${g.ownerId}`} className="text-link">
                        {g.ownerName}
                      </Link>
                    ) : (
                      '—'
                    )}
                    {g.ownerBanned && <span className="status status-hidden">{t('admin.banned')}</span>}
                  </td>
                  <td>
                    {Object.entries(g.reasons).map(([r, n]) => (
                      <div key={r}>
                        {t(`report.reason.${r}`)}
                        {n > 1 && ` × ${n}`}
                      </div>
                    ))}
                    {g.comments.map((c, i) => (
                      <div key={i} className="admin-comment">
                        “{c}”
                      </div>
                    ))}
                  </td>
                  <td>{g.count}</td>
                  <td className="nowrap">{formatDate(g.lastAt)}</td>
                  <td>
                    <div className="admin-actions">
                      {g.exists &&
                        g.targetType === 'listing' &&
                        (g.hidden ? (
                          <button className="btn" disabled={busy} onClick={() => run(`/admin/listings/${g.targetId}/restore`)}>
                            {t('admin.restore')}
                          </button>
                        ) : (
                          <button className="btn" disabled={busy} onClick={() => run(`/admin/listings/${g.targetId}/hide`)}>
                            {t('admin.hide')}
                          </button>
                        ))}
                      {g.exists &&
                        g.ownerId &&
                        (g.ownerBanned ? (
                          <button className="btn" disabled={busy} onClick={() => run(`/admin/users/${g.ownerId}/unban`)}>
                            {t('admin.unban')}
                          </button>
                        ) : (
                          <button className="btn btn-danger" disabled={busy} onClick={() => ban(g.ownerId, g.ownerName)}>
                            {t('admin.ban')}
                          </button>
                        ))}
                      <button
                        className="btn"
                        disabled={busy}
                        onClick={() => run('/admin/reports/dismiss', { targetType: g.targetType, targetId: g.targetId })}
                      >
                        {t('admin.dismiss')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="admin-h2">
        {t('admin.hiddenListings')} <span className="count-pill">{moderated.hiddenListings.length}</span>
      </h2>
      {moderated.hiddenListings.length === 0 ? (
        <p className="muted">{t('admin.none')}</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <tbody>
              {moderated.hiddenListings.map((l) => (
                <tr key={l._id}>
                  <td>
                    <Link to={`/listings/${l._id}`} className="text-link">
                      {l.title}
                    </Link>
                  </td>
                  <td>
                    <Link to={`/users/${l.owner}`} className="text-link">
                      {l.ownerName}
                    </Link>
                  </td>
                  <td className="nowrap">{l.hiddenAt && formatDate(l.hiddenAt)}</td>
                  <td>
                    <button className="btn" disabled={busy} onClick={() => run(`/admin/listings/${l._id}/restore`)}>
                      {t('admin.restore')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="admin-h2">
        {t('admin.bannedUsers')} <span className="count-pill">{moderated.bannedUsers.length}</span>
      </h2>
      {moderated.bannedUsers.length === 0 ? (
        <p className="muted">{t('admin.none')}</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <tbody>
              {moderated.bannedUsers.map((u) => (
                <tr key={u._id}>
                  <td>
                    <Link to={`/users/${u._id}`} className="text-link">
                      {u.name}
                    </Link>
                    <div className="muted small">{u.email}</div>
                  </td>
                  <td>{u.banReason || '—'}</td>
                  <td className="nowrap">{u.bannedAt && formatDate(u.bannedAt)}</td>
                  <td>
                    <button className="btn" disabled={busy} onClick={() => run(`/admin/users/${u._id}/unban`)}>
                      {t('admin.unban')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
