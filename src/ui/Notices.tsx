import { usePlanner } from '../state/store';

/** What the person has to know now, on either screen. */
export function Notices() {
  const notice = usePlanner((s) => s.notice);
  const notify = usePlanner((s) => s.notify);
  if (!notice) return null;
  return (
    <div className={`notice ${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>
      <p>{notice.text}</p>
      {notice.link && (
        <input
          type="text"
          readOnly
          aria-label="Link to this plan"
          value={notice.link}
          onFocus={(event) => event.target.select()}
        />
      )}
      <button type="button" onClick={() => notify(null)}>
        Close
      </button>
    </div>
  );
}
