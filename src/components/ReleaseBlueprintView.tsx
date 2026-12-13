import React, { useState } from 'react';
import { Shield, Smartphone, GitBranch, Store, CheckCircle2, Copy, Check } from 'lucide-react';

const GITHUB_SECRETS = [
  {
    name: 'ANDROID_KEYSTORE_BASE64',
    platform: 'Android Release Signing',
    usage: 'Base64-encoded upload keystore (.jks/.keystore) decoded in GitHub Actions to sign app-release.apk and app-release.aab.',
  },
  {
    name: 'ANDROID_KEYSTORE_PASSWORD / ALIAS / KEY_PASSWORD',
    platform: 'Android Release Signing',
    usage: 'Credentials read by mobile/android/app/build.gradle signingConfigs.release.',
  },
  {
    name: 'GOOGLE_SERVICES_JSON_BASE64',
    platform: 'Firebase Android + FCM',
    usage: 'Your Android Firebase app configuration file for project celestial-nuance-pg33w (com.nexusnative.app).',
  },
  {
    name: 'PLAY_STORE_SERVICE_ACCOUNT_JSON',
    platform: 'Google Play Console',
    usage: 'Service account key used by Fastlane supply to upload app-release.aab and ProGuard mapping.txt.',
  },
  {
    name: 'ASC_KEY_ID / ASC_ISSUER_ID / APP_STORE_CONNECT_API_KEY_BASE64',
    platform: 'Apple App Store Connect',
    usage: 'App Store Connect API .p8 key for Fastlane IPA signing and TestFlight / App Store upload.',
  },
  {
    name: 'GOOGLE_SERVICE_INFO_PLIST_BASE64',
    platform: 'Firebase iOS + APNs',
    usage: 'Your iOS Firebase configuration plist decoded into mobile/ios/NexusNative/GoogleService-Info.plist.',
  },
];

const NATIVE_MODULES = [
  {
    file: 'mobile/android/app/src/main/java/com/nexusnative/app/SecurityBridgeModule.kt',
    summary: 'Kotlin @ReactMethod bridge inspecting APK signing SHA-256 certificates, Debug.isDebuggerConnected(), su root binaries, emulator flags, and dispatching NotificationChannel alerts.',
  },
  {
    file: 'mobile/ios/NexusNative/SecurityBridgeModule.swift',
    summary: 'Swift RCT_EXTERN_MODULE checking sysctl P_TRACED debugger flags, jailbreak filesystem paths, bundle integrity, and UNUserNotificationCenter local notifications.',
  },
  {
    file: 'mobile/android/app/proguard-rules.pro',
    summary: 'R8 full-mode shrinking, -repackageclasses obfuscation, 5 optimization passes, and android.util.Log stripping for release APKs.',
  },
  {
    file: 'mobile/metro.config.js',
    summary: 'Release-only obfuscator-io-metro-plugin (RC4 string encryption, control-flow flattening, self-defending JS) layered beneath Hermes bytecode.',
  },
];

export function ReleaseBlueprintView() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  function copyText(key: string, value: string) {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">
          Bare React Native Build, Security & Store Pipeline
        </h2>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">
          The native Android and iOS project lives under <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">mobile/</code> with GitHub Actions workflows in <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">.github/workflows/</code>. Push this repository to GitHub to compile signed APKs, AABs, and iOS IPAs.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Smartphone className="w-4 h-4 text-slate-700" />
            <span>Bare React Native Architecture</span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            React Native 0.76.6 with New Architecture (Fabric & TurboModules), Hermes bytecode, Gesture Handler, and Reanimated 3—zero Expo dependencies.
          </p>
          <div className="text-xs text-slate-500">
            Android minSdk 24 / targetSdk 35 · iOS 15.1+
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Shield className="w-4 h-4 text-slate-700" />
            <span>Binary & Code Hardening</span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            R8/ProGuard minification and resource shrinking, TLS-only network security config, JS RC4 obfuscation, and native anti-tamper bridge checks.
          </p>
          <div className="text-xs text-slate-500">
            R8 full mode · allowBackup=false · cleartextTraffic=false
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <GitBranch className="w-4 h-4 text-slate-700" />
            <span>Automated GitHub Actions CI/CD</span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            <code className="text-xs font-mono">android-release.yml</code> compiles release APK/AAB on Ubuntu; <code className="text-xs font-mono">ios-release.yml</code> generates Xcode projects via XcodeGen and builds on macOS 14.
          </p>
          <div className="text-xs text-slate-500">
            Artifacts: app-release.apk · app-release.aab · mapping.txt · NexusNative.ipa
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Store className="w-4 h-4 text-slate-700" />
            <span>Play Store & App Store Fastlane</span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Configured lanes in <code className="text-xs font-mono">mobile/fastlane/Fastfile</code> upload signed AABs to Google Play internal track and IPAs to TestFlight / App Store Connect.
          </p>
          <div className="text-xs text-slate-500">
            Package ID: com.nexusnative.app
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <h3 className="text-base font-semibold text-slate-900">
          Native Bridge & Hardening Files Included
        </h3>
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {NATIVE_MODULES.map((mod) => (
            <div key={mod.file} className="p-4 space-y-1">
              <div className="flex items-center justify-between gap-3">
                <code className="text-xs font-mono font-medium text-slate-900 break-all">
                  {mod.file}
                </code>
                <button
                  type="button"
                  onClick={() => copyText(mod.file, mod.file)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 rounded-md"
                >
                  {copiedKey === mod.file ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Path</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-sm text-slate-600">{mod.summary}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-base font-semibold text-slate-900">
          GitHub Repository Secrets Checklist
        </h3>
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {GITHUB_SECRETS.map((secret) => (
            <div key={secret.name} className="p-4 flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-slate-400 mt-1 shrink-0" />
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <code className="text-xs font-mono font-semibold text-slate-900">
                    {secret.name}
                  </code>
                  <span className="text-xs text-slate-500">· {secret.platform}</span>
                </div>
                <p className="text-sm text-slate-600">{secret.usage}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
