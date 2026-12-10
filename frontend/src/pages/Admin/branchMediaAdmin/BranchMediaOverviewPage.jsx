import { AdminLayout } from '../AdminLayout';
import { useAuth } from '../../../auth/useAuth';
import { ArrowRight, CalendarClock, ChartNoAxesCombined, ClipboardCheck } from 'lucide-react';
import { Link } from 'react-router';
import './BranchMediaOverviewPage.css';

const overviewLinks = [
  {
    title: 'Branch attendance',
    description: 'Record and review weekly service attendance for your branch.',
    to: '/admin/branch-media-admin/attendance',
    label: 'Manage branch attendance',
    icon: ClipboardCheck,
  },
  {
    title: 'Attendance Statistics',
    description: 'Review attendance trends and records for your branch.',
    to: '/admin/branch-media-admin/attendance-statistics',
    label: 'View attendance statistics',
    icon: ChartNoAxesCombined,
  },
];

export function BranchMediaOverviewPage() {
  const { admin } = useAuth();
  const isHeadquarters = /headquarters?/i.test(admin?.branch?.name ?? '');
  const links = isHeadquarters ? [
    ...overviewLinks,
    { title: 'Upcoming programs', description: 'Post and manage programs shown on the public website.', to: '/admin/manage-programs', label: 'Manage upcoming programs', icon: CalendarClock },
  ] : overviewLinks;
  return (
    <AdminLayout
      workspace='branch-media-admin'
      pageTitle='Overview'
      showWelcomeBanner
    >
      <section
        className='branch-media-overview-page'
        aria-labelledby='branch-media-overview-title'
      >
        <header className='branch-media-overview-heading'>
          <p id='branch-media-overview-title'>BRANCH MEDIA ADMIN</p>
        </header>
        <div className='branch-media-overview-links'>
          {links.map(({ title, description, to, label, icon: Icon }) => (
            <Link className='branch-media-overview-card' key={title} to={to} aria-label={label}>
              <span className='branch-media-overview-icon'>
                <Icon size={19} aria-hidden='true' />
              </span>
              <div className='branch-media-overview-copy'>
                <h2>{title}</h2>
                <p>{description}</p>
              </div>
              <span className='branch-media-overview-card-arrow' aria-hidden='true'>
                <ArrowRight size={16} />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </AdminLayout>
  );
}
