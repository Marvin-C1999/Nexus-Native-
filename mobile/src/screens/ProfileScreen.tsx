import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Switch,
  StyleSheet,
} from 'react-native';
import {
  UserPublicProfile,
  updatePublicProfile,
} from '../services/firebaseSync';
import {useResponsiveLayout} from '../utils/responsive';

interface ProfileScreenProps {
  uid: string;
  email: string | null;
  profile: UserPublicProfile | null;
  onSignOut: () => void;
}

const PRESETS: Array<{id: UserPublicProfile['avatarPreset']; label: string; color: string}> = [
  {id: 'indigo', label: 'Indigo', color: '#3730A3'},
  {id: 'emerald', label: 'Emerald', color: '#065F46'},
  {id: 'amber', label: 'Amber', color: '#92400E'},
  {id: 'slate', label: 'Slate', color: '#1E293B'},
];

export function ProfileScreen({uid, email, profile, onSignOut}: ProfileScreenProps) {
  const {horizontalPadding, maxContentWidth} = useResponsiveLayout();
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [avatarPreset, setAvatarPreset] = useState<UserPublicProfile['avatarPreset']>(
    profile?.avatarPreset || 'indigo',
  );
  const [pushEnabled, setPushEnabled] = useState(profile?.pushEnabled ?? true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setBio(profile.bio || '');
      setAvatarPreset(profile.avatarPreset);
      setPushEnabled(profile.pushEnabled);
    }
  }, [profile]);

  async function handleSave() {
    if (!displayName.trim() || saving) {
      return;
    }
    setSaving(true);
    setSavedNotice(null);
    try {
      await updatePublicProfile(uid, {
        displayName: displayName.trim().slice(0, 80),
        bio: bio.trim().slice(0, 240),
        avatarPreset,
        pushEnabled,
      });
      setSavedNotice('Profile synced to Firestore.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.scrollInner, {paddingHorizontal: horizontalPadding}]}>
      <View style={[styles.container, {maxWidth: maxContentWidth}]}>
        <View style={styles.card}>
          <Text style={styles.title}>User Profile Options</Text>
          <Text style={styles.subtitle}>
            Account email ({email || 'Google Auth'}) is isolated in private Firestore settings.
          </Text>

          <Text style={styles.label}>Display Name</Text>
          <TextInput
            value={displayName}
            onChangeText={setDisplayName}
            maxLength={80}
            style={styles.input}
            placeholder="Your display name"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Bio</Text>
          <TextInput
            value={bio}
            onChangeText={setBio}
            maxLength={240}
            style={[styles.input, styles.bioInput]}
            multiline
            placeholder="Role or workspace description"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Avatar Theme</Text>
          <View style={styles.presetRow}>
            {PRESETS.map(preset => (
              <TouchableOpacity
                key={preset.id}
                style={[
                  styles.presetBtn,
                  avatarPreset === preset.id && styles.presetBtnSelected,
                ]}
                onPress={() => setAvatarPreset(preset.id)}>
                <View style={[styles.swatch, {backgroundColor: preset.color}]} />
                <Text style={styles.presetLabel}>{preset.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchCopy}>
              <Text style={styles.switchTitle}>Push Notification Alerts</Text>
              <Text style={styles.switchSubtitle}>Receive real-time FCM sync notifications</Text>
            </View>
            <Switch
              value={pushEnabled}
              onValueChange={setPushEnabled}
              trackColor={{false: '#CBD5E1', true: '#0F172A'}}
              thumbColor="#FFFFFF"
            />
          </View>

          <TouchableOpacity
            style={styles.saveBtn}
            disabled={saving || !displayName.trim()}
            onPress={handleSave}>
            <Text style={styles.saveBtnText}>
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </Text>
          </TouchableOpacity>

          {savedNotice && <Text style={styles.savedNotice}>{savedNotice}</Text>}
        </View>

        <TouchableOpacity style={styles.signOutBtn} onPress={onSignOut}>
          <Text style={styles.signOutText}>Sign Out of Account</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollInner: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  container: {
    width: '100%',
    gap: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 10,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    marginBottom: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  bioInput: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 40,
    gap: 8,
    backgroundColor: '#FFFFFF',
  },
  presetBtnSelected: {
    borderColor: '#0F172A',
    backgroundColor: '#F1F5F9',
  },
  swatch: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  presetLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#0F172A',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  switchCopy: {
    flex: 1,
    paddingRight: 12,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  switchSubtitle: {
    fontSize: 12,
    color: '#64748B',
  },
  saveBtn: {
    backgroundColor: '#0F172A',
    minHeight: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  savedNotice: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '500',
  },
  signOutBtn: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    minHeight: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutText: {
    color: '#B91C1C',
    fontSize: 14,
    fontWeight: '600',
  },
});
