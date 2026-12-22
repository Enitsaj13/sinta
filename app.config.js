module.exports = {
  name: 'Sinta',
  slug: 'sinta',
  version: '0.1.0',
  scheme: 'sinta',
  icon: './assets/icon.png',
  platforms: ['ios'],
  orientation: 'portrait',
  ios: {
    deploymentTarget: '17.0',
    supportsTablet: false,
    bundleIdentifier: process.env.SINTA_BUNDLE_ID || 'com.antinho.sinta',
    ...(process.env.SINTA_TEAM_ID && {
      appleTeamId: process.env.SINTA_TEAM_ID,
    }),
    infoPlist: {
      NSCameraUsageDescription:
        'Use the front or rear camera for your photobooth strip. Photos are processed on this iPhone.',
      NSPhotoLibraryAddUsageDescription:
        'Save your finished Sinta strip to Photos.',
    },
  },
  plugins: [
    'expo-router',
    [
      'expo-dev-client',
      { toolsButton: false, showMenuAtLaunch: false, skipOnboarding: true },
    ],
    'expo-status-bar',
    './plugins/with-sinta-purchases',
    [
      'expo-font',
      {
        fonts: [
          './assets/fonts/DMSans-Regular.ttf',
          './assets/fonts/DMSans-Bold.ttf',
          './assets/fonts/PlayfairDisplay-BoldItalic.ttf',
          './assets/fonts/PlayfairDisplay-Italic.ttf',
          './assets/fonts/PlayfairDisplay-Regular.ttf',
        ],
      },
    ],
  ],
  expo: {
    extra: {
      eas: {
        projectId: '1c9d6f66-9c9a-41fa-b13b-d6dcf2517dc9',
      },
    },
  },
};
