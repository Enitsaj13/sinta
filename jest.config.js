module.exports = {
  preset: 'jest-expo',
  transformIgnorePatterns: [
    'node_modules/(?!(?:.pnpm/|(?:jest-)?react-native(?:-|/)|@react-native/|@expo/|expo(?:-|/)|@testing-library/|test-renderer/))',
  ],
}
