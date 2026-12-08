import { Line } from 'react-chartjs-2';
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { ClipboardCheck } from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip);

export function BranchComparisonCard({
  branchComparison,
  getExpressionLabel,
  groupLabel,
  service,
  chartOptions,
}) {
  const chartData = {
    labels: branchComparison.map(({ branch }) => getExpressionLabel(branch)),
    datasets: [{
      label: groupLabel,
      data: branchComparison.map(({ total }) => total),
      borderColor: '#087f5b',
      backgroundColor: '#087f5b24',
      borderWidth: 2.5,
      pointRadius: 5,
      pointHoverRadius: 7,
      pointBorderWidth: 2,
      pointBackgroundColor: '#fff',
      pointBorderColor: '#087f5b',
      fill: true,
      tension: 0.35,
    }],
  };

  return (
    <section
      className='go-attendance-chart-card go-branch-comparison'
      aria-labelledby='go-branch-comparison-title'
    >
      <header>
        <div>
          <span>
            <ClipboardCheck size={16} aria-hidden='true' />
            EXPRESSION COMPARISON
          </span>
          <h2 id='go-branch-comparison-title'>Expression comparison</h2>
          <p>
            {groupLabel} · {service} service
          </p>
        </div>
      </header>
      {branchComparison.length ? (
        <div className='go-line-chart-wrap'>
          <Line data={chartData} options={chartOptions} />
        </div>
      ) : (
        <p className='go-chart-empty'>No expression attendance records for this service.</p>
      )}
    </section>
  );
}
