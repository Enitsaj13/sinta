Pod::Spec.new do |s|
  s.name = 'SintaImaging'
  s.version = '0.1.0'
  s.summary = 'Sinta offline camera and print renderer'
  s.author = 'Sinta'
  s.license = 'Proprietary'
  s.homepage = 'https://localhost/sinta'
  s.source = { :path => '.' }
  s.platform = :ios, '17.0'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.dependency 'SintaPurchases'
  s.source_files = '**/*.swift'
  s.resources = ['Licenses/*-OFL.txt', 'Looks/*.jpg']
  s.frameworks = 'AVFoundation', 'Vision', 'MetalKit', 'CoreImage', 'Photos', 'PhotosUI', 'CoreText', 'ImageIO'
end
