import { useEffect, useState } from 'react';
import { SectionHeading } from './SectionHeading';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  CloudDownloadIcon,
  GridViewIcon,
  MusicNote01Icon,
} from '@hugeicons/core-free-icons';
import './ResourcesSection.css';
import { apiUrl } from '../../../utils/api';

const categoryIcons = { 'All materials': GridViewIcon, Hymn: MusicNote01Icon };

function parseHymnVerses(lyrics) {
  if (!lyrics?.trim()) return [];
  return lyrics
    .trim()
    .split(/\n\s*\n/)
    .map((verse) => verse.split('\n').map((line) => line.trim()).filter(Boolean))
    .filter((verse) => verse.length);
}

const hymnResource = {
  id: 'sunday-hymn',
  title: 'Sunday Hymn',
  category: 'Hymn',
  description: 'Published hymn lyrics.',
  hymnNumber: null,
  type: 'hymn',
};

export const Resources = () => {
  const [category, setCategory] = useState('All materials');
  const [resourceCategories, setResourceCategories] = useState([]);
  const [publicHymnVerses, setPublicHymnVerses] = useState([]);
  const [publicHymnNumber, setPublicHymnNumber] = useState(null);
  const [documents, setDocuments] = useState([]);
  useEffect(() => {
    let isActive = true;
    const loadDocuments = () =>
      fetch(apiUrl('/api/resources'), { cache: 'no-store' })
        .then((response) => response.json())
        .then((result) => {
          if (isActive) {
            setDocuments(result.data?.documents ?? []);
            setResourceCategories(result.data?.categories ?? []);
          }
        })
        .catch(() => {
          if (isActive) {
            setDocuments([]);
            setResourceCategories([]);
          }
        });

    const loadHymn = () =>
      fetch(apiUrl('/api/resources/hymn'), { cache: 'no-store' })
        .then((response) => response.json())
        .then((result) => {
          if (!isActive) return;
          setPublicHymnVerses(parseHymnVerses(result.data?.hymn?.lyrics));
          setPublicHymnNumber(result.data?.hymn?.number ?? null);
        })
        .catch(() => {
          if (isActive) {
            setPublicHymnVerses([]);
            setPublicHymnNumber(null);
          }
        });

    loadDocuments();
    loadHymn();
    const resourceEvents = new EventSource(apiUrl('/api/resources/events'));
    const reloadPublicResources = () => {
      loadDocuments();
      loadHymn();
    };
    resourceEvents.onopen = reloadPublicResources;
    resourceEvents.addEventListener('resources-updated', reloadPublicResources);

    return () => {
      isActive = false;
      resourceEvents.close();
    };
  }, []);
  const resourceTypes = [
    ...documents
      .map((document) => {
        const details = resourceCategories.find((item) => item.id === document.category);
        return details
          ? {
              title: details.title,
              category: details.section,
              description: details.description,
              day: details.day,
              id: document.id,
              fileName: document.name,
              date: new Date(document.uploadedAt).toLocaleDateString(),
              fileUrl: apiUrl(`/api/resources/${document.id}/file`),
            }
          : null;
      })
      .filter(Boolean),
    ...(publicHymnVerses.length
      ? [{ ...hymnResource, hymnNumber: publicHymnNumber }]
      : []),
  ];
  const categories = [
    'All materials',
    ...new Set(resourceCategories.map((item) => item.section).filter(Boolean)),
    'Hymn',
  ];
  const visible = resourceTypes.filter(
    (item) => category === 'All materials' || item.category === category,
  );

  return (
    <section
      className='church-resources'
      id='resources-section'
      aria-labelledby='resources-title'
    >
      <div className='church-resources-inner'>
        <SectionHeading
          icon={CloudDownloadIcon}
          label='Grow in the Word'
          titleId='resources-title'
        >
          <span>Church</span> Resources
        </SectionHeading>
        <p className='church-resources-intro'>
          Browse our materials, read online, or download a PDF to keep.
        </p>
        <div className='church-resources-toolbar'>
          <div
            className='church-resources-filters'
            role='group'
            aria-label='Filter resources'
          >
            {categories.map((name) => (
              <button
                key={name}
                type='button'
                aria-pressed={name === category}
                onClick={() => setCategory(name)}
              >
                <HugeiconsIcon
                  icon={categoryIcons[name] || GridViewIcon}
                  size={18}
                  aria-hidden='true'
                />
                <span>{name}</span>
                <span
                  className='church-resource-filter-count'
                  aria-hidden='true'
                >
                  {name === 'All materials'
                    ? resourceTypes.length
                    : resourceTypes.filter((item) => item.category === name)
                        .length}
                </span>
              </button>
            ))}
          </div>
        </div>

        <ul className='church-resources-list'>
          {visible.map((item) =>
            item.type === 'hymn' ? (
              <li className='church-resource-hymn' key={item.id}>
                <div className='church-resource-hymn-heading'>
                  <span className='church-resource-hymn-icon'>
                    <HugeiconsIcon
                      icon={MusicNote01Icon}
                      size={22}
                      aria-hidden='true'
                    />
                  </span>
                  <div>
                    <span className='church-resource-hymn-label'>Hymn</span>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                    {item.hymnNumber && <p className='church-resource-hymn-number'>Hymn No. {item.hymnNumber}</p>}
                  </div>
                </div>
                {category === 'Hymn' ? (
                  <div
                    className='church-resource-hymn-verses'
                    aria-label={`${item.title} lyrics`}
                  >
                    {publicHymnVerses.map((verse, index) => (
                      <div className='church-resource-hymn-verse' key={index}>
                        <span>Verse {index + 1}</span>
                        <p>
                          {verse.map((line) => (
                            <span key={line}>
                              {line}
                              <br />
                            </span>
                          ))}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <button
                    className='church-resource-hymn-read'
                    type='button'
                    onClick={() => setCategory('Hymn')}
                  >
                    Read lyrics
                  </button>
                )}
              </li>
            ) : (
              <li className='church-resource' key={item.id}>
                <div className='church-resource-file' aria-hidden='true'>
                  <svg
                    width='26'
                    height='30'
                    viewBox='0 0 26 30'
                    fill='none'
                    stroke='currentColor'
                    strokeWidth='1.5'
                  >
                    <path d='M4 1h11l7 7v21H4z' />
                    <path d='M15 1v8h7M8 15h10M8 20h10' />
                  </svg>
                  <span>PDF</span>
                </div>
                <div className='church-resource-details'>
                  <h3>{item.title}</h3>
                  <p className='church-resource-description'>{item.description}</p>
                  <div>
                    <span className='church-resource-new-badge'>PDF</span>
                    <span className='church-resource-date'>{item.date}</span>
                    <span className='church-resource-day'>{item.day}</span>
                  </div>
                </div>

                <div className='church-resource-actions'>
                  <a
                    className='church-resource-open'
                    href={item.fileUrl}
                    target='_blank'
                    rel='noreferrer'
                    title={`Open ${item.fileName}`}
                  >
                    Open
                  </a>
                  <a
                    className='church-resource-download'
                    href={`${item.fileUrl}?download=1`}
                    title={`Download ${item.fileName}`}
                  >
                    Download
                  </a>
                </div>
              </li>
            ),
          )}
        </ul>
      </div>
    </section>
  );
};
