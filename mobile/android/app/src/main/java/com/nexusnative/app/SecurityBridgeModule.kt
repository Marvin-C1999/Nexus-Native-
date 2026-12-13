package com.nexusnative.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Debug
import androidx.core.app.NotificationCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

class SecurityBridgeModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        private var nativeLibLoaded = false
        init {
            try {
                System.loadLibrary("nexus_shield")
                nativeLibLoaded = true
            } catch (_: UnsatisfiedLinkError) {
                nativeLibLoaded = false
            }
        }
    }

    private external fun nativeIsPtraceAttached(): Boolean
    private external fun nativeGetCompiledAbi(): String

    override fun getName(): String = "SecurityBridge"

    @ReactMethod
    fun verifyAppIntegrity(promise: Promise) {
        try {
            val ptraceAttached = if (nativeLibLoaded) nativeIsPtraceAttached() else false
            val debuggerAttached = Debug.isDebuggerConnected() || Debug.waitingForDebugger() || ptraceAttached
            val isDebuggableBuild = (reactContext.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0
            val rooted = detectRootBinary() || (Build.TAGS != null && Build.TAGS.contains("test-keys"))
            val emulator = detectEmulator()
            val signatureSha256 = getSigningCertSha256()

            val report = Arguments.createMap().apply {
                putString("platform", "android")
                putBoolean("debuggerAttached", debuggerAttached)
                putBoolean("isDebuggableBuild", isDebuggableBuild)
                putBoolean("rootedOrJailbroken", rooted)
                putBoolean("emulatorDetected", emulator)
                putString("signatureSha256", signatureSha256)
                putString("bundleId", reactContext.packageName)
                putBoolean("tamperSafe", !debuggerAttached && !isDebuggableBuild && !rooted)
                putString("checkedAt", isoTimestampNow())
            }
            promise.resolve(report)
        } catch (e: Exception) {
            promise.reject("INTEGRITY_CHECK_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun getRuntimeAbiInfo(promise: Promise) {
        try {
            val pkgInfo = reactContext.packageManager.getPackageInfo(reactContext.packageName, 0)
            val versionCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                pkgInfo.longVersionCode.toString()
            } else {
                @Suppress("DEPRECATION")
                pkgInfo.versionCode.toString()
            }
            val abiArray = Arguments.createArray().apply {
                Build.SUPPORTED_ABIS.forEach { pushString(it) }
            }
            val info = Arguments.createMap().apply {
                putString("platform", "android")
                putString("osVersion", "Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})")
                putArray("supportedAbis", abiArray)
                putString("appVersion", pkgInfo.versionName ?: "1.0.0")
                putString("buildNumber", versionCode)
            }
            promise.resolve(info)
        } catch (e: Exception) {
            promise.reject("ABI_INFO_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun triggerNativeNotification(title: String, body: String, channelId: String, promise: Promise) {
        try {
            val resolvedChannel = "nexus_${channelId}_channel"
            val manager = reactContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val channel = NotificationChannel(
                    resolvedChannel,
                    "NexusNative ${channelId.replaceFirstChar { it.uppercase() }} Alerts",
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = "Real-time Firebase sync and security notifications"
                    enableVibration(true)
                }
                manager.createNotificationChannel(channel)
            }

            val notificationId = (System.currentTimeMillis() % Int.MAX_VALUE).toInt()
            val notification = NotificationCompat.Builder(reactContext, resolvedChannel)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle(title)
                .setContentText(body)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .build()

            manager.notify(notificationId, notification)

            val result = Arguments.createMap().apply {
                putBoolean("dispatched", true)
                putString("notificationId", notificationId.toString())
            }
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("NOTIFICATION_DISPATCH_FAILED", e.message, e)
        }
    }

    private fun detectRootBinary(): Boolean {
        val paths = arrayOf(
            "/system/app/Superuser.apk",
            "/sbin/su",
            "/system/bin/su",
            "/system/xbin/su",
            "/data/local/xbin/su",
            "/data/local/bin/su",
            "/system/sd/xbin/su",
            "/system/bin/failsafe/su",
            "/data/local/su",
            "/su/bin/su"
        )
        return paths.any { File(it).exists() }
    }

    private fun detectEmulator(): Boolean {
        return (Build.FINGERPRINT.startsWith("generic")
            || Build.FINGERPRINT.startsWith("unknown")
            || Build.MODEL.contains("google_sdk")
            || Build.MODEL.contains("Emulator")
            || Build.MODEL.contains("Android SDK built for x86")
            || Build.MANUFACTURER.contains("Genymotion")
            || Build.HARDWARE.contains("goldfish")
            || Build.HARDWARE.contains("ranchu"))
    }

    private fun getSigningCertSha256(): String {
        val pm = reactContext.packageManager
        val signatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val info = pm.getPackageInfo(reactContext.packageName, PackageManager.GET_SIGNING_CERTIFICATES)
            info.signingInfo?.apkContentsSigners
        } else {
            @Suppress("DEPRECATION")
            pm.getPackageInfo(reactContext.packageName, PackageManager.GET_SIGNATURES).signatures
        }
        val firstCert = signatures?.firstOrNull()?.toByteArray() ?: return "UNAVAILABLE"
        val digest = MessageDigest.getInstance("SHA-256").digest(firstCert)
        return digest.joinToString(":") { "%02X".format(it) }
    }

    private fun isoTimestampNow(): String {
        val formatter = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US)
        formatter.timeZone = TimeZone.getTimeZone("UTC")
        return formatter.format(Date())
    }
}
