import React, {useState} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
} from 'react-native';
import {BellRing, Check} from 'lucide-react-native';
import {PushAlert, getDb, logPushAlert} from '../services/firebaseSync';
import {SecurityBridge} from '../native/SecurityBridge';
import {useResponsiveLayout} from '../utils/responsive';

interface NotificationsScreenProps {
  uid: string;
  fcmToken: string | null;
  alerts: PushAlert[];
}

export function NotificationsScreen({uid, fcmToken, alerts}: NotificationsScreenProps) {
  const {horizontalPadding, maxContentWidth} = useResponsiveLayout();
  const [sending, setSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function handleTestNativeNotification() {
    if (sending) {
      return;
    }
    setSending(true);
    setStatusMessage(null);
    try {
      const title = 'NexusNative Push Verification';
      const body = 'Dispatched via native OS notification channel and synced to Firestore.';
      await SecurityBridge.triggerNativeNotification(title, body, 'sync');
      await logPushAlert(uid, title, body, 'sync');
      setStatusMessage('Native OS notification dispatched and logged.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Notification dispatch failed.');
    } finally {
      setSending(false);
    }
  }

  async function handleMarkRead(alertId: string) {
    await getDb().collection('pushAlerts').doc(alertId).update({read: true});
  }

  return (
    <View style={[styles.screen, {paddingHorizontal: horizontalPadding}]}>
      <View style={[styles.container, {maxWidth: maxContentWidth}]}>
        <View style={styles.card}>
          <Text style={styles.title}>Firebase Cloud Messaging</Text>
          <Text style={styles.subtitle}>
            Device token registered for background and foreground push delivery.
          </Text>
          <View style={styles.tokenBox}>
            <Text style={styles.tokenText} selectable numberOfLines={2}>
              {fcmToken || 'Requesting FCM registration token...'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.actionBtn}
            disabled={sending}
            onPress={handleTestNativeNotification}>
            <BellRing size={16} color="#FFFFFF" />
            <Text style={styles.actionBtnText}>
              {sending ? 'Dispatching...' : 'Send Native OS Notification'}
            </Text>
          </TouchableOpacity>
          {statusMessage && <Text style={styles.feedbackText}>{statusMessage}</Text>}
        </View>

        <Text style={styles.listHeading}>Notification History ({alerts.length})</Text>

        <FlatList
          data={alerts}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No push alerts logged yet.</Text>
            </View>
          }
          renderItem={({item}) => (
            <View style={styles.alertRow}>
              <View style={styles.alertCopy}>
                <Text style={styles.alertTitle}>{item.title}</Text>
                <Text style={styles.alertBody}>{item.body}</Text>
                <Text style={styles.alertMeta}>
                  Channel: {item.channel} · {item.read ? 'Read' : 'Unread'}
                </Text>
              </View>
              {!item.read && (
                <TouchableOpacity
                  style={styles.markReadBtn}
                  onPress={() => handleMarkRead(item.id)}>
                  <Check size={16} color="#0F172A" />
                </TouchableOpacity>
              )}
            </View>
          )}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  container: {
    flex: 1,
    width: '100%',
    paddingTop: 16,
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
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
  },
  tokenBox: {
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 10,
  },
  tokenText: {
    fontSize: 12,
    color: '#334155',
    fontFamily: 'monospace',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F172A',
    minHeight: 44,
    borderRadius: 10,
    gap: 8,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  feedbackText: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '500',
  },
  listHeading: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    marginTop: 18,
    marginBottom: 10,
  },
  listContent: {
    gap: 10,
    paddingBottom: 24,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 12,
  },
  alertCopy: {
    flex: 1,
    gap: 4,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  alertBody: {
    fontSize: 13,
    color: '#475569',
  },
  alertMeta: {
    fontSize: 12,
    color: '#64748B',
  },
  markReadBtn: {
    minWidth: 40,
    minHeight: 40,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: '#64748B',
  },
});
