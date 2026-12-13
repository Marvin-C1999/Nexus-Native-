#include <jni.h>
#include <fstream>
#include <string>
#include <unistd.h>

namespace {

bool checkTracerPidAttached() {
    std::ifstream statusFile("/proc/self/status");
    if (!statusFile.is_open()) {
        return false;
    }
    std::string line;
    while (std::getline(statusFile, line)) {
        if (line.rfind("TracerPid:", 0) == 0) {
            std::string val = line.substr(10);
            size_t firstDigit = val.find_first_not_of(" \t");
            if (firstDigit != std::string::npos) {
                int pid = std::stoi(val.substr(firstDigit));
                return pid > 0;
            }
        }
    }
    return false;
}

std::string compiledAbi() {
#if defined(__aarch64__)
    return "arm64-v8a";
#elif defined(__arm__)
    return "armeabi-v7a";
#elif defined(__x86_64__)
    return "x86_64";
#elif defined(__i386__)
    return "x86";
#else
    return "unknown";
#endif
}

}  // namespace

extern "C" JNIEXPORT jboolean JNICALL
Java_com_nexusnative_app_SecurityBridgeModule_nativeIsPtraceAttached(
    JNIEnv* /* env */,
    jobject /* thiz */) {
    return checkTracerPidAttached() ? JNI_TRUE : JNI_FALSE;
}

extern "C" JNIEXPORT jstring JNICALL
Java_com_nexusnative_app_SecurityBridgeModule_nativeGetCompiledAbi(
    JNIEnv* env,
    jobject /* thiz */) {
    std::string abi = compiledAbi();
    return env->NewStringUTF(abi.c_str());
}
