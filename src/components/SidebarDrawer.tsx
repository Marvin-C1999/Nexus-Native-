import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Layers,
  Bell,
  Hammer,
  ShieldCheck,
  UserCircle,
  GitBranch,
  LogOut,
  X,
  ChevronRight,
} from 'lucide-react';

export type NavSection = 'workspace' | 'apk-builder' | 'alerts' | 'release' | 'profile';

export interface PublicProfileData {
  uid: string;
  displayName: string;
  bio?: string;
  avatarPreset: 'indigo' | 'emerald' | 'amber' | 'slate';
  pushEnabled: boolean;
}

interface SidebarDrawerProps {
  open: boolean;
  onClose: () => void;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  profile: PublicProfileData | null;
  email: string | null;
  unreadCount: number;
  onTogglePush: (next: boolean) => void;
  onSignOut: () => void;
}

const AVATAR_COLORS: Record<PublicProfileData['avatarPreset'], string> = {
  indigo: 'bg-indigo-800',
  emerald: 'bg-emerald-800',
  amber: 'bg-amber-800',
  slate: 'bg-slate-800',
};

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'workspace', label: 'Synced Workspace', Icon: Layers },
  { id: 'apk-builder', label: 'APK Build Studio', Icon: Hammer },
  { id: 'alerts', label: 'Push Alerts', Icon: Bell },
  { id: 'release', label: 'APK, Security & CI/CD', Icon: GitBranch },
  { id: 'profile', label: 'Profile & Options', Icon: UserCircle },
];

export function SidebarDrawer({
  open,
  onClose,
  activeSection,
  onSelectSection,
  profile,
  email,
  unreadCount,
  onTogglePush,
  onSignOut,
}: SidebarDrawerProps) {
  const displayName = profile?.displayName || 'Workspace Member';
  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'NN';
  const avatarBg = AVATAR_COLORS[profile?.avatarPreset || 'indigo'];

  const drawerBody = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-[276px]">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
          NexusNative
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation drawer"
          className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 flex-1 overflow-y-auto space-y-5">
        <button
          type="button"
          onClick={() => {
            onSelectSection('profile');
            onClose();
          }}
          className="w-full flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-colors text-left"
        >
          <div
            className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-white text-sm font-semibold ${avatarBg}`}
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-slate-900 truncate">
              {displayName}
            </div>
            <div className="text-xs text-slate-500 truncate">
              {email || 'Google Account'}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        <nav className="space-y-1" aria-label="Primary drawer navigation">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectSection(id);
                  onClose();
                }}
                className={`w-full flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-sm transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white font-medium'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1 text-left truncate">{label}</span>
                {id === 'alerts' && unreadCount > 0 && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isActive ? 'text-slate-200' : 'text-slate-900 font-semibold'
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-slate-100 space-y-2">
          <div className="flex items-center gap-2 px-2 text-xs font-medium text-slate-500">
            <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
            <span>ProGuard + Native Bridge Ready</span>
          </div>
        </div>
      </div>

      <div className="p-4 border-t border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900">
              Push Notifications
            </div>
            <div className="text-xs text-slate-500">
              FCM topic alerts
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={profile?.pushEnabled ?? true}
            onClick={() => onTogglePush(!(profile?.pushEnabled ?? true))}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              profile?.pushEnabled ?? true ? 'bg-slate-900' : 'bg-slate-300'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                profile?.pushEnabled ?? true ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm font-medium hover:bg-red-100 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{drawerBody}</aside>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onClose}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 h-full shadow-2xl"
            >
              {drawerBody}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
