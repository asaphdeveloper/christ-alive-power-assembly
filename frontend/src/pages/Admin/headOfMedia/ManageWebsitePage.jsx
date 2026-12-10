import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { AdminLayout } from '../AdminLayout';
import { apiFetch, apiUrl } from '../../../utils/api';
import { LoadingSpinner } from '../../../components/LoadingSpinner';
import { Toast } from '../../../components/Toast';
import { ConfirmationModal } from '../../../components/Admin/ConfirmationModal';
import { ManageProgramsPanel } from '../shared/ManageProgramsPage';
import UploadIllustration from '../../../assets/images/upload.svg';
import UploadReadyIllustration from '../../../assets/images/upload-ready.svg';
import './ManageWebsitePage.css';

const blankBranch = {
  title: '',
  location: '',
  stateLabel: '',
  description: '',
  imageUrl: '',
};
const getImageUrl = (value) => value?.startsWith('/api/') ? apiUrl(value) : value;

export function ManageWebsitePage() {
  const [branches, setBranches] = useState([]);
  const [form, setForm] = useState(blankBranch);
  const [editingId, setEditingId] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [isImageDragActive, setIsImageDragActive] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const imageInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    apiFetch('/api/website-branches')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Could not load website branches.');
        return result.data.branches;
      })
      .then((items) => active && setBranches(items))
      .catch((loadError) => active && setError(loadError.message))
      .finally(() => active && setIsLoading(false));
    return () => { active = false; };
  }, []);

  function changeField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function selectImage(file) {
    if (!file) {
      setSelectedImage(null);
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPEG, PNG, or WebP image.');
      setSelectedImage(null);
      if (imageInputRef.current) imageInputRef.current.value = '';
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('Branch images must be 8 MB or smaller.');
      setSelectedImage(null);
      if (imageInputRef.current) imageInputRef.current.value = '';
      return;
    }
    setError('');
    setSelectedImage(file);
  }

  function handleImageDrop(event) {
    event.preventDefault();
    setIsImageDragActive(false);
    selectImage(event.dataTransfer.files?.[0] ?? null);
  }

  function startEditing(branch) {
    setEditingId(branch._id);
    setSelectedImage(null);
    setForm({
      title: branch.title,
      location: branch.location,
      stateLabel: branch.stateLabel,
      description: branch.description,
    });
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEditing() {
    setEditingId('');
    setSelectedImage(null);
    setForm(blankBranch);
    setError('');
  }

  async function saveBranch(event) {
    event.preventDefault();
    if (isSaving) return;
    if (!editingId && !selectedImage) {
      setError('Choose a photo for the public branch card.');
      return;
    }
    setIsSaving(true);
    setError('');
    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => body.append(key, value));
      if (selectedImage) body.append('image', selectedImage);
      const response = await apiFetch(
        editingId ? `/api/website-branches/${editingId}` : '/api/website-branches',
        {
          method: editingId ? 'PATCH' : 'POST',
          body,
        },
      );
      const result = response.status === 204 ? {} : await response.json();
      if (!response.ok) throw new Error(result.message || 'Could not save this website branch.');
      const saved = result.data.branch;
      setBranches((current) => editingId
        ? current.map((branch) => branch._id === saved._id ? saved : branch)
        : [...current, saved]);
      setFeedback({ id: Date.now(), message: `${saved.title} saved.` });
      cancelEditing();
    } catch (saveError) {
      setError(saveError.message || 'Could not save this website branch.');
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteBranch() {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      const response = await apiFetch(`/api/website-branches/${deleteTarget._id}`, { method: 'DELETE' });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.message || 'Could not remove this website branch.');
      }
      setBranches((current) => current.filter((branch) => branch._id !== deleteTarget._id));
      setFeedback({ id: Date.now(), message: `${deleteTarget.title} removed from the website.` });
      setDeleteTarget(null);
      if (editingId === deleteTarget._id) cancelEditing();
    } catch (deleteError) {
      setFeedback({ id: Date.now(), message: deleteError.message || 'Could not remove this website branch.', type: 'error' });
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <AdminLayout workspace='head-of-media' pageTitle='Manage website'>
      <section className='manage-website-page' aria-labelledby='manage-website-title' aria-busy={isLoading}>
        <header className='manage-website-heading'>
          <div>
            <h1 id='manage-website-title'>Manage website</h1>
            <p>Create public branch cards. These entries are separate from operational branch records.</p>
          </div>
          <a href='/#branches-section'>View public section</a>
        </header>

        <form className='manage-website-form' onSubmit={saveBranch}>
          <div className='manage-website-form-heading'>
            <span className='manage-website-form-icon' aria-hidden='true'><ImagePlus size={19} /></span>
            <div>
              <h2>{editingId ? 'Edit public branch' : 'Add a public branch'}</h2>
              <p>These details appear on the public website branch card.</p>
            </div>
          </div>
          <div className='manage-website-fields'>
            <label>
              Card title
              <input name='title' value={form.title} onChange={changeField} maxLength={80} placeholder='e.g. Wukari Expressions' required />
            </label>
            <label>
              Location badge
              <input name='location' value={form.location} onChange={changeField} maxLength={60} placeholder='e.g. Taraba' required />
            </label>
            <label>
              State label
              <input name='stateLabel' value={form.stateLabel} onChange={changeField} maxLength={60} placeholder='e.g. WUKARI' required />
            </label>
            <label className='manage-website-description-field'>
              Description
              <textarea name='description' value={form.description} onChange={changeField} maxLength={320} rows={3} placeholder='Write a short description for visitors.' required />
            </label>
            <div className='manage-website-photo-section'>
              <label className='manage-website-photo-label'>
                Branch photo <span>{editingId ? 'Optional when keeping the current photo' : 'Required · JPEG, PNG, or WebP · up to 8 MB'}</span>
              </label>
              <label
                className={`branch-media-file-picker${isImageDragActive ? ' is-drag-active' : ''}`}
                onDragEnter={(event) => {
                  event.preventDefault();
                  setIsImageDragActive(true);
                }}
                onDragOver={(event) => event.preventDefault()}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) {
                    setIsImageDragActive(false);
                  }
                }}
                onDrop={handleImageDrop}
              >
                <input
                  ref={imageInputRef}
                  type='file'
                  name='image'
                  accept='image/jpeg,image/png,image/webp'
                  onChange={(event) => selectImage(event.target.files?.[0] ?? null)}
                />
                <img src={selectedImage ? UploadReadyIllustration : UploadIllustration} alt='' aria-hidden='true' />
                <span>{selectedImage?.name ?? (editingId ? 'Choose a new photo or keep the current photo' : 'Choose a photo')}</span>
              </label>
            </div>
          </div>
          {error && <p className='manage-website-error' role='alert'>{error}</p>}
          <div className='manage-website-form-actions'>
            {editingId && <button className='manage-website-cancel' type='button' onClick={cancelEditing}><X size={15} aria-hidden='true' />Cancel</button>}
            <button className='manage-website-save' type='submit' disabled={isSaving} aria-busy={isSaving}>
              {isSaving ? <LoadingSpinner size='small' /> : editingId ? <Pencil size={15} aria-hidden='true' /> : <Plus size={16} aria-hidden='true' />}
              {isSaving ? 'Saving…' : editingId ? 'Save changes' : 'Add to website'}
            </button>
          </div>
        </form>

        <section className='manage-website-list' aria-labelledby='manage-website-list-title'>
          <header>
            <div>
              <h2 id='manage-website-list-title'>Public branch cards</h2>
              <p>{branches.length} {branches.length === 1 ? 'card' : 'cards'} managed here</p>
            </div>
          </header>
          {isLoading ? (
            <div className='manage-website-loading' role='status'><LoadingSpinner /><span>Loading public branches…</span></div>
          ) : branches.length ? (
            <div className='manage-website-card-grid'>
              {branches.map((branch) => (
                <article className='manage-website-card' key={branch._id}>
                  {branch.imageUrl ? <img src={getImageUrl(branch.imageUrl)} alt='' /> : <div className='manage-website-card-placeholder'><ImagePlus size={22} aria-hidden='true' /></div>}
                  <div className='manage-website-card-copy'>
                    <span>{branch.stateLabel}</span>
                    <h3>{branch.title}</h3>
                    <small>{branch.location}</small>
                    <p>{branch.description}</p>
                  </div>
                  <div className='manage-website-card-actions'>
                    <button type='button' onClick={() => startEditing(branch)} aria-label={`Edit ${branch.title}`}><Pencil size={15} aria-hidden='true' />Edit</button>
                    <button type='button' onClick={() => setDeleteTarget(branch)} aria-label={`Remove ${branch.title}`}><Trash2 size={15} aria-hidden='true' />Remove</button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className='manage-website-empty'>No public branch cards have been added yet.</p>
          )}
        </section>
        <ManageProgramsPanel embedded />
        {feedback && <Toast key={feedback.id} message={feedback.message} type={feedback.type} />}
        {deleteTarget && (
          <ConfirmationModal
            title={`Remove ${deleteTarget.title}?`}
            description='This public branch card will be removed from the website. The operational branch records are not affected.'
            confirmLabel='Remove card'
            pendingLabel='Removing…'
            isPending={isDeleting}
            onConfirm={deleteBranch}
            onCancel={() => setDeleteTarget(null)}
          />
        )}
      </section>
    </AdminLayout>
  );
}
