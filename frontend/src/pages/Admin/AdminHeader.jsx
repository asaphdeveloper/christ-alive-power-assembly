import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import {
  Bell,
  ChevronDown,
  CircleHelp,
  LogOut,
  CheckCheck,
  Trash2,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  UserRound,
} from 'lucide-react';
import './AdminHeader.css';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { ConfirmationModal } from '../../components/Admin/ConfirmationModal';
import { apiFetch } from '../../utils/api';

function formatNotificationDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-NG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function AdminHeader({ workspaceName, currentPage, collapsed, onToggleSidebar }) {
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(true);
  const [isMarkingAllRead, setIsMarkingAllRead] = useState(false);
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);
  const [isClearingAll, setIsClearingAll] = useState(false);
  const [notificationError, setNotificationError] = useState('');
  const accountMenuRef = useRef(null);
  const notificationsRef = useRef(null);
  const navigate = useNavigate();
  const { signOut, isSigningOut } = useAuth();

  const loadNotifications = useCallback(async () => {
    try {
      const response = await apiFetch('/api/notifications');
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Could not load notifications.');
      setNotifications(result.data.notifications ?? []);
      setUnreadCount(result.data.unreadCount ?? 0);
      setNotificationError('');
    } catch (error) {
      setNotificationError(error.message || 'Could not load notifications.');
    } finally {
      setIsLoadingNotifications(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const timer = window.setInterval(loadNotifications, 30_000);
    return () => window.clearInterval(timer);
  }, [loadNotifications]);

  useEffect(() => {
    if (!isNotificationsOpen) return undefined;
    function handlePointerDown(event) {
      if (!notificationsRef.current?.contains(event.target)) setIsNotificationsOpen(false);
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') setIsNotificationsOpen(false);
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isNotificationsOpen]);

  useEffect(() => {
    if (!isAccountMenuOpen) return undefined;
    function handlePointerDown(event) {
      if (!accountMenuRef.current?.contains(event.target)) setIsAccountMenuOpen(false);
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') setIsAccountMenuOpen(false);
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAccountMenuOpen]);

  async function handleLogOut() {
    if (isSigningOut) return;
    await signOut();
    navigate('/login', { replace: true });
  }

  async function openNotification(notification) {
    if (!notification.readAt) {
      try {
        const response = await apiFetch(`/api/notifications/${notification.id}/read`, { method: 'PATCH' });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Could not update this notification.');
        const readAt = result.data.readAt ?? new Date().toISOString();
        setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, readAt } : item));
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch (error) {
        setNotificationError(error.message || 'Could not update this notification.');
        return;
      }
    }
    setIsNotificationsOpen(false);
    if (notification.link) navigate(notification.link);
  }

  async function markAllNotificationsRead() {
    if (isMarkingAllRead || unreadCount === 0) return;
    setIsMarkingAllRead(true);
    try {
      const response = await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Could not update notifications.');
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? readAt })));
      setUnreadCount(0);
      setNotificationError('');
    } catch (error) {
      setNotificationError(error.message || 'Could not update notifications.');
    } finally {
      setIsMarkingAllRead(false);
    }
  }

  async function clearAllNotifications() {
    if (isClearingAll || notifications.length === 0) return;
    setIsClearingAll(true);
    try {
      const response = await apiFetch('/api/notifications/all', { method: 'DELETE' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Could not delete notifications.');
      setNotifications([]);
      setUnreadCount(0);
      setNotificationError('');
      setIsConfirmingClear(false);
    } catch (error) {
      setNotificationError(error.message || 'Could not delete notifications.');
      setIsConfirmingClear(false);
    } finally {
      setIsClearingAll(false);
    }
  }

  return (
    <header className='admin-topbar'>
      <button
        className='admin-collapse-toggle'
        type='button'
        onClick={onToggleSidebar}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
      </button>
      <span className='admin-breadcrumb'>
        {workspaceName} <span>/</span> <strong>{currentPage}</strong>
      </span>
      <label className='admin-header-search'>
        <Search size={17} aria-hidden='true' />
        <input
          type='search'
          placeholder='Search workspace'
          aria-label='Search workspace'
        />
      </label>
      <div className='admin-header-notifications' ref={notificationsRef}>
        <button
          className='admin-header-action admin-notifications-button'
          type='button'
          aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
          aria-haspopup='dialog'
          aria-expanded={isNotificationsOpen}
          onClick={() => {
            const nextOpen = !isNotificationsOpen;
            setIsNotificationsOpen(nextOpen);
            if (nextOpen) loadNotifications();
          }}
        >
          <Bell size={18} aria-hidden='true' />
          {unreadCount > 0 && (
            <span className='admin-notification-count' aria-hidden='true'>
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
        {isNotificationsOpen && (
          <section className='admin-notifications-panel' role='dialog' aria-label='Notifications'>
            <header className='admin-notifications-heading'>
              <h2>Notifications</h2>
              <div className='admin-notifications-actions'>
                <button type='button' disabled={!unreadCount || isMarkingAllRead || isClearingAll} onClick={markAllNotificationsRead}>
                  {isMarkingAllRead ? <LoadingSpinner size='small' /> : <CheckCheck size={14} aria-hidden='true' />}
                  {isMarkingAllRead ? 'Updating…' : 'Mark all read'}
                </button>
                <button type='button' disabled={!notifications.length || isMarkingAllRead || isClearingAll} onClick={() => setIsConfirmingClear(true)}>
                  <Trash2 size={14} aria-hidden='true' />
                  Clear all
                </button>
              </div>
            </header>
            {notificationError && <p className='admin-notifications-error' role='alert'>{notificationError}</p>}
            {isLoadingNotifications ? (
              <div className='admin-notifications-state' role='status'><LoadingSpinner size='small' /> Loading notifications…</div>
            ) : notifications.length ? (
              <ul className='admin-notifications-list'>
                {notifications.map((notification) => (
                  <li key={notification.id}>
                    <button
                      type='button'
                      className={`admin-notification-item${notification.readAt ? '' : ' is-unread'}`}
                      onClick={() => openNotification(notification)}
                    >
                      <span className='admin-notification-unread-dot' aria-hidden='true' />
                      <span className='admin-notification-copy'>
                        <strong>{notification.title}</strong>
                        <span>{notification.message}</span>
                        <time dateTime={notification.createdAt}>{formatNotificationDate(notification.createdAt)}</time>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className='admin-notifications-state'>You’re all caught up.</p>
            )}
          </section>
        )}
        {isConfirmingClear && (
          <ConfirmationModal
            title='Delete all notifications?'
            description='This will permanently delete all notifications from your account.'
            confirmLabel='Delete all'
            pendingLabel='Deleting…'
            isPending={isClearingAll}
            onConfirm={clearAllNotifications}
            onCancel={() => setIsConfirmingClear(false)}
          />
        )}
      </div>
      <button className='admin-header-action' type='button' aria-label='Help'>
        <CircleHelp size={18} aria-hidden='true' />
      </button>
      <button
        className='admin-header-action'
        type='button'
        aria-label='Settings'
      >
        <Settings size={18} aria-hidden='true' />
      </button>
      <div className='admin-header-account' ref={accountMenuRef}>
        {isAccountMenuOpen && (
          <div className='admin-header-account-menu' role='menu' aria-label='Account menu'>
            <button
              type='button'
              className='admin-header-account-menu-item'
              role='menuitem'
              disabled={isSigningOut}
              aria-busy={isSigningOut}
              onClick={handleLogOut}
            >
              {isSigningOut ? <LoadingSpinner size='small' /> : <LogOut size={16} aria-hidden='true' />}
              <span>{isSigningOut ? 'Logging out…' : 'Log out'}</span>
            </button>
          </div>
        )}
        <button
          className='admin-header-account-button'
          type='button'
          aria-label={`${workspaceName} account menu`}
          aria-haspopup='menu'
          aria-expanded={isAccountMenuOpen}
          onClick={() => setIsAccountMenuOpen((isOpen) => !isOpen)}
        >
          <span className='admin-header-account-avatar'><UserRound size={17} aria-hidden='true' /></span>
          <span className='admin-header-account-name'>{workspaceName}</span>
          <ChevronDown className='admin-header-account-chevron' size={15} aria-hidden='true' />
        </button>
      </div>
    </header>
  );
}
