import { ChartNoAxesCombined } from 'lucide-react';

export function AttendanceTrendCard({ trendData, groupLabel }) {
  const serviceDays = trendData.labels.map((label, index) => ({
    label,
    total: trendData.datasets[0].data[index] || 0,
  }));
  const total = serviceDays.reduce((sum, item) => sum + item.total, 0);
  const colors = ['#426ff5', '#5767f5', '#8694f5', '#25a88a', '#edaa50'];
  return (
    <section
      className='go-attendance-chart-card'
      aria-label='Weekly attendance range'
    >
      <header className='go-trend-heading'>
        <div>
          <span className='go-card-eyebrow'>
            <ChartNoAxesCombined size={16} aria-hidden='true' />
            WEEKLY ATTENDANCE RANGE
          </span>
        </div>
        <div className='go-trend-heading-meta'>
          <p className='go-trend-summary'>{groupLabel} · All Service Days</p>
        </div>
      </header>
      {trendData.datasets[0].data.some((value) => value > 0) ? (
        <>
          <div className='go-comparison-summary'>
            <strong>{total.toLocaleString()}</strong>
            <span>{groupLabel} across the week</span>
          </div>
          <div
            className='go-comparison-bar'
            aria-label={`${groupLabel} by service day`}
          >
            {serviceDays.map(({ label, total: dayTotal }, index) => (
              <div
                className='go-comparison-segment-wrap'
                key={label}
                style={{ flex: `${dayTotal || 0.01} 1 0%` }}
              >
                <span className='go-comparison-percent'>
                  {total ? Math.round((dayTotal / total) * 100) : 0}%
                </span>
                <span
                  className='go-comparison-segment'
                  style={{ backgroundColor: colors[index % colors.length] }}
                  title={`${label}: ${dayTotal.toLocaleString()}`}
                />
              </div>
            ))}
          </div>
          <ul
            className='go-comparison-legend'
            aria-label={`${groupLabel} by service day`}
          >
            {serviceDays.map(({ label, total: dayTotal }, index) => (
              <li key={label} style={{ flexGrow: dayTotal || 0.01 }}>
                <span className='go-comparison-legend-name'>
                  <span
                    className='go-comparison-legend-dot'
                    style={{ backgroundColor: colors[index % colors.length] }}
                    aria-hidden='true'
                  />
                  {label}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className='go-chart-empty'>
          No attendance records match these filters.
        </p>
      )}
    </section>
  );
}
