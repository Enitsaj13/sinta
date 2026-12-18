module.exports = {
  name: 'Sinta',
  slug: 'sinta',
  version: '0.1.0',
  scheme: 'sinta',
  platforms: ['ios'],
  orientation: 'portrait',
  ios: {
    supportsTablet: false,
    bundleIdentifier: process.env.SINTA_BUNDLE_ID || 'com.antinho.sinta',
    ...(process.env.SINTA_TEAM_ID && { appleTeamId: process.env.SINTA_TEAM_ID }),
    infoPlist: {
      NSCameraUsageDescription:
        'Use the front camera for your photobooth strip. Photos are processed on this iPhone.',
      NSPhotoLibraryAddUsageDescription: 'Save your finished Sinta strip to Photos.',
    },
  },
  plugins: [
    'expo-router',
    'expo-dev-client',
    'expo-status-bar',
    [
      'expo-font',
      {
        fonts: [
          './assets/fonts/DMSans-Regular.ttf',
          './assets/fonts/DMSans-Bold.ttf',
          './assets/fonts/PlayfairDisplay-BoldItalic.ttf',
        ],
      },
    ],
  ],
}
