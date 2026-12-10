import { useEffect, useRef, useState } from 'react';
import { CalendarClock, Pencil, Plus, Trash2, X } from 'lucide-react';
import { AdminLayout } from '../AdminLayout';
import { useAuth } from '../../../auth/useAuth';
import { apiFetch, apiUrl } from '../../../utils/api';
import { LoadingSpinner } from '../../../components/LoadingSpinner';
import { Toast } from '../../../components/Toast';
import UploadIllustration from '../../../assets/images/upload.svg';
import './ManageProgramsPage.css';

const emptyForm = { title: '', description: '', location: '', startsAt: '' };
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const toLocalInput = (date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

export function ManageProgramsPanel({ embedded = false }) {
  const { admin } = useAuth();
  const [programs, setPrograms] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [isImageDragActive, setIsImageDragActive] = useState(false);
  const imageInputRef = useRef(null);
  const canManage = admin?.role === 'head-of-media' || /headquarters?/i.test(admin?.branch?.name ?? '');

  async function loadPrograms() {
    const response = await apiFetch('/api/upcoming-programs/manage');
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'Could not load programs.');
    setPrograms(result.data.programs ?? []);
  }

  useEffect(() => {
    let active = true;
    apiFetch('/api/upcoming-programs/manage')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Could not load programs.');
        if (active) setPrograms(result.data.programs ?? []);
      })
      .catch((loadError) => active && setError(loadError.message))
      .finally(() => active && setIsLoading(false));
    return () => { active = false; };
  }, []);

  useEffect(() => () => {
    if (imagePreview.startsWith('blob:')) URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  function selectImage(file) {
    if (!file) {
      setSelectedImage(null);
      setImagePreview('');
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPEG, PNG, or WebP image.');
      setSelectedImage(null);
      if (imageInputRef.current) imageInputRef.current.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Program images must be 8 MB or smaller.');
      setSelectedImage(null);
      if (imageInputRef.current) imageInputRef.current.value = '';
      return;
    }
    setError('');
    setSelectedImage(file);
    setImagePreview(URL.createObjectURL(file));
  }

  function handleImageDrop(event) {
    event.preventDefault();
    setIsImageDragActive(false);
    selectImage(event.dataTransfer.files?.[0] ?? null);
  }

  function startEditing(program) {
    setEditingId(program._id);
    setForm({ ...program, startsAt: toLocalInput(new Date(program.startsAt)) });
    setSelectedImage(null);
    setImagePreview(program.imageUrl ? apiUrl(program.imageUrl) : '');
    if (imageInputRef.current) imageInputRef.current.value = '';
    setError('');
  }

  function resetForm() {
    setEditingId('');
    setForm(emptyForm);
    setSelectedImage(null);
    setImagePreview('');
    if (imageInputRef.current) imageInputRef.current.value = '';
    setError('');
  }

  async function saveProgram(event) {
    event.preventDefault();
    if (isSaving) return;
    if (!editingId && programs.length >= 3) {
      setFeedback({ id: Date.now(), message: 'You have reached the three-program limit. Remove a program to post another.', type: 'error' });
      return;
    }
    setIsSaving(true);
    setError('');
    try {
      const body = new FormData();
      body.append('title', form.title);
      body.append('description', form.description);
      body.append('location', form.location);
      body.append('startsAt', new Date(form.startsAt).toISOString());
      if (selectedImage) body.append('image', selectedImage);
      const response = await apiFetch(editingId ? `/api/upcoming-programs/manage/${editingId}` : '/api/upcoming-programs/manage', {
        method: editingId ? 'PATCH' : 'POST',
        body,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Could not save program.');
      await loadPrograms();
      resetForm();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteProgram(program) {
    if (!window.confirm(`Remove “${program.title}” from the public website?`)) return;
    setError('');
    try {
      const response = await apiFetch(`/api/upcoming-programs/manage/${program._id}`, { method: 'DELETE' });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.message || 'Could not remove program.');
      }
      setPrograms((current) => current.filter((item) => item._id !== program._id));
      if (editingId === program._id) resetForm();
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  return (
      <section className={`manage-programs-page${embedded ? ' is-embedded' : ''}`} aria-labelledby='manage-programs-title'>
        <header className='manage-programs-heading'>
          <span><CalendarClock size={18} aria-hidden='true' /> Website content</span>
          {embedded ? <h2 id='manage-programs-title'>Upcoming programs</h2> : <h1 id='manage-programs-title'>Upcoming programs</h1>}
          <p>Post up to three programs. Each one appears on the public website with a countdown to its scheduled start.</p>
        </header>
        {!canManage ? <p className='manage-programs-error' role='alert'>Program management is available to the Head of Media and Headquarters Branch Media Admin.</p> : (
          <div className='manage-programs-layout'>
            <form className='manage-programs-form' onSubmit={saveProgram}>
              <h2>{editingId ? 'Edit program' : 'Post a program'}</h2>
              <label>Program title<input required maxLength={100} placeholder='Program name' value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
              <label>Location<input required maxLength={120} placeholder='Program location' value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} /></label>
              <label>Scheduled start<input type='datetime-local' required value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} /></label>
              <label className='manage-program-description-field'>Description<textarea required maxLength={500} rows={4} placeholder='Write a short description for visitors.' value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
              <label className='manage-program-image-label'>Program image <span>{editingId ? 'Optional when keeping the current image' : 'Required · JPEG, PNG, or WebP · up to 8 MB'}</span></label>
              <label
                className={`branch-media-file-picker${isImageDragActive ? ' is-drag-active' : ''}`}
                onDragEnter={(event) => {
                  event.preventDefault();
                  setIsImageDragActive(true);
                }}
                onDragOver={(event) => event.preventDefault()}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) setIsImageDragActive(false);
                }}
                onDrop={handleImageDrop}
              >
                <input ref={imageInputRef} type='file' accept='image/jpeg,image/png,image/webp' required={!editingId} onChange={(event) => selectImage(event.target.files?.[0] ?? null)} />
                <img className={imagePreview ? 'is-image-preview' : ''} src={imagePreview || UploadIllustration} alt='' aria-hidden='true' />
                <span>{selectedImage?.name ?? (imagePreview ? 'Current image · choose to replace' : 'Choose or drop a program image')}</span>
              </label>
              <div className='manage-programs-form-actions'>
                <button type='submit' disabled={isSaving}>{isSaving ? <LoadingSpinner size='small' /> : <Plus size={15} />} {editingId ? 'Save changes' : 'Post program'}</button>
                {editingId && <button type='button' className='is-secondary' onClick={resetForm}><X size={15} /> Cancel</button>}
              </div>
            </form>
            <section className='manage-programs-list' aria-labelledby='manage-programs-list-title'>
              <h2 id='manage-programs-list-title'>Posted programs <span>{programs.length}/3</span></h2>
              {error && <p className='manage-programs-error' role='alert'>{error}</p>}
              {isLoading ? <div className='manage-programs-loading'><LoadingSpinner /><span>Loading programs…</span></div> : programs.length === 0 ? <p className='manage-programs-empty'>No upcoming programs have been posted.</p> : programs.map((program) => (
                <article className='manage-program-item' key={program._id}>
                  <div className='manage-program-item-content'>
                    {program.imageUrl && <img className='manage-program-item-image' src={apiUrl(program.imageUrl)} alt='' />}
                    <div><h3>{program.title}</h3><p>{new Date(program.startsAt).toLocaleString()} · {program.location}</p></div>
                  </div>
                  <div className='manage-program-actions'>
                    <button type='button' aria-label={`Edit ${program.title}`} onClick={() => startEditing(program)}><Pencil size={15} /></button>
                    <button type='button' aria-label={`Remove ${program.title}`} onClick={() => deleteProgram(program)}><Trash2 size={15} /></button>
                  </div>
                </article>
              ))}
            </section>
          </div>
        )}
        {feedback && <Toast key={feedback.id} message={feedback.message} type={feedback.type} />}
      </section>
  );
}

export function ManageProgramsPage() {
  const { admin } = useAuth();
  return (
    <AdminLayout workspace={admin?.role === 'branch-media-admin' ? 'branch-media-admin' : 'head-of-media'} pageTitle='Upcoming programs'>
      <ManageProgramsPanel />
    </AdminLayout>
  );
}
