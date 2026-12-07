import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronDown,
  Download,
  Eye,
  FileText,
  Globe,
  Music2,
  MoreVertical,
  Pencil,
  RefreshCw,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AdminLayout } from '../AdminLayout';
import { Toast } from '../../../components/Toast';
import { LoadingSpinner } from '../../../components/LoadingSpinner';
import { ConfirmationModal } from '../../../components/Admin/ConfirmationModal';
import EmptyIllustration from '../../../assets/images/empty.svg';
import UploadIllustration from '../../../assets/images/upload.svg';
import UploadReadyIllustration from '../../../assets/images/upload-ready.svg';
import { apiFetch, apiUrl } from '../../../utils/api';
import './ResourceUploadPage.css';

const hymnDraftStorageKey = 'sunday-hymn-draft';

export function ResourceUploadPage({ workspace = 'head-of-media' }) {
  const [resources, setResources] = useState([]);
  const [uploadTarget, setUploadTarget] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isFileDragActive, setIsFileDragActive] = useState(false);
  const [hymnLyrics, setHymnLyrics] = useState('');
  const [savedHymnLyrics, setSavedHymnLyrics] = useState('');
  const [hymnNumber, setHymnNumber] = useState('');
  const [savedHymnNumber, setSavedHymnNumber] = useState('');
  const [isEditingHymnLyrics, setIsEditingHymnLyrics] = useState(false);
  const [isLoadingHymn, setIsLoadingHymn] = useState(true);
  const [isSavingHymn, setIsSavingHymn] = useState(false);
  const [isPublishingHymn, setIsPublishingHymn] = useState(false);
  const [isHymnPublished, setIsHymnPublished] = useState(false);
  const [publishedHymnLyrics, setPublishedHymnLyrics] = useState('');
  const [publishedHymnNumber, setPublishedHymnNumber] = useState('');
  const [replacement, setReplacement] = useState(null);
  const [previewDocument, setPreviewDocument] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [deleteRequest, setDeleteRequest] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isLoadingUploads, setIsLoadingUploads] = useState(true);
  const [uploadLimitNotice, setUploadLimitNotice] = useState('');
  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState(false);
  const [isUploadsMenuOpen, setIsUploadsMenuOpen] = useState(false);
  const documentInputRef = useRef(null);
  const uploadTargetRef = useRef(uploadTarget);
  const categoryControlRef = useRef(null);
  const uploadsActionsRef = useRef(null);
  const uploadLimitTimerRef = useRef(null);
  const uploadTargetResource = resources.find(
    (resource) => resource.id === uploadTarget,
  );
  uploadTargetRef.current = uploadTarget;
  const isSelectedCategoryFull = Boolean(
    uploadTargetResource?.documents.length,
  );
  const enabledResources = resources.filter((resource) => resource.enabled);
  const areAllCategoriesFull = enabledResources.length > 0 && enabledResources.every(
    (resource) => resource.documents.length > 0,
  );
  const isNewUploadBlocked =
    isLoadingUploads ||
    !uploadTargetResource?.enabled ||
    (!replacement && (isSelectedCategoryFull || areAllCategoriesFull));
  const uploadedDocuments = resources.flatMap((resource) =>
    resource.documents.map((document) => ({
      ...document,
      resourceId: resource.id,
      resourceTitle: resource.title,
      categoryEnabled: resource.enabled,
    })),
  );

  const notify = useCallback((message, type = 'success') => {
    setFeedback({ id: Date.now(), message, type });
  }, []);

  useEffect(() => {
    let isActive = true;
    const loadUploads = () => apiFetch('/api/resources/manage')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Unable to load documents.');
        return result.data;
      })
      .then(({ documents, categories }) => {
        if (!isActive) return;
        const nextResources = categories.map((resource) => ({
          ...resource,
          documents: documents
            .filter((document) => document.category === resource.id)
            .map((document) => ({
              ...document,
              id: document._id,
              size: document.size,
              type: 'PDF',
              uploadedAt: new Date(document.createdAt).toLocaleDateString(),
            })),
        }));
        setResources(nextResources);
        const enabledCategoryIds = new Set(nextResources.filter((resource) => resource.enabled).map((resource) => resource.id));
        setUploadTarget((current) => enabledCategoryIds.has(current)
          ? current
          : nextResources.find((resource) => resource.enabled)?.id || '');
        setReplacement((current) => current && enabledCategoryIds.has(current.resourceId) ? current : null);
        if (!nextResources.some((resource) => resource.id === uploadTargetRef.current && resource.enabled)) {
          setSelectedFile(null);
          if (documentInputRef.current) documentInputRef.current.value = '';
        }
      })
      .catch((error) => {
        if (isActive) notify(error.message, 'error');
      })
      .finally(() => setIsLoadingUploads(false));
    loadUploads();
    const resourceEvents = new EventSource(apiUrl('/api/resources/events'));
    resourceEvents.addEventListener('resources-updated', loadUploads);
    return () => {
      isActive = false;
      resourceEvents.close();
    };
  }, [notify]);

  useEffect(() => {
    let isActive = true;
    apiFetch('/api/resources/manage/hymn')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok)
          throw new Error(result.message || 'Unable to load hymn lyrics.');
        return result.data.hymn;
      })
      .then((hymn) => {
        if (!isActive) return;
        let localDraft = null;
        try {
          localDraft = JSON.parse(
            window.localStorage.getItem(hymnDraftStorageKey) || 'null',
          );
        } catch {
          window.localStorage.removeItem(hymnDraftStorageKey);
        }
        const initialLyrics =
          typeof localDraft?.lyrics === 'string'
            ? localDraft.lyrics
            : hymn.publishedLyrics || '';
        const initialNumber = localDraft?.hymnNumber
          ? String(localDraft.hymnNumber)
          : hymn.publishedNumber
            ? String(hymn.publishedNumber)
            : '';
        setHymnLyrics(initialLyrics);
        setSavedHymnLyrics(initialLyrics);
        setHymnNumber(initialNumber);
        setSavedHymnNumber(initialNumber);
        setIsEditingHymnLyrics(!initialLyrics);
        setPublishedHymnLyrics(hymn.publishedLyrics || '');
        setPublishedHymnNumber(
          hymn.publishedNumber ? String(hymn.publishedNumber) : '',
        );
        setIsHymnPublished(
          Boolean(initialLyrics.trim()) &&
            initialLyrics.trim() === (hymn.publishedLyrics || '').trim() &&
            initialNumber === String(hymn.publishedNumber || ''),
        );
      })
      .catch((error) => {
        if (isActive) notify(error.message, 'error');
      })
      .finally(() => {
        if (isActive) setIsLoadingHymn(false);
      });
    return () => {
      isActive = false;
    };
  }, [notify]);

  useEffect(() => {
    if (!isCategoryMenuOpen) return undefined;

    function handlePointerDown(event) {
      if (!categoryControlRef.current?.contains(event.target)) {
        setIsCategoryMenuOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') setIsCategoryMenuOpen(false);
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isCategoryMenuOpen]);

  useEffect(() => {
    if (!isUploadsMenuOpen) return undefined;

    function handlePointerDown(event) {
      if (!uploadsActionsRef.current?.contains(event.target)) {
        setIsUploadsMenuOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') setIsUploadsMenuOpen(false);
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isUploadsMenuOpen]);

  useEffect(() => () => window.clearTimeout(uploadLimitTimerRef.current), []);

  function selectFile(file) {
    if (
      file &&
      (file.type !== 'application/pdf' ||
        !file.name.toLowerCase().endsWith('.pdf'))
    ) {
      setSelectedFile(null);
      if (documentInputRef.current) documentInputRef.current.value = '';
      notify('Choose a PDF file.', 'error');
      return;
    }
    if (file && file.size > 20 * 1024 * 1024) {
      setSelectedFile(null);
      if (documentInputRef.current) documentInputRef.current.value = '';
      notify('PDF must be no larger than 20 MB.', 'error');
      return;
    }
    setSelectedFile(file);
  }

  function handleFileChange(event) {
    selectFile(event.target.files?.[0] ?? null);
  }

  function handleFileDrop(event) {
    event.preventDefault();
    setIsFileDragActive(false);
    if (isNewUploadBlocked) {
      handleFilePickerClick(event);
      return;
    }
    selectFile(event.dataTransfer.files?.[0] ?? null);
  }

  function handleFilePickerClick(event) {
    if (!isNewUploadBlocked) return;
    event.preventDefault();
    setUploadLimitNotice(
      isLoadingUploads
        ? 'Checking existing uploads before allowing a new document.'
        : enabledResources.length === 0
          ? 'There are no enabled PDF resource categories. Ask a developer to enable or add one.'
        : areAllCategoriesFull
          ? 'Every enabled resource category already has a PDF. Replace an existing document to upload an update.'
          : 'This category already has a PDF. Use Replace to update it.',
    );
    window.clearTimeout(uploadLimitTimerRef.current);
    uploadLimitTimerRef.current = window.setTimeout(
      () => setUploadLimitNotice(''),
      4000,
    );
  }

  function handleCancelUpload() {
    setSelectedFile(null);
    setReplacement(null);
    if (documentInputRef.current) documentInputRef.current.value = '';
  }

  async function handleSaveHymnLyrics(event) {
    event.preventDefault();
    if (!hymnLyrics.trim()) {
      notify('Paste hymn lyrics before saving.', 'error');
      return;
    }
    if (
      !Number.isInteger(Number(hymnNumber)) ||
      Number(hymnNumber) < 1 ||
      Number(hymnNumber) > 99999
    ) {
      notify('Enter a valid hymn number between 1 and 99,999.', 'error');
      return;
    }
    setIsSavingHymn(true);
    try {
      const draft = {
        lyrics: hymnLyrics.trim(),
        hymnNumber: Number(hymnNumber),
      };
      window.localStorage.setItem(hymnDraftStorageKey, JSON.stringify(draft));
      setHymnLyrics(draft.lyrics);
      setSavedHymnLyrics(draft.lyrics);
      setSavedHymnNumber(String(draft.hymnNumber));
      setIsHymnPublished(
        draft.lyrics === publishedHymnLyrics.trim() &&
          String(draft.hymnNumber) === publishedHymnNumber,
      );
      setIsEditingHymnLyrics(false);
      const verseCount = draft.lyrics.split(/\n\s*\n/).length;
      notify(
        `${verseCount} ${verseCount === 1 ? 'verse' : 'verses'} saved as a draft in this browser.`,
      );
    } catch (error) {
      notify(error.message || 'Unable to save hymn lyrics.', 'error');
    } finally {
      setIsSavingHymn(false);
    }
  }

  async function handlePublishHymn() {
    if (!savedHymnLyrics.trim()) {
      notify('Save hymn lyrics before publishing them.', 'error');
      return;
    }

    setIsPublishingHymn(true);
    try {
      const response = await apiFetch('/api/resources/manage/hymn', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lyrics: savedHymnLyrics,
          hymnNumber: Number(savedHymnNumber),
          publish: true,
        }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message || 'Unable to publish hymn lyrics.');
      setPublishedHymnLyrics(
        result.data.hymn.publishedLyrics || savedHymnLyrics,
      );
      setPublishedHymnNumber(
        String(result.data.hymn.publishedNumber || savedHymnNumber),
      );
      setIsHymnPublished(true);
      window.localStorage.removeItem(hymnDraftStorageKey);
      setIsEditingHymnLyrics(false);
      notify(
        result.data.alreadyPublished
          ? 'This hymn is already published and matches the public website.'
          : result.message || 'Hymn lyrics published to the public website.',
      );
    } catch (error) {
      notify(error.message || 'Unable to publish hymn lyrics.', 'error');
    } finally {
      setIsPublishingHymn(false);
    }
  }

  async function handleUpload(event) {
    event.preventDefault();

    if (isNewUploadBlocked) {
      notify(
        enabledResources.length === 0
          ? 'There are no enabled PDF resource categories. Ask a developer to enable or add one.'
          : areAllCategoriesFull
          ? 'Every enabled resource category already has a PDF. Replace an existing document to upload an update.'
          : 'A PDF is already uploaded for this category. Use Replace to update it.',
        'error',
      );
      return;
    }

    if (!selectedFile) {
      notify('Choose a PDF before uploading.', 'error');
      return;
    }

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('category', uploadTarget);
    if (replacement) formData.append('replaceId', replacement.documentId);
    try {
      const response = await apiFetch('/api/resources/manage', {
        method: 'POST',
        body: formData,
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message || 'Unable to upload this PDF.');
      const saved = result.data.document;
      const document = {
        id: saved._id,
        name: saved.name,
        size: saved.size,
        type: 'PDF',
        uploadedAt: new Date(saved.createdAt).toLocaleDateString(),
      };

      setResources((currentResources) =>
        currentResources.map((resource) => {
          if (resource.id !== uploadTarget) {
            return resource;
          }

          if (replacement?.resourceId === resource.id && !result.message) {
            return {
              ...resource,
              documents: resource.documents.map((item) =>
                item.id === replacement.documentId ? document : item,
              ),
            };
          }

          return { ...resource, documents: [...resource.documents, document] };
        }),
      );

      notify(
        result.message ||
          (replacement
            ? 'Document replaced successfully.'
            : 'Document added successfully.'),
        result.message ? 'warning' : 'success',
      );
      setSelectedFile(null);
      setReplacement(null);
      event.target.reset();
    } catch (error) {
      notify(error.message || 'Unable to upload this PDF.', 'error');
    } finally {
      setIsUploading(false);
    }
  }

  function handleReplace(resourceId, documentId) {
    setUploadTarget(resourceId);
    setReplacement({ resourceId, documentId });
    setSelectedFile(null);
    notify('Choose a replacement document below.', 'info');
  }

  function requestDelete(resourceId, documentId, name) {
    setDeleteRequest({ type: 'single', resourceId, documentId, name });
  }

  function requestDeleteAll() {
    if (uploadedDocuments.length === 0) return;
    setIsUploadsMenuOpen(false);
    setDeleteRequest({ type: 'all' });
  }

  async function confirmDelete() {
    if (!deleteRequest || isDeleting) return;
    setIsDeleting(true);
    try {
      const response =
        deleteRequest.type === 'all'
          ? await apiFetch('/api/resources/manage/all', { method: 'DELETE' })
          : await apiFetch(
              `/api/resources/manage/${deleteRequest.documentId}`,
              { method: 'DELETE' },
            );
      if (!response.ok) {
        const result = await response.json();
        throw new Error(
          result.message || 'Unable to delete the selected documents.',
        );
      }
      if (deleteRequest.type === 'all') {
        setResources((current) =>
          current.map((resource) => ({ ...resource, documents: [] })),
        );
        setPreviewDocument(null);
        notify('All documents deleted.');
      } else {
        const { resourceId, documentId, name } = deleteRequest;
        setResources((currentResources) =>
          currentResources.map((resource) =>
            resource.id === resourceId
              ? {
                  ...resource,
                  documents: resource.documents.filter(
                    (item) => item.id !== documentId,
                  ),
                }
              : resource,
          ),
        );
        setPreviewDocument((current) =>
          current?.id === documentId ? null : current,
        );
        notify(`${name} deleted.`);
      }
      setDeleteRequest(null);
    } catch (error) {
      notify(
        error.message || 'Unable to delete the selected documents.',
        'error',
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <AdminLayout workspace={workspace} pageTitle='Media resources'>
      <section
        className='branch-media-admin-page'
        aria-labelledby='head-of-media-title'
      >
        <header className='branch-media-admin-heading'>
          <h1 id='head-of-media-title'>Media resources</h1>
        </header>
        <div className='branch-media-admin-layout'>
          <form className='branch-media-upload-panel' onSubmit={handleUpload}>
            <div className='branch-media-upload-heading'>
              <div className='branch-media-upload-heading-copy'>
                <Upload size={19} aria-hidden='true' />
                <div>
                  <h2>
                    {replacement ? 'Replace document' : 'Upload document'}
                  </h2>
                  <p>
                    {replacement
                      ? 'Select the new version of this document.'
                      : 'Add a document to a resource category.'}
                  </p>
                </div>
              </div>
              <div
                className='branch-media-category-control'
                ref={categoryControlRef}
              >
                <span id='branch-media-category-label'>Resource category</span>
                <button
                  className='branch-media-category-button'
                  type='button'
                  disabled={isLoadingUploads || enabledResources.length === 0}
                  aria-haspopup='listbox'
                  aria-expanded={isCategoryMenuOpen}
                  aria-labelledby='branch-media-category-label'
                  onClick={() => setIsCategoryMenuOpen((isOpen) => !isOpen)}
                >
                  <span>{uploadTargetResource?.title}</span>
                  <ChevronDown size={15} aria-hidden='true' />
                </button>
                {isCategoryMenuOpen && (
                  <div
                    className='branch-media-category-menu'
                    role='listbox'
                    aria-label='Resource category'
                  >
                    {enabledResources.map((resource) => (
                      <button
                        className={
                          resource.id === uploadTarget ? 'is-selected' : ''
                        }
                        type='button'
                        role='option'
                        aria-selected={resource.id === uploadTarget}
                        aria-label={`${resource.title}${resource.documents.length ? ', document already uploaded' : ''}`}
                        disabled={
                          Boolean(resource.documents.length) &&
                          replacement?.resourceId !== resource.id
                        }
                        key={resource.id}
                        onClick={() => {
                          setUploadTarget(resource.id);
                          setReplacement(null);
                          setIsCategoryMenuOpen(false);
                        }}
                      >
                        <span>{resource.title}</span>
                        {resource.documents.length > 0 && (
                          <Check
                            className='is-uploaded'
                            size={14}
                            aria-hidden='true'
                          />
                        )}
                      </button>
                    ))}
                    {enabledResources.length === 0 && (
                      <p className='branch-media-category-empty'>No enabled categories</p>
                    )}
                  </div>
                )}
              </div>
            </div>
            <label
              className={`branch-media-file-picker${isFileDragActive ? ' is-drag-active' : ''}`}
              onClick={handleFilePickerClick}
              onDragEnter={(event) => {
                event.preventDefault();
                setIsFileDragActive(true);
              }}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setIsFileDragActive(false);
                }
              }}
              onDrop={handleFileDrop}
            >
              <input
                ref={documentInputRef}
                type='file'
                accept='application/pdf,.pdf'
                disabled={isNewUploadBlocked}
                onChange={handleFileChange}
              />
              <img
                src={
                  selectedFile ? UploadReadyIllustration : UploadIllustration
                }
                alt=''
                aria-hidden='true'
              />
              <span>
                {selectedFile?.name ??
                  (isNewUploadBlocked
                    ? 'Use Replace on an existing document'
                    : 'Choose a document')}
              </span>
            </label>
            {uploadLimitNotice && (
              <p
                className='branch-media-upload-limit'
                role='status'
                aria-live='polite'
              >
                {uploadLimitNotice}
              </p>
            )}
            <div className='branch-media-upload-actions'>
              {(selectedFile || replacement) && (
                <button
                  className='branch-media-cancel-button'
                  type='button'
                  onClick={handleCancelUpload}
                >
                  Cancel upload
                </button>
              )}
              <button
                type='submit'
                disabled={isUploading || isNewUploadBlocked}
                aria-busy={isUploading}
              >
                {isUploading ? (
                  <LoadingSpinner size='small' />
                ) : (
                  <Send size={15} aria-hidden='true' />
                )}
                {isUploading
                  ? 'Publishing…'
                  : replacement
                    ? 'Publish Replacement'
                    : 'Publish Resource'}
              </button>
            </div>
          </form>
          <form
            className='branch-media-hymn-panel'
            onSubmit={handleSaveHymnLyrics}
          >
            <header className='branch-media-hymn-heading'>
              <div className='branch-media-upload-heading-copy'>
                <Music2 size={19} aria-hidden='true' />
                <div>
                  <h2>Sunday Hymn lyrics</h2>
                  <p>Paste the hymn lyrics below.</p>
                </div>
              </div>
            </header>
            {isLoadingHymn ? (
              <div
                className='branch-media-uploads-loading branch-media-hymn-loading'
                role='status'
                aria-live='polite'
              >
                <LoadingSpinner />
                <span>Loading saved hymn…</span>
              </div>
            ) : (
              <>
                <div className='branch-media-hymn-editor'>
                  <div className='branch-media-hymn-number-row'>
                    <label
                      className={`branch-media-hymn-number-field${isHymnPublished ? ' is-published' : ''}`}
                    >
                      <span id='branch-media-hymn-number-label'>
                        Hymn number
                      </span>
                      <input
                        type='number'
                        min='1'
                        max='99999'
                        step='1'
                        placeholder='Enter hymn number'
                        value={hymnNumber}
                        onChange={(event) => setHymnNumber(event.target.value)}
                        readOnly={
                          isLoadingHymn ||
                          (Boolean(savedHymnLyrics) && !isEditingHymnLyrics)
                        }
                        tabIndex={
                          savedHymnLyrics && !isEditingHymnLyrics
                            ? -1
                            : undefined
                        }
                        onMouseDown={(event) => {
                          if (savedHymnLyrics && !isEditingHymnLyrics) {
                            event.preventDefault();
                          }
                        }}
                        required
                      />
                    </label>
                    <div className='branch-media-hymn-status-field'>
                      <span id='branch-media-hymn-status-label'>
                        Hymn Status
                      </span>
                      <p
                        id='branch-media-hymn-status'
                        className={`branch-media-hymn-status${isHymnPublished ? ' is-published' : ''}`}
                        role='status'
                        aria-live='polite'
                      >
                        {isHymnPublished
                          ? 'Displayed Hymn Is Up To Date'
                          : 'Hymn Has Not been Published To The Public Website Yet'}
                      </p>
                    </div>
                  </div>
                  <textarea
                    value={hymnLyrics}
                    onChange={(event) => setHymnLyrics(event.target.value)}
                    readOnly={
                      isLoadingHymn ||
                      (Boolean(savedHymnLyrics) && !isEditingHymnLyrics)
                    }
                    aria-busy={isLoadingHymn}
                    aria-label='Hymn lyrics'
                    placeholder={
                      isLoadingHymn
                        ? 'Loading saved hymn lyrics…'
                        : 'Paste hymn lyrics here…\n\nSeparate verses with a blank line.'
                    }
                    rows={10}
                  />
                </div>
                <div className='branch-media-hymn-actions'>
                  {savedHymnLyrics && !isEditingHymnLyrics ? (
                    <button
                      className='branch-media-hymn-save'
                      type='button'
                      disabled={
                        isSavingHymn || isPublishingHymn || isLoadingHymn
                      }
                      onClick={(event) => {
                        event.preventDefault();
                        setIsEditingHymnLyrics(true);
                      }}
                    >
                      <Pencil size={14} aria-hidden='true' />
                      Edit lyrics
                    </button>
                  ) : (
                    <>
                      <button
                        className='branch-media-hymn-save'
                        type='submit'
                        disabled={isSavingHymn || isLoadingHymn}
                        aria-busy={isSavingHymn}
                      >
                        {isSavingHymn ? <LoadingSpinner size='small' /> : null}
                        {isSavingHymn ? 'Saving…' : 'Save lyrics'}
                      </button>
                      {savedHymnLyrics && isEditingHymnLyrics && (
                        <button
                          className='branch-media-hymn-cancel'
                          type='button'
                          disabled={isSavingHymn || isPublishingHymn}
                          onClick={() => {
                            setHymnLyrics(savedHymnLyrics);
                            setHymnNumber(savedHymnNumber);
                            setIsEditingHymnLyrics(false);
                          }}
                        >
                          <X size={14} aria-hidden='true' />
                          Cancel
                        </button>
                      )}
                    </>
                  )}
                  <button
                    className='branch-media-hymn-publish'
                    type='button'
                    disabled={
                      isPublishingHymn ||
                      isSavingHymn ||
                      isLoadingHymn ||
                      !savedHymnLyrics.trim() ||
                      (isEditingHymnLyrics &&
                        (hymnLyrics.trim() !== savedHymnLyrics ||
                          hymnNumber !== savedHymnNumber))
                    }
                    aria-busy={isPublishingHymn}
                    onClick={handlePublishHymn}
                  >
                    {isPublishingHymn ? (
                      <LoadingSpinner size='small' />
                    ) : (
                      <Globe size={14} aria-hidden='true' />
                    )}
                    {isPublishingHymn ? 'Publishing…' : 'Publish hymn'}
                  </button>
                </div>
              </>
            )}
          </form>
          <section
            className='branch-media-current-uploads'
            aria-labelledby='branch-media-current-uploads-title'
          >
            <header className='branch-media-current-uploads-heading'>
              <div>
                <h2 id='branch-media-current-uploads-title'>
                  Live uploads
                  {uploadedDocuments.length > 0 && (
                    <span
                      className='branch-media-live-dot'
                      aria-hidden='true'
                    />
                  )}
                </h2>
                <p>Resources currently Live on the website</p>
              </div>
              <div
                className='branch-media-uploads-actions'
                ref={uploadsActionsRef}
              >
                <button
                  className='branch-media-uploads-more'
                  type='button'
                  aria-label='More actions for current uploads'
                  aria-expanded={isUploadsMenuOpen}
                  aria-controls='branch-media-uploads-menu'
                  onClick={() => setIsUploadsMenuOpen((isOpen) => !isOpen)}
                >
                  <MoreVertical size={20} aria-hidden='true' />
                </button>
                {isUploadsMenuOpen && (
                  <div
                    className='admin-record-menu'
                    id='branch-media-uploads-menu'
                    role='menu'
                    aria-label='Current uploads actions'
                  >
                    <button
                      className='admin-record-menu-item is-danger'
                      type='button'
                      role='menuitem'
                      disabled={
                        uploadedDocuments.length === 0 || isLoadingUploads
                      }
                      onClick={requestDeleteAll}
                    >
                      <Trash2 size={16} aria-hidden='true' />
                      <span>Delete all</span>
                    </button>
                  </div>
                )}
              </div>
            </header>
            <div className='branch-media-upload-list'>
              {isLoadingUploads ? (
                <div
                  className='branch-media-uploads-loading'
                  role='status'
                  aria-live='polite'
                >
                  <LoadingSpinner />
                  <span>Loading uploads…</span>
                </div>
              ) : uploadedDocuments.length ? (
                <ul className='branch-media-document-list'>
                  {uploadedDocuments.map((document) => (
                    <li key={document.id}>
                      <FileText size={18} aria-hidden='true' />
                      <div className='branch-media-document-details'>
                        <strong>{document.resourceTitle}</strong>
                        <span>
                          <em>{document.type}</em>
                          <span>
                            <CalendarDays size={12} aria-hidden='true' />{' '}
                            {document.uploadedAt}
                          </span>
                        </span>
                      </div>
                      <div
                        className='branch-media-document-actions'
                        aria-label={`${document.name} actions`}
                      >
                        <button
                          type='button'
                          disabled={!document.categoryEnabled}
                          onClick={() => setPreviewDocument(document)}
                          aria-label={`View ${document.name}`}
                          title={document.categoryEnabled ? 'View' : 'Category disabled'}
                        >
                          <Eye size={15} aria-hidden='true' />
                        </button>
                        {document.categoryEnabled ? (
                          <a
                            href={apiUrl(`/api/resources/${document.id}/file?download=1`)}
                            aria-label={`Download ${document.name}`}
                            title='Download'
                          >
                            <Download size={15} aria-hidden='true' />
                          </a>
                        ) : (
                          <button type='button' disabled title='Category disabled' aria-label={`Download ${document.name} unavailable because its category is disabled`}>
                            <Download size={15} aria-hidden='true' />
                          </button>
                        )}
                        <button
                          type='button'
                          disabled={!document.categoryEnabled}
                          onClick={() =>
                            handleReplace(document.resourceId, document.id)
                          }
                          aria-label={`Replace ${document.name}`}
                          title={document.categoryEnabled ? 'Replace' : 'Category disabled'}
                        >
                          <RefreshCw size={15} aria-hidden='true' />
                        </button>
                        <button
                          className='is-danger'
                          type='button'
                          onClick={() =>
                            requestDelete(
                              document.resourceId,
                              document.id,
                              document.name,
                            )
                          }
                          aria-label={`Delete ${document.name}`}
                          title='Delete'
                        >
                          <Trash2 size={15} aria-hidden='true' />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className='branch-media-empty-state'>
                  <img src={EmptyIllustration} alt='' aria-hidden='true' />
                  <p>No Publicly Published Document</p>
                </div>
              )}
            </div>
          </section>
          {previewDocument && (
            <aside
              className='branch-media-preview'
              aria-label='Document preview'
            >
              <div>
                <FileText size={18} aria-hidden='true' />
                <span>
                  <strong>{previewDocument.name}</strong>
                  <small>{previewDocument.type} document</small>
                </span>
              </div>
              <button
                type='button'
                aria-label='Close preview'
                onClick={() => setPreviewDocument(null)}
              >
                <X size={16} aria-hidden='true' />
              </button>
              <iframe
                title={`Preview ${previewDocument.name}`}
                src={apiUrl(`/api/resources/${previewDocument.id}/file`)}
              />
            </aside>
          )}
        </div>
      </section>
      {deleteRequest && (
        <ConfirmationModal
          title={
            deleteRequest.type === 'all'
              ? 'Delete all uploads?'
              : 'Delete this upload?'
          }
          description={
            deleteRequest.type === 'all'
              ? 'This will permanently delete every uploaded PDF. This action cannot be undone.'
              : `“${deleteRequest.name}” will be permanently deleted. This action cannot be undone.`
          }
          confirmLabel='Delete'
          pendingLabel='Deleting…'
          isPending={isDeleting}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteRequest(null)}
        />
      )}
      {feedback && (
        <Toast
          key={feedback.id}
          message={feedback.message}
          type={feedback.type}
        />
      )}
    </AdminLayout>
  );
}
