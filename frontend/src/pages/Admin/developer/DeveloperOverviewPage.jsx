import { ArrowRight, MapPinned, Settings, Users } from 'lucide-react';
import { Link } from 'react-router';
import './DeveloperOverviewPage.css';

const overviewLinks = [
  {
    title: 'Administrators',
    description: 'Manage administrator accounts and workspace assignments.',
    to: '/admin/all-admins',
    icon: Users,
  },
  {
    title: 'Branches',
    description: 'Review church locations and their assigned administrators.',
    to: '/admin/branches',
    icon: MapPinned,
  },
  {
    title: 'Settings',
    description: 'Manage administrator and workspace settings.',
    to: '/admin/settings',
    icon: Settings,
  },
];

export function DeveloperOverviewPage() {
  return (
    <section className='developer-overview-page' aria-label='Developer workspace overview'>
      <header>
        <p>ADMINISTRATION</p>
      </header>
      <div className='developer-overview-links'>
        {overviewLinks.map(({ title, description, to, icon: Icon }) => (
          <Link className='developer-overview-card' key={title} to={to} aria-label={`Open ${title}`}>
            <span className='developer-overview-icon'><Icon size={19} aria-hidden='true' /></span>
            <div><h2>{title}</h2><p>{description}</p></div>
            <span className='developer-overview-card-arrow' aria-hidden='true'><ArrowRight size={16} /></span>
          </Link>
        ))}
      </div>
    </section>
  );
}
