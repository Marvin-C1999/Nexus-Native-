import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {NavigationContainer} from '@react-navigation/native';
import {createDrawerNavigator} from '@react-navigation/drawer';
import auth, {FirebaseAuthTypes} from '@react-native-firebase/auth';
import messaging from '@react-native-firebase/messaging';
import {Menu} from 'lucide-react-native';
import {
  configureGoogleSignIn,
  ensureUserProfile,
  getDb,
  PushAlert,
  registerFcmDeviceToken,
  signInWithGoogle,
  signOutUser,
  SyncItem,
  testFirestoreConnection,
  updatePublicProfile,
  UserPublicProfile,
} from './src/services/firebaseSync';
import {SidebarDrawerContent} from './src/navigation/SidebarDrawerContent';
import {WorkspaceScreen} from './src/screens/WorkspaceScreen';
import {ApkBuilderScreen} from './src/screens/ApkBuilderScreen';
import {NotificationsScreen} from './src/screens/NotificationsScreen';
import {SecurityBridgeScreen} from './src/screens/SecurityBridgeScreen';
import {ProfileScreen} from './src/screens/ProfileScreen';
import {useResponsiveLayout} from './src/utils/responsive';

const BUILD_SERVER_BASE_URL =
  'https://ais-pre-kw3ls4d4w2onw4yuih7cfi-447573366735.asia-northeast1.run.app';

const Drawer = createDrawerNavigator();

