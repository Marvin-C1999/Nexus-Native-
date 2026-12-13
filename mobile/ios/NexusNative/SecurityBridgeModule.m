#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(SecurityBridge, NSObject)

RCT_EXTERN_METHOD(verifyAppIntegrity:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(getRuntimeAbiInfo:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(triggerNativeNotification:(NSString *)title
                  body:(NSString *)body
                  channelId:(NSString *)channelId
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

@end
