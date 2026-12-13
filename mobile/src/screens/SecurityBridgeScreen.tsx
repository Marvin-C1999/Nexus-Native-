import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import {RefreshCw} from 'lucide-react-native';
import {
  SecurityBridge,
  IntegrityReport,
  RuntimeAbiInfo,
} from '../native/SecurityBridge';
import {useResponsiveLayout} from '../utils/responsive';

export function SecurityBridgeScreen() {
  const {horizontalPadding, maxContentWidth} = useResponsiveLayout();
  const [report, setReport] = useState<IntegrityReport | null>(null);
  const [abiInfo, setAbiInfo] = useState<RuntimeAbiInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function runNativeChecks() {
    setLoading(true);
    setError(null);
    try {
      const [integrity, abi] = await Promise.all([
        SecurityBridge.verifyAppIntegrity(),
        SecurityBridge.getRuntimeAbiInfo(),
      ]);
      setReport(integrity);
      setAbiInfo(abi);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Native bridge invocation failed.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runNativeChecks();
  }, []);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.scrollInner, {paddingHorizontal: horizontalPadding}]}>
      <View style={[styles.container, {maxWidth: maxContentWidth}]}>
        <View style={styles.headerRow}>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Native Security Bridge</Text>
            <Text style={styles.subtitle}>
              Direct Kotlin (Android) and Swift (iOS) binary verification over React Native bridge.
            </Text>
          </View>
          <TouchableOpacity
            style={styles.refreshBtn}
            disabled={loading}
            onPress={runNativeChecks}>
            <RefreshCw size={16} color="#0F172A" />
            <Text style={styles.refreshText}>{loading ? 'Checking...' : 'Re-verify'}</Text>
          </TouchableOpacity>
        </View>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {report && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Binary Integrity Posture</Text>
            <MetricRow label="Platform" value={report.platform.toUpperCase()} />
            <MetricRow label="Bundle Identifier" value={report.bundleId} />
            <MetricRow
              label="Tamper-Safe Verdict"
              value={report.tamperSafe ? 'Verified Clean' : 'Warning Flagged'}
            />
            <MetricRow
              label="Debugger Attached"
              value={report.debuggerAttached ? 'Detected' : 'None'}
            />
            <MetricRow
              label="Debuggable Build Flag"
              value={report.isDebuggableBuild ? 'Debug Build' : 'Release Hardened'}
            />
            <MetricRow
              label="Root / Jailbreak"
              value={report.rootedOrJailbroken ? 'Detected' : 'Not Detected'}
            />
            <MetricRow
              label="Emulator / Simulator"
              value={report.emulatorDetected ? 'Yes' : 'Physical Hardware'}
            />
            <MetricRow label="Signing SHA-256" value={report.signatureSha256} mono />
          </View>
        )}

        {abiInfo && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Native Runtime & ABI</Text>
            <MetricRow label="OS Version" value={abiInfo.osVersion} />
            <MetricRow label="App Version" value={`${abiInfo.appVersion} (${abiInfo.buildNumber})`} />
            <MetricRow label="Supported ABIs" value={abiInfo.supportedAbis.join(', ')} mono />
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function MetricRow({label, value, mono}: {label: string; value: string; mono?: boolean}) {
  return (
    <View style={styles.metricRow}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, mono && styles.monoValue]} numberOfLines={2}>
        {value}
      </Text>
    </View>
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
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerCopy: {
    flex: 1,
    minWidth: 220,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 14,
    minHeight: 42,
    gap: 6,
  },
  refreshText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 14,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 13,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 4,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    gap: 12,
  },
  metricLabel: {
    fontSize: 13,
    color: '#64748B',
  },
  metricValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  monoValue: {
    fontFamily: 'monospace',
    fontSize: 11,
  },
});