export default function App() {
  const {drawerType, drawerWidth} = useResponsiveLayout();
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState<FirebaseAuthTypes.User | null>(null);
  const [profile, setProfile] = useState<UserPublicProfile | null>(null);
  const [items, setItems] = useState<SyncItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(true);
  const [alerts, setAlerts] = useState<PushAlert[]>([]);
  const [fcmToken, setFcmToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    configureGoogleSignIn();
    testFirestoreConnection();

    const unsubAuth = auth().onAuthStateChanged(async currentUser => {
      setUser(currentUser);
      setInitializing(false);
      if (currentUser) {
        await ensureUserProfile(currentUser);
        const token = await registerFcmDeviceToken(
          currentUser.uid,
          currentUser.email || '',
        );
        setFcmToken(token);
      }
    });

    const unsubForegroundMsg = messaging().onMessage(async remoteMessage => {
      const title = remoteMessage.notification?.title || 'Sync Update';
      const body = remoteMessage.notification?.body || 'New data received.';
      Alert.alert(title, body);
    });

    return () => {
      unsubAuth();
      unsubForegroundMsg();
    };
  }, []);

  useEffect(() => {
    if (!user?.uid) {
      setProfile(null);
      setItems([]);
      setAlerts([]);
      return;
    }

    const db = getDb();
    const unsubProfile = db
      .collection('users')
      .doc(user.uid)
      .collection('public')
      .doc('profile')
      .onSnapshot(snap => {
        if (snap.exists) {
          setProfile(snap.data() as UserPublicProfile);
        }
      });

    setItemsLoading(true);
    const unsubItems = db
      .collection('syncItems')
      .where('ownerId', '==', user.uid)
      .limit(50)
      .onSnapshot(
        snap => {
          const list = snap.docs.map(doc => doc.data() as SyncItem);
          setItems(list);
          setItemsLoading(false);
        },
        () => setItemsLoading(false),
      );

    const unsubAlerts = db
      .collection('pushAlerts')
      .where('ownerId', '==', user.uid)
      .limit(30)
      .onSnapshot(snap => {
        const list = snap.docs.map(doc => doc.data() as PushAlert);
        setAlerts(list);
      });

    return () => {
      unsubProfile();
      unsubItems();
      unsubAlerts();
    };
  }, [user?.uid]);

  async function handleGoogleSignIn() {
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      Alert.alert(
        'Sign-In Error',
        err instanceof Error ? err.message : 'Unable to sign in.',
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleTogglePush(next: boolean) {
    if (!user?.uid) {
      return;
    }
    await updatePublicProfile(user.uid, {pushEnabled: next});
    if (next) {
      await messaging().subscribeToTopic('sync');
    } else {
      await messaging().unsubscribeFromTopic('sync');
    }
  }

  if (initializing) {
    return (
      <View style={styles.authGate}>
        <ActivityIndicator size="large" color="#0F172A" />
      </View>
    );
  }

  if (!user) {
    return (
      <SafeAreaProvider>
        <View style={styles.authGate}>
          <View style={styles.authCard}>
            <Text style={styles.authTitle}>NexusNative</Text>
            <Text style={styles.authSubtitle}>
              Real-time Firestore sync, native Android & iOS security bridges, and push alerts.
            </Text>
            <TouchableOpacity
              style={styles.googleBtn}
              disabled={authLoading}
              onPress={handleGoogleSignIn}>
              <Text style={styles.googleBtnText}>
                {authLoading ? 'Signing in...' : 'Continue with Google'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaProvider>
    );
  }

  const unreadAlertsCount = alerts.filter(a => !a.read).length;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <NavigationContainer>
          <Drawer.Navigator
            initialRouteName="Workspace"
            screenOptions={({navigation}) => ({
              drawerType,
              drawerStyle: {width: drawerWidth},
              overlayColor: 'rgba(15, 23, 42, 0.35)',
              swipeEdgeWidth: 48,
              headerStyle: {
                backgroundColor: '#FFFFFF',
                borderBottomWidth: 1,
                borderBottomColor: '#E2E8F0',
                elevation: 0,
                shadowOpacity: 0,
              },
              headerTitleStyle: {
                fontSize: 16,
                fontWeight: '600',
                color: '#0F172A',
              },
              headerLeft:
                drawerType === 'permanent'
                  ? () => null
                  : () => (
                      <TouchableOpacity
                        style={styles.menuButton}
                        onPress={() => navigation.toggleDrawer()}>
                        <Menu size={22} color="#0F172A" />
                      </TouchableOpacity>
                    ),
            })}
            drawerContent={props => (
              <SidebarDrawerContent
                {...props}
                profile={profile}
                email={user.email}
                unreadAlertsCount={unreadAlertsCount}
                onTogglePush={handleTogglePush}
                onSignOut={signOutUser}
              />
            )}>
            <Drawer.Screen name="Workspace" options={{title: 'Synced Workspace'}}>
              {() => (
                <WorkspaceScreen
                  uid={user.uid}
                  items={items}
                  loading={itemsLoading}
                />
              )}
            </Drawer.Screen>
            <Drawer.Screen name="ApkBuilder" options={{title: 'APK Build Studio'}}>
              {() => (
                <ApkBuilderScreen
                  uid={user.uid}
                  buildServerBaseUrl={BUILD_SERVER_BASE_URL}
                />
              )}
            </Drawer.Screen>
            <Drawer.Screen name="Notifications" options={{title: 'Push Alerts'}}>
              {() => (
                <NotificationsScreen
                  uid={user.uid}
                  fcmToken={fcmToken}
                  alerts={alerts}
                />
              )}
            </Drawer.Screen>
            <Drawer.Screen
              name="Security"
              options={{title: 'Native Security Bridge'}}>
              {() => <SecurityBridgeScreen />}
            </Drawer.Screen>
            <Drawer.Screen name="Profile" options={{title: 'Profile & Options'}}>
              {() => (
                <ProfileScreen
                  uid={user.uid}
                  email={user.email}
                  profile={profile}
                  onSignOut={signOutUser}
                />
              )}
            </Drawer.Screen>
          </Drawer.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  menuButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  authGate: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  authCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    gap: 12,
  },
  authTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
  },
  authSubtitle: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
  },
  googleBtn: {
    backgroundColor: '#0F172A',
    minHeight: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  googleBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
