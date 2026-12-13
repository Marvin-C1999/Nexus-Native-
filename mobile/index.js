import 'react-native-gesture-handler';
import {AppRegistry} from 'react-native';
import messaging from '@react-native-firebase/messaging';
import App from './App';
import {name as appName} from './app.json';

// Register background/quit-state FCM handler at the root entry point
messaging().setBackgroundMessageHandler(async remoteMessage => {
  if (__DEV__) {
    console.log('FCM background message received:', remoteMessage.messageId);
  }
});

AppRegistry.registerComponent(appName, () => App);
