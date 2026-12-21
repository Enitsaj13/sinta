const { withXcodeProject } = require('expo/config-plugins')

module.exports = function withSintaPurchases(config) {
  return withXcodeProject(config, (mod) => {
    const project = mod.modResults
    const target = project.getTarget('com.apple.product-type.application')
    const attributes = project.getFirstProject().firstProject.attributes
    attributes.TargetAttributes ??= {}
    const settings = (attributes.TargetAttributes[target.uuid] ??= {})
    settings.SystemCapabilities ??= {}
    settings.SystemCapabilities['com.apple.InAppPurchase'] = { enabled: 1 }
    return mod
  })
}
