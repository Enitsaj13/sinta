# Sinta · Phase 1

The iPhone trial runs an offline Trio from the natural front camera through a signed 361 × 1080 PNG. This phase has one local Swift Expo module, one session owner and one recoverable draft. There is no account, network media processing, purchase UI, full editor or local print library.

## Run on an iPhone

Use Xcode 26.4 or newer, an iPhone on iOS 16.4 or newer supported by that Xcode, Node 22.22.3, pnpm 10.15.1 and CocoaPods 1.16.2. This Mac has Xcode 27.3. Initial dependency downloads and Apple provisioning can require connectivity.

1. Open Xcode → Settings → Accounts, add your Apple account and select a team. Under Manage Certificates create an Apple Development certificate if needed. Connect the unlocked iPhone by USB, trust this Mac and enable Developer Mode in Settings → Privacy & Security if prompted. Complete the restart and confirmation.
2. Run the following from the project root. Substitute your own team ID and a unique bundle ID. Keep these exports in the current shell for all native commands. The default identifier is provisional.

   ```sh
   cd /Users/antinho/Projects/Personal/Sinta
   export SINTA_TEAM_ID="YOUR_TEAM_ID"
   export SINTA_BUNDLE_ID="com.yourname.sinta"
   pnpm install --frozen-lockfile
   pnpm exec expo prebuild --platform ios
   pnpm exec expo run:ios --device
   ```

3. Select the connected phone. Allow camera access. A Debug build uses Metro. If the launcher opens, choose the local development server. On later Debug runs use `pnpm start`. Rebuild after changing native code, fonts or configuration. If signing needs attention, open `ios/Sinta.xcworkspace` in Xcode and check the Sinta target’s Signing & Capabilities, team, automatic provisioning and selected phone. Keep permanent settings in `app.config.js`.
4. For a standalone trial, run `pnpm exec expo run:ios --device --configuration Release` while connected. Once installed, quit the app, disconnect the cable, turn on airplane mode, disable Wi-Fi and reopen it. Use this build for timing and offline acceptance. Expo Go cannot load the camera module.

## Trial checklist

- Start with three seconds, mirror off, screen flash off. Tap the timer for 1, 3 or 5 seconds. Switch films and confirm that the camera and film tiles show the room. Start a Trio and check the countdown before each pose. Stop after one shot, relaunch and resume.
- Check that Developing starts after the last still and finishes in Review. Look for Velvet, correct orientation, consistent crops, hair, moving hands and both people. Try an empty frame to test recovery.
- Select Shot 3, move left, choose Backdrop → Walnut → Use Walnut. Retake one pose and cancel. Retake it again and complete capture. Verify only the replacement changes. Use Film to switch Noir back to Velvet.
- Choose Preview print → Save image. Grant add-only Photos access and compare the saved PNG to the preview. One confirmed Free save is allowed per local day. Denial, cancellation and failed requests consume none. New session clears the draft after confirmation. The next Trio should develop over Velvet.
- Use only consented subjects. Record device, iOS, build, lighting, preview resolution and delivered FPS, dropped frames, shutter delay, last exposure to fully displayed Review, per-shot processing, peak memory, thermal state and Vision counts for each stage. Debug output reports submitted frames, capture callbacks, Vision requests and image load timing. These are proxies. Verify presentation and exposure timing with Instruments and device observations. Expect zero requests during live capture, three for a fresh valid Trio, one for a successful replacement and none for a film or backdrop change with intact masks.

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

In a second terminal open the development client, confirm Open and dismiss the first-run Expo tools sheet. Then run the Review flow.

```sh
xcrun simctl openurl booted 'exp+sinta://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8091'
maestro test .maestro/review.yaml
```

On a fresh synthetic simulator draft, `maestro test .maestro/simulator-save.yaml` authorizes addition to simulator Photos, saves the geometric fixture and tests the daily limit. It adds one synthetic PNG to the simulator library. Do not run this flow on personal media.

On another fresh simulator with the same fixture, run `maestro test .maestro/simulator-recovery.yaml` to deny Photos and camera access, return from print preview and cancel a retake. The two simulator flows require different initial permissions and allowance states.

The physical camera flow in `.maestro/camera.yaml` needs a supported device runner, camera access and a person in frame. Use the manual checklist when running directly on the iPhone. Adjust the flow app ID for custom signing identifiers.

## Results on 18 December 2026

| Check | Result |
| --- | --- |
| Frozen pnpm install, TypeScript and ESLint | Passed |
| Jest and React Native Testing Library | 9 tests passed |
| XCTest on iPhone 17 Pro Simulator, iOS 26.1 | 8 tests passed using synthetic inputs |
| Expo version check, native module verification and Expo Doctor | Passed, 20 of 20 Doctor checks |
| iOS Hermes bundle, Debug simulator build and unsigned Debug iPhone build | Passed |
| Maestro on iPhone 17 Pro Simulator, iOS 26.1 | Reorder, Walnut, Noir, color, Preview print, save and daily limit passed. The 361 × 1080 sRGB PNG matched the simulator Photos copy byte for byte. |
| Maestro on iPhone SE (3rd generation) Simulator, iOS 18.6 | Photos denial kept three ready shots and zero recorded export days. Camera denial and retake cancellation returned to Review. |
| Installed physical iPhone build and camera flow | Pending. The Mac reported zero valid signing identities and no connected physical iPhone. |

The simulator tests supplied their own masks. No live segmentation counts, device FPS, exposure delays, time to Review, peak memory, thermal behavior or hair and two-person comparisons are available yet. Package downloads encountered intermittent timeouts and succeeded on retry. pnpm skipped the optional @parcel/watcher build script. Watchman reported recrawls during native builds. The checks above completed with the pinned dependency versions.

## Development assets and limits

- `modules/sinta-imaging/ios/DevelopmentLooks.swift` contains provisional procedural Velvet and Walnut studies and provisional Velvet, Sepia and Noir grades. Replace these with licensed, calibrated masters before release. Production app icon, launch art, editorial texture, final custom icons, approved signature artwork and consented one- and two-person quality fixtures remain outstanding.
- DM Sans Regular and Bold and Playfair Display Bold Italic are the unmodified embedded faces from the approved prototype. The module includes both OFL notices. The signature currently uses the prototype’s Playfair wordmark. The trial uses iOS Georgia Italic. The Move, Camera and Curtain icons in assets/icons are rasterizations of the supplied prototype paths. The Film glyph is a matching trial drawing.
- The protected local JSON ledger stores one ordered draft and successful export days. The app can recover completed stills after interruption. A termination between Photos success and local persistence can leave an unknown result. The trial provides no crash-proof cross-system transaction, cloud sync or protection against clock changes and reinstall.
