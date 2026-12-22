# Sinta

An offline-first vintage photo booth for iPhone with live film filters, on-device background replacement, and customizable photo strips. Built with Expo, React Native, and Swift.

Sinta supports timed front and rear camera capture and ordered imports from Photos. Review, Print Studio, and rendering work on-device. Free users can edit Duo (421 × 1080) and Trio (361 × 1080) prints with Ink or Ivory paper, three films, and three Booth backdrops. The Standard PNG includes the Sinta signature. One confirmed save or share per local day is free. My prints keeps local copies by default. Verified Sinta Pro unlocks all looks, four layouts and papers, custom text and adjustments, optional branding and unlimited Standard and HD exports.

## Run on an iPhone

Use Xcode 26.4 or newer, an iPhone on iOS 17.0 or newer supported by that Xcode, Node 22.22.3, pnpm 10.15.1 and CocoaPods 1.16.2. This Mac has Xcode 27.3. Initial dependency downloads and Apple provisioning can require connectivity.

1. Open Xcode → Settings → Accounts, add your Apple account and select a team. Under Manage Certificates create an Apple Development certificate if needed. Connect the unlocked iPhone by USB, trust this Mac and enable Developer Mode in Settings → Privacy & Security if prompted. Complete the restart and confirmation.
2. Run the following from the project root. If your team and bundle ID are already set in the Git-ignored `.env.local`, skip the two export lines. Otherwise substitute your team ID and a unique bundle ID. Shell exports take priority over the local file.

   ```sh
   export SINTA_TEAM_ID="YOUR_TEAM_ID"
   export SINTA_BUNDLE_ID="com.yourname.sinta"
   pnpm install --frozen-lockfile
   pnpm exec expo prebuild --platform ios
   pnpm exec expo run:ios --device
   ```

3. Select the connected phone. Allow camera access. A Debug build uses Metro. If the launcher opens, choose the local development server. On later Debug runs use `pnpm start`. Rebuild after changing native code, fonts or configuration. If signing needs attention, open `ios/Sinta.xcworkspace` in Xcode and check the Sinta target’s Signing & Capabilities, team, automatic provisioning and selected phone. Keep permanent settings in `app.config.js`.
4. For a standalone trial, run `pnpm exec expo run:ios --device --configuration Release` while connected. Once installed, quit the app, disconnect the cable, turn on airplane mode, disable Wi-Fi and reopen it. Use this build for timing and offline acceptance. Expo Go cannot load the camera module.

### If a device build appears stuck

Run one Sinta build at a time. Xcode’s Run button and `pnpm exec expo run:ios --device` use the same build database. If you see `build.db` is locked, check the first build for a Keychain dialog behind Xcode. Finish that build or stop it in the window that started it before retrying. Leave DerivedData in place.

During signing, macOS can ask for access to the Apple Development key separately for each framework and the app. For a build you started, check that the requester is `codesign` and the key matches your certificate. Enter the login keychain password only in the macOS dialog. **Allow** approves a single request. **Always Allow** saves permission for future requests from that tool for that key.

### Deployment target

