import { Trophy } from 'lucide-react';
import { AdminLayout } from '../AdminLayout';
import attendanceHistory from '../../../data/attendance-history.json';
import './attendancePage.css';

const serviceDays = ['Sunday', 'Monday', 'Wednesday', 'Friday'];

function formatDate(dateString) {
  return new Date(`${dateString}T12:00:00`).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function BranchMediaStatsPage({
  user = { branch: 'your assigned branch' },
}) {
  const branchRecords = attendanceHistory.filter(
    (record) => record.branch === user.branch,
  );
  const serviceRecords = serviceDays.map((service) => {
    const highest = branchRecords
      .filter((record) => record.serviceDay === service)
      .reduce(
        (current, record) => {
          const total =
            Number(record.men || 0) +
            Number(record.women || 0) +
            Number(record.youth || 0) +
            Number(record.children || 0);
          return !current || total > current.total
            ? { ...record, total }
            : current;
        },
        null,
      );
    return {
      service,
      ...(highest ?? { total: 0, serviceDate: null }),
      isSample: branchRecords.length === 0,
    };
  });

  return (
    <AdminLayout workspace='branch-media-admin' pageTitle='Statistic'>
      <section className='attendance-page' aria-labelledby='attendance-stats-title'>
        <header className='attendance-page-heading'>
          <h1 id='attendance-stats-title'>Attendance Statistic</h1>
          <span>Highest recorded attendance for each service day.</span>
        </header>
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
                <span>
                  {record.isSample
                    ? 'Temporary sample data'
                    : `Record set · ${formatDate(record.serviceDate)}`}
                </span>
              </div>
            </article>
          ))}
        </section>
      </section>
    </AdminLayout>
  );
}
