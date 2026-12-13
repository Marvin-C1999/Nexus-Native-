import {NativeModules, Platform} from 'react-native';

export interface IntegrityReport {
  platform: 'android' | 'ios';
  debuggerAttached: boolean;
  isDebuggableBuild: boolean;
  rootedOrJailbroken: boolean;
  emulatorDetected: boolean;
  signatureSha256: string;
  bundleId: string;
  tamperSafe: boolean;
  checkedAt: string;
}

export interface RuntimeAbiInfo {
  platform: string;
  osVersion: string;
  supportedAbis: string[];
  appVersion: string;
  buildNumber: string;
}

interface SecurityBridgeNativeInterface {
  verifyAppIntegrity(): Promise<IntegrityReport>;
  getRuntimeAbiInfo(): Promise<RuntimeAbiInfo>;
  triggerNativeNotification(
    title: string,
    body: string,
    channelId: string,
  ): Promise<{dispatched: boolean; notificationId: string}>;
}

const NativeSecurityBridge = NativeModules.SecurityBridge as
  | SecurityBridgeNativeInterface
  | undefined;

function assertBridgeAvailable(): SecurityBridgeNativeInterface {
  if (!NativeSecurityBridge) {
    throw new Error(
      `Native SecurityBridge module is not linked on ${Platform.OS}. Rebuild the native binary via Gradle or Xcode.`,
    );
  }
  return NativeSecurityBridge;
}

export const SecurityBridge = {
  async verifyAppIntegrity(): Promise<IntegrityReport> {
    return assertBridgeAvailable().verifyAppIntegrity();
  },

  async getRuntimeAbiInfo(): Promise<RuntimeAbiInfo> {
    return assertBridgeAvailable().getRuntimeAbiInfo();
  },

  async triggerNativeNotification(
    title: string,
    body: string,
    channelId: 'sync' | 'security' | 'release' = 'sync',
  ): Promise<{dispatched: boolean; notificationId: string}> {
    return assertBridgeAvailable().triggerNativeNotification(title, body, channelId);
  },
};
