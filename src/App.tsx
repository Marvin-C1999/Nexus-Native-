import React, { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Archive,
  BellRing,
  Check,
  CheckCircle2,
  Circle,
  Menu,
  Plus,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  NavSection,
  PublicProfileData,
  SidebarDrawer,
} from './components/SidebarDrawer';
import { ReleaseBlueprintView } from './components/ReleaseBlueprintView';
import { ApkBuilderView } from './components/ApkBuilderView';

interface SyncItem {
  id: string;
  ownerId: string;
  title: string;
  details: string;
  priority: 'low' | 'medium' | 'high';
  status: 'active' | 'completed' | 'archived';
  platformSource: 'android' | 'ios' | 'web';
}

interface PushAlert {
  id: string;
  ownerId: string;
  title: string;
  body: string;
  channel: 'sync' | 'security' | 'release';
  read: boolean;
}

function NexusCompanionApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>('workspace');

  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [items, setItems] = useState<SyncItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(true);
  const [alerts, setAlerts] = useState<PushAlert[]>([]);

  const [newTitle, setNewTitle] = useState('');
  const [newDetails, setNewDetails] = useState('');
  const [newPriority, setNewPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [submitting, setSubmitting] = useState(false);

  const [profileName, setProfileName] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [avatarPreset, setAvatarPreset] =
    useState<PublicProfileData['avatarPreset']>('indigo');
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      if (currentUser) {
        const publicPath = `users/${currentUser.uid}/public/profile`;
        const privatePath = `users/${currentUser.uid}/private/settings`;
        try {
          const publicRef = doc(db, 'users', currentUser.uid, 'public', 'profile');
          const publicSnap = await getDoc(publicRef);
          if (!publicSnap.exists()) {
            await setDoc(publicRef, {
              uid: currentUser.uid,
              displayName: (currentUser.displayName || 'Workspace Member').slice(0, 80),
              bio: 'Synced across Android, iOS, and Web.',
              avatarPreset: 'indigo',
              pushEnabled: true,
              updatedAt: serverTimestamp(),
            });
          }

          const privateRef = doc(db, 'users', currentUser.uid, 'private', 'settings');
          const privateSnap = await getDoc(privateRef);
          if (!privateSnap.exists()) {
            await setDoc(privateRef, {
              uid: currentUser.uid,
              email: (currentUser.email || '').slice(0, 160),
              topics: ['sync', 'security'],
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `${publicPath} | ${privatePath}`);
        }
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user?.uid) {
      setProfile(null);
      setItems([]);
      setAlerts([]);
      return;
    }

    const uid = user.uid;
    const profilePath = `users/${uid}/public/profile`;
    const unsubProfile = onSnapshot(
      doc(db, 'users', uid, 'public', 'profile'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as PublicProfileData;
          setProfile(data);
          setProfileName(data.displayName);
          setProfileBio(data.bio || '');
          setAvatarPreset(data.avatarPreset);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, profilePath),
    );

    setItemsLoading(true);
    const itemsPath = 'syncItems';
    const itemsQuery = query(
      collection(db, itemsPath),
      where('ownerId', '==', uid),
      limit(50),
    );
    const unsubItems = onSnapshot(
      itemsQuery,
      (snap) => {
        setItems(snap.docs.map((d) => d.data() as SyncItem));
        setItemsLoading(false);
      },
      (error) => {
        setItemsLoading(false);
        handleFirestoreError(error, OperationType.LIST, itemsPath);
      },
    );

    const alertsPath = 'pushAlerts';
    const alertsQuery = query(
      collection(db, alertsPath),
      where('ownerId', '==', uid),
      limit(30),
    );
    const unsubAlerts = onSnapshot(
      alertsQuery,
      (snap) => {
        setAlerts(snap.docs.map((d) => d.data() as PushAlert));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, alertsPath),
    );

    return () => {
      unsubProfile();
      unsubItems();
      unsubAlerts();
    };
  }, [authReady, user?.uid]);

  async function handleSignIn() {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  }

  async function handleSignOut() {
    await signOut(auth);
  }

  async function handleCreateItem(e: React.FormEvent) {
    e.preventDefault();
    if (!user?.uid || !newTitle.trim() || submitting) return;
    setSubmitting(true);
    const id = `item_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const path = `syncItems/${id}`;
    try {
      await setDoc(doc(db, 'syncItems', id), {
        id,
        ownerId: user.uid,
        title: newTitle.trim().slice(0, 120),
        details: newDetails.trim().slice(0, 500),
        priority: newPriority,
        status: 'active',
        platformSource: 'web',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewTitle('');
      setNewDetails('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleItem(item: SyncItem) {
    if (item.status === 'archived') return;
    const nextStatus = item.status === 'active' ? 'completed' : 'active';
    const path = `syncItems/${item.id}`;
    try {
      await updateDoc(doc(db, 'syncItems', item.id), {
        status: nextStatus,
        platformSource: 'web',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleArchiveItem(item: SyncItem) {
    if (item.status === 'archived') return;
    const path = `syncItems/${item.id}`;
    try {
      await updateDoc(doc(db, 'syncItems', item.id), {
        status: 'archived',
        platformSource: 'web',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleTogglePush(next: boolean) {
    if (!user?.uid) return;
    const path = `users/${user.uid}/public/profile`;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'public', 'profile'), {
        pushEnabled: next,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user?.uid || !profileName.trim()) return;
    setProfileNotice(null);
    const path = `users/${user.uid}/public/profile`;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'public', 'profile'), {
        displayName: profileName.trim().slice(0, 80),
        bio: profileBio.trim().slice(0, 240),
        avatarPreset,
        updatedAt: serverTimestamp(),
      });
      setProfileNotice('Profile preferences saved to Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleLogTestAlert() {
    if (!user?.uid) return;
    const id = `alert_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const path = `pushAlerts/${id}`;
    try {
      await setDoc(doc(db, 'pushAlerts', id), {
        id,
        ownerId: user.uid,
        title: 'Cross-Platform Sync Dispatch',
        body: 'Queued for Android & iOS FCM subscribers from live Firestore stream.',
        channel: 'sync',
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  async function handleMarkAlertRead(alertId: string) {
    const path = `pushAlerts/${alertId}`;
    try {
      await updateDoc(doc(db, 'pushAlerts', alertId), { read: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-600">Connecting to Firebase...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-3xl w-full grid grid-cols-1 md:grid-cols-2 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-8 space-y-5 flex flex-col justify-between">
            <div className="space-y-3">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                NexusNative
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Bare React Native Android & iOS source codebase with ProGuard/R8 hardening, Kotlin & Swift security bridges, GitHub Actions APK/IPA release pipelines, and real-time Firebase synchronization.
              </p>
            </div>
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleSignIn}
                className="w-full min-h-[44px] px-4 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-800 transition-colors"
              >
                Continue with Google
              </button>
              {authError && (
                <p className="text-xs text-red-600">{authError}</p>
              )}
              <button
                type="button"
                onClick={() => setActiveSection('release')}
                className="w-full min-h-[40px] px-4 py-2 border border-slate-200 text-slate-700 text-xs font-medium rounded-xl hover:bg-slate-50 transition-colors"
              >
                Inspect APK & CI/CD Blueprint Without Signing In
              </button>
            </div>
          </div>

          <div className="bg-slate-900 text-slate-100 p-8 space-y-4">
            <h2 className="text-sm font-semibold text-white">
              Included Production Capabilities
            </h2>
            <ul className="space-y-3 text-sm text-slate-300">
              <li>01. Bare React Native 0.76 (Android Kotlin + iOS Swift, zero Expo)</li>
              <li>02. Smooth responsive Navigation Drawer with User Profile options</li>
              <li>03. R8/ProGuard obfuscation + RC4 Metro JS bundle hardening</li>
              <li>04. Real-time Firestore synchronization & FCM push alerts</li>
              <li>05. GitHub Actions APK, AAB, IPA & Fastlane store workflows</li>
            </ul>
          </div>
        </div>

        {activeSection === 'release' && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="max-w-4xl w-full bg-slate-50 border border-slate-200 rounded-2xl p-6 max-h-[90vh] overflow-y-auto space-y-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveSection('workspace')}
                  className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
                >
                  Close Blueprint
                </button>
              </div>
              <ReleaseBlueprintView />
            </div>
          </div>
        )}
      </div>
    );
  }

  const visibleItems = items.filter((item) => {
    if (filter === 'all') return item.status !== 'archived';
    return item.status === filter;
  });
  const unreadAlertsCount = alerts.filter((a) => !a.read).length;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <SidebarDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        profile={profile}
        email={user.email}
        unreadCount={unreadAlertsCount}
        onTogglePush={handleTogglePush}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation drawer"
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base font-semibold text-slate-900 truncate">
              {activeSection === 'workspace' && 'Synced Workspace'}
              {activeSection === 'apk-builder' && 'APK Build Studio'}
              {activeSection === 'alerts' && 'Push Alerts'}
              {activeSection === 'release' && 'APK, Security & CI/CD'}
              {activeSection === 'profile' && 'Profile & Options'}
            </h1>
          </div>

          <div className="text-xs text-slate-500 hidden sm:block whitespace-nowrap shrink-0">
            Android · iOS · Web Live Sync
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {activeSection === 'apk-builder' && <ApkBuilderView uid={user.uid} />}
          {activeSection === 'workspace' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateItem}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <div className="text-sm font-semibold text-slate-900">
                  Create Real-Time Synced Item
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    maxLength={120}
                    placeholder="Title (syncs immediately to mobile & web)"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <input
                    type="text"
                    value={newDetails}
                    onChange={(e) => setNewDetails(e.target.value)}
                    maxLength={500}
                    placeholder="Optional notes or deployment details"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="inline-flex p-1 bg-slate-100 rounded-lg gap-1">
                    {(['low', 'medium', 'high'] as const).map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setNewPriority(level)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          newPriority === level
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {level.charAt(0).toUpperCase() + level.slice(1)}
                      </button>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={!newTitle.trim() || submitting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{submitting ? 'Syncing...' : 'Add Item'}</span>
                  </button>
                </div>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900 tabular-nums">
                  Live Firestore Items ({visibleItems.length})
                </h2>
                <div className="inline-flex p-1 bg-slate-200/70 rounded-lg gap-1">
                  {(['all', 'active', 'completed'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilter(tab)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        filter === tab
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.charAt(0).toUpperCase() + tab.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              {itemsLoading ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                  Loading live Firestore stream...
                </div>
              ) : visibleItems.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
                  <div className="text-sm font-semibold text-slate-900">
                    No synced items yet
                  </div>
                  <p className="text-sm text-slate-500">
                    Add an item above to verify real-time synchronization across Android, iOS, and Web.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {visibleItems.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleItem(item)}
                          className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                        >
                          {item.status === 'completed' ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                          )}
                          <span
                            className={`text-sm font-semibold break-words ${
                              item.status === 'completed'
                                ? 'line-through text-slate-400'
                                : 'text-slate-900'
                            }`}
                          >
                            {item.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchiveItem(item)}
                          title="Archive item"
                          className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100 shrink-0"
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      </div>

                      {item.details && (
                        <p className="text-sm text-slate-600 line-clamp-3">
                          {item.details}
                        </p>
                      )}

                      <div className="text-xs text-slate-500 pt-1 border-t border-slate-100">
                        {item.priority.toUpperCase()} priority · {item.platformSource} · {item.status}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeSection === 'alerts' && (
            <div className="space-y-6 max-w-3xl">
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Firebase Cloud Messaging Alerts
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Alerts logged here sync directly to the Push Alerts screen on Android & iOS.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogTestAlert}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <BellRing className="w-4 h-4" />
                  <span>Log Push Event</span>
                </button>
              </div>

              <div className="space-y-3">
                {alerts.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                    No push alerts recorded yet.
                  </div>
                ) : (
                  alerts.map((alert) => (
                    <div
                      key={alert.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="text-sm font-semibold text-slate-900">
                          {alert.title}
                        </div>
                        <div className="text-sm text-slate-600">{alert.body}</div>
                        <div className="text-xs text-slate-500">
                          Channel: {alert.channel} · {alert.read ? 'Read' : 'Unread'}
                        </div>
                      </div>
                      {!alert.read && (
                        <button
                          type="button"
                          onClick={() => handleMarkAlertRead(alert.id)}
                          aria-label="Mark as read"
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 shrink-0"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeSection === 'release' && <ReleaseBlueprintView />}

          {activeSection === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-4"
            >
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  User Profile Options
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Email ({user.email}) is stored privately in <code className="text-xs font-mono">users/&#123;uid&#125;/private/settings</code>.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Display Name
                </label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  maxLength={80}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Bio
                </label>
                <textarea
                  value={profileBio}
                  onChange={(e) => setProfileBio(e.target.value)}
                  maxLength={240}
                  rows={3}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-700">
                  Avatar Theme
                </span>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'indigo', label: 'Indigo', dot: 'bg-indigo-800' },
                      { id: 'emerald', label: 'Emerald', dot: 'bg-emerald-800' },
                      { id: 'amber', label: 'Amber', dot: 'bg-amber-800' },
                      { id: 'slate', label: 'Slate', dot: 'bg-slate-800' },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setAvatarPreset(preset.id)}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                        avatarPreset === preset.id
                          ? 'border-slate-900 bg-slate-100 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span className={`w-3 h-3 rounded-full ${preset.dot}`} />
                      <span>{preset.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={!profileName.trim()}
                  className="px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:opacity-40 transition-colors"
                >
                  Save Profile Changes
                </button>
                {profileNotice && (
                  <span className="text-xs font-medium text-emerald-700">
                    {profileNotice}
                  </span>
                )}
              </div>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <NexusCompanionApp />
    </ErrorBoundary>
  );
}
