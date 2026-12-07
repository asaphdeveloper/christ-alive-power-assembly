import { useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  SquareExclamationPoint,
  BadgeCheck,
  CheckCheck,
  Files,
  MoreVertical,
  Search,
  Users,
} from 'lucide-react';
import { AdminLayout } from '../AdminLayout';
import { Toast } from '../../../components/Toast';
import { LoadingSpinner } from '../../../components/LoadingSpinner';
import { useAuth } from '../../../auth/useAuth';
import emptyIllustration from '../../../assets/images/empty.svg';
import { AdminFilterDropdown } from '../../../components/Admin/shared/AdminFilterDropdown';
import { apiFetch } from '../../../utils/api';
import './AttendanceServiceTabs.css';
import './AttendanceReportsPage.css';

const formatDate = (value) =>
  new Date(`${value}T12:00:00`).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

const formatRecordedAt = (value) =>
  value
    ? new Date(value).toLocaleString('en-NG', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
    : 'Not recorded';

export function AttendanceReportsPage() {
  const { admin } = useAuth();
  const workspace =
    admin?.role === 'head-of-media'
      ? 'head-of-media'
      : 'general-overseer';
  const [query, setQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [serviceFilter, setServiceFilter] = useState('Sunday');
  const [sortBy, setSortBy] = useState('date-sent');
  const [reports, setReports] = useState([]);
  const [branches, setBranches] = useState([]);
  const [serviceDays, setServiceDays] = useState([]);
  const [expectedCount, setExpectedCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [isAcknowledging, setIsAcknowledging] = useState(false);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [acknowledgementToast, setAcknowledgementToast] = useState(null);
  useEffect(() => {
    let active = true;
    apiFetch('/api/attendance/reports')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok)
          throw new Error(
            result.message || 'Could not load attendance reports.',
          );
        return result.data;
      })
      .then((data) => {
        if (!active) return;
        setReports(data.reports);
        setBranches(data.branches);
        setServiceDays(data.serviceDays);
        setExpectedCount(data.expectedCount);
      })
      .catch((error) => {
        if (active)
          setPageError(error.message || 'Could not load attendance reports.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (openMenuId === null) return undefined;

    function closeMenuOutside(event) {
      const target = event.target;
      if (
        target instanceof Element &&
        !target.closest('.attendance-report-card-menu') &&
        !target.closest('.attendance-report-card-actions')
      ) {
        setOpenMenuId(null);
      }
    }

    document.addEventListener('pointerdown', closeMenuOutside);
    return () => document.removeEventListener('pointerdown', closeMenuOutside);
  }, [openMenuId]);
  const filteredReports = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return [...reports]
      .filter((report) =>
        branchFilter === 'all' ? true : report.branch === branchFilter,
      )
      .filter((report) =>
        statusFilter === 'all' ? true : report.status === statusFilter,
      )
      .filter((report) => report.service === serviceFilter)
        .filter((report) => report.branch.toLowerCase().includes(normalizedQuery))
      .sort((first, second) =>
        sortBy === 'attendance'
          ? second.total - first.total
          : (second.submittedAt ? new Date(second.submittedAt).getTime() : 0) -
            (first.submittedAt ? new Date(first.submittedAt).getTime() : 0),
      );
  }, [branchFilter, query, reports, serviceFilter, sortBy, statusFilter]);

  const receivedCount = reports.filter(
    (report) => report.isCurrentlyExpected && report.status !== 'Pending',
  ).length;
  const pendingCount = reports.filter(
    (report) => report.status === 'Pending',
  ).length;
  const receivedProgress = expectedCount
    ? Math.min((receivedCount / expectedCount) * 100, 100)
    : 0;
  const totalAttendance = reports.reduce(
    (sum, report) =>
      sum +
      (report.isCurrentlyExpected && report.status !== 'Pending'
        ? report.total
        : 0),
    0,
  );

  async function acknowledgeReport(report) {
    setIsAcknowledging(true);
    setPageError('');
    try {
      const response = await apiFetch(
        `/api/attendance/reports/${report.id}/acknowledge`,
        { method: 'PATCH' },
      );
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message || 'Could not acknowledge this report.');
      setReports((current) =>
        current.map((item) =>
          item.id === report.id ? { ...item, ...result.data.report } : item,
        ),
      );
      setOpenMenuId(null);
      setAcknowledgementToast({
        id: Date.now(),
        message: `${report.branch} ${report.service.toLowerCase()} attendance acknowledged.`,
      });
    } catch (error) {
      setPageError(error.message || 'Could not acknowledge this report.');
    } finally {
      setIsAcknowledging(false);
    }
  }

  return (
    <AdminLayout workspace={workspace} pageTitle='Attendance reports'>
      <section
        className='attendance-reports-page'
        aria-labelledby='attendance-reports-title'
      >
        {acknowledgementToast && (
          <Toast
            key={acknowledgementToast.id}
            message={acknowledgementToast.message}
          />
        )}
        <header className='attendance-reports-heading'>
          <div>
            <h1 id='attendance-reports-title'>Attendance reports</h1>
            <p>View attendance reports sent from your church branches.</p>
          </div>
          <span className='attendance-reports-heading-icon' aria-hidden='true'>
            <ClipboardList size={22} />
          </span>
        </header>

        <div className='attendance-report-summary' aria-label='Report summary'>
          <article className='attendance-report-summary-card'>
            <BadgeCheck
              className='attendance-report-summary-icon is-green'
              size={16}
              aria-hidden='true'
            />
            <span className='attendance-report-summary-label'>
              Received reports
            </span>
            <strong>{receivedCount}</strong>
          </article>
          <article className='attendance-report-summary-card'>
            <SquareExclamationPoint
              className='attendance-report-summary-icon is-amber'
              size={16}
              aria-hidden='true'
            />
            <span className='attendance-report-summary-label'>
              Pending reports
            </span>
            <strong>{pendingCount}</strong>
          </article>
          <article className='attendance-report-summary-card is-expected'>
            <Files
              className='attendance-report-summary-icon is-blue'
              size={16}
              aria-hidden='true'
            />
            <span className='attendance-report-summary-label'>
              Expected reports
            </span>
            <strong>{expectedCount}</strong>
            <div
              className='attendance-report-summary-progress'
              role='progressbar'
              aria-label='Received reports progress'
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(receivedProgress)}
            >
              <span style={{ width: `${receivedProgress}%` }} />
            </div>
          </article>
          <article className='attendance-report-summary-card'>
            <Users
              className='attendance-report-summary-icon is-blue'
              size={16}
              aria-hidden='true'
            />
            <span className='attendance-report-summary-label'>
              People recorded
            </span>
            <strong>{totalAttendance.toLocaleString()}</strong>
          </article>
        </div>

        <section
          className='attendance-reports-panel'
          aria-label='Branch attendance submissions'
        >
          <div className='attendance-reports-toolbar'>
            <div className='attendance-reports-toolbar-leading'>
              <div
                className='attendance-report-service-tabs'
                aria-label='Filter reports by service day'
              >
                {['Sunday', 'Monday', 'Wednesday', 'Friday']
                  .filter((service) => serviceDays.includes(service))
                  .map((service) => (
                    <button
                      key={service}
                      type='button'
                      className={`attendance-report-service-tab${serviceFilter === service ? ' is-active' : ''}`}
                      aria-pressed={serviceFilter === service}
                      onClick={() => setServiceFilter(service)}
                    >
                      {
                        {
                          Sunday: 'Sun',
                          Monday: 'Mon',
                          Wednesday: 'Wed',
                          Friday: 'Fri',
                        }[service]
                      }
                    </button>
                  ))}
              </div>
            </div>
            <div className='attendance-reports-filters'>
              <label className='attendance-reports-search'>
                <Search size={16} aria-hidden='true' />
                <input
                  type='search'
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder='Search Branch or submitter'
                  aria-label='Search Branch or submitter'
                />
              </label>
              <AdminFilterDropdown
                name='attendance-report-branch'
                label={branchFilter === 'all' ? 'All branches' : branchFilter}
                value={branchFilter}
                options={[
                  { label: 'All branches', value: 'all' },
                  ...branches.map(({ name }) => ({ label: name, value: name })),
                ]}
                onSelect={setBranchFilter}
              />
              <AdminFilterDropdown
                name='attendance-report-status'
                label={statusFilter === 'all' ? 'All statuses' : statusFilter}
                value={statusFilter}
                options={[
                  { label: 'All statuses', value: 'all' },
                  { label: 'Received', value: 'Received' },
                  { label: 'Acknowledged', value: 'Acknowledged' },
                  { label: 'Pending', value: 'Pending' },
                ]}
                onSelect={setStatusFilter}
              />
              <AdminFilterDropdown
                name='attendance-report-sort'
                label={
                  sortBy === 'attendance' ? 'Highest attendance' : 'Date sent'
                }
                value={sortBy}
                options={[
                  { label: 'Highest attendance', value: 'attendance' },
                  { label: 'Date sent', value: 'date-sent' },
                ]}
                onSelect={setSortBy}
              />
            </div>
          </div>

          {pageError && (
            <p className='attendance-reports-error' role='alert'>
              {pageError}
            </p>
          )}
          {isLoading ? (
            <div
              className='attendance-reports-loading'
              role='status'
              aria-live='polite'
            >
              <LoadingSpinner />
              <span>Loading attendance reports…</span>
            </div>
          ) : (
            <div
              className={`attendance-report-cards${filteredReports.length === 0 ? ' is-empty' : ''}`}
              aria-live='polite'
            >
              {filteredReports.map((report) => (
                <article
                  className={`attendance-report-card${report.status === 'Pending' ? ' is-pending' : ''}`}
                  key={report.id}
                >
                  <div
                    className={`attendance-report-card-banner ${report.status === 'Pending' ? 'is-pending' : ''}`}
                  >
                    {report.status === 'Received' && (
                      <>
                        <button
                          className='attendance-report-card-actions'
                          type='button'
                          aria-label={`More actions for ${report.branch} ${report.service} report`}
                          title='More actions'
                          aria-haspopup='menu'
                          aria-expanded={openMenuId === report.id}
                          onClick={() =>
                            setOpenMenuId((current) =>
                              current === report.id ? null : report.id,
                            )
                          }
                        >
                          <MoreVertical size={18} aria-hidden='true' />
                        </button>
                        {openMenuId === report.id && (
                          <div
                            className='attendance-report-card-menu'
                            role='menu'
                          >
                            <button
                              type='button'
                              role='menuitem'
                              disabled={isAcknowledging}
                              aria-busy={isAcknowledging}
                              onClick={() => acknowledgeReport(report)}
                            >
                              {isAcknowledging ? (
                                <LoadingSpinner size='small' />
                              ) : (
                                <CheckCheck size={15} aria-hidden='true' />
                              )}
                              {isAcknowledging
                                ? 'Acknowledging…'
                                : 'Acknowledge'}
                            </button>
                          </div>
                        )}
                      </>
                    )}
                    <span
                      className='attendance-report-card-banner-icon'
                      aria-hidden='true'
                    >
                      <ClipboardList size={22} />
                    </span>
                    <h3 className='attendance-report-card-title'>
                      {report.branch}
                    </h3>
                  </div>
                  <div className='attendance-report-card-copy'>
                    {report.status === 'Pending' ? (
                      <span
                        className='attendance-report-card-pending-icon'
                        aria-label='Pending report'
                      >
                        <SquareExclamationPoint size={26} aria-hidden='true' />
                      </span>
                    ) : (
                      <span className='attendance-report-service'>
                        {report.service.toUpperCase()} SERVICE
                      </span>
                    )}

                    {report.status !== 'Pending' && (
                      <div className='attendance-report-copy-total'>
                        {/* <span>Total people</span> */}
                        <strong>{report.total.toLocaleString()}</strong>
                      </div>
                    )}
                  </div>
                  {report.status !== 'Pending' && (
                    <div className='attendance-report-card-attendance'>
                      <dl className='attendance-report-demographics'>
                        {[
                          { label: 'Men', value: report.men, color: 'green' },
                          {
                            label: 'Women',
                            value: report.women,
                            color: 'amber',
                          },
                          {
                            label: 'Youth',
                            value: report.youth,
                            color: 'blue',
                          },
                          {
                            label: 'Children',
                            value: report.children,
                            color: 'gray',
                          },
                        ].map(({ label, value, color }) => (
                          <div className={`is-${color}`} key={label}>
                            <dt>
                              <span aria-hidden='true' />
                              {label}
                            </dt>
                            <dd>{value}</dd>
                            <dd className='attendance-report-demographics-percent'>
                              {report.total > 0
                                ? `${Math.round((value / report.total) * 100)}%`
                                : '0%'}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}
                  <footer className='attendance-report-card-meta'>
                    <span className='attendance-report-card-date'>
                      {report.status === 'Pending'
                        ? `${report.service.toUpperCase()} SERVICE`
                        : `Recorded · ${formatRecordedAt(report.submittedAt).replace(', ', ' · ')}`}
                    </span>
                    {report.status === 'Pending' ? (
                      <span className='attendance-report-status is-unrecorded'>
                        Not recorded
                      </span>
                    ) : (
                      <span
                        className={`attendance-report-status ${report.status === 'Acknowledged' ? 'is-acknowledged' : 'is-unacknowledged'}`}
                      >
                        {report.status === 'Acknowledged'
                          ? 'Acknowledged'
                          : 'Not acknowledged'}
                      </span>
                    )}
                  </footer>
                </article>
              ))}
              {filteredReports.length === 0 && (
                <div className='attendance-reports-empty'>
                  <img src={emptyIllustration} alt='' aria-hidden='true' />
                  <h2>No reports for the currently due service days</h2>
                </div>
              )}
            </div>
          )}
        </section>
      </section>
    </AdminLayout>
  );
}
