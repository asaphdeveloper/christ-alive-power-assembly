import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../../../../utils/api';
import emptyIllustration from '../../../../assets/images/empty.svg';
import { LoadingSpinner } from '../../../../components/LoadingSpinner';
import { Toast } from '../../../../components/Toast';
import { ConfirmationModal } from '../../../../components/Admin/ConfirmationModal';
import {
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Globe,
  MapPin,
  MapPinned,
  MoreVertical,
  Pencil,
  Phone,
  Plus,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { AdminFilterDropdown as BranchFilterDropdown } from '../../../../components/Admin/shared/AdminFilterDropdown';
import './BranchesPage.css';

function getFilterOptions(records, field, allLabel) {
  const values = [
    ...new Set(records.map((branch) => branch[field]).filter(Boolean)),
  ].sort((first, second) => first.localeCompare(second));

  return [
    { label: allLabel, value: 'all' },
    ...values.map((value) => ({ label: value, value })),
  ];
}

const emptyBranchForm = {
  name: '',
  slogan: '',
  state: '',
  country: 'Nigeria',
  lga: '',
  leadPastor: '',
  address: '',
  mapLocation: { longitude: null, latitude: null },
};

function getEditableMapLocation(location) {
  if (Array.isArray(location?.coordinates) && location.coordinates.length === 2) {
    return { longitude: location.coordinates[0], latitude: location.coordinates[1] };
  }
  return {
    longitude: location?.longitude ?? null,
    latitude: location?.latitude ?? null,
  };
}

function BranchForm({ branch, admins, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => ({
    ...emptyBranchForm,
    ...branch,
    lga: branch?.lga ?? branch?.localGovernmentArea ?? '',
    mapLocation: getEditableMapLocation(branch?.mapLocation),
  }));
  const [step, setStep] = useState(1);
  const [selectedAdminIds, setSelectedAdminIds] = useState(
    () =>
      branch?.admin?._id ? [String(branch.admin._id)] : [],
  );
  const [adminSearch, setAdminSearch] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  function updateField(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  function updateMapCoordinate(event) {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      mapLocation: {
        ...emptyBranchForm.mapLocation,
        ...current.mapLocation,
        [name]: value === '' ? null : Number(value),
      },
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (!branch && step === 1) {
      const formElement = event.currentTarget;
      if (!formElement.reportValidity()) return;
      setStep(2);
      setError('');
      return;
    }
    const chosenAdmins = selectedAdminIds;
    const longitude = form.mapLocation?.longitude;
    const latitude = form.mapLocation?.latitude;
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
      setError('Enter both map coordinates to continue.');
      return;
    }
    if (longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) {
      setError('Enter a longitude from -180 to 180 and a latitude from -90 to 90.');
      return;
    }
    setIsSaving(true);
    Promise.resolve(onSubmit({
      ...form,
      name: form.name.trim(),
      slogan: form.slogan.trim(),
      state: form.state.trim(),
      country: form.country.trim(),
      lga: form.lga.trim(),
      leadPastor: form.leadPastor.trim(),
      address: form.address.trim(),
      mapLocation: { type: 'Point', coordinates: [longitude, latitude] },
      adminId: branch ? '' : (chosenAdmins[0] ?? ''),
    })).catch((submitError) => {
      setError(submitError.message || 'Could not save this branch.');
    }).finally(() => setIsSaving(false));
  }

  const filteredAdmins = admins.filter((admin) =>
    admin.role === 'branch-media-admin' && `${admin.name} ${admin.username}`
      .toLowerCase()
      .includes(adminSearch.trim().toLowerCase()),
  );

  return (
    <div
      className='branch-form-backdrop'
      onMouseDown={(event) => {
        if (!isSaving && event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        className='branch-form-dialog'
        role='dialog'
        aria-modal='true'
        aria-labelledby='branch-form-title'
      >
        <header className='branch-form-heading'>
          <div className='branch-form-title-icon'>
            <Building2 size={20} aria-hidden='true' />
          </div>
          <div>
            <h2 id='branch-form-title'>
              {branch ? 'Update branch' : 'Add branch'}
            </h2>
            <p>
              {branch
                ? 'Update branch details.'
                : step === 1
                  ? 'Step 1 of 2 · Branch details'
                  : 'Create or add administrators for this branch.'}
            </p>
          </div>
          <button
            className='branch-form-close'
            type='button'
            onClick={onCancel}
            disabled={isSaving}
            aria-label='Close form'
          >
            <X size={19} aria-hidden='true' />
          </button>
        </header>
        <form
          className={`branch-form${step === 2 && !branch ? ' is-relationship-step' : ''}`}
          onSubmit={handleSubmit}
        >
          {step === 1 && (
            <>
              <label className='branch-form-field'>
                Branch name
                <input
                  name='name'
                  value={form.name}
                  onChange={updateField}
                  placeholder='e.g. Jos Branch'
                  required
                />
              </label>
              <label className='branch-form-field'>
                Slogan
                <input
                  name='slogan'
                  value={form.slogan}
                  onChange={updateField}
                  placeholder='e.g. A place of hope'
                />
              </label>
              <label className='branch-form-field'>
                State
                <input
                  name='state'
                  value={form.state}
                  onChange={updateField}
                  placeholder='e.g. Plateau State'
                  required
                />
              </label>
              <label className='branch-form-field'>
                Country
                <input
                  name='country'
                  value={form.country}
                  onChange={updateField}
                  placeholder='e.g. Nigeria'
                  required
                />
              </label>
              <label className='branch-form-field'>
                Local government area
                <input
                  name='lga'
                  value={form.lga}
                  onChange={updateField}
                  placeholder='e.g. Jos North'
                  required
                />
              </label>
              <label className='branch-form-field'>
                Lead pastor
                <input
                  name='leadPastor'
                  value={form.leadPastor}
                  onChange={updateField}
                  placeholder='e.g. Pastor David Kanti'
                  required
                />
              </label>
              <label className='branch-form-field branch-form-field-wide'>
                Address
                <input
                  name='address'
                  value={form.address}
                  onChange={updateField}
                  placeholder='Enter the branch street address'
                  required
                />
              </label>
              <label className='branch-form-field'>
                Map longitude
                <input
                  name='longitude'
                  type='number'
                  min='-180'
                  max='180'
                  step='any'
                  value={form.mapLocation?.longitude ?? ''}
                  onChange={updateMapCoordinate}
                  placeholder='e.g. 9.8965'
                  required
                />
              </label>
              <label className='branch-form-field'>
                Map latitude
                <input
                  name='latitude'
                  type='number'
                  min='-90'
                  max='90'
                  step='any'
                  value={form.mapLocation?.latitude ?? ''}
                  onChange={updateMapCoordinate}
                  placeholder='e.g. 8.8921'
                  required
                />
              </label>
            </>
          )}
          {step === 2 && !branch && (
            <>
              <section
                className='branch-relationship-section'
                aria-label='Branch administrators'
              >
                <div className='branch-admin-picker'>
                    <label className='branch-admin-search'>
                      <span>Link an existing Branch Media Admin (optional)</span>
                      <span className='branch-admin-count'>
                        {selectedAdminIds.length} selected
                      </span>
                      <input
                        type='search'
                        value={adminSearch}
                        onChange={(event) => setAdminSearch(event.target.value)}
                        placeholder='Search name or username'
                      />
                    </label>
                    {filteredAdmins.length ? (
                      <div className='branch-admin-options'>
                        {filteredAdmins.map((admin) => {
                          const assignedElsewhere = Boolean(admin.branch && String(admin.branch._id ?? admin.branch) !== String(branch?._id ?? ''));
                          const checked = selectedAdminIds.includes(String(admin._id));
                          return (
                            <label
                              className={`branch-admin-option${checked ? ' is-selected' : ''}${assignedElsewhere ? ' is-assigned' : ''}`}
                              key={admin._id}
                            >
                              <input
                                type='checkbox'
                                checked={checked}
                                disabled={assignedElsewhere || Boolean(branch?.admin && !checked)}
                                onChange={(event) =>
                                  setSelectedAdminIds((current) =>
                                    event.target.checked
                                      ? [String(admin._id)]
                                      : current.filter((id) => id !== String(admin._id)),
                                  )
                                }
                              />
                              <span
                                className='branch-admin-option-check'
                                aria-hidden='true'
                              >
                                {checked && <Check size={13} />}
                              </span>
                              <span className='branch-admin-option-copy'>
                                <strong>{admin.name}</strong>
                                <span>{admin.username}</span>
                              </span>
                              <span
                                className={`branch-admin-assignment-status${assignedElsewhere ? ' is-assigned' : ''}`}
                              >
                                {assignedElsewhere
                                  ? `Assigned to ${admin.branch.name ?? admin.branch}`
                                  : admin.branch
                                    ? `This branch`
                                    : 'Available'}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <p className='branch-admin-empty'>
                        No unassigned Branch Media Admin accounts match your search.
                      </p>
                    )}
                    {selectedAdminIds.length > 0 && (
                      <p className='branch-admin-selection-summary'>
                        <Check size={14} aria-hidden='true' />
                        Branch Media Admin selected
                      </p>
                    )}
                  </div>


              </section>
            </>
          )}
          {error && (
            <p className='branch-form-error' role='alert'>
              {error}
            </p>
          )}
          <div className='branch-form-actions'>
            {step === 1 && !branch ? (
              <>
                <button
                  className='branch-form-cancel'
                  type='button'
                  disabled={isSaving}
                  onClick={onCancel}
                >
                  Cancel
                </button>
                <button className='branch-form-submit' type='submit'>
                  Next{' '}
                  <ChevronRight
                    className='branch-step-next-icon'
                    size={16}
                    aria-hidden='true'
                  />
                </button>
              </>
            ) : (
              <>
                {!branch && (
                  <button
                    className='branch-form-cancel'
                    type='button'
                    disabled={isSaving}
                    onClick={() => {
                      setStep(1);
                      setError('');
                    }}
                  >
                    <ChevronLeft
                      className='branch-step-back-icon'
                      size={16}
                      aria-hidden='true'
                    />
                    Back
                  </button>
                )}
                <button
                  className='branch-form-cancel'
                  type='button'
                  disabled={isSaving}
                  onClick={onCancel}
                >
                  Cancel
                </button>
                <button className='branch-form-submit' type='submit' disabled={isSaving}>
                  {isSaving ? (
                    <LoadingSpinner size='small' className='branch-save-spinner' />
                  ) : (
                    <Plus size={16} aria-hidden='true' />
                  )}
                  {isSaving ? 'Saving…' : branch ? 'Save changes' : 'Add branch'}
                </button>
              </>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}

function BranchArtwork({ name, slogan, variant }) {
  return (
    <div className={`branch-artwork branch-artwork--${variant}`}>
      <div className='branch-artwork-copy'>
        <h2 className='branch-artwork-title'>{name}</h2>
        <p className='branch-artwork-slogan'>{slogan}</p>
      </div>
    </div>
  );
}

function BranchCard({
  branch,
  variant,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onEdit,
  onDelete,
}) {
  const actionsRef = useRef(null);
  const menuId = `branch-actions-${String(branch._id ?? branch.id ?? branch.name).replace(/[^a-zA-Z0-9_-]/g, '-')}`;

  useEffect(() => {
    if (!menuOpen) return undefined;

    function handlePointerDown(event) {
      if (!actionsRef.current?.contains(event.target)) onCloseMenu();
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') onCloseMenu();
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen, onCloseMenu]);

  const actions = [
    { label: 'Update', icon: Pencil, onClick: onEdit },
    { label: 'Delete', icon: Trash2, danger: true, onClick: onDelete },
  ];
  return (
    <article className={`branch-card${menuOpen ? ' has-open-menu' : ''}`}>
      <div className='branch-card-visual'>
        <BranchArtwork
          name={`${branch.name}`}
          slogan={branch.slogan}
          variant={variant}
        />
        <div className='branch-record-actions' ref={actionsRef}>
          <button
            className='branch-record-more'
            type='button'
            aria-label={`More actions for ${branch.name}`}
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? menuId : undefined}
            onClick={onToggleMenu}
          >
            <MoreVertical size={20} aria-hidden='true' />
          </button>
          {menuOpen && (
            <div
              className='branch-record-menu'
              id={menuId}
              role='menu'
              aria-label={`${branch.name} actions`}
            >
              {actions.map(({ label, icon: Icon, danger, onClick }) => (
                <button
                  className={`branch-record-menu-item${danger ? ' is-danger' : ''}`}
                  type='button'
                  role='menuitem'
                  key={label}
                  onClick={() => {
                    onClick();
                    onCloseMenu();
                  }}
                >
                  <Icon size={16} aria-hidden='true' />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <dl className='branch-details-grid'>
        <div className='branch-detail-item'>
          <dt>
            <MapPinned size={14} aria-hidden='true' />
            State
          </dt>
          <dd>{branch.state}</dd>
        </div>
        <div className='branch-detail-item'>
          <dt>
            <UserRound size={14} aria-hidden='true' />
            Lead pastor
          </dt>
          <dd>{branch.leadPastor}</dd>
        </div>
        <div className='branch-detail-item'>
          <dt>
            <Globe size={14} aria-hidden='true' />
            Country
          </dt>
          <dd>{branch.country}</dd>
        </div>
        <div className='branch-detail-item'>
          <dt>
            <Building2 size={14} aria-hidden='true' />
            LGA
          </dt>
          <dd>{branch.lga || branch.localGovernmentArea}</dd>
        </div>
      </dl>
      <div className='branch-admin-contact'>
        <p>
          <UserRound size={14} aria-hidden='true' />
          <span>
            {branch.admin?.username || 'No administrators assigned'}
          </span>
        </p>
        <p>
          <Phone size={14} aria-hidden='true' />
          <span>{branch.admin?.phone || 'No phone number'}</span>
        </p>
      </div>
      <p className={`branch-status${branch.status === 'active' ? ' is-active' : ' is-pending'}`}>{branch.status === 'active' ? 'Active' : 'Pending admin'}</p>
      <div className='branch-card-footer'>
        <p className='branch-location'>
          <MapPin size={13} aria-hidden='true' />
          <span>{branch.address}</span>
        </p>
        <button
          className='branch-preview-button'
          type='button'
          aria-label={`View ${branch.name} on map`}
        >
          <MapPin size={13} aria-hidden='true' />
          View on map
        </button>
      </div>
    </article>
  );
}

export function BranchesPage() {
  const [branchRecords, setBranchRecords] = useState([]);
  const [adminRecords, setAdminRecords] = useState([]);
  const [formBranch, setFormBranch] = useState(undefined);
  const [branchDeleteRequest, setBranchDeleteRequest] = useState(null);
  const [isDeletingBranch, setIsDeletingBranch] = useState(false);
  const [openBranchMenu, setOpenBranchMenu] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [selectedState, setSelectedState] = useState('all');
  const [selectedCountry, setSelectedCountry] = useState('all');
  const [openFilter, setOpenFilter] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const notify = useCallback((message, type = 'success') => {
    setFeedback({ id: Date.now(), message, type });
  }, []);
  const filtersRef = useRef(null);
  async function deleteBranch() {
    if (!branchDeleteRequest || isDeletingBranch) return;
    setIsDeletingBranch(true);
    try {
      const response = await apiFetch(`/api/branches/${branchDeleteRequest._id}`, { method: 'DELETE' });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.message || 'Could not delete this branch.');
      }
      setBranchRecords((current) => current.filter((item) => item._id !== branchDeleteRequest._id));
      setAdminRecords((current) => current.map((admin) => String(admin.branch?._id ?? admin.branch) === String(branchDeleteRequest._id) ? { ...admin, branch: null } : admin));
      notify(`${branchDeleteRequest.name} deleted.`);
      setBranchDeleteRequest(null);
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setIsDeletingBranch(false);
    }
  }
  const stateOptions = getFilterOptions(branchRecords, 'state', 'All states');
  const countryOptions = getFilterOptions(
    branchRecords,
    'country',
    'All countries',
  );

  useEffect(() => {
    let active = true;
    Promise.all([apiFetch('/api/branches'), apiFetch('/api/admin')])
      .then(async ([branchResponse, adminResponse]) => {
        const [branchResult, adminResult] = await Promise.all([branchResponse.json(), adminResponse.json()]);
        if (!branchResponse.ok) throw new Error(branchResult.message || 'Could not load branches.');
        if (!adminResponse.ok) throw new Error(adminResult.message || 'Could not load administrators.');
        if (!active) return;
        setBranchRecords(branchResult.data.branches);
        setAdminRecords(adminResult.data.admins);
      })
      .catch((error) => active && notify(error.message, 'error'))
      .finally(() => active && setIsLoading(false));
    return () => { active = false; };
  }, [notify]);

  useEffect(() => {
    if (!openFilter) return undefined;

    function handlePointerDown(event) {
      if (!filtersRef.current?.contains(event.target)) setOpenFilter(null);
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpenFilter(null);
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openFilter]);

  const visibleBranches = branchRecords
    .map((branch, index) => ({ branch, variant: index + 1 }))
    .filter(
      ({ branch }) =>
        (selectedState === 'all' || branch.state === selectedState) &&
        (selectedCountry === 'all' || branch.country === selectedCountry),
    );

  return (
    <section className={`branches-page${!isLoading && visibleBranches.length === 0 ? ' is-empty' : ''}`} aria-labelledby='branches-title' aria-busy={isLoading}>
      <div className='branches-page-heading'>
        <div>
          <h1 id='branches-title'>Branches</h1>
          <p className='branches-description'>
            Explore your church branches and their expression networks.
          </p>
        </div>
        <div className='branches-heading-actions'>
          <div className='branches-filter-controls' ref={filtersRef}>
            <BranchFilterDropdown
              name='state'
              label='State'
              options={stateOptions}
              value={selectedState}
              isOpen={openFilter === 'state'}
              onToggle={() =>
                setOpenFilter((current) =>
                  current === 'state' ? null : 'state',
                )
              }
              onSelect={(value) => {
                setSelectedState(value);
                setOpenFilter(null);
              }}
            />
            <BranchFilterDropdown
              name='country'
              label='Country'
              options={countryOptions}
              value={selectedCountry}
              isOpen={openFilter === 'country'}
              onToggle={() =>
                setOpenFilter((current) =>
                  current === 'country' ? null : 'country',
                )
              }
              onSelect={(value) => {
                setSelectedCountry(value);
                setOpenFilter(null);
              }}
            />
          </div>
          <button
            className='branches-add-button'
            type='button'
            onClick={() => setFormBranch(null)}
          >
            <Plus size={16} aria-hidden='true' />
            Add branch
          </button>
        </div>
      </div>
      <div className='branches-card-grid'>
        {visibleBranches.map(({ branch, variant }) => (
          <BranchCard
            branch={branch}
            variant={variant}
            key={branch._id ?? branch.id ?? branch.name}
            menuOpen={
              openBranchMenu === (branch._id ?? branch.id ?? branch.name)
            }
            onToggleMenu={() =>
              setOpenBranchMenu((current) =>
                current === (branch._id ?? branch.id ?? branch.name)
                  ? null
                  : (branch._id ?? branch.id ?? branch.name),
              )
            }
            onCloseMenu={() => setOpenBranchMenu(null)}
            onEdit={() => setFormBranch(branch)}
            onDelete={() => {
              setBranchDeleteRequest(branch);
            }}
          />
        ))}
      </div>
      {isLoading && (
        <div className='branches-loading-state' role='status'>
          <LoadingSpinner />
          <span>Loading branches…</span>
        </div>
      )}
      {!isLoading && visibleBranches.length === 0 && (
        <div className='branches-empty-state'>
          <img src={emptyIllustration} alt='' aria-hidden='true' />
          <h2>No branches yet</h2>
          <p>Add a branch to get started.</p>
        </div>
      )}
      {feedback && <Toast key={feedback.id} message={feedback.message} type={feedback.type} />}
      {formBranch !== undefined && (
        <BranchForm
          key={
            formBranch?._id ??
            formBranch?.id ??
            formBranch?.name ??
            'new-branch'
          }
          branch={formBranch}
          admins={adminRecords}
          onCancel={() => setFormBranch(undefined)}
          onSubmit={async (branch) => {
            const payload = {
              name: branch.name,
              slogan: branch.slogan,
              state: branch.state,
              country: branch.country,
              localGovernmentArea: branch.lga,
              leadPastor: branch.leadPastor,
              address: branch.address,
              mapLocation: branch.mapLocation,
            };
            if (branch.adminId) payload.adminId = branch.adminId;
            const method = formBranch ? 'PATCH' : 'POST';
            const path = formBranch ? `/api/branches/${formBranch._id}` : '/api/branches';
            try {
              const response = await apiFetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                const result = await response.json();
                if (!response.ok) throw new Error(result.message || 'Could not save this branch.');
                const saved = result.data.branch;
                setBranchRecords((current) => formBranch ? current.map((item) => item._id === saved._id ? saved : item) : [...current, saved]);
                const [adminsResponse, branchesResponse] = await Promise.all([apiFetch('/api/admin'), apiFetch('/api/branches')]);
                const [adminsResult, branchesResult] = await Promise.all([adminsResponse.json(), branchesResponse.json()]);
                if (adminsResponse.ok) setAdminRecords(adminsResult.data.admins);
                if (branchesResponse.ok) setBranchRecords(branchesResult.data.branches);
                setSelectedState('all');
                setSelectedCountry('all');
                notify(`${saved.name} saved${saved.status === 'pending-admin' ? ' · Pending admin' : ''}.`);
                setFormBranch(undefined);
            } catch (error) {
              throw error;
            }
          }}
        />
      )}
      {branchDeleteRequest && (
        <ConfirmationModal
          title={`Delete ${branchDeleteRequest.name}?`}
          description='This branch will be permanently deleted. This action cannot be undone.'
          confirmLabel='Delete branch'
          pendingLabel='Deleting…'
          isPending={isDeletingBranch}
          onConfirm={deleteBranch}
          onCancel={() => setBranchDeleteRequest(null)}
        />
      )}
    </section>
  );
}