The [Expo SDK 58 app configuration](https://docs.expo.dev/versions/v58.0.0/config/app/#deploymenttarget) sets `ios.deploymentTarget` to `17.0`. Xcode 27.3 resolved the Expo pod to iOS 17.0 on the connected-device build. An older 16.4 application target fails when importing Expo. Regenerate the project using the commands above after pulling this change. Keep signing preferences in the local environment.

## Review, import and Studio

- From the camera access page, permission denial, or Booth, choose photos. The ordered iOS picker grants access to the selected files. Select two to four images. With one image, add another before creating a strip. Tap a photo to move it. Change selection starts another picker trial. Cancel returns to the previous draft.
- Imported photos keep their original scenery. Replace updates one selected image. Photos starts a new selection. Sinta preserves the previous draft until the new strip is ready. External originals that iOS cannot retrieve must be made available locally before import. The import guard accepts files up to 96 MiB and 120 megapixels and decodes a working image with a maximum 3000-pixel edge. It retains the original file separately.
- In Review, choose Layout to change the number of poses. A smaller layout retains extras in the same draft. Select an extra and move it left to bring it into the print. Expanding Duo to Trio needs a third image. Capture it or choose it from Photos. Cancelling keeps the Duo. Review uses Move, Retake, Layout and Backdrop for Booth shots, or Move, Replace, Layout and Photos for imports.
- Tap Edit strip to enter Print studio. In Film, Quick picks and the 3 × 3 Film library share Booth’s rounded rectangular gradient swatches. The selected film appears on the print. Choose Backdrop to compare walls, try Sepia and apply to all shots. Imported photos show an explanation. Tap the print to enlarge. Preview print → Edit returns to the selected tab. Booth and New session ask before discarding.
- Try the Pro paper, layout, Adjust and Text previews. Back to my strip discards them. The controls use a 30-grapheme single-line caption and the session date. The signed Free print stays intact. Closing the app restores the last committed draft, including the Studio tab. Unconfirmed trials are temporary.

## Trial checklist

- On first launch, use Step inside → Next → Continue → Enable camera. Test Skip to camera and denial on a separate test installation. If you already have saved shots, Sinta prioritizes the draft. Tap the membership badge in Booth to open Settings. Tap the upper-right info button or How to use Sinta to replay the guide. The development build hides the floating Expo gear. Shake the iPhone to open developer tools.
- In Settings → Privacy & storage, enable Remember last film. Select Sepia and check that the next new session restores it. Turn the preference off to return new sessions to Velvet film. A recovered draft keeps its own recipe.
- Tap the layout label in the viewfinder to choose Trio or Duo before the first pose. Instant and Four remain locked. Start Duo, stop during the second countdown, reopen and resume. Confirm that the first shot survives, then check the 421 × 1080 print. A retake must leave the other shot untouched.
- Tap the lower-right flip button before capture to switch between front and rear. Check orientation with printed text. Turn on Mirror shots in Settings and repeat with each camera. Verify that only selfies mirror. Check retakes and a failed switch. The lens control locks during countdown.
- Switch to the rear camera and open the lightning control → Rear flash → Done. Confirm the LED fires for each timed shot and retake and stays off during preview. Verify independent settings after switching back and after relaunch. On a camera without flash, the control should be disabled. If flash is temporarily unavailable, retry or turn it off to continue with the existing draft.
- On the front camera, use the lightning control to enable Screen flash. Compare the screen brightness before and after a shot, cancellation, camera interruption and backgrounding. Verify that the light clears and the prior brightness returns. Confirm VoiceOver focus, spoken countdown, progress and the active film. Test with Reduce Motion and large text.

- Start with three seconds, mirror off and both flash settings off. Tap the timer for 1, 3 or 5 seconds. Tap Velvet, Sepia and Noir. Check that each static swatch shows a ring when selected and the main viewfinder shows the room with the selected film. Start a Trio and check the countdown before each pose. Stop after one shot, relaunch and resume.
- Check that Developing starts after the last still and finishes in Review. Look for Velvet, correct orientation, consistent crops, hair, moving hands and both people. Try an empty frame to test recovery.
- For a draft saved before the edge correction, let Developing rebuild the three poses. Compare Preview print to the earlier PNG at the same scale, especially the crown, ears and shoulders. Check both light and dark surroundings. Review and Preview print do not consume the daily save.
- Select Shot 3, move left, choose Backdrop → Walnut → Use Walnut. Retake one pose and cancel. Retake it again and complete capture. Verify only the replacement changes. Open Edit strip → Film to switch Noir back to Velvet.
- In Studio, choose Preview print → Save image → Save standard. Grant add-only Photos access and compare the saved PNG to the preview. The share icon opens the same quality options. A completed share or save uses the daily Free export. Denial, cancellation and failed requests consume none. New session clears the draft after confirmation. The next Trio should develop over Velvet.
- Use only consented subjects. Record device, iOS, build, lighting, preview resolution and delivered FPS, dropped frames, shutter delay, last exposure to fully displayed Review, per-shot processing, peak memory, thermal state and Vision counts for each stage. Debug output on hardware reports presented frames in 60-second windows, capture callbacks, Vision requests and image load timing. These are proxies. Verify presentation and exposure timing with Instruments and device observations. Expect zero requests during live capture, three for a fresh valid Trio, one for a successful replacement and none for a film or backdrop change with intact masks.

## Verification

The project uses the [Expo 58 compatibility matrix](https://docs.expo.dev/versions/v58.0.0/), React Native 0.88.2, React 19.3.0 and the New Architecture. Expo Router provides the thin application route. Expo Font bundles type, Status Bar controls contrast, safe-area context handles insets and the development client loads the native module. The Metro config and React DOM development peers align React Native tooling and Expo Router with the pinned runtime. The standalone Swift package compiles the same native core for XCTest.

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm exec expo install --check
pnpm dlx expo-doctor
pnpm exec expo-modules-autolinking verify
pnpm exec expo export --platform ios --output-dir /tmp/sinta58-check/bundle
pnpm exec expo prebuild --platform ios --no-install
(cd ios && pod install)
xcodebuild test -scheme SintaCore -destination 'platform=iOS Simulator,id=618ABA05-EFDD-4B87-A776-990736FABF54' -derivedDataPath /tmp/sinta58-check/core
xcodebuild -workspace ios/Sinta.xcworkspace -scheme Sinta -configuration Debug -destination 'platform=iOS Simulator,id=618ABA05-EFDD-4B87-A776-990736FABF54' -derivedDataPath /tmp/sinta58-check/app -jobs 6 build
xcodebuild -workspace ios/Sinta.xcworkspace -scheme Sinta -configuration Debug -destination 'generic/platform=iOS' -derivedDataPath /tmp/sinta58-check/device -jobs 6 CODE_SIGNING_ALLOWED=NO build
```

Replace the simulator ID on another Mac using `xcrun simctl list devices available`. The generic iPhone build checks compilation only. For a Review smoke test on Apple silicon, use a freshly installed simulator app before first launch. The fixture script refuses to overwrite existing data. It uses colored rectangles and synthetic masks without asking for camera access or running Vision.

```sh
xcrun simctl install booted /tmp/sinta58-check/app/Build/Products/Debug-iphonesimulator/Sinta.app
scripts/simulator-fixture.sh
pnpm exec expo start --dev-client --localhost --port 8091
```

In a second terminal open the development client, confirm Open and run the Review flow.

```sh
xcrun simctl openurl booted 'exp+sinta://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8091'
maestro test .maestro/looks.yaml
maestro test .maestro/studio.yaml
maestro test .maestro/review.yaml
```

For the lighting scenario, seed a fresh simulator with `SINTA_LOW_LIGHT_SHOTS=1,3 scripts/simulator-fixture.sh "$SIMULATOR_ID" --develop` before first launch. Open the development client as above and run `maestro --device "$SIMULATOR_ID" test .maestro/lighting.yaml` at Resume. The fixture accepts any comma-separated subset of shot numbers or `none`. It sets warning flags on synthetic images. Test actual exposure thresholds with a camera.

On a fresh synthetic simulator draft, `maestro test .maestro/simulator-save.yaml` authorizes addition to simulator Photos, saves the geometric fixture and tests the daily limit. It adds one synthetic PNG to the simulator library. Do not run this flow on personal media.

On another fresh simulator with the same fixture, run `maestro test .maestro/simulator-recovery.yaml` to deny Photos and camera access, return from print preview and cancel a retake. The two simulator flows require different initial permissions and allowance states.

To replay the picker check, start a disposable iPhone SE (third generation) simulator with iOS 18.6 at the camera-denied screen. Load only synthetic images. The tap coordinates assume the first row of the iOS 18.6 picker with the private-access notice visible and the software keyboard enabled.

```sh
xcrun simctl addmedia "$SIMULATOR_ID" "$PWD"/modules/sinta-imaging/ios/Looks/{sinta-walnut,sinta-stars,sinta-dots}.jpg
maestro --device "$SIMULATOR_ID" test .maestro/import.yaml
```

The physical camera flow in `.maestro/camera.yaml` needs a supported device runner, camera access and a person in frame. Use the manual checklist when running directly on the iPhone. Adjust the flow app ID for custom signing identifiers.

## StoreKit setup

The iPhone app uses StoreKit 2 in [SintaPurchases](modules/sinta-purchases/ios/LifetimeStore.swift). The matching [test catalog](native-tests/StoreKit/Sinta.storekit) is limited to local testing. The app reads verified transactions at launch and foreground, observes updates, and checks access in Swift again before delivery. It never stores a JavaScript unlock flag. Photos and drafts stay on the device.

### Try Pro without charging an account

1. Start Metro with `pnpm start` if needed. Open `ios/Sinta.xcworkspace` in Xcode and choose the Sinta scheme with an iPhone simulator.
2. In Product → Scheme → Edit Scheme → Run → Options, set StoreKit Configuration to the local `native-tests/StoreKit/Sinta.storekit` file. If the file is missing from the menu, add a reference to it in Xcode with target membership unchecked. Use a duplicate local scheme for this test. Run from Xcode.
3. Open Booth → Settings → Upgrade to Pro. Check Compare plans, dismiss and reopen. Use the system confirmation only in the local test environment. The Philippines test price is ₱199. Try HD and a custom caption, quit and reopen. In Xcode’s StoreKit transaction manager refund the purchase. Check that the app offers Restore purchases or Use Free options and that old prints stay viewable.
4. Choose None for the scheme’s StoreKit Configuration before testing sandbox products. The automated host below loads its own test catalog independently. An ordinary development launch with Metro uses the App Store product service.

### Connect the real product

1. In App Store Connect select the team that owns `com.antinho.sinta`. Verify the matching explicit App ID and In-App Purchase capability in Xcode. The [Expo plugin](plugins/with-sinta-purchases.js) adds the capability to regenerated projects. The Account Holder accepts the [Paid Apps Agreement](https://developer.apple.com/help/app-store-connect/manage-agreements/sign-and-update-agreements) and completes the required banking and tax information in Business.
2. In Apps → Sinta → Monetization → In-App Purchases, click + and [create a non-consumable](https://developer.apple.com/help/app-store-connect/manage-in-app-purchases/create-consumable-or-non-consumable-in-app-purchases/). Suggested reference name **Sinta Pro Lifetime**. Use the exact product ID `com.antinho.sinta.pro.lifetime`. If a product already exists with another ID, align the Swift constant and test catalog with the existing record before building.
3. Set availability, [pricing](https://developer.apple.com/help/app-store-connect/manage-in-app-purchases/set-a-price-for-an-in-app-purchase), localized display name and description, review screenshot and review notes. The app uses Apple’s localized price. No live price has been chosen here.
4. [Create a sandbox tester](https://developer.apple.com/help/app-store-connect/test-in-app-purchases/create-a-sandbox-apple-account), then follow [Apple’s sandbox instructions](https://developer.apple.com/help/app-store-connect/test-in-app-purchases/overview-of-testing-in-sandbox). Test purchase, cancellation, restore after reinstall, delayed approval, refund, offline relaunch and repeat HD export on an iPhone. [Include the first non-consumable with an app version for review](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-in-app-purchase).

## Phase 5 and 6 verification

Use a disposable iPhone simulator for these commands. The Ruby helper uses the Xcodeproj gem shipped with Homebrew CocoaPods. It generates a small test-only app in `.expo` so StoreKit can present and deliver local transactions to a hosted XCTest. The Swift package covers the imaging and access rules separately.

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm exec expo-modules-autolinking verify
xcrun swift-format lint --strict modules/sinta-{imaging,purchases}/ios/*.swift native-tests/{*,StoreKit/*}.swift scripts/Make*.swift
xcodebuild test -scheme SintaCore -destination "platform=iOS Simulator,id=$SIMULATOR_ID" -derivedDataPath /tmp/sinta58-check/core
GEM_HOME="$(brew --prefix cocoapods)/libexec" /opt/homebrew/opt/ruby/bin/ruby scripts/storekit-tests.rb
xcodebuild test -project .expo/SintaStoreHost.xcodeproj -scheme SintaStoreHost -destination "platform=iOS Simulator,id=$SIMULATOR_ID" -derivedDataPath /tmp/sinta58-check/store
EXPO_OFFLINE=1 pnpm exec expo export --platform ios --output-dir /tmp/sinta58-check/p6-bundle
```

On 21 December 2026 the iPhone 17 Pro simulator on iOS 26.1 opened the system share sheet. Cancelling left the allowance intact. Saving to Photos produced a 361 × 1080 sRGB PNG matching the archived file byte for byte. Repeat export showed the midnight countdown. Cancelling deletion kept the print. Confirming deletion removed only Sinta’s two files and left the Photos copy and the charged day intact. Maestro needed separate runs after a driver disconnect. The SE simulator on iOS 18.6 passed Photos denial and retake cancellation. Reproduce with the fresh fixture instructions above, `maestro --device "$SIMULATOR_ID" test .maestro/print.yaml`, then the save flow. Use a second fixture for denial.

The hosted StoreKit test on an iPhone 18 Pro simulator with iOS 27.3 covered initial Free state, unavailable product, price lookup, restore without ownership, cancelled and failed purchases, verification failure, purchase, repeat purchase protection, an unavailable product service with retained ownership, restore, refund and approval after pending. The local test uses no production account. It does not establish App Store Connect configuration or physical-device sandbox behavior.

The Phase 6 checks passed for TypeScript, ESLint, 51 Jest tests, 31 Swift package tests, one hosted StoreKit lifecycle test, Swift formatting, module autolinking and iOS bundling. Both Debug builds passed and the iPhone app signature verified. Watchman reported a recrawl and Xcode emitted dependency and build script warnings. The iPhone 16 Pro on iOS 27.2 remained locked during installation (CoreDevice error 10003). Unlock it and run `pnpm exec expo run:ios --device` to update the development client. Physical Photos, sharing, offline and sandbox checks remain open.

To repeat the builds, use a simulator ID from `xcrun simctl list devices available` and the signing settings from the iPhone setup above. Run one build at a time.

```sh
EXPO_OFFLINE=1 pnpm exec expo prebuild --platform ios --no-install
(cd ios && pod install --no-repo-update)
xcodebuild -workspace ios/Sinta.xcworkspace -scheme Sinta -configuration Debug -destination "platform=iOS Simulator,id=$SIMULATOR_ID" -derivedDataPath /tmp/sinta58-check/app -jobs 3 build
xcodebuild -workspace ios/Sinta.xcworkspace -scheme Sinta -configuration Debug -destination 'generic/platform=iOS' COCOAPODS_PARALLEL_CODE_SIGN=true COMPILER_INDEX_STORE_ENABLE=NO -jobs 6 build
```

On the iOS 27.3 simulator, start in Review with a fresh geometric test strip and the Expo welcome sheet dismissed. Run `maestro --device "$SIMULATOR_ID" test .maestro/membership.yaml`. After an initial driver disconnect, the complete flow passed in one run. With no local product configured for this launch, Manila showed Pro unavailable. Compare plans opened, Keep using Free returned to the same film trial and Cancel preserved the Velvet Trio.

### Phase 5 and 6 code map

- Print and storage use `modules/sinta-imaging/ios/{Exports,Renderer,Draft,Session,Module}.swift`, `src/domain/printing.ts` and `src/features/booth/{Print,Review}.tsx`.
- StoreKit uses `modules/sinta-purchases/`, the SintaImaging podspec, `app.config.js` and `plugins/with-sinta-purchases.js`. The app connects through `src/features/booth/{native,session}.ts` and `{Membership,Booth,Camera,Controls,Guidance,Looks,Studio,Print}.tsx` in the same folder.
- Verification uses `Package.swift`, `native-tests/ExportTests.swift`, `native-tests/StoreKit/`, `scripts/storekit-tests.rb`, `scripts/simulator-fixture.sh`, `src/domain/printing.test.ts`, `src/features/booth/Booth.test.tsx` and `.maestro/{membership,print,simulator-save,simulator-recovery}.yaml`. Milestones are recorded in [the development plan](DEVELOPMENT_PLAN.md).

## Phase 3 and 4 verification

The 21 December 2026 run used Node 22.22.3, Expo SDK 58, Xcode 27.3 and a Debug development client. TypeScript, ESLint, 37 JavaScript tests, 25 XCTest cases, module autolinking, Swift formatting, iOS bundle export, simulator compilation and the signed iPhone build passed. Expo Doctor passed 20 checks. The separate online version check timed out. No JavaScript dependency changed. Metro produced a Watchman recrawl warning. Xcode emitted Expo dependency and build-script warnings.

The following commands supplement the verification commands above. Set `APP_PATH` to the signed Debug product in Xcode's Products group and leave `pnpm start` running for a development launch. Replace the IDs with the local simulator and paired iPhone identifiers. The simulator must have the development build installed.

```sh
(cd ios && pod install --no-repo-update)
xcrun swift-format lint --strict modules/sinta-imaging/ios/*.swift native-tests/*.swift scripts/Make*.swift
xcodebuild test -scheme SintaCore -destination "platform=iOS Simulator,id=$SIMULATOR_ID" -derivedDataPath /tmp/sinta58-check/core
EXPO_OFFLINE=1 pnpm exec expo export --platform ios --output-dir /tmp/sinta58-check/p4-bundle
xcodebuild -workspace ios/Sinta.xcworkspace -scheme Sinta -configuration Debug -destination "id=$IPHONE_ID" COCOAPODS_PARALLEL_CODE_SIGN=true COMPILER_INDEX_STORE_ENABLE=NO -jobs 6 build
codesign --verify --deep --strict --verbose=2 "$APP_PATH"
xcrun devicectl device install app --device "$IPHONE_ID" "$APP_PATH"
xcrun devicectl device process launch --device "$IPHONE_ID" --payload-url "exp+sinta://expo-development-client/?url=http%3A%2F%2F$(ipconfig getifaddr en0)%3A8081" com.antinho.sinta
```

The simulator suite covers all 72 looks on known masks, separate original and mask files, preview and print color samples, four layouts, extra poses, caption bounds, date and footer geometry, local ordered import, missing provider files, replacement and re-rendering from disk. The iPhone SE simulator on iOS 18.6 exercised the system picker with camera access denied, reordered two synthetic images, created a Duo, cancelled and completed a replacement, added a third image and entered and cleared a caption. On that simulator, the imported Trio saved to Photos matched the 361 × 1080 sRGB print byte for byte. The ledger recorded one day and a repeat save was blocked. The iPhone 17 Pro simulator on iOS 26.1 restored a Booth fixture with Noir, Ivory paper and an extra pose after termination. No real photos were used in the tests. The iPhone 16 Pro build was installed and launched. Real capture, device Photos behavior, VoiceOver, keyboard variations, on-device segmentation results and sustained release performance remain open.

## Recreate the look references

The [review sheet](references/phase3-looks.png) uses only synthetic illustrations and patches. Revision 4 adapts the approved HTML canvas patterns into full-size masters and small picker images. The native film recipes remain unchanged. Their display-space tone curves use deterministic grain at a reference 600-pixel pose width and yield tagged sRGB output. Bump the composite revision when changing the recipes or art. Rebuild after changing bundled walls.

```sh
mkdir -p .expo references
swiftc -O scripts/MakeBackdrops.swift -o .expo/sinta-walls
.expo/sinta-walls modules/sinta-imaging/ios/Looks assets/swatches
swiftc -O -D SINTA_FIXTURES modules/sinta-imaging/ios/{Draft,Exports,FilmLooks}.swift scripts/MakeLookReferences.swift -o .expo/sinta-references
.expo/sinta-references references/phase3-looks.png "$PWD/modules/sinta-imaging/ios/Looks"
```

## Phase 2 verification

The 19–20 December checks passed TypeScript, ESLint, 22 Jest/RNTL tests, 17 XCTest cases, native autolinking and the Hermes iOS bundle. Online `pnpm exec expo install --check` timed out twice. The installed SDK reported no mismatches with `EXPO_OFFLINE=1 pnpm exec expo install --check`. No packages changed. Expo Doctor and Release hardware tests were not rerun.

From the project root, the checks used the following commands. Replace the simulator IDs with local devices from `xcrun simctl list devices available`. Temporary screen-size simulators were removed after verification.

```sh
pnpm typecheck && pnpm lint && pnpm test
pnpm exec expo-modules-autolinking verify
EXPO_OFFLINE=1 pnpm exec expo export --platform ios --output-dir .expo/phase2-bundle
xcrun swift-format lint --strict modules/sinta-imaging/ios/{Camera,Session,Draft,Renderer,Module}.swift native-tests/{BoothTests,CoreTests}.swift
git diff --check
xcodebuild test -scheme SintaCore -destination 'platform=iOS Simulator,id=618ABA05-EFDD-4B87-A776-990736FABF54' -derivedDataPath /tmp/sinta58-check/core
xcodebuild -workspace ios/Sinta.xcworkspace -scheme Sinta -configuration Debug -destination 'platform=iOS Simulator,id=E0C26E13-FDE3-4B7F-B810-F2818BB0E4A9' -derivedDataPath /tmp/sinta58-check/app -jobs 6 build
```

The signed device check used the commands below with the connected iPhone ID and the resulting Debug app path. Sinta 0.1.0 (1) installed and launched on iPhone 16 Pro, iOS 27.2, and connected to Metro. Use the normal one-command Expo flow above for everyday device builds.

```sh
xcodebuild -workspace ios/Sinta.xcworkspace -scheme Sinta -configuration Debug -destination "id=$DEVICE_ID" COCOAPODS_PARALLEL_CODE_SIGN=true COMPILER_INDEX_STORE_ENABLE=NO build
codesign --verify --deep --strict "$APP_PATH"
xcrun devicectl device install app --device "$DEVICE_ID" "$APP_PATH"
xcrun devicectl device process launch --device "$DEVICE_ID" --payload-url "$DEV_CLIENT_URL" com.antinho.sinta
```

- `maestro --device "$SIMULATOR_ID" test .maestro/first-run.yaml` passed on a fresh iPhone 14 simulator with the dev launcher dismissed. It denies camera permission, changes preferences and replays guidance. Use a disposable test simulator.
- The earlier version of `maestro --device "$SIMULATOR_ID" test .maestro/booth-controls.yaml` passed on iPhone 17 Pro Max Simulator with an isolated test session and blank viewfinder. It starts and ends in an empty Trio with flash and mirror off. The temporary harness used the real controls with simulated session state. The equivalent hardware check needs camera access.
- Native welcome and simulated Booth screenshots were inspected at 375 × 667, 390 × 844 and 440 × 956 pt. The paired prints, labels, selector and shutter fit at standard text size. The Expo tools overlay can cover the timer in Debug. Initial simulator setup needed retries after Maestro lost its connection and a privacy tap was missed. Both flows completed on rerun.
- Device camera timing, Vision counts, release performance, actual brightness restoration, hair detail and VoiceOver remain open. The tests used synthetic frames and verified removal of the light overlay. No personal photos were copied into fixtures.

## Phase 1 results on 18–19 December 2026

| Check | Result |
| --- | --- |
| Frozen pnpm install, TypeScript and ESLint | Passed |
| Jest and React Native Testing Library | 12 tests passed, including the single live camera surface and film controls. |
| XCTest on iPhone 17 Pro Simulator, iOS 26.1 | 12 tests passed using synthetic inputs, including mask decoding, color spill, strand coverage and draft refresh. |
| Expo version check, native module verification and Expo Doctor | Passed, 20 of 20 Doctor checks |
| iOS Hermes bundle, Debug simulator build and unsigned Debug iPhone build | Passed |
| Maestro on iPhone 17 Pro Simulator, iOS 26.1 | Reorder, Walnut, Noir, color, Preview print, save and daily limit passed. The 361 × 1080 sRGB PNG matched the simulator Photos copy byte for byte. |
| Maestro on iPhone SE (3rd generation) Simulator, iOS 18.6 | Photos denial kept three ready shots and zero recorded export days. Camera denial and retake cancellation returned to Review. |
| Signed Debug build on iPhone 16 Pro, iOS 27.2 | On 19 December, signature verification passed and `devicectl` confirmed installation and launch of Sinta 0.1.0 (1). |
| Physical camera and export flow | Pending device review. |

The simulator tests supplied their own masks. No live segmentation counts, device FPS, exposure delays, time to Review, peak memory, thermal behavior or hair and two-person comparisons are available yet. Package downloads encountered intermittent timeouts and succeeded on retry. pnpm skipped the optional @parcel/watcher build script. Watchman reported recrawls during native builds. The checks above completed with the pinned dependency versions.

## After Capture design verification

On 22 December 2026 the design pass covered the controls in `src/features/booth/`, `src/ui/`, `src/theme/tokens.ts`, the Expo configuration, five font faces and the bundled icons, swatches and surfaces under `assets/`. The camera selection and cached image revision live in `modules/sinta-imaging/ios/{Camera,Session,Draft}.swift`. See `native-tests/BoothTests.swift`, `src/features/booth/Booth.test.tsx` and the flows under `.maestro/` for regression checks. The backdrop generator is `scripts/MakeBackdrops.swift`. The app icon uses the supplied camera-and-heart artwork in `assets/icon.png`. Expo generates its iOS sizes at prebuild.

- TypeScript, ESLint, 60 Jest tests, 32 SintaCore tests, Swift formatting and the offline iOS bundle passed. The native test injected a camera to check switching, stale callbacks, failed switches, a locked countdown and unmirrored rear capture with front mirroring enabled.
- The iPhone SE simulator checked onboarding through permission denial. A subsequent automated tap into Settings missed. A separate temporary session fixture with a blank camera view exercised Settings, timer, layout, countdown and Developing. The iPhone 14 simulator checked Review, Backdrops, Compare, Studio and Print in separate runs.
- On an iPhone 16 Pro simulator at 402 × 874 pt, the synthetic draft exercised rounded film tiles, the library, four filled slots, full-bleed surfaces, Stars versus Velvet, backdrop help, Reset and Cancel. The final Save and Share check switched both quality cards and cancelled each sheet before export. At 1206 × 2622 pixels, samples at the midpoint of each border matched `#A6231E` for the selected size and `#D9CABB` for the alternate size in all four screenshots. The script below starts at Review with an unused Free allowance.
- Both iOS Debug builds passed after regenerating the workspace with CocoaPods. The signed iPhone build passed `codesign --verify --deep --strict`. The simulator installation contained all five fonts and eight masters and reopened the synthetic draft in Studio.
- The HTML comparison used the final CSS, drawing functions, handlers and indexed examples. A live browser comparison was unavailable. Verify real camera behavior, release performance, one- and two-person edges, large text, VoiceOver and app artwork on physical hardware. No physical measurements were collected in this pass.

Run the checks from the project root with `SIMULATOR_ID` set to a disposable simulator. For the Maestro step follow the simulator fixture setup above. The test screenshots stay under `.expo/`.

```sh
pnpm typecheck && pnpm lint && pnpm test && git diff --check
xcrun swift-format lint --strict modules/sinta-imaging/ios/{Camera,Session,Draft}.swift native-tests/BoothTests.swift scripts/MakeBackdrops.swift
xcodebuild test -scheme SintaCore -destination "platform=iOS Simulator,id=$SIMULATOR_ID" -derivedDataPath /tmp/sinta58-check/core
EXPO_OFFLINE=1 pnpm exec expo export --platform ios --max-workers 2 --output-dir /tmp/sinta58-check/ui-bundle
EXPO_OFFLINE=1 pnpm exec expo prebuild --platform ios --no-clean --no-install
(cd ios && CURL_HOME=/tmp/sinta58-check/curl pod install --no-repo-update)
xcodebuild -workspace ios/Sinta.xcworkspace -scheme Sinta -configuration Debug -destination "platform=iOS Simulator,id=$SIMULATOR_ID" -derivedDataPath /tmp/sinta58-check/app -jobs 6 build
maestro --device "$SIMULATOR_ID" test .maestro/after-capture.yaml
xcodebuild -workspace ios/Sinta.xcworkspace -scheme Sinta -configuration Debug -destination 'generic/platform=iOS' COCOAPODS_PARALLEL_CODE_SIGN=true COMPILER_INDEX_STORE_ENABLE=NO -jobs 6 build
```

## Rear flash and Settings verification

The updated controls in `src/features/booth/` use `Camera.swift`, `Session.swift` and `Draft.swift` for the active camera, hardware flash request and saved preferences. Older drafts default to rear flash off. No torch runs in preview. In Settings, tap Info for About Sinta. The sheet explains backdrops, exports, membership and local photo processing. Tap Done, swipe down on the header or tap outside to dismiss it. The separate How to use Sinta row replays the tutorial.

On 22 December 2026, TypeScript, ESLint, 63 Jest tests, 34 SintaCore tests, Swift formatting, both Debug builds, signature verification and `git diff --check` passed. The build commands are in [After Capture design verification](#after-capture-design-verification). Native tests injected a camera to check consecutive flashes, selection per lens, unsupported hardware and retry after temporary unavailability. Vision request counts stayed at zero in the simulated partial capture.

An isolated session fixture on the iPhone 16 Pro simulator running iOS 18.6 showed Settings, the Info guide and the return to Settings. Maestro checked the guide, rear toggle, return to Booth and lens switch. Physical LED output, actual exposure delay, FPS, time to Review, hair and two-person comparisons remain unverified in this pass. Run `maestro --device "$DEVICE_ID" test .maestro/booth-controls.yaml` starting in a fresh front-facing Trio with mirror and both flash preferences off. Verify actual light during capture separately with the trial checklist.

The subsequent Settings update passed 64 Jest tests. Run `maestro --device "$DEVICE_ID" test .maestro/first-run.yaml` on a fresh iPhone simulator. The iPhone 16 Pro simulator passed first launch, camera denial, Free help, controls and tutorial replay. A follow-up check verified swipe dismissal and tapping outside the sheet. An isolated Pro fixture on the iPhone SE (3rd generation) verified the shorter screen, unlimited exports copy and Done. Both simulators ran iOS 18.6. Physical VoiceOver testing is pending.

## Development assets and limits

- Fresh checkouts and Release builds use landscape illustrations. The local design review uses a Git-ignored `assets/development/poses.ios.ts` module to load `prototype-poses.png` in Debug only. The portrait sheet and both HTML design references stay local pending distribution rights. StoreKit setup and device verification remain open.
- The eight backgrounds, nine film recipes, Sinta signature and [Home Screen icon](assets/icon.png) await visual approval. Launch artwork and licensed one- and two-person quality fixtures remain open.
- Playfair Display Regular, Italic and Bold Italic plus DM Sans Regular and Bold come from the approved prototype. The module includes the OFL notices. Navigation uses iOS Georgia Italic. Sinta’s camera and editing icons use the supplied drawing paths.
- The protected local JSON ledger stores one ordered draft, local print metadata, the current attempt, outstanding thumbnail repairs and successful Free export days. The app can recover completed stills after interruption. A termination between Photos success and local persistence can leave an unknown result. The trial provides no crash-proof cross-system transaction, cloud sync or protection against clock changes and reinstall.
