import { useEffect, useMemo, useState } from 'react';
import { ChartNoAxesCombined, Trophy } from 'lucide-react';
import { AdminLayout } from '../AdminLayout';
import { LoadingSpinner } from '../../../components/LoadingSpinner';
import { useAuth } from '../../../auth/useAuth';
import { apiFetch } from '../../../utils/api';
import './AttendanceServiceTabs.css';
import './AttendanceStatisticsPage.css';

const formatDate = (value) =>
  new Date(`${value}T12:00:00`).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
const serviceDays = ['Sunday', 'Monday', 'Wednesday', 'Friday'];
const serviceLabels = {
  Sunday: 'Sun',
  Monday: 'Mon',
  Wednesday: 'Wed',
  Friday: 'Fri',
};

export function AttendanceStatisticsPage() {
  const { admin } = useAuth();
  const workspace =
    admin?.role === 'head-of-media'
      ? 'head-of-media'
      : 'general-overseer';
  const [branches, setBranches] = useState([]);
  const [statistics, setStatistics] = useState([]);
  const [allBranchesRecords, setAllBranchesRecords] = useState([]);
  const [serviceFilter, setServiceFilter] = useState('Sunday');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiFetch('/api/attendance/statistics')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok)
          throw new Error(result.message || 'Could not load attendance statistics.');
        return result.data;
      })
      .then((data) => {
        if (!active) return;
        setBranches(data.branches ?? []);
        setStatistics(data.records ?? []);
        setAllBranchesRecords(data.allBranchesRecords ?? []);
      })
      .catch((loadError) => {
        if (active)
          setError(loadError.message || 'Could not load attendance statistics.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const branchRecords = useMemo(
    () =>
      branches
        .map((branch) => {
          const highest = statistics.find(
            (record) =>
              record.branchId === branch.id && record.service === serviceFilter,
          );
          return { ...branch, record: highest };
        })
        .sort((first, second) =>
          first.record && second.record
            ? second.record.total - first.record.total || first.name.localeCompare(second.name)
            : first.record
              ? -1
              : second.record
                ? 1
                : first.name.localeCompare(second.name),
        ),
    [branches, statistics, serviceFilter],
  );
  const combinedRecord = allBranchesRecords.find(
    (record) => record.service === serviceFilter,
  );
  const canViewCombinedRecord =
    admin?.role === 'general-overseer' || admin?.role === 'head-of-media';

  return (
    <AdminLayout workspace={workspace} pageTitle='Attendance Statistics'>
      <section className='attendance-statistics-page' aria-labelledby='attendance-statistics-title' aria-busy={isLoading}>
        <header className='attendance-statistics-heading'>
          <div>
            <h1 id='attendance-statistics-title'>Attendance Statistics</h1>
            <p>The highest attendance recorded for each branch.</p>
          </div>
          <span className='attendance-statistics-heading-icon' aria-hidden='true'>
            <ChartNoAxesCombined size={22} />
          </span>
        </header>
        {error ? (
          <p className='attendance-statistics-message is-error' role='alert'>{error}</p>
        ) : isLoading ? (
          <div className='attendance-statistics-message' role='status' aria-live='polite'>
            <LoadingSpinner />
            <span>Loading attendance statistics…</span>
          </div>
        ) : branchRecords.length ? (
          <>
          <div className='attendance-report-service-tabs attendance-statistics-service-tabs' aria-label='Filter statistics by service day'>
            {serviceDays.map((service) => (
              <button
                key={service}
                type='button'
                className={`attendance-report-service-tab${serviceFilter === service ? ' is-active' : ''}`}
                aria-pressed={serviceFilter === service}
                onClick={() => setServiceFilter(service)}
              >
                {serviceLabels[service]}
              </button>
            ))}
          </div>
          {canViewCombinedRecord && (
            <article className='attendance-statistics-combined-card' aria-label={`All branches combined ${serviceFilter} record`}>
              <span className='attendance-statistics-trophy' aria-hidden='true'>
                <Trophy size={18} />
              </span>
              <div>
                <span className='attendance-statistics-combined-eyebrow'>ALL BRANCHES COMBINED · ALL TIME RECORD</span>
                {combinedRecord ? (
                  <>
                    <strong>{combinedRecord.total.toLocaleString()}</strong>
                    <p>{formatDate(combinedRecord.date)} · {combinedRecord.men.toLocaleString()} men · {combinedRecord.women.toLocaleString()} women · {combinedRecord.youth.toLocaleString()} youth · {combinedRecord.children.toLocaleString()} children</p>
                  </>
                ) : (
                  <p className='attendance-statistics-no-record'>No combined attendance recorded yet</p>
                )}
              </div>
            </article>
          )}
          <div className='attendance-statistics-grid' aria-label={`Highest ${serviceFilter} attendance by branch`}>
            {branchRecords.map(({ id, name, record }, index) => (
              <article className='attendance-statistics-card' key={id}>
                <span className='attendance-statistics-rank'>{index + 1}</span>
                <span className='attendance-statistics-trophy' aria-hidden='true'>
                  <Trophy size={18} />
                </span>
                <div className='attendance-statistics-card-copy'>
                  <h2>{name}</h2>
                  {record ? (
                    <>
                      <strong>{record.total.toLocaleString()}</strong>
                      <p>{record.service} · {formatDate(record.date)}</p>
                    </>
                  ) : (
                    <p className='attendance-statistics-no-record'>No attendance recorded yet</p>
                  )}
                </div>
              </article>
            ))}
          </div>
          </>
        ) : (
          <p className='attendance-statistics-message'>No branches found.</p>
        )}
      </section>
    </AdminLayout>
  );
}
