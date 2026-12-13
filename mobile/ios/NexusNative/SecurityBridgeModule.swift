import Foundation
import UIKit
import UserNotifications
import Darwin

@objc(SecurityBridge)
class SecurityBridge: NSObject {

  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }

  @objc(verifyAppIntegrity:rejecter:)
  func verifyAppIntegrity(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let debuggerAttached = isDebuggerAttached()
    #if DEBUG
    let isDebuggableBuild = true
    #else
    let isDebuggableBuild = false
    #endif
    let jailbroken = isJailbroken()
    #if targetEnvironment(simulator)
    let emulatorDetected = true
    #else
    let emulatorDetected = false
    #endif

    let bundleId = Bundle.main.bundleIdentifier ?? "com.nexusnative.app"
    let formatter = ISO8601DateFormatter()

    resolve([
      "platform": "ios",
      "debuggerAttached": debuggerAttached,
      "isDebuggableBuild": isDebuggableBuild,
      "rootedOrJailbroken": jailbroken,
      "emulatorDetected": emulatorDetected,
      "signatureSha256": Bundle.main.appStoreReceiptURL?.lastPathComponent ?? "APPSTORE_SIGNED",
      "bundleId": bundleId,
      "tamperSafe": !debuggerAttached && !isDebuggableBuild && !jailbroken,
      "checkedAt": formatter.string(from: Date())
    ])
  }

  @objc(getRuntimeAbiInfo:rejecter:)
  func getRuntimeAbiInfo(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let info = Bundle.main.infoDictionary
    let version = info?["CFBundleShortVersionString"] as? String ?? "1.0.0"
    let build = info?["CFBundleVersion"] as? String ?? "1"
    var sysinfo = utsname()
    uname(&sysinfo)
    let machine = withUnsafePointer(to: &sysinfo.machine) {
      $0.withMemoryRebound(to: CChar.self, capacity: 1) { String(validatingUTF8: $0) ?? "arm64" }
    }

    resolve([
      "platform": "ios",
      "osVersion": "iOS \(UIDevice.current.systemVersion)",
      "supportedAbis": [machine],
      "appVersion": version,
      "buildNumber": build
    ])
  }

  @objc(triggerNativeNotification:body:channelId:resolver:rejecter:)
  func triggerNativeNotification(
    _ title: String,
    body: String,
    channelId: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    content.sound = .default
    content.threadIdentifier = channelId

    let identifier = "nexus_\(Int(Date().timeIntervalSince1970 * 1000))"
    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 0.2, repeats: false)
    let request = UNNotificationRequest(identifier: identifier, content: content, trigger: trigger)

    UNUserNotificationCenter.current().add(request) { error in
      if let error = error {
        reject("NOTIFICATION_DISPATCH_FAILED", error.localizedDescription, error)
      } else {
        resolve([
          "dispatched": true,
          "notificationId": identifier
        ])
      }
    }
  }

  private func isDebuggerAttached() -> Bool {
    var info = kinfo_proc()
    var mib: [Int32] = [CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid()]
    var size = MemoryLayout<kinfo_proc>.stride
    let result = sysctl(&mib, UInt32(mib.count), &info, &size, nil, 0)
    guard result == 0 else { return false }
    return (info.kp_proc.p_flag & P_TRACED) != 0
  }

  private func isJailbroken() -> Bool {
    #if targetEnvironment(simulator)
    return false
    #else
    let suspiciousPaths = [
      "/Applications/Cydia.app",
      "/Library/MobileSubstrate/MobileSubstrate.dylib",
      "/bin/bash",
      "/usr/sbin/sshd",
      "/etc/apt",
      "/private/var/lib/apt/"
    ]
    for path in suspiciousPaths where FileManager.default.fileExists(atPath: path) {
      return true
    }
    let testPath = "/private/nexus_jb_check.txt"
    do {
      try "check".write(toFile: testPath, atomically: true, encoding: .utf8)
      try FileManager.default.removeItem(atPath: testPath)
      return true
    } catch {
      return false
    }
    #endif
  }
}
