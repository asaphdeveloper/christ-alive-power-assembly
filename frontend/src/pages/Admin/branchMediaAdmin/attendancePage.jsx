import { useEffect, useMemo, useState } from 'react';
import {
  Baby,
  CalendarDays,
  FileText,
  Clock3,
  Mars,
  Plus,
  ShieldCheck,
  Trash2,
  UsersRound,
  Venus,
  X,
} from 'lucide-react';
import { AdminLayout } from '../AdminLayout';
import { Toast } from '../../../components/Toast';
import { LoadingSpinner } from '../../../components/LoadingSpinner';
import emptyIllustration from '../../../assets/images/empty.svg';
import { apiFetch } from '../../../utils/api';
import './attendancePage.css';

const attendanceGroups = [
  { key: 'men', label: 'Men', icon: Mars },
  { key: 'women', label: 'Women', icon: Venus },
  { key: 'youth', label: 'Youth', icon: UsersRound },
  { key: 'children', label: 'Children', icon: Baby },
];

const emptyAttendance = {
  men: '',
  women: '',
  youth: '',
  children: '',
};

const expectedWeeklyServices = 4;

function getToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
}

function getService(date) {
  if (!date) return '';
  const weekday = new Date(`${date}T12:00:00`).getDay();
  return (
    { 0: 'Sunday', 1: 'Monday', 3: 'Wednesday', 5: 'Friday' }[weekday] ?? ''
  );
}

function getWeekStart(dateString) {
  const date = new Date(`${dateString}T12:00:00`);
  const day = date.getDay();
  date.setDate(date.getDate() - day);
  date.setHours(0, 0, 0, 0);
  return date;
}

function formatDate(
  dateString,
  options = { day: 'numeric', month: 'short', year: 'numeric' },
) {
  return new Date(`${dateString}T12:00:00`).toLocaleDateString(
    'en-NG',
    options,
  );
}

function formatCalendarDate(
  date,
  options = { day: 'numeric', month: 'long', year: 'numeric' },
) {
  return date.toLocaleDateString('en-NG', options);
}

