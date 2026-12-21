Pod::Spec.new do |s|
  s.name = 'SintaPurchases'
  s.version = '0.1.0'
  s.summary = 'Verified lifetime access for Sinta'
  s.author = 'Sinta'
  s.license = 'Proprietary'
  s.homepage = 'https://localhost/sinta'
  s.source = { :path => '.' }
  s.platform = :ios, '17.0'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
  s.frameworks = 'StoreKit'
end
