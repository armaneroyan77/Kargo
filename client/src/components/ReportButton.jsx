import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useI18n } from '../i18n.jsx';

export const REPORT_REASONS = ['spam', 'scam', 'fake', 'inappropriate', 'other'];
const MAX_COMMENT = 500; // նույնը, ինչ server/models.js-ի LIMITS.reportComment-ը

// «Բողոքել» կոճակ + պատուհան (native <dialog>՝ Escape, focus և backdrop արդեն աշխատում են)
// targetType: 'listing' | 'user'. Սեփական էջում այս կոճակը չի ցուցադրվում (տես ծնողներին)
export default function ReportButton({ targetType, targetId }) {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const dialogRef = useRef(null);
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const open = () => {
    // բողոքել կարող են միայն մուտք գործածները
    if (!user) return navigate('/login');
    setError('');
    dialogRef.current.showModal();
  };
  const close = () => dialogRef.current.close();

  const submit = async (e) => {
    e.preventDefault();
    if (!reason) return setError(t('report.chooseReason'));
    setBusy(true);
    setError('');
    try {
      await api('/reports', { method: 'POST', body: { targetType, targetId, reason, comment } });
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="link-btn report-btn" onClick={open} disabled={done}>
        {done ? t('report.sent') : t('report.button')}
      </button>

      <dialog ref={dialogRef} className="report-dialog" aria-labelledby={`report-title-${targetId}`}>
        {done ? (
          <div className="report-body">
            <h3 id={`report-title-${targetId}`}>{t('report.thanksTitle')}</h3>
            <p className="muted">{t('report.thanks')}</p>
            <div className="report-actions">
              <button type="button" className="btn btn-primary" onClick={close}>
                {t('report.close')}
              </button>
            </div>
          </div>
        ) : (
          <form className="report-body" onSubmit={submit}>
            <h3 id={`report-title-${targetId}`}>{targetType === 'listing' ? t('report.titleListing') : t('report.titleUser')}</h3>
            {error && (
              <div className="alert" role="alert">
                {error}
              </div>
            )}
            <fieldset className="plain-fieldset">
              <legend className="field-label">{t('report.reason')}</legend>
              <div className="report-reasons">
                {REPORT_REASONS.map((r) => (
                  <label key={r} className="report-reason">
                    <input
                      type="radio"
                      name={`reason-${targetId}`}
                      value={r}
                      checked={reason === r}
                      onChange={() => setReason(r)}
                    />
                    {t(`report.reason.${r}`)}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="report-comment">
              <span>
                {t('report.comment')} <span className="hint">({t('form.optional')})</span>
              </span>
              <textarea rows={3} maxLength={MAX_COMMENT} value={comment} onChange={(e) => setComment(e.target.value)} />
              <span className="hint char-count">
                {comment.length} / {MAX_COMMENT}
              </span>
            </label>
            <div className="report-actions">
              <button type="button" className="btn" onClick={close}>
                {t('report.cancel')}
              </button>
              <button className="btn btn-primary" disabled={busy}>
                {busy ? '...' : t('report.submit')}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
