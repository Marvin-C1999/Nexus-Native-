import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Switch,
  StyleSheet,
  Linking,
  ActivityIndicator,
} from 'react-native';
import firestore from '@react-native-firebase/firestore';
import {Hammer, RefreshCw, ExternalLink, BookmarkPlus} from 'lucide-react-native';
import {getDb} from '../services/firebaseSync';
import {useResponsiveLayout} from '../utils/responsive';

export interface BuildProfile {
  id: string;
  ownerId: string;
  appName: string;
  applicationId: string;
  versionName: string;
  versionCode: number;
  buildType: 'release' | 'debug';
  outputFormat: 'apk' | 'aab' | 'both';
  abiTargets: 'arm64-v8a' | 'armeabi-v7a,arm64-v8a' | 'armeabi-v7a,arm64-v8a,x86_64';
  minifyProguard: boolean;
  jsObfuscation: boolean;
}

interface WorkflowRun {
  id: number;
  runNumber: number;
  status: string;
  conclusion: string | null;
  createdAt: string;
  htmlUrl: string;
  displayTitle: string;
}

interface ApkBuilderScreenProps {
  uid: string;
  buildServerBaseUrl: string;
}

export function ApkBuilderScreen({uid, buildServerBaseUrl}: ApkBuilderScreenProps) {
  const {horizontalPadding, maxContentWidth} = useResponsiveLayout();
  const [appName, setAppName] = useState('NexusNative');
  const [applicationId, setApplicationId] = useState('com.nexusnative.app');
  const [versionName, setVersionName] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState('1');
  const [buildType, setBuildType] = useState<'release' | 'debug'>('release');
  const [outputFormat, setOutputFormat] = useState<'apk' | 'aab' | 'both'>('apk');
  const [abiTargets, setAbiTargets] = useState<BuildProfile['abiTargets']>(
    'armeabi-v7a,arm64-v8a',
  );
  const [minifyProguard, setMinifyProguard] = useState(true);
  const [jsObfuscation, setJsObfuscation] = useState(true);

  const [profiles, setProfiles] = useState<BuildProfile[]>([]);
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [engineConfigured, setEngineConfigured] = useState<boolean | null>(null);
  const [engineMessage, setEngineMessage] = useState<string | null>(null);
  const [loadingRuns, setLoadingRuns] = useState(false);
  const [dispatching, setDispatching] = useState(false);

  useEffect(() => {
    const db = getDb();
    const unsub = db
      .collection('buildProfiles')
      .where('ownerId', '==', uid)
      .limit(20)
      .onSnapshot(snap => {
        setProfiles(snap.docs.map(d => d.data() as BuildProfile));
      });
    return unsub;
  }, [uid]);

  async function refreshEngineAndRuns() {
    setLoadingRuns(true);
    setEngineMessage(null);
    try {
      const statusRes = await fetch(`${buildServerBaseUrl}/api/builds/status`);
      const statusData = (await statusRes.json()) as {
        configured: boolean;
        owner?: string;
        repo?: string;
      };
      setEngineConfigured(statusData.configured);

      if (!statusData.configured) {
        setRuns([]);
        setEngineMessage(
          'GitHub Actions compiler not configured on server. Set GITHUB_TOKEN, GITHUB_OWNER, and GITHUB_REPO in environment secrets.',
        );
        return;
      }

      const runsRes = await fetch(`${buildServerBaseUrl}/api/builds/runs`);
      const runsData = (await runsRes.json()) as {runs?: WorkflowRun[]; error?: string};
      if (!runsRes.ok) {
        setEngineMessage(runsData.error || 'Failed to load GitHub Actions runs.');
        return;
      }
      setRuns(runsData.runs || []);
    } catch (err) {
      setEngineMessage(
        err instanceof Error ? err.message : 'Unable to reach build orchestrator.',
      );
    } finally {
      setLoadingRuns(false);
    }
  }

  useEffect(() => {
    refreshEngineAndRuns();
  }, [buildServerBaseUrl]);

  async function handleSavePreset() {
    const parsedCode = Math.max(1, parseInt(versionCode, 10) || 1);
    const id = `preset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await getDb()
      .collection('buildProfiles')
      .doc(id)
      .set({
        id,
        ownerId: uid,
        appName: appName.trim().slice(0, 60),
        applicationId: applicationId.trim().slice(0, 120),
        versionName: versionName.trim().slice(0, 30),
        versionCode: parsedCode,
        buildType,
        outputFormat,
        abiTargets,
        minifyProguard,
        jsObfuscation,
        createdAt: firestore.FieldValue.serverTimestamp(),
        updatedAt: firestore.FieldValue.serverTimestamp(),
      });
    setEngineMessage('Build preset saved to Firestore.');
  }

  async function handleDispatchRealBuild() {
    if (dispatching) {
      return;
    }
    setDispatching(true);
    setEngineMessage(null);
    try {
      const res = await fetch(`${buildServerBaseUrl}/api/builds/dispatch`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          appName: appName.trim(),
          applicationId: applicationId.trim(),
          versionName: versionName.trim(),
          versionCode: Math.max(1, parseInt(versionCode, 10) || 1),
          buildType,
          outputFormat,
          abiTargets,
          minifyProguard,
          jsObfuscation,
        }),
      });
      const data = (await res.json()) as {dispatched?: boolean; error?: string};
      if (!res.ok) {
        setEngineMessage(data.error || 'Build dispatch rejected.');
        return;
      }
      setEngineMessage('Real Gradle + NDK build dispatched to GitHub Actions.');
      setTimeout(refreshEngineAndRuns, 2500);
    } catch (err) {
      setEngineMessage(err instanceof Error ? err.message : 'Dispatch error.');
    } finally {
      setDispatching(false);
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.scrollInner, {paddingHorizontal: horizontalPadding}]}>
      <View style={[styles.container, {maxWidth: maxContentWidth}]}>
        <View style={styles.card}>
          <Text style={styles.title}>Android Studio APK Compiler</Text>
          <Text style={styles.subtitle}>
            Dispatches parameterized Gradle, C++ NDK, R8/ProGuard, and Hermes builds to GitHub Actions runners. Zero simulated builds.
          </Text>

          <Text style={styles.label}>Target App Name</Text>
          <TextInput
            value={appName}
            onChangeText={setAppName}
            maxLength={60}
            style={styles.input}
          />

          <Text style={styles.label}>Application ID (Package Name)</Text>
          <TextInput
            value={applicationId}
            onChangeText={setApplicationId}
            maxLength={120}
            autoCapitalize="none"
            style={styles.input}
          />

          <View style={styles.rowTwo}>
            <View style={styles.halfCol}>
              <Text style={styles.label}>Version Name</Text>
              <TextInput
                value={versionName}
                onChangeText={setVersionName}
                maxLength={30}
                style={styles.input}
              />
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.label}>Version Code</Text>
              <TextInput
                value={versionCode}
                onChangeText={setVersionCode}
                keyboardType="numeric"
                style={styles.input}
              />
            </View>
          </View>

          <Text style={styles.label}>Output Format & Build Type</Text>
          <View style={styles.segmentGroup}>
            {(['apk', 'aab', 'both'] as const).map(fmt => (
              <TouchableOpacity
                key={fmt}
                style={[styles.segmentBtn, outputFormat === fmt && styles.segmentBtnActive]}
                onPress={() => setOutputFormat(fmt)}>
                <Text style={[styles.segmentText, outputFormat === fmt && styles.segmentTextActive]}>
                  {fmt.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
            {(['release', 'debug'] as const).map(mode => (
              <TouchableOpacity
                key={mode}
                style={[styles.segmentBtn, buildType === mode && styles.segmentBtnActive]}
                onPress={() => setBuildType(mode)}>
                <Text style={[styles.segmentText, buildType === mode && styles.segmentTextActive]}>
                  {mode.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Native C++ / NDK ABI Targets</Text>
          <View style={styles.segmentGroup}>
            {(
              [
                {id: 'arm64-v8a', label: 'arm64-v8a'},
                {id: 'armeabi-v7a,arm64-v8a', label: 'ARM 32+64'},
                {id: 'armeabi-v7a,arm64-v8a,x86_64', label: 'Universal'},
              ] as const
            ).map(abi => (
              <TouchableOpacity
                key={abi.id}
                style={[styles.segmentBtn, abiTargets === abi.id && styles.segmentBtnActive]}
                onPress={() => setAbiTargets(abi.id)}>
                <Text style={[styles.segmentText, abiTargets === abi.id && styles.segmentTextActive]}>
                  {abi.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>R8 / ProGuard Obfuscation & Shrinking</Text>
            <Switch value={minifyProguard} onValueChange={setMinifyProguard} />
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Metro RC4 JavaScript Obfuscation</Text>
            <Switch value={jsObfuscation} onValueChange={setJsObfuscation} />
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.secondaryBtn} onPress={handleSavePreset}>
              <BookmarkPlus size={16} color="#0F172A" />
              <Text style={styles.secondaryBtnText}>Save Preset</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, dispatching && styles.disabledBtn]}
              disabled={dispatching}
              onPress={handleDispatchRealBuild}>
              <Hammer size={16} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>
                {dispatching ? 'Dispatching...' : 'Build Real APK'}
              </Text>
            </TouchableOpacity>
          </View>

          {engineMessage && <Text style={styles.noticeText}>{engineMessage}</Text>}
        </View>

        {/* Saved Presets */}
        {profiles.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Synced Build Presets ({profiles.length})</Text>
            {profiles.map(p => (
              <TouchableOpacity
                key={p.id}
                style={styles.presetItem}
                onPress={() => {
                  setAppName(p.appName);
                  setApplicationId(p.applicationId);
                  setVersionName(p.versionName);
                  setVersionCode(String(p.versionCode));
                  setBuildType(p.buildType);
                  setOutputFormat(p.outputFormat);
                  setAbiTargets(p.abiTargets);
                  setMinifyProguard(p.minifyProguard);
                  setJsObfuscation(p.jsObfuscation);
                }}>
                <Text style={styles.presetTitle}>{p.appName}</Text>
                <Text style={styles.presetMeta}>
                  {p.applicationId} · v{p.versionName} ({p.versionCode}) · {p.outputFormat.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Real GitHub Actions Runs */}
        <View style={styles.card}>
          <View style={styles.runsHeader}>
            <Text style={styles.sectionTitle}>
              GitHub Actions Build Runs {engineConfigured === false ? '(Unconfigured)' : ''}
            </Text>
            <TouchableOpacity style={styles.refreshBtn} onPress={refreshEngineAndRuns}>
              <RefreshCw size={15} color="#0F172A" />
              <Text style={styles.refreshText}>Refresh</Text>
            </TouchableOpacity>
          </View>

          {loadingRuns ? (
            <ActivityIndicator size="small" color="#0F172A" />
          ) : runs.length === 0 ? (
            <Text style={styles.mutedText}>
              No compiler runs found yet.
            </Text>
          ) : (
            runs.map(run => (
              <View key={run.id} style={styles.runRow}>
                <View style={styles.runCopy}>
                  <Text style={styles.runTitle}>
                    #{run.runNumber} · {run.displayTitle}
                  </Text>
                  <Text style={styles.runMeta}>
                    Status: {run.status} · Conclusion: {run.conclusion || 'in progress'}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.linkBtn}
                  onPress={() => Linking.openURL(run.htmlUrl)}>
                  <ExternalLink size={16} color="#0F172A" />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#F8FAFC'},
  scrollInner: {alignItems: 'center', paddingVertical: 16},
  container: {width: '100%', gap: 16},
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 10,
  },
  title: {fontSize: 17, fontWeight: '700', color: '#0F172A'},
  subtitle: {fontSize: 13, color: '#64748B', lineHeight: 19},
  sectionTitle: {fontSize: 15, fontWeight: '600', color: '#0F172A'},
  label: {fontSize: 12, fontWeight: '600', color: '#334155', marginTop: 4},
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
  rowTwo: {flexDirection: 'row', gap: 10},
  halfCol: {flex: 1, gap: 4},
  segmentGroup: {flexDirection: 'row', flexWrap: 'wrap', gap: 6},
  segmentBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  segmentBtnActive: {backgroundColor: '#0F172A', borderColor: '#0F172A'},
  segmentText: {fontSize: 12, fontWeight: '600', color: '#475569'},
  segmentTextActive: {color: '#FFFFFF'},
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  switchLabel: {flex: 1, fontSize: 13, fontWeight: '500', color: '#0F172A', paddingRight: 10},
  actionsRow: {flexDirection: 'row', gap: 10, marginTop: 6},
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 6,
  },
  secondaryBtnText: {fontSize: 13, fontWeight: '600', color: '#0F172A'},
  primaryBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    gap: 6,
  },
  disabledBtn: {opacity: 0.5},
  primaryBtnText: {fontSize: 13, fontWeight: '600', color: '#FFFFFF'},
  noticeText: {fontSize: 12, color: '#2563EB', marginTop: 4},
  presetItem: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    gap: 2,
  },
  presetTitle: {fontSize: 14, fontWeight: '600', color: '#0F172A'},
  presetMeta: {fontSize: 12, color: '#64748B'},
  runsHeader: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  refreshText: {fontSize: 12, fontWeight: '600', color: '#0F172A'},
  mutedText: {fontSize: 13, color: '#64748B'},
  runRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    gap: 10,
  },
  runCopy: {flex: 1, gap: 2},
  runTitle: {fontSize: 13, fontWeight: '600', color: '#0F172A'},
  runMeta: {fontSize: 12, color: '#64748B'},
  linkBtn: {padding: 8, backgroundColor: '#F1F5F9', borderRadius: 8},
});
