import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'TP SANTANA',
  slug: 'tp-santana',
  scheme: 'tpsantana',
  version: '1.0.0',
  orientation: 'default',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  newArchEnabled: true,
  splash: {
    image: './assets/splash-icon.png',
    backgroundColor: '#0A0B0F',
    resizeMode: 'contain',
  },
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.fernandosantana20.tpsantana',
    buildNumber: '1',
    requireFullScreen: false,
    infoPlist: {
      NSCameraUsageDescription:
        'O TP SANTANA precisa de acesso à câmera para gravar seus vídeos enquanto exibe o teleprompter sobreposto.',
      NSMicrophoneUsageDescription:
        'O TP SANTANA precisa do microfone para reconhecer sua fala em tempo real e gravar o áudio dos seus vídeos.',
      NSSpeechRecognitionUsageDescription:
        'O TP SANTANA usa o reconhecimento de fala da Apple para sincronizar o roteiro palavra por palavra com a sua leitura.',
      NSPhotoLibraryUsageDescription:
        'O TP SANTANA precisa de acesso à galeria para salvar seus vídeos gravados.',
      NSPhotoLibraryAddUsageDescription:
        'O TP SANTANA precisa de permissão para salvar seus vídeos gravados na galeria de fotos.',
      UIBackgroundModes: [],
    },
  },
  android: {
    package: 'com.santana.tpsantana',
    versionCode: 1,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#0A0B0F',
    },
    permissions: [
      'android.permission.CAMERA',
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_MEDIA_VIDEO',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ],
  },
  plugins: [
    'expo-router',
    'expo-sqlite',
    'expo-video',
    [
      'expo-camera',
      {
        cameraPermission:
          'O TP SANTANA precisa da câmera para gravar vídeos com o teleprompter.',
        microphonePermission:
          'O TP SANTANA precisa do microfone para gravar áudio e sincronizar a leitura por voz.',
        recordAudioAndroid: true,
      },
    ],
    [
      'expo-media-library',
      {
        photosPermission: 'Permite salvar e visualizar vídeos gravados na galeria.',
        savePhotosPermission: 'Permite salvar vídeos gravados na galeria do aparelho.',
        isAccessMediaLocationEnabled: false,
      },
    ],
    [
      'expo-speech-recognition',
      {
        microphonePermission:
          'O TP SANTANA usa o microfone para acompanhar sua leitura palavra por palavra.',
        speechRecognitionPermission:
          'O TP SANTANA usa o reconhecimento de fala nativo para sincronizar o roteiro com sua voz.',
        androidSpeechServicePackages: ['com.google.android.googlequicksearchbox'],
      },
    ],
    [
      'expo-screen-orientation',
      {
        initialOrientation: 'DEFAULT',
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
    ...(process.env.EAS_PROJECT_ID
      ? { eas: { projectId: process.env.EAS_PROJECT_ID } }
      : {}),
  },
});
