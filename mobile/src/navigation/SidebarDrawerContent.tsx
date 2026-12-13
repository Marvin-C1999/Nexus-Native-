import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Switch,
} from 'react-native';
import {
  DrawerContentScrollView,
  DrawerContentComponentProps,
} from '@react-navigation/drawer';
import {
  Layers,
  Bell,
  Hammer,
  ShieldCheck,
  UserCircle,
  LogOut,
  ChevronRight,
} from 'lucide-react-native';
import {UserPublicProfile} from '../services/firebaseSync';

interface SidebarDrawerContentProps extends DrawerContentComponentProps {
  profile: UserPublicProfile | null;
  email: string | null;
  unreadAlertsCount: number;
  onTogglePush: (next: boolean) => void;
  onSignOut: () => void;
}

const AVATAR_COLORS: Record<UserPublicProfile['avatarPreset'], string> = {
  indigo: '#3730A3',
  emerald: '#065F46',
  amber: '#92400E',
  slate: '#1E293B',
};

const NAV_ITEMS = [
  {name: 'Workspace', label: 'Synced Workspace', Icon: Layers},
  {name: 'ApkBuilder', label: 'APK Build Studio', Icon: Hammer},
  {name: 'Notifications', label: 'Push Alerts', Icon: Bell},
  {name: 'Security', label: 'Native Security Bridge', Icon: ShieldCheck},
  {name: 'Profile', label: 'Profile & Options', Icon: UserCircle},
] as const;

export function SidebarDrawerContent(props: SidebarDrawerContentProps) {
  const {state, navigation, profile, email, unreadAlertsCount, onTogglePush, onSignOut} = props;
  const activeRouteName = state.routes[state.index]?.name;
  const displayName = profile?.displayName || 'Nexus Member';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase())
    .join('');
  const avatarBg = AVATAR_COLORS[profile?.avatarPreset || 'indigo'];

  return (
    <View style={styles.container}>
      <DrawerContentScrollView
        {...props}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* User Profile Header */}
        <TouchableOpacity
          style={styles.profileCard}
          activeOpacity={0.8}
          onPress={() => navigation.navigate('Profile')}>
          <View style={[styles.avatarCircle, {backgroundColor: avatarBg}]}>
            <Text style={styles.avatarInitials}>{initials || 'NN'}</Text>
          </View>
          <View style={styles.profileMeta}>
            <Text style={styles.profileName} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.profileEmail} numberOfLines={1}>
              {email || 'Signed in with Google'}
            </Text>
            <Text style={styles.profileAction}>Manage profile options</Text>
          </View>
          <ChevronRight size={18} color="#64748B" />
        </TouchableOpacity>

        <View style={styles.divider} />

        {/* Navigation Routes */}
        <Text style={styles.sectionLabel}>Navigation</Text>
        <View style={styles.navGroup}>
          {NAV_ITEMS.map(({name, label, Icon}) => {
            const isActive = activeRouteName === name;
            return (
              <TouchableOpacity
                key={name}
                style={[styles.navRow, isActive && styles.navRowActive]}
                activeOpacity={0.72}
                onPress={() => navigation.navigate(name)}>
                <Icon
                  size={20}
                  color={isActive ? '#0F172A' : '#475569'}
                  strokeWidth={isActive ? 2.2 : 1.8}
                />
                <Text style={[styles.navText, isActive && styles.navTextActive]} numberOfLines={1}>
                  {label}
                </Text>
                {name === 'Notifications' && unreadAlertsCount > 0 && (
                  <Text style={styles.unreadCount}>{unreadAlertsCount}</Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </DrawerContentScrollView>

      {/* Drawer Footer: Quick Profile Options */}
      <View style={styles.footer}>
        <View style={styles.pushOptionRow}>
          <View style={styles.pushOptionCopy}>
            <Text style={styles.pushOptionTitle}>Push Notifications</Text>
            <Text style={styles.pushOptionSubtitle}>Firebase Cloud Messaging</Text>
          </View>
          <Switch
            value={profile?.pushEnabled ?? true}
            onValueChange={onTogglePush}
            trackColor={{false: '#CBD5E1', true: '#0F172A'}}
            thumbColor="#FFFFFF"
          />
        </View>

        <TouchableOpacity
          style={styles.signOutButton}
          activeOpacity={0.75}
          onPress={onSignOut}>
          <LogOut size={18} color="#B91C1C" />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
  },
  scrollContent: {
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  profileMeta: {
    flex: 1,
  },
  profileName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  profileEmail: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  profileAction: {
    fontSize: 12,
    color: '#2563EB',
    fontWeight: '500',
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 18,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 8,
    paddingHorizontal: 8,
  },
  navGroup: {
    gap: 4,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 12,
  },
  navRowActive: {
    backgroundColor: '#F1F5F9',
  },
  navText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: '#475569',
  },
  navTextActive: {
    color: '#0F172A',
    fontWeight: '600',
  },
  unreadCount: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    fontVariant: ['tabular-nums'],
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    padding: 16,
    gap: 12,
  },
  pushOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  pushOptionCopy: {
    flex: 1,
    paddingRight: 12,
  },
  pushOptionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  pushOptionSubtitle: {
    fontSize: 12,
    color: '#64748B',
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    gap: 8,
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#B91C1C',
  },
});