export function AttendancePage({
  user = { name: 'Branch Media Admin', branch: 'your assigned branch' },
}) {
  const [date, setDate] = useState(getToday);
  const [figures, setFigures] = useState(emptyAttendance);
  const [records, setRecords] = useState([]);
  const [isLoadingRecords, setIsLoadingRecords] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isClearingRecords, setIsClearingRecords] = useState(false);
  const [isClearConfirmationOpen, setIsClearConfirmationOpen] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [isEntryOpen, setIsEntryOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);
  const service = useMemo(() => getService(date), [date]);
  useEffect(() => {
    let active = true;
    apiFetch('/api/attendance/branch')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Could not load attendance history.');
        return result.data.records;
      })
      .then((loadedRecords) => { if (active) setRecords(loadedRecords); })
      .catch((loadError) => { if (active) setError(loadError.message || 'Could not load attendance history.'); })
      .finally(() => { if (active) setIsLoadingRecords(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!isEntryOpen && !isClearConfirmationOpen) return undefined;
    function handleKeyDown(event) {
      if (event.key !== 'Escape' || isClearingRecords) return;
      setIsEntryOpen(false);
      setIsClearConfirmationOpen(false);
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isEntryOpen, isClearConfirmationOpen, isClearingRecords]);
  const membersTotal = attendanceGroups.reduce(
    (sum, group) => sum + Number(figures[group.key] || 0),
    0,
  );
  const alreadySent = records.some(
    (record) =>
      record.date === date && record.service === service,
  );
  async function clearAttendanceRecords() {
    if (!records.length || isClearingRecords) return;
    setIsClearingRecords(true);
    setError('');
    try {
      const response = await apiFetch('/api/attendance/branch', {
        method: 'DELETE',
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Could not delete attendance records.');
      }
      setRecords([]);
      setIsClearConfirmationOpen(false);
      setSuccess({
        id: Date.now(),
        message: `${result.data.deletedCount} attendance records deleted.`,
      });
    } catch (clearError) {
      setError(clearError.message || 'Could not delete attendance records.');
    } finally {
      setIsClearingRecords(false);
    }
  }
  const weekStart = getWeekStart(getToday());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);
  const branchRecords = records;
  const currentWeekRecords = branchRecords.filter((record) => {
    const recordDate = new Date(`${record.date}T12:00:00`);
    return recordDate >= weekStart && recordDate <= weekEnd;
  });
  const recordedServiceDates = new Set(currentWeekRecords.map((record) => record.date));
  const isWeekComplete = recordedServiceDates.size >= expectedWeeklyServices;
  const weeklyRecords = branchRecords
    .filter((record) => {
      const recordDate = new Date(`${record.date}T12:00:00`);
      const submittedDate = record.submittedAt ? new Date(record.submittedAt) : null;
      return (recordDate >= weekStart && recordDate <= weekEnd) ||
        (submittedDate && submittedDate >= weekStart && submittedDate <= weekEnd);
    })
    .sort((first, second) => first.date.localeCompare(second.date));
  const historyRecords = weeklyRecords;
  const historyWeekStart = weekStart;
  const historyWeekEnd = new Date(historyWeekStart);
  historyWeekEnd.setDate(historyWeekEnd.getDate() + 6);
  const historyTotal = currentWeekRecords.reduce(
    (sum, record) => sum + record.total,
    0,
  );
  const attendanceRatio = Math.min(
    Math.round((recordedServiceDates.size / expectedWeeklyServices) * 100),
    100,
  );

  function changeFigure(event) {
    const { name, value } = event.target;
    setFigures((current) => ({ ...current, [name]: value.replace(/\D/g, '') }));
    setError('');
    setSuccess(null);
  }

  function reviewAttendance(event) {
    event.preventDefault();
    if (isWeekComplete) {
      setError('All scheduled attendance reports for this week have already been recorded.');
      return;
    }
    if (!service) {
      setError(
        'No service on this day. Choose Sunday, Monday, Wednesday or Friday.',
      );
      return;
    }
    if (date > getToday()) {
      setError('Choose today or an earlier service date.');
      return;
    }
    if (Object.values(figures).some((value) => value === '')) {
      setError('Fill in every group. Enter 0 if nobody attended.');
      return;
    }
    if (alreadySent) {
      setError(
        'Attendance has already been sent for this branch, date and service.',
      );
      return;
    }

    setShowConfirmation(true);
    setError('');
  }

  async function confirmAttendance() {
    if (isWeekComplete) {
      setError('All scheduled attendance reports for this week have already been recorded.');
      setShowConfirmation(false);
      return;
    }
    const record = {
      serviceDate: date,
      men: Number(figures.men),
      women: Number(figures.women),
      youth: Number(figures.youth),
      children: Number(figures.children),
    };
    setIsSubmitting(true);
    setError('');
    try {
      const response = await apiFetch('/api/attendance/branch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Could not submit attendance.');
      setRecords((current) => [result.data.record, ...current]);
      setFigures(emptyAttendance);
      setShowConfirmation(false);
      setIsEntryOpen(false);
      setSuccess({ id: Date.now(), message: `${service} attendance was sent for ${formatDate(date)}.` });
    } catch (submitError) {
      setError(submitError.message || 'Could not submit attendance.');
      setShowConfirmation(false);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AdminLayout workspace='branch-media-admin' pageTitle='Attendance'>
      <section
        className='attendance-page'
        aria-label={`${user.branch} attendance`}
      >
        {success && <Toast key={success.id} message={success.message} />}
        <header
          className='attendance-page-heading'
          aria-labelledby='attendance-page-title'
        >
          <h1 id='attendance-page-title'>Branch Attendance</h1>
          <div className='attendance-heading-actions'>
            <button
              className='attendance-clear-button'
              type='button'
              disabled={isLoadingRecords || isClearingRecords || !records.length}
              aria-busy={isClearingRecords}
              onClick={() => {
                setError('');
                setIsClearConfirmationOpen(true);
              }}
            >
              {isClearingRecords ? (
                <LoadingSpinner size='small' />
              ) : (
                <Trash2 size={16} aria-hidden='true' />
              )}
              {isClearingRecords ? 'Deleting…' : 'Clear all records'}
            </button>
            <button
              className='attendance-record-button'
              type='button'
              disabled={isLoadingRecords || isWeekComplete}
              aria-busy={isLoadingRecords}
              onClick={() => {
                setIsEntryOpen(true);
                setShowConfirmation(false);
                setError('');
              }}
            >
              {isLoadingRecords ? (
                <LoadingSpinner size='small' />
              ) : isWeekComplete ? (
                <ShieldCheck size={17} aria-hidden='true' />
              ) : (
                <Plus size={17} aria-hidden='true' />
              )}
              {isLoadingRecords ? 'Loading…' : isWeekComplete ? 'Week complete' : 'Record attendance'}
            </button>
          </div>
        </header>
        <div className='attendance-history-overview attendance-history-overview-standalone'>
          <div className='attendance-history-overview-card is-count'>
            <span className='attendance-history-overview-label'>
              Services recorded
            </span>
            <strong>{recordedServiceDates.size.toLocaleString()}</strong>
            <small>this week</small>
          </div>
          <div className='attendance-history-overview-card is-total'>
            <span className='attendance-history-overview-label'>
              Total attendance
            </span>
            <strong>{historyTotal.toLocaleString()}</strong>
            <small>across recorded services</small>
          </div>
          <div className='attendance-history-overview-card is-branch'>
            <span className='attendance-history-overview-label'>Branch</span>
            <strong>{historyRecords[0]?.branch ?? user.branch}</strong>
            <small>attendance reporting</small>
          </div>
          <div className='attendance-history-overview-card is-ratio'>
            <div
              className='attendance-history-ratio-ring'
              style={{ '--attendance-ratio': `${attendanceRatio}%` }}
              role='img'
              aria-label={`${attendanceRatio}% of expected weekly services recorded`}
            >
              <span>
                {attendanceRatio}
                <small>%</small>
              </span>
              <small>recorded</small>
            </div>
            <div className='attendance-history-ratio-copy'>
              <strong>
                {recordedServiceDates.size} <span>/ {expectedWeeklyServices}</span>
              </strong>
              <small className='attendance-history-overview-label'>
                Expected services recorded
              </small>
            </div>
          </div>
        </div>
        {error && !isEntryOpen && (
          <p className='attendance-validation-message' role='alert'>{error}</p>
        )}
        {isEntryOpen && (
          <div
            className='attendance-modal-backdrop'
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setIsEntryOpen(false);
            }}
          >
            <form
              className='attendance-entry-panel'
              onSubmit={reviewAttendance}
              noValidate
              role='dialog'
              aria-modal='true'
              aria-labelledby='attendance-entry-title'
            >
              <header className='attendance-entry-title'>
                <div>
                  <h1 id='attendance-entry-title'>Record attendance</h1>
                  <p>
                    {user.branch} · enter 0 for any group with no attendance.
                  </p>
                </div>
                <button
                  className='attendance-modal-close'
                  type='button'
                  aria-label='Close attendance form'
                  onClick={() => setIsEntryOpen(false)}
                >
                  <X size={19} aria-hidden='true' />
                </button>
              </header>
              {showConfirmation ? (
                <section
                  className='attendance-confirmation'
                  aria-labelledby='attendance-confirmation-title'
                >
                  <div className='attendance-confirmation-heading'>
                    <span>Review before sending</span>
                    <h2 id='attendance-confirmation-title'>
                      Confirm attendance
                    </h2>
                    <p>
                      {user.branch} · {formatDate(date)} · {service} service
                    </p>
                  </div>
                  <dl className='attendance-confirmation-counts'>
                    {attendanceGroups.map(({ key, label }) => (
                      <div key={key}>
                        <dt>{label}</dt>
                        <dd>{Number(figures[key])}</dd>
                      </div>
                    ))}
                    <div className='attendance-confirmation-total'>
                      <dt>Total</dt>
                      <dd>{membersTotal}</dd>
                    </div>
                  </dl>
                  <div className='attendance-confirmation-actions'>
                    <button
                      className='attendance-edit-button'
                      type='button'
                      onClick={() => setShowConfirmation(false)}
                    >
                      Edit
                    </button>
                    <button
                      className='attendance-send-button'
                      type='button'
                      disabled={isSubmitting}
                      aria-busy={isSubmitting}
                      onClick={confirmAttendance}
                    >
                      {isSubmitting && <LoadingSpinner size='small' />}
                      {isSubmitting ? 'Sending…' : 'Confirm'}
                    </button>
                  </div>
                </section>
              ) : (
                <>
                  <div className='attendance-date-service-row'>
                    <label className='attendance-date-field'>
                      <span className='attendance-date-service-label'>
                        Service date
                      </span>
                      <span className='attendance-date-input'>
                        <CalendarDays size={17} aria-hidden='true' />
                        <input
                          type='date'
                          value={date}
                          max={getToday()}
                          onChange={(event) => {
                            setDate(event.target.value);
                            setError('');
                            setSuccess(null);
                          }}
                          required
                        />
                      </span>
                    </label>
                    <div className='attendance-service-field'>
                      <span className='attendance-date-service-label'>
                        Service
                      </span>
                      <div
                        className={`attendance-service-chip${service ? '' : ' is-unavailable'}`}
                        aria-live='polite'
                      >
                        <strong>
                          {service
                            ? `${service} service`
                            : 'No service on this day'}
                        </strong>
                      </div>
                    </div>
                  </div>
                  <fieldset className='attendance-groups-fieldset'>
                    <legend>Attendance counts</legend>
                    <div className='attendance-groups-grid'>
                      {attendanceGroups.map(({ key, label, icon: Icon }) => (
                        <label className='attendance-count-field' key={key}>
                          <span
                            className={`attendance-count-icon attendance-count-icon-${key}`}
                          >
                            <Icon size={17} aria-hidden='true' />
                          </span>
                          <span>{label}</span>
                          <input
                            name={key}
                            type='text'
                            inputMode='numeric'
                            pattern='[0-9]*'
                            value={figures[key]}
                            onChange={changeFigure}
                            required
                            aria-label={`${label} attendance`}
                          />
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div className='attendance-members-total' aria-live='polite'>
                    <span>Total attendance</span>
                    <strong>{membersTotal}</strong>
                  </div>
                  {error && (
                    <p className='attendance-validation-message' role='alert'>
                      {error}
                    </p>
                  )}
                  {alreadySent && !success && (
                    <p className='attendance-validation-message' role='alert'>
                      Attendance has already been sent for this branch, date and
                      service.
                    </p>
                  )}
                  <button
                    className='attendance-send-button'
                    type='submit'
                    disabled={!service || alreadySent || isWeekComplete}
                  >
                    Send attendance
                  </button>
                </>
              )}
            </form>
          </div>
        )}
        {isClearConfirmationOpen && (
          <div
            className='attendance-modal-backdrop'
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isClearingRecords) {
                setIsClearConfirmationOpen(false);
              }
            }}
          >
            <section
              className='attendance-clear-confirmation-panel'
              role='dialog'
              aria-modal='true'
              aria-labelledby='attendance-clear-title'
              aria-describedby='attendance-clear-description'
            >
              <header className='attendance-entry-title'>
                <div>
                  <h2 id='attendance-clear-title'>Clear attendance records?</h2>
                  <p>{user.branch}</p>
                </div>
                <button
                  className='attendance-modal-close'
                  type='button'
                  aria-label='Close confirmation'
                  disabled={isClearingRecords}
                  onClick={() => setIsClearConfirmationOpen(false)}
                >
                  <X size={19} aria-hidden='true' />
                </button>
              </header>
              <p id='attendance-clear-description' className='attendance-clear-description'>
                This will permanently delete all {records.length} attendance records for your branch. This action cannot be undone.
              </p>
              {error && <p className='attendance-validation-message' role='alert'>{error}</p>}
              <div className='attendance-confirmation-actions'>
                <button
                  className='attendance-edit-button'
                  type='button'
                  disabled={isClearingRecords}
                  onClick={() => setIsClearConfirmationOpen(false)}
                >
                  Cancel
                </button>
                <button
                  className='attendance-clear-confirm-button'
                  type='button'
                  disabled={isClearingRecords}
                  aria-busy={isClearingRecords}
                  onClick={clearAttendanceRecords}
                >
                  {isClearingRecords && <LoadingSpinner size='small' />}
                  {isClearingRecords ? 'Deleting…' : 'Delete all records'}
                </button>
              </div>
            </section>
          </div>
        )}

        <section
          className='attendance-week-history'
          aria-labelledby='attendance-history-title'
        >
          <header>
            <div>
              <p>WEEKLY HISTORY</p>
              <h2 id='attendance-history-title'>Recorded attendance</h2>
            </div>
            <span>
              {formatCalendarDate(historyWeekStart)} –{' '}
              {formatCalendarDate(historyWeekEnd)}
            </span>
          </header>
          {isLoadingRecords ? (
            <div className='attendance-loading-state' role='status' aria-live='polite'>
              <LoadingSpinner />
              <span>Loading attendance history…</span>
            </div>
          ) : historyRecords.length ? (
            <>
              <div className='attendance-history-table-wrap'>
                <table className='attendance-history-table'>
                  <thead>
                    <tr>
                      <th scope='col'><span className='visually-hidden'>Report</span></th>
                      <th scope='col'>Service Date</th>
                      <th scope='col'>Service Day</th>
                      <th scope='col'>Men</th>
                      <th scope='col'>Women</th>
                      <th scope='col'>Youth</th>
                      <th scope='col'>Children</th>
                      <th scope='col'>Total</th>
                      <th scope='col'>Date Recorded</th>
                      <th scope='col'>Time</th>
                      <th scope='col'>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyRecords.map((record) => (
                      <tr key={`${record.date}-${record.service}`}>
                        <td className='attendance-history-file-icon'>
                          <FileText size={16} aria-hidden='true' />
                        </td>
                        <td>{formatDate(record.date)}</td>
                        <td>{record.service}</td>
                        <td>{record.men}</td>
                        <td>{record.women}</td>
                        <td>{record.youth}</td>
                        <td>{record.children}</td>
                        <td className='attendance-history-total'>
                          {record.total}
                        </td>
                        <td>
                          {record.submittedAt
                            ? new Date(record.submittedAt).toLocaleDateString(
                                'en-NG',
                                {
                                  day: 'numeric',
                                  month: 'long',
                                  year: 'numeric',
                                },
                              )
                            : '—'}
                        </td>
                        <td>
                          {record.submittedAt
                            ? new Date(record.submittedAt).toLocaleTimeString(
                                'en-NG',
                                {
                                  hour: 'numeric',
                                  minute: '2-digit',
                                  second: '2-digit',
                                  hour12: true,
                                },
                              )
                            : '—'}
                        </td>
                        <td>
                          <span
                            className={`attendance-history-status${record.status !== 'Pending' ? ' is-delivered' : ' is-pending'}`}
                          >
                            {record.status !== 'Pending' ? (
                              <ShieldCheck size={14} aria-hidden='true' />
                            ) : (
                              <Clock3 size={14} aria-hidden='true' />
                            )}
                            {record.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className='attendance-history-cards'>
                {historyRecords.map((record) => (
                  <article
                    className='attendance-history-card'
                    key={`card-${record.date}-${record.service}`}
                  >
                    <header>
                      <div>
                        <span>{record.service} service</span>
                        <strong>{formatDate(record.date)}</strong>
                      </div>
                      <span
                        className={`attendance-history-status${record.status !== 'Pending' ? ' is-delivered' : ' is-pending'}`}
                      >
                        {record.status !== 'Pending' ? (
                          <ShieldCheck size={14} aria-hidden='true' />
                        ) : (
                          <Clock3 size={14} aria-hidden='true' />
                        )}
                        {record.status}
                      </span>
                    </header>
                    <dl>
                      {attendanceGroups.map(({ key, label }) => (
                        <div key={key}>
                          <dt>{label}</dt>
                          <dd>{record[key]}</dd>
                        </div>
                      ))}
                      <div className='attendance-history-card-total'>
                        <dt>Total attendance</dt>
                        <dd>{record.total}</dd>
                      </div>
                    </dl>
                    <footer>
                      <span>{record.branch}</span>
                      <span>{record.submittedBy || 'Branch media admin'}</span>
                    </footer>
                  </article>
                ))}
              </div>
            </>
          ) : (
            <div className='attendance-history-empty'>
              <img src={emptyIllustration} alt='' aria-hidden='true' />
              <h3>No attendance records yet</h3>
              <p>Recorded service attendance will appear here.</p>
            </div>
          )}
        </section>
      </section>
    </AdminLayout>
  );
}
