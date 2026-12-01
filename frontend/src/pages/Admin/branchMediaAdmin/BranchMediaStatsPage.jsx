import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { AdminLayout } from '../AdminLayout';
import { LoadingSpinner } from '../../../components/LoadingSpinner';
import { apiFetch } from '../../../utils/api';
import './attendancePage.css';

const serviceDays = ['Sunday', 'Monday', 'Wednesday', 'Friday'];

function formatDate(dateString) {
  return new Date(`${dateString}T12:00:00`).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function BranchMediaStatsPage() {
  const [branchRecords, setBranchRecords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    apiFetch('/api/attendance/branch')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Could not load attendance statistics.');
        return result.data.records;
      })
      .then((records) => { if (active) setBranchRecords(records); })
      .catch((loadError) => { if (active) setError(loadError.message || 'Could not load attendance statistics.'); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);
  const serviceRecords = serviceDays.map((service) => {
    const highest = branchRecords
      .filter((record) => record.service === service)
      .reduce(
        (current, record) => {
          const total = record.total;
          return !current || total > current.total
            ? { ...record, serviceDate: record.date, total }
            : current;
        },
        null,
      );
    return {
      service,
      ...(highest ?? { total: 0, serviceDate: null }),
    };
  });

  return (
    <AdminLayout workspace='branch-media-admin' pageTitle='Statistic'>
      <section className='attendance-page' aria-labelledby='attendance-stats-title' aria-busy={isLoading}>
        <header className='attendance-page-heading'>
          <h1 id='attendance-stats-title'>Attendance Statistic</h1>
        </header>
        {error ? (
          <p className='attendance-stats-error' role='alert'>{error}</p>
        ) : isLoading ? (
          <div className='attendance-loading-state attendance-stats-loading' role='status' aria-live='polite'>
            <LoadingSpinner />
            <span>Loading attendance statistics…</span>
          </div>
        ) : (
          <section
            className='attendance-record-summary attendance-stats-summary'
            aria-label='Highest attendance by service day'
          >
            {serviceRecords.map((record) => (
              <article className='attendance-stat-card' key={record.service}>
                <span className='attendance-stat-icon'>
                  <Trophy size={18} aria-hidden='true' />
                </span>
                <div>
                  <p>Highest {record.service} Attendance</p>
                  <strong>{record.total.toLocaleString()}</strong>
                  <span>{record.serviceDate ? `Record set · ${formatDate(record.serviceDate)}` : 'No records yet'}</span>
                </div>
              </article>
            ))}
          </section>
        )}
      </section>
    </AdminLayout>
  );
}
