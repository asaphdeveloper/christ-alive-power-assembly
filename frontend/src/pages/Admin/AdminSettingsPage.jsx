import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { apiFetch } from '../../utils/api';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { ConfirmationModal } from '../../components/Admin/ConfirmationModal';
import { AdminLayout } from './AdminLayout';
import './AdminSettingsPage.css';

export function AdminSettingsPage() {
  const { state } = useLocation();
  const storedWorkspace = typeof window === 'undefined'
    ? null
    : window.localStorage.getItem('admin_workspace');
  const workspace = state?.workspace || storedWorkspace || 'developer';
  const [resourceUsage, setResourceUsage] = useState(null);
  const [usageError, setUsageError] = useState('');
  const [isLoadingUsage, setIsLoadingUsage] = useState(true);
  const [resourceCategories, setResourceCategories] = useState([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categoryName, setCategoryName] = useState('');
  const [categoryDescription, setCategoryDescription] = useState('');
  const [categorySection, setCategorySection] = useState('');
  const [categoryDay, setCategoryDay] = useState('');
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [busyCategoryId, setBusyCategoryId] = useState('');
  const [categoryMessage, setCategoryMessage] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [categoryDeleteRequest, setCategoryDeleteRequest] = useState(null);
  const [editingCategoryId, setEditingCategoryId] = useState('');
  const [categoryDraft, setCategoryDraft] = useState({ title: '', description: '', section: '', day: '' });

  useEffect(() => {
    if (workspace !== 'developer') return undefined;
    let isActive = true;
    apiFetch('/api/resources/manage/usage')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Unable to load R2 usage.');
        return result.data.usage;
      })
      .then((usage) => {
        if (isActive) setResourceUsage(usage);
      })
      .catch((error) => {
        if (isActive) setUsageError(error.message);
      })
      .finally(() => {
        if (isActive) setIsLoadingUsage(false);
      });
    return () => { isActive = false; };
  }, [workspace]);

  useEffect(() => {
    if (workspace !== 'developer') return undefined;
    let isActive = true;
    apiFetch('/api/resources/manage/categories')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Unable to load resource categories.');
        return result.data.categories ?? [];
      })
      .then((categories) => {
        if (isActive) setResourceCategories(categories);
      })
      .catch((error) => {
        if (isActive) setCategoryError(error.message);
      })
      .finally(() => {
        if (isActive) setIsLoadingCategories(false);
      });
    return () => { isActive = false; };
  }, [workspace]);

  async function handleAddCategory(event) {
    event.preventDefault();
    setIsAddingCategory(true);
    setCategoryError('');
    setCategoryMessage('');
    try {
      const response = await apiFetch('/api/resources/manage/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: categoryName,
          description: categoryDescription,
          section: categorySection || categoryName,
          day: categoryDay,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Unable to add resource category.');
      setResourceCategories((current) => [...current, result.data.category].sort((a, b) => a.title.localeCompare(b.title)));
      setCategoryName('');
      setCategoryDescription('');
      setCategorySection('');
      setCategoryDay('');
      setCategoryMessage('Resource category added.');
    } catch (error) {
      setCategoryError(error.message);
    } finally {
      setIsAddingCategory(false);
    }
  }

  async function toggleCategory(category) {
    setBusyCategoryId(category.id);
    setCategoryError('');
    setCategoryMessage('');
    try {
      const response = await apiFetch(`/api/resources/manage/categories/${category.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !category.enabled }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Unable to update resource category.');
      setResourceCategories((current) => current.map((item) => item.id === category.id ? result.data.category : item));
      setCategoryMessage(`${category.title} ${category.enabled ? 'disabled' : 'enabled'}.`);
    } catch (error) {
      setCategoryError(error.message);
    } finally {
      setBusyCategoryId('');
    }
  }

  function startEditingCategory(category) {
    setCategoryError('');
    setCategoryMessage('');
    setEditingCategoryId(category.id);
    setCategoryDraft({
      title: category.title,
      description: category.description || '',
      section: category.section,
      day: category.day || '',
    });
  }

  async function saveCategory(event, category) {
    event.preventDefault();
    setBusyCategoryId(category.id);
    setCategoryError('');
    setCategoryMessage('');
    try {
      const response = await apiFetch(`/api/resources/manage/categories/${category.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(categoryDraft),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Unable to update resource category.');
      setResourceCategories((current) => current.map((item) => item.id === category.id ? result.data.category : item));
      setEditingCategoryId('');
      setCategoryMessage(`${result.data.category.title} updated.`);
    } catch (error) {
      setCategoryError(error.message);
    } finally {
      setBusyCategoryId('');
    }
  }

  function requestDeleteCategory(category) {
    setCategoryError('');
    setCategoryMessage('');
    setCategoryDeleteRequest(category);
  }

  async function confirmDeleteCategory() {
    if (!categoryDeleteRequest) return;
    const category = categoryDeleteRequest;
    setBusyCategoryId(category.id);
    setCategoryError('');
    try {
      const response = await apiFetch(`/api/resources/manage/categories/${category.id}`, { method: 'DELETE' });
      const result = response.status === 204 ? null : await response.json();
      if (!response.ok) throw new Error(result?.message || 'Unable to delete resource category.');
      setResourceCategories((current) => current.filter((item) => item.id !== category.id));
      setCategoryMessage(`${category.title} and ${result?.data?.deletedDocuments ?? 0} uploaded PDF(s) deleted.`);
      setCategoryDeleteRequest(null);
    } catch (error) {
      setCategoryError(error.message);
    } finally {
      setBusyCategoryId('');
    }
  }

  return (
    <AdminLayout workspace={workspace} pageTitle='Settings'>
      <div className='admin-settings-layout'>
        {workspace === 'developer' && (
          <section className='admin-settings-categories' aria-labelledby='admin-settings-categories-title'>
            <header>
              <h2 id='admin-settings-categories-title'>PDF Resource Categories</h2>
              <p>Add, temporarily disable, or permanently remove categories. Deleting a category also deletes its uploaded PDFs. Sunday Hymn is managed separately.</p>
            </header>
            <form className='admin-settings-category-form' onSubmit={handleAddCategory}>
              <label>
                Category name
                <input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} maxLength={80} required />
              </label>
              <label>
                Public section
                <input value={categorySection} onChange={(event) => setCategorySection(event.target.value)} maxLength={60} placeholder='Defaults to category name' />
              </label>
              <label className='is-wide'>
                Description
                <input value={categoryDescription} onChange={(event) => setCategoryDescription(event.target.value)} maxLength={240} />
              </label>
              <label>
                Service day (optional)
                <input value={categoryDay} onChange={(event) => setCategoryDay(event.target.value)} maxLength={40} placeholder='e.g. Sunday' />
              </label>
              <button type='submit' disabled={isAddingCategory}>
                {isAddingCategory ? <LoadingSpinner size='small' /> : <Plus size={15} aria-hidden='true' />}
                {isAddingCategory ? 'Adding…' : 'Add category'}
              </button>
            </form>
            {categoryError && <p className='admin-settings-usage-error' role='alert'>{categoryError}</p>}
            {categoryMessage && <p className='admin-settings-category-message' role='status'>{categoryMessage}</p>}
            {isLoadingCategories ? (
              <div className='admin-settings-usage-loading' role='status'><LoadingSpinner /><span>Loading categories…</span></div>
            ) : (
              <ul className='admin-settings-category-list'>
                {resourceCategories.map((category) => (
                  <li key={category.id} className={!category.enabled ? 'is-disabled' : ''}>
                    {editingCategoryId === category.id ? (
                      <form className='admin-settings-category-edit' onSubmit={(event) => saveCategory(event, category)}>
                        <label>Category name<input value={categoryDraft.title} onChange={(event) => setCategoryDraft((current) => ({ ...current, title: event.target.value }))} maxLength={80} required /></label>
                        <label>Public section<input value={categoryDraft.section} onChange={(event) => setCategoryDraft((current) => ({ ...current, section: event.target.value }))} maxLength={60} required /></label>
                        <label>Description<input value={categoryDraft.description} onChange={(event) => setCategoryDraft((current) => ({ ...current, description: event.target.value }))} maxLength={240} /></label>
                        <label>Service day<input value={categoryDraft.day} onChange={(event) => setCategoryDraft((current) => ({ ...current, day: event.target.value }))} maxLength={40} /></label>
                        <div className='admin-settings-category-edit-actions'>
                          <button type='submit' disabled={busyCategoryId === category.id}>
                            {busyCategoryId === category.id ? <LoadingSpinner size='small' /> : <Check size={14} aria-hidden='true' />} Save
                          </button>
                          <button type='button' disabled={busyCategoryId === category.id} onClick={() => setEditingCategoryId('')}>
                            <X size={14} aria-hidden='true' /> Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div>
                          <strong>{category.title}</strong>
                          <span>{category.description || category.section}{category.day ? ` · ${category.day}` : ''}</span>
                          <small>{category.enabled ? 'Enabled' : 'Disabled'}</small>
                        </div>
                        <button type='button' disabled={Boolean(busyCategoryId)} onClick={() => startEditingCategory(category)}>
                          <Pencil size={14} aria-hidden='true' /> Edit
                        </button>
                        <button
                          className={`admin-settings-category-toggle${category.enabled ? ' is-on' : ''}`}
                          type='button'
                          role='switch'
                          aria-checked={category.enabled}
                          aria-label={`${category.title}: ${category.enabled ? 'enabled' : 'disabled'}`}
                          disabled={busyCategoryId === category.id}
                          onClick={() => toggleCategory(category)}
                        >
                          {busyCategoryId === category.id ? <LoadingSpinner size='small' /> : <span aria-hidden='true' />}
                        </button>
                        <button className='is-danger' type='button' disabled={busyCategoryId === category.id} onClick={() => requestDeleteCategory(category)}>
                          <Trash2 size={14} aria-hidden='true' /> Delete
                        </button>
                      </>
                    )}
                  </li>
                ))}
                {!resourceCategories.length && <li className='is-empty'>No PDF resource categories.</li>}
              </ul>
            )}
          </section>
        )}
        {workspace === 'developer' && (
          <section className='admin-settings-usage' aria-labelledby='admin-settings-usage-title'>
            <header>
              <h2 id='admin-settings-usage-title'>Cloudflare Upload Usage</h2>
              <p>Monthly app usage against its R2 safety limits{resourceUsage ? ` · ${resourceUsage.month}` : ''}</p>
            </header>
            {isLoadingUsage && (
              <div className='admin-settings-usage-loading' role='status' aria-live='polite'>
                <LoadingSpinner />
                <span>Loading Cloudflare usage…</span>
              </div>
            )}
            {usageError && <p className='admin-settings-usage-error' role='status'>{usageError}</p>}
            {resourceUsage && !resourceUsage.r2Configured && (
              <p className='admin-settings-usage-error' role='status'>Cloudflare R2 is not configured yet. Usage will appear after the backend is connected to R2.</p>
            )}
            {resourceUsage?.r2Configured && (
              <div className='admin-settings-usage-meters'>
                <UsageMeter label='Stored PDFs' value={resourceUsage.storageBytes} limit={resourceUsage.storageBudgetBytes} format={formatBytes} />
                <UsageMeter label='Monthly PDF reads' value={resourceUsage.reads} limit={resourceUsage.monthlyReadBudget} format={(value) => value.toLocaleString()} />
                <UsageMeter label='Monthly uploads and deletes' value={resourceUsage.writes} limit={resourceUsage.monthlyWriteBudget} format={(value) => value.toLocaleString()} />
              </div>
            )}
            <p className='admin-settings-usage-note'>Uploads, deletes, and reads pause at these app safety limits. This meter does not include other buckets or services in your Cloudflare account, so it cannot guarantee a $0 account-wide bill.</p>
          </section>
        )}
      </div>
      {categoryDeleteRequest && (
        <ConfirmationModal
          title={`Delete “${categoryDeleteRequest.title}”?`}
          description='This resource category and all PDFs uploaded to it will be permanently deleted. This action cannot be undone.'
          confirmLabel='Delete category'
          pendingLabel='Deleting…'
          isPending={busyCategoryId === categoryDeleteRequest.id}
          error={categoryError}
          onConfirm={confirmDeleteCategory}
          onCancel={() => setCategoryDeleteRequest(null)}
        />
      )}
    </AdminLayout>
  );
}

function formatBytes(bytes) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

function UsageMeter({ label, value, limit, format }) {
  const percentage = limit ? Math.min(100, (value / limit) * 100) : 0;
  return (
    <div className='admin-settings-usage-meter'>
      <div><strong>{label}</strong><span>{format(value)} / {format(limit)}</span></div>
      <progress value={percentage} max='100' aria-label={`${label}: ${percentage.toFixed(1)} percent of safety limit`} />
      <small>{percentage.toFixed(1)}% of app safety limit</small>
    </div>
  );
}
