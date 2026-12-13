# R8 / ProGuard Production Hardening Rules for NexusNative
-optimizationpasses 5
-allowaccessmodification
-repackageclasses 'o'
-overloadaggressively
-useuniqueclassmembernames
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Strip all verbose logging in release builds to harden against reverse engineering
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
    public static int i(...);
    public static int w(...);
    public static int e(...);
}

# Keep Native Bridge entrypoints invoked via React Native reflection
-keep class com.nexusnative.app.SecurityBridgeModule {
    public *;
}
-keep class com.nexusnative.app.SecurityBridgePackage {
    public *;
}
-keepclassmembers class * extends com.facebook.react.bridge.ReactContextBaseJavaModule {
    @com.facebook.react.bridge.ReactMethod <methods>;
}

# React Native & Hermes
-keep,allowobfuscation @interface com.facebook.proguard.annotations.DoNotStrip
-keep,allowobfuscation @interface com.facebook.proguard.annotations.KeepGettersAndSetters
-keep @com.facebook.proguard.annotations.DoNotStrip class *
-keepclassmembers class * {
    @com.facebook.proguard.annotations.DoNotStrip *;
}
-keep class com.facebook.hermes.unicode.** { *; }
-keep class com.facebook.jni.** { *; }

# Firebase & Google Play Services
-keepattributes Signature
-keepattributes *Annotation*
-dontwarn com.google.firebase.**
-keep class com.google.firebase.** { *; }
