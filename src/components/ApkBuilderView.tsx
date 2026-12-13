import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  BookmarkPlus,
  Download,
  ExternalLink,
  Hammer,
  Package,
  RefreshCw,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';

interface BuildProfile {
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
  headBranch: string;
  displayTitle: string;
}

interface BuildArtifact {
  id: number;
  name: string;
  sizeInBytes: number;
  expired: boolean;
  createdAt: string;
}

interface ApkBuilderViewProps {
  uid: string;
}

export function ApkBuilderView({ uid }: ApkBuilderViewProps) {
  const [appName, setAppName] = useState('NexusNative');
  const [applicationId, setApplicationId] = useState('com.nexusnative.app');
  const [versionName, setVersionName] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState('1');
  const [buildType, setBuildType] = useState<'release' | 'debug'>('release');
  const [outputFormat, setOutputFormat] = useState<'apk' | 'aab' | 'both'>('apk');
  const [abiTargets, setAbiTargets] =
    useState<BuildProfile['abiTargets']>('armeabi-v7a,arm64-v8a');
  const [minifyProguard, setMinifyProguard] = useState(true);
  const [jsObfuscation, setJsObfuscation] = useState(true);

  const [profiles, setProfiles] = useState<BuildProfile[]>([]);
  const [engineStatus, setEngineStatus] = useState<{
    configured: boolean;
    owner: string | null;
    repo: string | null;
    branch: string;
  } | null>(null);
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [artifactsByRun, setArtifactsByRun] = useState<Record<number, BuildArtifact[]>>({});
  const [loadingRuns, setLoadingRuns] = useState(false);
  const [dispatching, setDispatching] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const path = 'buildProfiles';
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(20));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setProfiles(snap.docs.map((d) => d.data() as BuildProfile));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path),
    );
    return unsub;
  }, [uid]);

  async function refreshEngine() {
    setLoadingRuns(true);
    try {
      const statusRes = await fetch('/api/builds/status');
      const statusJson = (await statusRes.json()) as {
        configured: boolean;
        owner: string | null;
        repo: string | null;
        branch: string;
      };
      setEngineStatus(statusJson);

      if (!statusJson.configured) {
        setRuns([]);
        return;
      }

      const runsRes = await fetch('/api/builds/runs');
      const runsJson = (await runsRes.json()) as { runs?: WorkflowRun[]; error?: string };
      if (!runsRes.ok) {
        setFeedback({ type: 'error', text: runsJson.error || 'Failed to fetch runs.' });
        return;
      }
      setRuns(runsJson.runs || []);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to reach /api/builds server.',
      });
    } finally {
      setLoadingRuns(false);
    }
  }

  useEffect(() => {
    refreshEngine();
  }, []);

  async function loadArtifacts(runId: number) {
    try {
      const res = await fetch(`/api/builds/runs/${runId}/artifacts`);
      const data = (await res.json()) as { artifacts?: BuildArtifact[]; error?: string };
      if (res.ok && data.artifacts) {
        setArtifactsByRun((prev) => ({ ...prev, [runId]: data.artifacts || [] }));
      }
    } catch {
      // Ignore transient artifact lookup failure
    }
  }

  async function handleSavePreset() {
    setFeedback(null);
    const parsedCode = Math.max(1, parseInt(versionCode, 10) || 1);
    const id = `preset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `buildProfiles/${id}`;
    try {
      await setDoc(doc(db, 'buildProfiles', id), {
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
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setFeedback({ type: 'info', text: 'Build preset saved and synced to mobile.' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  async function handleDispatchBuild(e: React.FormEvent) {
    e.preventDefault();
    if (dispatching) return;
    setDispatching(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/builds/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
      const data = (await res.json()) as { dispatched?: boolean; error?: string; ref?: string };
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: data.error || 'GitHub Actions build dispatch rejected.',
        });
        return;
      }
      setFeedback({
        type: 'info',
        text: `Dispatched real Gradle + NDK APK compilation on branch ${data.ref}.`,
      });
      setTimeout(refreshEngine, 2500);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to dispatch build.',
      });
    } finally {
      setDispatching(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Android Studio APK Compiler
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Configure custom package IDs, multi-ABI C++ NDK slices, R8/ProGuard hardening, and Hermes JS obfuscation, then dispatch real Gradle builds to GitHub Actions runners.
          </p>
        </div>
        <button
          type="button"
          onClick={refreshEngine}
          disabled={loadingRuns}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingRuns ? 'animate-spin' : ''}`} />
          <span>Refresh Runs</span>
        </button>
      </div>

      {engineStatus && !engineStatus.configured && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-1.5">
          <div className="text-sm font-semibold text-amber-900">
            GitHub Actions Build Engine Secrets Required
          </div>
          <p className="text-sm text-amber-800">
            No builds are simulated. To dispatch real Android Studio / Gradle compilations from this screen or the Android APK, configure <code className="font-mono text-xs bg-amber-100 px-1 py-0.5 rounded">GITHUB_TOKEN</code>, <code className="font-mono text-xs bg-amber-100 px-1 py-0.5 rounded">GITHUB_OWNER</code>, and <code className="font-mono text-xs bg-amber-100 px-1 py-0.5 rounded">GITHUB_REPO</code> in your server environment Secrets.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleDispatchBuild}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                App Display Name
              </label>
              <input
                type="text"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                maxLength={60}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                Application ID (Package Name)
              </label>
              <input
                type="text"
                value={applicationId}
                onChange={(e) => setApplicationId(e.target.value)}
                maxLength={120}
                required
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                Version Name
              </label>
              <input
                type="text"
                value={versionName}
                onChange={(e) => setVersionName(e.target.value)}
                maxLength={30}
                required
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                Version Code
              </label>
              <input
                type="number"
                min={1}
                max={99999999}
                value={versionCode}
                onChange={(e) => setVersionCode(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700">
                Output Artifact
              </span>
              <div className="inline-flex p-1 bg-slate-100 rounded-lg gap-1">
                {(['apk', 'aab', 'both'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setOutputFormat(fmt)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      outputFormat === fmt
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {fmt.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700">
                Build Variant
              </span>
              <div className="inline-flex p-1 bg-slate-100 rounded-lg gap-1">
                {(['release', 'debug'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setBuildType(mode)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      buildType === mode
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode.charAt(0).toUpperCase() + mode.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-700">
              Native C++ NDK ABI Slices (libnexus_shield.so + Hermes)
            </span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'arm64-v8a', label: 'arm64-v8a (Modern 64-bit)' },
                  { id: 'armeabi-v7a,arm64-v8a', label: 'ARM 32 + 64-bit' },
                  { id: 'armeabi-v7a,arm64-v8a,x86_64', label: 'Universal Fat APK' },
                ] as const
              ).map((abi) => (
                <button
                  key={abi.id}
                  type="button"
                  onClick={() => setAbiTargets(abi.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    abiTargets === abi.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {abi.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-sm text-slate-700">
                R8 / ProGuard full-mode minification & resource shrinking
              </span>
              <input
                type="checkbox"
                checked={minifyProguard}
                onChange={(e) => setMinifyProguard(e.target.checked)}
                className="h-4 w-4 accent-slate-900"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-sm text-slate-700">
                Metro RC4 JavaScript string & control-flow obfuscation
              </span>
              <input
                type="checkbox"
                checked={jsObfuscation}
                onChange={(e) => setJsObfuscation(e.target.checked)}
                className="h-4 w-4 accent-slate-900"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleSavePreset}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-slate-300 text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors"
            >
              <BookmarkPlus className="w-4 h-4" />
              <span>Save Preset</span>
            </button>
            <button
              type="submit"
              disabled={dispatching}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              <Hammer className="w-4 h-4" />
              <span>{dispatching ? 'Dispatching...' : 'Compile Real APK'}</span>
            </button>
          </div>

          {feedback && (
            <p
              className={`text-xs font-medium ${
                feedback.type === 'error' ? 'text-red-600' : 'text-emerald-700'
              }`}
            >
              {feedback.text}
            </p>
          )}
        </form>

        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Synced Build Presets ({profiles.length})
            </h3>
            {profiles.length === 0 ? (
              <p className="text-sm text-slate-500">
                Save a configuration to sync presets across your Android, iOS, and Web clients.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {profiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setAppName(p.appName);
                      setApplicationId(p.applicationId);
                      setVersionName(p.versionName);
                      setVersionCode(String(p.versionCode));
                      setBuildType(p.buildType);
                      setOutputFormat(p.outputFormat);
                      setAbiTargets(p.abiTargets);
                      setMinifyProguard(p.minifyProguard);
                      setJsObfuscation(p.jsObfuscation);
                    }}
                    className="w-full py-2.5 text-left hover:bg-slate-50 rounded-lg px-2 transition-colors"
                  >
                    <div className="text-sm font-semibold text-slate-900">
                      {p.appName}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      {p.applicationId} · v{p.versionName} ({p.versionCode}) · {p.outputFormat.toUpperCase()}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                GitHub Actions Compiler Runs
              </h3>
              {engineStatus?.configured && (
                <span className="text-xs font-mono text-slate-500">
                  {engineStatus.owner}/{engineStatus.repo}
                </span>
              )}
            </div>

            {runs.length === 0 ? (
              <p className="text-sm text-slate-500">
                {engineStatus?.configured
                  ? 'No workflow runs found for apk-studio-builder.yml yet.'
                  : 'Waiting for GitHub server secrets to display live compiler runs.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {runs.map((run) => (
                  <div key={run.id} className="py-3 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          #{run.runNumber} · {run.displayTitle}
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {run.status} · {run.conclusion || 'running'} · {run.headBranch}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => loadArtifacts(run.id)}
                          className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 rounded-md text-slate-800"
                        >
                          Artifacts
                        </button>
                        <a
                          href={run.htmlUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="Open GitHub Actions run"
                          className="p-1.5 text-slate-500 hover:text-slate-900 bg-slate-100 rounded-md"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>

                    {artifactsByRun[run.id] && (
                      <div className="pl-2 space-y-1.5">
                        {artifactsByRun[run.id].length === 0 ? (
                          <div className="text-xs text-slate-500">No artifacts uploaded yet.</div>
                        ) : (
                          artifactsByRun[run.id].map((art) => (
                            <a
                              key={art.id}
                              href={`/api/builds/artifacts/${art.id}/download`}
                              className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs hover:bg-slate-100"
                            >
                              <span className="inline-flex items-center gap-1.5 font-mono text-slate-900 truncate">
                                <Package className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                {art.name}
                              </span>
                              <span className="inline-flex items-center gap-1 font-medium text-slate-700 shrink-0 tabular-nums">
                                {(art.sizeInBytes / (1024 * 1024)).toFixed(1)} MB
                                <Download className="w-3.5 h-3.5" />
                              </span>
                            </a>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
