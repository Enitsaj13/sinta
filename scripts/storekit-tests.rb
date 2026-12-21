# Create an isolated simulator test host. The Expo project and real app are untouched.
require 'xcodeproj'
require 'fileutils'
Dir.chdir(File.expand_path('..', __dir__))
FileUtils.mkdir_p('.expo')
project = Xcodeproj::Project.new('.expo/SintaStoreHost.xcodeproj')
app = project.new_target(:application, 'SintaStoreHost', :ios, '17.0')
tests = project.new_target(:unit_test_bundle, 'PurchaseTests', :ios, '17.0')
tests.add_dependency(app)
[app, tests].each do |target|
  target.build_configurations.each do |configuration|
    config = configuration.build_settings
    config['PRODUCT_BUNDLE_IDENTIFIER'] = "com.antinho.sinta.tests.#{target.name}"
    config['SWIFT_VERSION'] = '5.0'
    config['GENERATE_INFOPLIST_FILE'] = 'YES'
    config['ENABLE_TESTABILITY'] = 'YES'
    config['TARGETED_DEVICE_FAMILY'] = '1'
    config['INFOPLIST_KEY_UILaunchScreen_Generation'] = 'YES'
    config['INFOPLIST_KEY_UIApplicationSceneManifest_Generation'] = 'YES'
    if target == tests
      config['TEST_HOST'] = '$(BUILT_PRODUCTS_DIR)/SintaStoreHost.app/SintaStoreHost'
      config['BUNDLE_LOADER'] = '$(TEST_HOST)'
    end
  end
end
def ref(project, path)
  project.main_group.new_file(File.expand_path(path))
end
app.add_file_references(['native-tests/StoreKit/Host.swift','modules/sinta-purchases/ios/LifetimeStore.swift'].map { |path| ref(project, path) })
tests.add_file_references([ref(project,'native-tests/StoreKit/PurchaseTests.swift')])
tests.resources_build_phase.add_file_reference(ref(project,'native-tests/StoreKit/Sinta.storekit'))
project.save
scheme = Xcodeproj::XCScheme.new
scheme.configure_with_targets(app,tests)
scheme.save_as(project.path,'SintaStoreHost')
