# NexusNative — Bare React Native (Android & iOS)

## Project Structure
- `src/` — Shared TypeScript React Native screens, responsive layout hook, Sidebar Navigation Drawer, Firebase sync, and Native SecurityBridge client.
- `android/` — Bare Android Gradle project with R8/ProGuard hardening (`proguard-rules.pro`), TLS-only `network_security_config.xml`, and Kotlin `SecurityBridgeModule.kt`.
- `ios/` — Bare iOS project (`project.yml`, `Podfile`, Swift `SecurityBridgeModule.swift` + `AppDelegate.swift`).
- `fastlane/` — Automated Google Play Store (`supply`) and Apple App Store Connect (`upload_to_app_store` / `upload_to_testflight`) lanes.
- `../.github/workflows/` — GitHub Actions CI/CD workflows that compile the signed `.apk`, `.aab`, and `.ipa` binaries.

## Required GitHub Repository Secrets for Production Release
### Android (APK / AAB / Play Store)
1. `ANDROID_KEYSTORE_BASE64`: Base64 of your upload `.jks`/`.keystore` (`base64 -w0 release.keystore`).
2. `ANDROID_KEYSTORE_PASSWORD`: Keystore password.
3. `ANDROID_KEY_ALIAS`: Signing key alias.
4. `ANDROID_KEY_PASSWORD`: Signing key password.
5. `GOOGLE_SERVICES_JSON_BASE64`: Base64 of your Android `google-services.json` from Firebase Console (for project `celestial-nuance-pg33w`, package `com.nexusnative.app`).
6. `PLAY_STORE_SERVICE_ACCOUNT_JSON`: Google Play Console service account JSON key for automated AAB upload.

### iOS (IPA / App Store Connect)
1. `GOOGLE_SERVICE_INFO_PLIST_BASE64`: Base64 of `GoogleService-Info.plist` for bundle ID `com.nexusnative.app`.
2. `ASC_KEY_ID`, `ASC_ISSUER_ID`, `APP_STORE_CONNECT_API_KEY_BASE64`: App Store Connect API `.p8` key credentials.
3. `MATCH_GIT_URL`, `MATCH_PASSWORD`: Fastlane Match private certificates repo for App Store distribution signing.
