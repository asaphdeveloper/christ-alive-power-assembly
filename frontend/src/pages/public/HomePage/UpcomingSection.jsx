import { useEffect, useState } from 'react';
import { Notification01Icon } from '@hugeicons/core-free-icons';
import { apiFetch, apiUrl } from '../../../utils/api';
import { SectionHeading } from './SectionHeading';
import './UpcomingSection.css';

const programImages = [
  ['/images/slide-02-640.webp 640w, /images/slide-02-1280.webp 1280w, /images/slide-02-2048.webp 2048w', '/images/slide-02-1280.webp'],
  ['/images/slide-01-640.webp 640w, /images/slide-01-1280.webp 1280w, /images/slide-01-2048.webp 2048w', '/images/slide-01-1280.webp'],
  ['/images/slide-03-640.webp 640w, /images/slide-03-1280.webp 1280w, /images/slide-03-2048.webp 2048w', '/images/slide-03-1280.webp'],
];

function Countdown({ startsAt, now }) {
  const remaining = new Date(startsAt).getTime() - now;
  if (remaining <= 0) return <p className='upcoming-card-countdown is-started'>Program is underway</p>;
  const seconds = Math.floor(remaining / 1000);
  const units = [
    ['Days', Math.floor(seconds / 86400)],
    ['Hours', Math.floor((seconds % 86400) / 3600)],
    ['Minutes', Math.floor((seconds % 3600) / 60)],
    ['Seconds', seconds % 60],
  ];
  return (
    <div className='upcoming-card-countdown' aria-label='Time until program starts'>
      {units.map(([label, value]) => <span key={label}><strong>{String(value).padStart(2, '0')}</strong><small>{label}</small></span>)}
    </div>
  );
}

export const Upcoming = () => {
  const [programs, setPrograms] = useState([]);
  const [now, setNow] = useState(Date.now());
  const [hasLoaded, setHasLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch('/api/upcoming-programs')
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load upcoming programs.');
        const result = await response.json();
        if (active) setPrograms(result.data?.programs ?? []);
      })
      .catch(() => {})
      .finally(() => active && setHasLoaded(true));
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  if (!hasLoaded || programs.length === 0) return null;

  return (
    <section className='upcoming-section' id='upcoming-section' aria-labelledby='upcoming-title'>
      <div className='upcoming-header'>
        <SectionHeading icon={Notification01Icon} label='Coming Soon' titleId='upcoming-title'>
          <span>Upcoming</span> Programs
        </SectionHeading>
      </div>
      <div className='upcoming-cards'>
          {programs.map((program, index) => {
            const [srcSet, src] = programImages[index % programImages.length];
            const start = new Date(program.startsAt);
            return (
              <article className='upcoming-card' key={program._id}>
                <div className='upcoming-card-image-wrap'>
                  <img srcSet={program.imageUrl ? undefined : srcSet} sizes='(max-width: 750px) 100vw, 33vw' decoding='async' className='upcoming-card-photo' src={program.imageUrl ? apiUrl(program.imageUrl) : src}
                    alt={program.imageUrl ? `${program.title} program` : 'Christ Alive Power Assembly church gathering'} loading='lazy' fetchPriority='low' width='2048' height='1365' />
                  <Countdown startsAt={program.startsAt} now={now} />
                </div>
                <div className='upcoming-card-details'>
                  <h3>{program.title}</h3>
                  <dl className='upcoming-card-schedule'>
                    <div><dt>Date</dt><dd>{start.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</dd></div>
                    <div><dt>Time</dt><dd>{start.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</dd></div>
                    <div><dt>Location</dt><dd>{program.location}</dd></div>
                  </dl>
                </div>
                <p className='upcoming-card-description'>{program.description}</p>
              </article>
            );
          })}
      </div>
    </section>
  );
};

export default Upcoming;
