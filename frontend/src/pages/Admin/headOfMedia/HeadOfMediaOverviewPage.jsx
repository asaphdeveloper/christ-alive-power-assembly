import {
  ArrowRight,
  ChartNoAxesCombined,
  ClipboardCheck,
  ClipboardList,
  Clapperboard,
  CalendarClock,
} from 'lucide-react';
import { Link } from 'react-router';
import { AdminLayout } from '../AdminLayout';
import './HeadOfMediaOverviewPage.css';

const overviewLinks = [
  {
    title: 'Attendance overview',
    description: 'Review attendance totals and service trends across all branches.',
    to: '/admin/attendance-overview',
    icon: ClipboardCheck,
  },
  {
    title: 'Attendance reports',
    description: 'Review attendance reports submitted by each branch.',
    to: '/admin/attendance-reports',
    icon: ClipboardList,
  },
  {
    title: 'Attendance statistics',
    description: 'See the highest recorded attendance for each branch.',
    to: '/admin/attendance-statistics',
    icon: ChartNoAxesCombined,
  },
  {
    title: 'Upcoming programs',
    description: 'Post and manage programs shown on the public website.',
    to: '/admin/manage-programs',
    icon: CalendarClock,
  },
  {
    title: 'Upload resources',
    description: 'Manage church documents and Sunday hymn lyrics.',
    to: '/admin/upload-resource',
    icon: Clapperboard,
  },
];

export function HeadOfMediaOverviewPage() {
  return (
    <AdminLayout
      workspace='head-of-media'
      pageTitle='Overview'
      showWelcomeBanner
    >
      <section
        className='head-of-media-overview-page'
        aria-labelledby='head-of-media-overview-label'
      >
        <header>
          <p id='head-of-media-overview-label'>HEADQUARTER MEDIA</p>
        </header>
        <div className='head-of-media-overview-links'>
          {overviewLinks.map(({ title, description, to, icon: Icon }) => (
            <Link className='head-of-media-overview-card' key={title} to={to} aria-label={`Open ${title}`}>
              <span>
                <Icon size={19} aria-hidden='true' />
              </span>
              <div>
                <h2>{title}</h2>
                <p>{description}</p>
              </div>
              <span className='head-of-media-overview-card-arrow' aria-hidden='true'>
                <ArrowRight size={16} />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </AdminLayout>
  );
}
