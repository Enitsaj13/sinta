# Sinta · iPhone development plan

Planning review · 18 December 2026 · [Updated technical brief](docs/Sinta-Development-Brief-updated.md) · Local design reference `docs/Sinta-After-Capture.html`

**First milestone** — Capture a timed Trio offline on a physical iPhone with the real scene visible under live film. After the third still, develop all three over Velvet and automatically open Review. Change to Walnut, reorder, retake one pose, switch Noir back to color and export a signed 361 × 1080 PNG. Stop for device review before purchases or the full editor.

- [x] Read both references, including live event handling, print math, indexed examples, embedded asset metadata and font notices.
- [x] Review toolchain and native dependencies against published requirements. Document conflicts, recommended architecture, device tests and delivery sequence.
- [x] Resolve the SDK 58 dependency graph and verify the JavaScript bundle, native core and local module discovery. See Phase 1 for evidence.
- [ ] Complete Phase 1 iPhone testing, measure camera behavior and validate artwork. Phase 2 proceeded after the owner’s review of the camera, hair correction and film controls. Physical QA remains open. Phases 3–7 are pending.

## 1. Prototype coverage

The HTML has 28 chapters of three examples each. These are states of a smaller set of native screens. The table uses the **one-based** screen index. The live flow adds Developing between capture and Review outside the numbered index. Follow the updated brief for processing, safety and timing. The indexed examples add onboarding, errors, interrupted sessions, permissions, purchase outcomes and other paths. Use a native stack with contextual sheets and status views. Exclude the desktop board, screen jumper, simulated phone frame, sample substitution, demo transactions and download controls.

| Examples | Surface | Native behavior and exits |
| --- | --- | --- |
| 01–03 | Free camera, lifetime offer, Pro camera | Show the real scene under live film and the curtain hint “Velvet after capture”. Membership badge opens Settings. Upgrade shows benefits, comparison, localized one-time price, Restore and a Free exit. Preserve the current session. |
| 04–06 | Welcome, how it works, privacy | Step inside or restore. Explain poses, allow Skip, explain on-device processing, link privacy controls, continue to camera access. Replay guidance from Settings. |
| 07–09 | Camera access | Explain at point of use, offer import, request iOS permission, handle restricted or denied access with Settings and import. Recheck on foreground. |
| 10–12 | Booth controls | Timer 1/3/5 seconds per pose, default 3. Layout determines shot count. Flash opens controls for the active camera’s light and selfie mirroring. The lower-right button switches between front and rear cameras before a countdown. Mirror remains in Settings. |
| 13–15 | Countdown, interval, stop | Keep the natural film preview visible. Lock competing actions. Show remaining seconds, shot index and stop shutter. Preserve completed poses on stop, offer resume or discard. Omit the demo skip controls. |
| Live transition | Developing… | After the last still or a single retake, show the vintage reveal with actual progress. Open Review automatically once all required composites are ready. On failure identify the shot and offer retry or retake. |
| 16–18 | Review, retake, discard | Select a labeled thumbnail. Move right swaps neighbors, last moves left, selection follows. Retake returns to the natural preview for one timed replacement. Preserve the active film and backdrop. Layout and Backdrop complete the four actions. Edit strip opens Studio. Confirm discard or keep editing. |
| 19–21 | Import, order, failure | Choose up to four images in order, change selection, reorder and create strip. Preserve prior state on cancel, decode failure or unavailable iCloud original. Offer another selection. |
| 22–24 | Free Studio | Layout, Paper and Film update the mounted print. Back or shot count returns to Review. Booth protects the draft. Backdrop opens picker. Preview print advances. |
| 25–27 | Premium layout, paper, film | Show Pro badges and upgrade entry. Preserve the last permitted recipe on dismissal. Only unlock the pending choice after verification. |
| 28–30 | Free and Pro libraries, Manila detail | Present nine tiles, selected outline and dynamic Use button. Preview on current imagery. Back cancels. A locked choice opens purchase. Return to Booth, Studio or Settings. |
| 31–33 | Pro Studio | Instant, Four and all papers. Adjust strength, grain and warmth with numeric feedback and responsive preview. |
| 34–36 | Personalization | Caption editing and clearing, optional date and Sinta signature. Reflow footer when clean. Include date style example in design review. |
| 37–39 | Compare, confirm, processing | Compare tier limits and benefits. Start one StoreKit purchase, present system confirmation, prevent duplicate attempts. |
| 40–42 | Success, cancellation, pending | Resume eligible pending edit once, return to intact preview on cancel, allow Free use while awaiting approval. |
| 43–45 | Failed, offline, unavailable | Retry payment or reload offer, keep editing offline. Suppress purchase if product or price is unavailable. |
| 46–48 | Restore | Show checking, restored or no purchase, with retry and return to Settings or origin. |
| 49–51 | Free print, quality, saved | Curtain stage, film · layout · paper, remaining allowance, ivory Save image, branded Standard, HD upsell. Success offers My prints when kept, Done or another session. |
| 52–54 | Pro print, HD, share | Edit returns to Studio. Select Standard or HD, preserve signature choice. Share presents iOS destinations. New session asks to start over or keep editing. |
| 55–57 | Photos access, denial, storage full | Request add-only access on save. Offer Settings, share instead when feasible, or free space and retry. Preserve the recipe and allowance on failure. |
| 58–60 | My prints | Empty state links to Booth/import. Group local prints by month, open, re-export, select and confirm deletion. Deletion affects only the app copy. |
| 61–63 | Free/Pro Settings, privacy | Membership, benefits, allowance, restore, timer, light, mirror, films, prints, resume Studio when available, guidance, permission status, keep copies and remember film. |
| 64–66 | Restore failure, revocation, offline Pro | Retry failed restore. Apply verified access changes to future actions. Retain saved prints. Existing verified Pro works offline. |
| 67–69 | Paused capture, draft, interrupted export | Resume at first missing pose or start over. Recover or discard a draft. Retry export or return to Studio with edits intact. |
| 70–72 | Backdrop collections, comparison | Preview selected pose, eight swatches in two rows, tier badge and booth-default help. Drag divider from 50% against Velvet, or Walnut when Velvet is selected. Back returns to collection. |
| 73–75 | Sunset, Walnut + Sepia, Sunset in color | Show materials under the same grade. Try/undo Sepia retains the prior film. Gate Sunset through Pro. |
| 76–78 | Sunset + Sepia, apply, default | Use commits backdrop and trial film across the strip. Cancel drops both. Reset to Velvet through the picker. Every new session’s first review shows Velvet. |
| 79–81 | Framing | Offer headroom and shoulder tips for one or two people. Use still-image results in Developing to report an empty frame and offer retake. Keep segmentation out of the live camera. |
| 82–84 | Low light, unavailable, processing | Suggest better light. Retry or use import on unsupported hardware. Show real progress per shot, return to the edited strip once ready. |

### Interaction details shared across screens

- Reproduce the final cascade at the 390 × 844 reference size, then adapt to safe areas and smaller or larger iPhones. Use the dark #181614 Booth, #F7F1E5 editor, warm textured stage, slightly tilted preview, italic headings and shot labels, DM Sans controls, four distinct review icons and rounded #A6231E primary actions. Save image uses #FFF3E2 with bold DM Sans. Keep tilt and stage shadows outside the PNG.
- **Developing** uses a dark stage, centered Sinta wordmark and a 265 pt wide 3:4 proof with a warm ivory border, deep lower margin and −3° tilt. Reveal the developed image top to bottom over a film-graded natural still. Show “Developing…” in 34 pt italic Georgia, “Applying Velvet to 3 shots” or “Applying Walnut to your retake” in 16 pt DM Sans, and a 166 × 3 pt progress line. Derive names and counts from the active job. Use a static proof and accessible progress with Reduce Motion. The prototype’s 1.95 s timeout is illustrative. A timer must never advance the flow.
- Both horizontal film rows use immediate selection, consistent order, retained scroll position and automatic reveal of the active tile. Booth, Settings and Print Studio share rectangular gradient swatches with 9 pt corner radii for all film controls. The main print shows the applied film. Only backdrop comparisons request pose thumbnails. The library has a fixed 3 × 3 grid without filters or scrolling at standard text sizes. Scale artwork before reducing readability. Provide accessible labels and a large-text fallback.
- Tap the mounted print in Review, Studio or Print to enlarge and dismiss back to the same state. Preserve tab, selection and adjustments across navigation. Sheets dim and disable the underlying controls, contain accessibility focus, restore it on dismissal and respect Reduce Motion. Keep controls reachable above the keyboard.
- In imported Review use **Replace** and **Photos** in place of Retake and Backdrop. Imported photos retain their own scenery. Explain the Booth requirement if Backdrop is opened in Studio. Never substitute demo portraits.

### Approved product decisions

The architecture, sequence and decisions below were approved on 18 December 2026. They resolve differences between the brief and prototype. Phase 1 remains limited to the camera trial through basic export.

| Issue | Approved behavior |
| --- | --- |
| Free backdrops | Velvet, Walnut and Onyx are Free. Mocha, Sunset, Ivory, Dots and Stars require Pro. Set an explicit entitlement on every catalog item, independent of order. |
| Live picker vs indexed premium previews | Follow the brief and live lock-on-tap behavior. Use the indexed detail and premium preview art inside the upgrade context. Cancel restores the originating trial. |
| Booth film controls, 19 December device feedback | The live tiles visibly lagged behind movement. Use labeled static swatches with a selection outline and keep the chosen grade live on the main viewfinder. This supersedes the earlier natural-thumbnail direction for the Booth row. |
| Print Studio film controls, 21 December device feedback | Match Booth’s static gradient swatches for all nine films in Quick picks and the library. Keep photo previews on the main print and in the Backdrop picker. |
| After Capture design review, 22 December | Follow the live HTML layout, typography, actions and materials. Keep static film colors and use the prototype’s rounded boxes in Booth, Studio and both libraries. Use the same full layout illustration even when the draft needs another shot. |
| Camera flip and mirror, 22 December | The owner extended the earlier front-only scope. Open on the front camera. Switch lenses in Booth before a countdown. Remember screen flash for selfies and hardware flash for the rear camera separately. Both start off, as does selfie mirroring. Keep the rear preview and rear shots unmirrored. |
| Stop, layout changes and missing shots | Keep completed shots and hidden extras in the draft. Offer resume, fill missing slots or use a fitting layout. Block incomplete prints. For one import, request another image. Four Free imports can use three while retaining the fourth for upgrade. Avoid silent duplication or deletion. |
| Import order and editing | Use the system ordered picker, then Review for arrangement and replacement. Preserve import orientation independently of selfie mirror and flash. |
| Text | Limit captions to 30 user-perceived characters. Use a left-aligned DD MMM YYYY stamp fixed to the session date and an optional Pro signature. |
| Share and archive | Count an iOS-reported completed activity with no error. Delivery to the recipient cannot be inferred. Failed, cancelled and unknown outcomes consume nothing. Keep optional local copies of successful saves and shares, count repeat exports, and omit the demo's eight-item memory cap. After revocation, keep prints viewable and require a compliant Free derivative or restored access for premium re-export. |
| Draft lifetime | Keep one recoverable draft, including incomplete capture, until explicit discard or confirmed replacement. Local print history is optional and independent of draft recovery. Explain storage in Privacy and confirm the backup policy before release. |

## 2. Compatibility and dependency choices

The initial workspace contained the planning documents and references. The Phase 1 app now pins pnpm 10.15.1 and Expo 58.1.4. Check the official SDK matrix and peers again before dependency changes.

| Area | Assessment and recommendation |
| --- | --- |
| Expo and iOS | Target Expo SDK 58 with React Native 0.88, React 19.3, TypeScript, Expo Router, New Architecture and an iOS development build. SDK 58 lists iOS 16.4+, Xcode 26.4+ and Node 22.13.x minimum. Sinta requires **iOS 17.0+** as of 19 December 2026. The installed Xcode 27.3 toolchain resolved the Expo pod’s recommended deployment target to 17.0. Use the same minimum in Expo app configuration, the imaging pod, Swift package and simulator fixture. [Expo matrix](https://docs.expo.dev/versions/latest/) · [Architecture](https://docs.expo.dev/guides/new-architecture/) |
| Local environment | Verified 18 December 2026 on macOS 26.7.4. Xcode 27.3 (27C47) is selected with iPhoneOS SDK 27.3 and Swift 6.4.4. License and first-launch checks passed. Swift type-checked AVFoundation, Vision, Core Image and MetalKit imports for arm64 iOS 16.4. Git 2.54.0, Node 22.22.3, pnpm 10.15.1 and CocoaPods 1.16.2 responded. Expo dependency checks, simulator build and unsigned iPhone compilation passed. The 18 December builds did not exercise signing. Recheck [Apple submission requirements](https://developer.apple.com/support/upcoming-requirements/) before release. |
| Resolution | Expo 58.1.4 metadata lists RN 0.88.2, Router ~58.1.1 and dev client ~58.0.23. RN accepts this Node line and React 19.3. The project pins pnpm and resolves from one lockfile. Native autolinking verification passed. [Expo package map](https://unpkg.com/expo@58.1.4/bundledNativeModules.json) · [RN manifest](https://registry.npmjs.org/react-native/0.88.2) |
| Swift integration | Local Expo Modules support native views and functions with autolinking. Use Continuous Native Generation and a development client. Expo Go lacks Sinta's custom binary. Rebuild after native changes. [Local module tooling](https://docs.expo.dev/more/create-expo-module/) · [Development builds](https://docs.expo.dev/develop/development-builds/introduction/) |
| Gestures and styles | Use React Native StyleSheet with centralized design tokens initially. Router peers resolved Gesture Handler 3.4.0, Reanimated 4.7.1 and Worklets 0.13.1 transitively. Recheck Expo versions before using them directly. Reanimated 4 requires the New Architecture. Keep camera processing in Swift. [Compatibility](https://docs.swmansion.com/react-native-reanimated/docs/guides/compatibility/) · [Package peers](https://registry.npmjs.org/react-native-reanimated/4.7.1) |
| Optional libraries | Unistyles 3 and MMKV 4 both introduce Nitro Modules and version coordination. Defer both. Use SQLite for small preferences when persistence arrives. Add Zustand for cross-route session selectors if needed, Expo Font for bundled fonts, Expo Image for local thumbnails and Expo Haptics for intentional feedback. Verify their actual resolved peers in the chosen build. [Unistyles](https://unistyl.es/v3/start/getting-started/) · [MMKV](https://github.com/margelo/react-native-mmkv) · [SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/) |
| Photos and files | Use PhotosUI ordered PHPicker for import, Image I/O for decode, PhotoKit add-only for confirmed saves and Swift FileManager for atomic media writes. Keep Expo FileSystem optional for JS file operations. Expo MediaLibrary's legacy saveToLibraryAsync is deprecated in the main API. Asset.create is the current alternative if adopted. [Apple picker](https://developer.apple.com/documentation/photokit/selecting-photos-and-videos-in-ios) · [MediaLibrary](https://docs.expo.dev/versions/latest/sdk/media-library/) |
| Sharing | Expo Sharing's shareAsync returns `Promise<void>`. For quota decisions, expose UIKit's UIActivityViewController completion flag and error through Swift. Verify actual extension behavior on device. [Expo Sharing](https://docs.expo.dev/versions/latest/sdk/sharing/) · [Apple callback](https://developer.apple.com/documentation/uikit/uiactivityviewcontroller/completionwithitemshandler-swift.typealias) |
| Commerce | One StoreKit 2 non-consumable. Load Product.displayPrice, verify transactions, observe updates from launch, reconcile currentEntitlements, finish delivered purchases and provide user-initiated restore via AppStore.sync(). PHP 199 is a pricing proposal. Buying or restoring may need connectivity. [Entitlements](https://developer.apple.com/documentation/storekit/transaction/currententitlements) · [Restore](https://developer.apple.com/documentation/storekit/appstore/sync%28%29) |
| Verification | Use SDK-matched jest-expo, Jest and React Native Testing Library compatible with the installed React version. Add XCTest for native code, Maestro for critical flows and Instruments for performance. EAS Build is optional for distribution. Omit network telemetry and third-party purchase services at launch. [Expo testing](https://docs.expo.dev/develop/unit-testing/) |

## 3. Approved architecture

Use a single project. Start with one local Swift imaging module housing camera and renderer as separate Swift components so both can share buffers, transforms, a Metal device and the same render graph. This consolidates the brief's two proposed imaging packages. Introduce a separate StoreKit module in the commerce phase.

| Location | Responsibility |
| --- | --- |
| `app/` | Thin Expo Router routes for onboarding, Booth, Developing, Review, Studio, Print, Films, Backdrops, Settings and My prints. Present paywall and contextual sheets from their caller. Guard routes when no draft exists. |
| `src/features/` | Screen logic and feature-specific components for capture, developing, import, review, studio, library, export, purchases and settings. Keep sheet drafts local. |
| `src/ui/`, `src/theme/` | Shared navigation, buttons, sheet, film rail, badges, shot row, preview mount, typography, spacing, colors and accessible icons. |
| `src/domain/` | Typed catalog, access rules, shot ordering, layout requirements, edit recipe, export eligibility and date logic. Keep pure operations independent of navigation and native services. |
| `src/state/`, `src/data/` | One session store, preferences, versioned SQLite migrations, draft metadata, saved print index and export attempts. Pass route IDs instead of duplicating state. |
| `modules/sinta-imaging/ios/` | Capture session, live film preview, still-image segmentation, geometry, film graph, print renderer and file lifecycle. Add Photos and sharing adapters here when needed. Expose a small typed Expo Modules interface. |
| `modules/sinta-purchases/` | StoreKit product, verification, updates, revocation and restore. Emit typed entitlement and purchase outcomes. |
| `assets/` | Versioned backdrops, fonts, icons, LUTs, textures, authorized samples, optional audio and license notices. Keep test fixtures separate. |

### Contracts and recovery

1. **Capture** follows permission → ready → countdown → capture and persist each pose → Developing → Review. Swift owns the monotonic timer and serializes starts, stops and interruptions. Send JS lightweight events tagged with session, attempt and slot IDs. Close the capture sequence before starting any segmentation. A paused sequence resumes at the first missing still. An interrupted development job resumes only unfinished shots. Discard invalidates pending callbacks.
2. **Shot** has a stable ID, origin, relative source path, orientation, mirroring, normalized crop and capture time. Persist the clean still first. Record the mask path, image and mask extents, alignment transform and validated composite revision during Developing. Track captured, developing, ready or failed per shot. For retakes stage the candidate separately and swap by selected ID only after successful processing. Preserve the old shot, other IDs, order and recipe on failure or cancellation.
3. **Recipe** stores schema and catalog versions, ordered IDs, layout, paper, film, backdrop, strength, grain, warmth, grain seed, caption, date value and signature. Quality belongs to export settings. Use temporary film and backdrop selections with explicit commit or cancel. Cache by shot revision, recipe and size. Reject superseded renders.
4. **Durability** uses protected Application Support for drafts and saved prints, Caches for regenerable previews and temporary URLs for exports. Exclude transient private sources from backup. Stage writes, commit metadata transactionally, then remove superseded files. Reconcile missing files, interrupted attempts and orphan staging on launch. Migrate old recipes and preserve prints across upgrades. Keep binary media outside SQLite.
5. **Export** requires a usable composite for every required Booth shot, freezes a validated recipe, serializes taps and records a unique attempt. Recheck access and the current local day immediately before handing off. Commit success and the Free day together once per attempt after PhotoKit success or completed share. Use a unique Free-day record. On cancellation, denial or failure, release the attempt. If killed during external handoff, mark outcome unknown, avoid automatic resubmission and allow explicit retry. iOS and SQLite cannot commit atomically. A local allowance remains best effort across clock changes and reinstalls.
6. **Archive** keeps a flattened PNG plus thumbnail and descriptive metadata when enabled. An archive write failure after confirmed external success must clearly report the missing local copy and allow local repair without a second charge. Delete only the selected app files. Recheck entitlement and allowance on repeat export. Keep original saved prints viewable after revocation, offer a compliant Free derivative or restore before re-exporting premium output.

## 4. Camera, replacement and film quality

### Native pipeline

- **Booth and countdown** — AVFoundation video data output → oriented CVPixelBuffer → Core Image film → MetalKit view. Preview the actual scene during the entire sequence, including retakes. Mount one live camera surface. Use labeled, static color gradients for the Booth film controls. Keep Vision and backdrop compositing out of this path. Use a dedicated session executor, bounded buffer pools and a reused Metal-backed CIContext. Drop stale preview frames. Use AVCapturePhotoOutput for clean full-resolution stills, independent of preview grading. [AVCam](https://developer.apple.com/documentation/avfoundation/avcam-building-a-camera-app) · [Frame drops](https://developer.apple.com/library/archive/technotes/tn2445/_index.html) · [CIContext](https://developer.apple.com/documentation/coreimage/cicontext)
- **Developing** — Once all requested sources are safely stored, run VNGeneratePersonSegmentationRequest on each saved still. Start with accurate quality and serial processing to limit peak memory. Preserve both people in one mask. Normalize orientation, crop and selfie reflection once, map the mask to image extent, cache it and validate alignment. Composite onto Velvet, then apply the selected film once. Noir should make the curtain monochrome. [Vision segmentation](https://developer.apple.com/documentation/vision/applying-matte-effects-to-people-in-images-and-video)
- **Progress and retakes** — Count unique completed composites for this attempt. Use three for Trio and one for a retake. Keep results in shot order, ignore late events and prevent navigation past unfinished work. A retake inherits the current backdrop and film. Reordering and changing film or backdrop reuse the saved masks without rerunning Vision.
- **Realism** — Preserve soft alpha through edge-aware upsampling. Compare restrained edge cleanup and color spill correction on hair, fingers, glasses and clothing. Match backdrop perspective, softness, light falloff and grain to the subject. Inspect for halos, retained room fragments, missing hands and inconsistent edges between poses. Avoid smoothing away fine detail.
- **Failure handling** — For no person, missing, corrupt or misaligned masks, identify the shot and offer retry from the saved still or a retake. Preserve successful work. Block incomplete Booth output and quota consumption. Use only valid composites for Review, comparison, Studio, archive and export. Keep natural imagery confined to the capture flow and the Developing reveal. Imported originals follow the explicit import flow.
- **Film** — Use one versioned preset definition per look. Tag source color space, normalize wide-gamut/HDR sources consistently, composite in a defined linear working space, transform into the LUT's authored color space, then apply the look with preset contrast, exposure, warmth, vignette and strength. Add seeded, scale-aware grain to photos before drawing paper and type. Encode tagged sRGB PNG via Image I/O. Avoid repeated JPEG generations. Render one print frame at a time at sufficient target resolution and release intermediates.
- **Load control** — Profile a 30 fps preview target, measure real processed frames, lower preview resolution under pressure and suspend optional thumbnail work. Retain still quality. Handle thermal pressure, memory warnings, camera interruption, audio-free operation and resumption explicitly.

### Catalog and geometry

| Content | Ordered specification |
| --- | --- |
| Film row 1 · Free | Velvet — warm reds, Sepia — brown tones, Noir — high contrast monochrome |
| Film row 2 · Pro | Instant — faded blacks, Manila — warm highlights, Honey — amber |
| Film row 3 · Pro | Cocoa — deep browns, Pearl — soft mono, Linen — low contrast |
| Backdrops | Velvet, Walnut, Onyx, Mocha, Sunset, Ivory, Dots, Stars. Separate film and backdrop IDs even for Velvet. Exclude a real-camera option. |
| Papers | Ink #11100F, Ivory #FFF9E9, Cherry #871C16, Blush #F4C7BF. First two Free. Use contrasting footer ink per paper. |
| Adjustments | Strength 0–100, grain 0–35, warmth −50 to +50. Live defaults 100, 8, 0. Pro controls only. |
| Delivery | Unlimited capture for both tiers. Free gets one successful save or share per local calendar day, signed 1080 px PNG. Pro gets unlimited 1080 or 2160 px PNG with optional signature. |

Use the live `printCanvas` geometry at HTML lines 711–724. Each frame is 360 units wide, 360 high for Trio and 460 otherwise. Center crop from the 3:4 pose. Outer margin 17, gap 9 except Instant 0. Footer 65 with any mark, caption or date, otherwise 17. Scale by requested long edge and round the final canvas once. Use Core Graphics and Core Text for precise assembly.

| Layout | Columns × rows | With footer at 1080 / 2160 | Clean at 1080 / 2160 |
| --- | --- | --- | --- |
| Trio · Free | 1 × 3 | 361 × 1080 / 721 × 2160 | 376 × 1080 / 752 × 2160 |
| Duo · Free | 1 × 2 | 421 × 1080 / 842 × 2160 | 442 × 1080 / 884 × 2160 |
| Instant · Pro | 2 × 1 | 1080 × 776 / 2160 × 1553 | 1080 × 708 / 2160 × 1415 |
| Four · Pro | 2 × 2 | 815 × 1080 / 1630 × 2160 | 856 × 1080 / 1711 × 2160 |

HD and clean variants require Pro. The narrow signed Trio leaves roughly 330 pixels across each pose at Standard. Check fine hair and footer readability at actual output size.

## 5. Asset and platform checklist

The HTML embeds five TTF faces and two 1086 × 1448 PNGs. One PNG supplies four demo poses and the other simulates the natural outdoor scene and empty frame. Its procedural walls, color-key approximation, random noise and browser filters establish visual intent. Production artwork, film profiles and consented quality fixtures remain to be sourced or authored.

- [ ] **First trial** — Obtain licensed, high-resolution Velvet red drapery and Walnut panels with soft central light, color and Noir references, the Sinta signature and one/two-person test scenes. Validate crop coverage on the largest output before approving masters.
- [x] **Remaining backgrounds** — Onyx and Mocha curtains, Sunset's diagonal warm light, softly folded Ivory, dark Dots and printed Stars on pleated midnight cloth. Prepare color-tagged masters, optimized bundled versions and matching swatches.
- [ ] **Film and paper** — Nine authored LUTs or equivalent calibrated recipes with named input/output spaces, grain specification, neutral chart and reference images. Include textured editor surface, red final curtain, paper colors and print shadows. Keep the exported print clean of presentation effects.
- [ ] **Type and iconography** — Map Logo to Playfair Display Bold Italic, Journal to Italic and Book to Regular. Include DM Sans Regular and Bold, Georgia Italic and system mono where used. Verify font metrics in React Native and Core Text. Carry the two OFL notices with bundled fonts. Prepare the move, camera, layout and curtain icons plus controls, badges, navigation, app icon and launch assets.
- [ ] **Release assets** — Obtain rights for onboarding imagery, optional feedback sounds and marketing screenshots. Track author, license, allowed distribution, version and source per asset. Bundle runtime resources locally. Review screenshot subjects and fixture consent.
- [ ] **Native configuration** — Include AVFoundation, Core Media, Core Video, Vision, Core Image, Metal, MetalKit, Core Graphics, Core Text, Image I/O, UIKit, PhotosUI, Photos and StoreKit as each phase needs them. Configure camera and add-only Photos usage descriptions, signing, bundle ID, In-App Purchase capability, product ID and StoreKit test configuration. Ordered picker import requires no broad library prompt. Audio capture is outside scope.

## 6. Delivery sequence and acceptance

The brief budgets 34–49 working days for one developer, approximately 7–10 weeks, excluding App Review. Its original workstreams overlap the milestones below. Treat that estimate as provisional. Re-estimate after the first device trial using actual mask quality, performance, asset readiness and device coverage. Start sourcing artwork alongside the toolchain work.

### Phase 1 · Natural camera preview through basic export

- [x] Recheck official matrix and package peers, select compatible Xcode, create the Expo TypeScript app with pnpm while preserving references, pin the toolchain and add the local Swift module.
- [x] Produce a signed iPhone development build. On 19 December 2026, the Debug build passed `codesign --verify --deep --strict`. Xcode’s `devicectl` installed and launched Sinta 0.1.0 (1) on an iPhone 16 Pro running iOS 27.2. Camera and export checks remain open.
- [x] Implement front-camera preview, static Booth film swatches, timer, still capture, private storage, access denial and interruption handling in the local Swift module and native Booth.
- [x] Implement Developing, per-shot recovery, aligned mask caching and automatic Review. The app uses provisional Velvet and Walnut artwork and three development film recipes.
- [x] Implement Review selection, adjacent moves, replacement staging, film and backdrop confirmation, and a signed Standard Trio PNG with an add-only Photos handoff.
- [x] Run strict TypeScript, lint, Jest/RNTL, XCTest, the iOS bundle export, module verification, Expo dependency checks and Expo Doctor. See [Phase 1 verification and device instructions](README.md).
- [x] Correct mask decoding, reduce original background color at soft edges and refresh cached composites without changing saved originals or masks.
- [ ] Compare the updated Review against the original Sepia Trio on the iPhone. Check the crown, loose strands, ears and shoulders against both Velvet and Walnut. Verify that the lighter outline is reduced without clipping the hairline.
- [ ] Validate the full flow on hardware. No device sign-off is implied by the implementation checks above.

**Edge tests on 19 December 2026** — The supplied print showed a pale outline in all three poses. On iPhone 17 Pro Simulator (iOS 26.1), reading gray PNG samples as raw coverage changed 25% to 54% and 50% to 74%. Decoding the PNG with its color profile restored all seven test levels within 0.8 percentage points. After decoding, estimating subject color from nearby solid pixels reduced absolute linear intensity error by at least 40% at each of six synthetic mixed pixels compared with direct blending. The one-pixel strand kept its fractional coverage. The original Vision silhouette stays intact. This cannot restore hair missing entirely from the saved mask. All 12 XCTest and 12 Jest tests passed, including draft recovery with synthetic masks. Device fidelity and timings remain unmeasured.

**Measured on 18 December 2026** — Nine Jest/RNTL and eight XCTest cases passed. Expo Doctor passed 20/20. The Debug app built for the simulator and for generic iOS with signing disabled. On iPhone 17 Pro Simulator, iOS 26.1, Maestro exercised Review on a synthetic draft, moved the third shot left, switched to Walnut, applied Noir, returned to color, previewed the strip, saved to simulator Photos and verified the repeat-save limit. The Photos PNG matched the rendered 361 × 1080 sRGB file byte for byte. On iPhone SE (3rd generation) Simulator, iOS 18.6, denying Photos access left zero export days recorded and all three shots ready. Denying camera access on retake and cancelling returned to Review. Both simulators used synthetic masks. No physical camera, live FPS, Vision latency or subject quality was measured.

**Proof-of-concept scope** — Swift owns the serial session, a protected versioned JSON ledger and separate photo, mask and rendered files. React Native displays snapshots and sends revision-checked commands. The ledger covers one recoverable draft and successful local export days. SQLite migrations, expanded catalog, optional print history and purchases stay in later phases. The trial replaces the full Studio entry with Preview print, offers only Velvet and Walnut backdrops, and saves to Photos. Screen flash stays off.

**Booth and draft checks on 19 December 2026** — The old row updated each small preview every ninth submitted frame. The new row mounts no camera views. React Native tests verified a single live surface, film selection and locked retake controls. A simulator with a stand-in camera showed the ring moving from Velvet to Noir. The physical iPhone reconnected to Metro. Measure motion and FPS separately on the device.

On a fresh simulator, a draft from the previous renderer opened in Review with three refreshed composites and a new strip. The six source and mask files were byte-identical to the originals. Only the composite revision changed in the ledger. After an initial driver disconnect and a refresh during testing, Maestro completed the individual Review, save, daily limit and swatch assertions. The Review and swatch runners stalled after their final assertions and were stopped manually.

**Acceptance checks from the updated brief**

- [ ] In airplane mode, change film and verify the room or outdoor scene remains visible. Instrument the native Vision request boundary. Assert zero segmentation requests in preview, countdown and between shots, including retake preview.
- [ ] Start Developing only after three stills are saved. Verify progress follows completed composites even under artificial delays. Confirm automatic Review with Velvet on all poses, selected film applied once, and correct orientation, mirroring and crop.
- [ ] Choose Walnut, reorder and retake one shot. Verify only one new still is segmented, both unaffected shots and order survive, and the replacement uses Walnut. Start a new session and verify Velvet returns after capture.
- [ ] Switch Noir back to color and confirm source and mask reuse. Compare the signed 361 × 1080 PNG with the edited strip and verify its long edge is 1080 px.
- [ ] Exercise denied access, interrupted capture and development, no person, failed masks and cancelled retakes. Confirm retry targets only failed work, rollback preserves prior shots, abandoned results are ignored and failed attempts consume no allowance.
- [ ] Test one and two people, moving hands, loose hair, low light and outdoor light on an iPhone. Verify both subjects survive compositing and compare edge detail across shots.

**Device evidence and stop point** — Record model, iOS, build mode, preview resolution, rendered FPS, dropped frames, countdown-end to exposure, last exposure to first fully rendered Review, peak memory and thermal state. Report request counts by state and per-still processing time. Separate measured results from untested assumptions. Summarize evidence and revise the estimate before full editor or purchase work.

### Phase 2 · Design system, first run and Booth

- [x] Implement reusable controls, typography, system symbols, modal focus and guarded session transitions. Add first-run guidance, privacy, Settings, replay and camera denial handling. The camera request follows an explicit tap. A saved draft takes precedence over onboarding.
- [x] Implement 1, 3 and 5 second timers, layout choice before capture, mirror and screen flash, progress, stop, resume and confirmed discard. Restore the selected film across sessions only by opt-in. New sessions start over Velvet. Keep the active backdrop during retakes.
- [x] Define all nine films, eight backdrops, four papers and four layouts with explicit entitlements. Verify both access tiers in tests. Only Duo and Trio are selectable in the Free client. The shared ledger retains ordered shots and layout, and defaults legacy drafts to Trio. The native session rejects obsolete revisions and late capture callbacks.
- [x] Check welcome and Booth screenshots on a 375 × 667 iPhone SE (3rd generation), 390 × 844 iPhone 14 and 440 × 956 iPhone 17 Pro Max simulator. The paired strips, ivory typography and red welcome surface follow the prototype. The Booth check used an empty camera surface, static film swatches and system symbols. Licensed portraits remain outstanding.
- [ ] Exercise screen brightness, interruption, capture timing, preview smoothness and VoiceOver on a physical iPhone in Release. Verify focus return on dismissal, completion announcements, rapid shutters and two- and three-shot recovery in airplane mode.

**Evidence, 19–20 December 2026** — TypeScript, lint, 22 Jest tests, 17 native XCTest cases, iOS bundle export, simulator and signed device builds passed. The Debug client was installed and launched on the iPhone 16 Pro and connected to Metro. On the simulator, the native tests exercised a delayed exposure, duplicate starts, stop, interruption, late callbacks, screen overlay removal, count limits, legacy data and a signed Duo export. Maestro exercised onboarding, Settings, privacy, permission denial and replay. Device brightness, delivery FPS, exposure timing, real segmentation counts, hair fidelity and VoiceOver remain unmeasured. See [verification notes](README.md#phase-2-verification).

**Scope** — The Pro layouts are locked, with counts and eligibility covered by fixtures. The later milestones own production looks, ordered import, post-capture layout changes, the full editor, print history and StoreKit. The denial screen offers Settings and retry. It will gain import in Phase 4.

### Phase 3 · Production backgrounds and film

- [x] Complete the eight backgrounds and nine film recipes. Generate bounded backdrop previews from a common pose. Implement both rails, the 3 × 3 library, staged selections, comparison drag, Sepia trial, reset and apply-to-all.
- [x] Add framing guidance, EXIF-based low-light tips and post-capture empty-frame, unsupported and processing states.
- [ ] Tune still mask quality and development latency across the device matrix. Profile the live film preview separately under sustained load.
- [ ] Establish approved reference renders for skin tones, shadows, highlights, neutral grays and saturated reds. Lock recipe versions and compare edited previews with downscaled exports.

**21 December 2026** — Revision 3 uses eight original 1800 × 2400 sRGB backdrops and nine deterministic grades. The [synthetic reference sheet](references/phase3-looks.png) awaits approval. Twenty XCTest cases and 26 Jest tests passed, including all 72 combinations, separate sources and masks, sample colors in the edited print and stale request rejection. The Maestro looks flow passed on iPhone 17 Pro Simulator, iOS 26.1. The signed Debug client launched on the iPhone 16 Pro and connected to Metro. Real skin tones, overlapping subjects, hair, sustained preview FPS and capture timings remain open. Phase 4 moves the second film row from temporary Review placement into Studio.

**Acceptance** — Verify every film/backdrop combination on a deterministic fixture. Both rails match the grid. Cancel restores the previous film and wall. Two people survive changed backgrounds, including overlapping poses. Review and saved results agree on orientation, composition and look. Invalid masks block final output.

### Phase 4 · Review, import and Print Studio

- [x] Extend move and single-replacement handling to the layout catalog. Keep extra poses in the ordered draft. Display gaps in layout diagrams and request missing images before committing a larger Free layout.
- [x] Add the ordered iOS picker, one-photo recovery, selection changes, preview ordering, replacement, cancellation and Photos actions. Keep imports independent of camera permission, Booth mirror, masks and backdrops.
- [x] Implement Layout, Paper, Film, Adjust and Text in Print Studio, staged Pro controls, caption clearing, date, signature, Remove watermark, enlargement, Edit, Booth and New session transitions.
- [x] Migrate to a version 2 draft, persist the active tab, ordered shots, date and edit recipe, and recover the same Free print after termination.
- [ ] Validate on physical devices. Check a real retake and added shot, unavailable iCloud originals, keyboard and VoiceOver behavior, caption fit for different scripts and cancel paths. Repeat on verified Pro once Phase 6 supplies entitlements.

**21 December 2026** — TypeScript, ESLint, 37 Jest tests, 25 native tests, Swift formatting, Expo Doctor (20/20), iOS export and both Debug builds passed. The separate online Expo package check timed out. One native test simulates a missing file provider and checks the prior IDs, edits and allowance. Another regenerates an identical PNG after restoring the ledger. Maestro on an iPhone SE simulator with camera access denied exercised ordered import, reorder, replacement, cancellation, Duo to Trio, caption entry and clearing. The imported Trio saved in simulator Photos matched the rendered 361 × 1080 sRGB PNG byte for byte. One export day was recorded and a repeat save was blocked. The iPhone 17 Pro simulator demonstrated retained extras, paper, film, sliders, date, signature and return to the originating tab. A second simulator run confirmed that both Studio film controls display circular swatches and applying Sepia updates the print. Tests cover captured and imported photos. A Debug build was installed, launched and connected to Metro on iPhone 16 Pro. No physical capture or export is recorded as verified. See the [test notes](README.md#phase-3-and-4-verification).

**Access boundary** — Pro adjustments, text, signature removal, paper and layout previews are temporary. Review and export require a permitted recipe. StoreKit purchase, paywall cancellation and verified Pro persistence remain Phase 6 work. The current print action still uses the existing signed Standard PNG and allowance.

**Acceptance** — Retaking or replacing one pose preserves all other IDs and edits. Import works without camera access. A failed replacement or cancelled paywall leaves the previous draft usable. Test HEIC, JPEG, PNG, rotated, mirrored, wide-gamut, oversized and unavailable originals. Reopening a draft restores the same output.

### Phase 5 · Print, local collection and export allowance

- [x] Build the curtain print screen, dynamic quality sheet, HD upgrade and native Photos/share paths. Show selected resolution, branding and quota. Refresh the midnight countdown across foregrounding, day boundaries and time-zone changes.
- [x] Add the serialized attempt ledger, success and retry flows, local copies toggle, empty and populated My prints, repeat export, confirmed deletion, storage cleanup and recovery.
- [x] Exercise all 16 geometry combinations, quota races, cancellation, permissions, injected storage errors, lost callbacks, interrupted-ledger recovery and archive failure after simulated Photos success.
- [ ] Verify release handoffs to Photos and multiple share extensions on an iPhone. Exercise a real full disk, termination during export and live clock, time-zone and day changes.

**21 December 2026** — 44 JavaScript tests and 30 native tests passed at this milestone. The iPhone 17 Pro simulator cancelled a share without charge and saved a 361 × 1080 sRGB PNG. The local full-size copy and Photos file matched byte for byte. Repeat export showed the limit. Cancellation kept the local print and confirmed deletion removed only the local full-size file and thumbnail. The Photos file and one charged day remained. The SE simulator passed denial and retake cancellation. Maestro required separate runs after a driver disconnect. [Test steps and results](README.md#phase-5-and-6-verification).

**Storage decision** — Extend the existing protected, atomically replaced JSON ledger. Keep flattened PNGs and 420 px thumbnails in a separate directory. Persist the external receipt, Free day and outstanding local repair together. A missing result is unknown and requires an explicit retry. Repeat exports reuse the archived resolution and check access again. Revisit indexing and pagination under the release storage stress test.

**Acceptance** — Decoded PNGs match the dimension table and expected paper, text and signature. Free allows exactly one confirmed save or share per local day under ordinary use. A cancelled share, failed save or duplicate callback cannot consume an extra allowance. A later retry succeeds. Deleting an app print leaves the Photos copy intact.

### Phase 6 · Lifetime Pro

- [x] Configure the local non-consumable and verified entitlement source. Connect comparison, contextual upgrade, localized price, pending choice, Restore and Settings states.
- [x] Run the hosted local StoreKit test for product loading, purchase, duplicate purchase prevention, delayed approval, cancellation, verification failure, payment error, unavailable product service, restore, missing purchase and refund.
- [ ] Complete App Store Connect setup and repeat the purchase matrix with sandbox accounts, physical iPhone offline launch, account changes, reinstall and restore. Check the localized price and system confirmation in the release app.
- [x] Revalidate premium drafts on access changes. Preserve originals and offer explicit Free options. Deduplicate purchase updates and resume only a still-relevant pending action.

**21 December 2026** — The [isolated iOS test host](scripts/storekit-tests.rb) loaded [Sinta.storekit](native-tests/StoreKit/Sinta.storekit) and passed the StoreKit lifecycle test on iOS 27.3. Unhosted package tests had failed to deliver local transactions. The hosted test confirmed retained ownership during a simulated product service outage. Full offline and sandbox checks remain open. Verification also passed for 51 Jest tests and 31 Swift package tests, including a Pro HD export, revoked access, restricted premium re-export and explicit Free draft conversion with all four originals and masks retained. [Setup guide](README.md#storekit-setup).

Both the simulator and signed iPhone Debug builds passed. The simulator showed the unavailable product state for Manila without a local catalog. Comparing plans, keeping Free and cancelling the film trial returned to the original Velvet Trio. Physical installation of the new build was blocked by a locked device. [Verification details](README.md#phase-5-and-6-verification).

**Product setup** — The proposed identifier is `com.antinho.sinta.pro.lifetime`. ₱199 is a Philippines test price. The app requires a matching non-consumable and localized price from StoreKit before offering a purchase. Store ownership, agreements, price and availability are unconfirmed. No App Store Connect records have been modified.

**Acceptance** — Verified Pro unlocks all catalog items, customization, optional branding and unlimited output at both sizes. A fresh offline Free install can capture and edit. Existing verified Pro survives an offline launch. A revoked purchase removes new Pro privileges while saved prints remain viewable.

### After Capture design review · 22 December 2026

- [x] Apply the five embedded font faces, Georgia Italic navigation, prototype line icons, full-size paper and curtain textures and consistent sheet controls. The selected Save and Share sizes have a continuous red border and the alternate size has a beige border.
- [x] Replace the circular film controls with rounded gradient tiles. Keep film grading on the main preview. Use a consistent Four diagram in Booth, Review and Studio. Open the membership sheet from Remove watermark.
- [x] Adapt the eight procedural backdrops to 1800 × 2400 sRGB masters and separate small thumbnails. Revision 4 refreshes draft composites from saved sources and masks. Saved prints remain unchanged. The Backdrops badge opens help and Reset. [View the 72 synthetic combinations](references/phase3-looks.png).
- [x] Add front and rear camera selection on the session queue, restore the previous camera after a failed switch and keep Mirror shots in Settings. No new capture permission is required.
- [x] Align Settings and Privacy navigation outside the padded list. Keep the title centered and give Back and Info equal 44 pt targets. The iPhone 16 Pro simulator verified return to Settings and exit to Booth.
- [x] Open About Sinta from Info and keep How to use Sinta as a separate tutorial. On 22 December 2026 the iPhone 16 Pro simulator passed first-run navigation, Free details, Done, header swipe and outside dismissal. An iPhone SE simulator with an isolated Pro fixture verified Pro benefits and scrolling to Done. All 64 Jest tests passed. Device accessibility review remains open.
- [x] Request rear hardware flash per still through AVFoundation. Preserve the selfie light setting independently. Disable unsupported flash and return to Booth for retry if flash becomes unavailable. Simulator tests used a camera double for consecutive requests, settings, interruptions and retry. Physical LED output is pending.
- [x] Use the [supplied Sinta icon](assets/icon.png) with two overlapping photo strips, a camera and a heart on red velvet. Expo generated an opaque 1024 × 1024 asset. The iPhone 16 Pro simulator on iOS 18.6 showed both photo strips, the camera and heart inside the Home Screen mask.
- [x] Slow the Developing reveal to 2.2 seconds of animation across completed work. Respect Reduce Motion and skip the reveal during edits. The iPhone 16 Pro simulator displayed intermediate progress on a synthetic Trio.
- [x] Show a Booth flash shortcut in low light and give each affected shot a warning and Tips actions. Tests covered all 32 warning combinations across the four layouts. Synthetic iOS 18.6 checks covered shots 1 and 3 on iPhone 16 Pro and all three on iPhone SE. Verify exposure thresholds and retakes under real lighting on a physical phone.
- [ ] Review the icon and artwork on an iPhone. Verify front and rear orientation, mirror, flash, retakes, real portraits, large text, VoiceOver and sustained performance. Obtain portrait distribution rights before replacing the release illustrations.

The simulator checks covered iPhone SE, iPhone 14 and iPhone 16 Pro. The native camera test used a test double. The design comparison used the prototype source and simulator screenshots. [Verification and scope](README.md#after-capture-design-verification).

### Phase 7 · Device qualification and submission

- [ ] Run the device and failure matrix below, test migrations from earlier drafts, compare the After Capture screens and complete accessibility checks. Profile signed release builds in Instruments and exercise end-to-end flows in Maestro.
- [ ] Check clean install and upgrade in TestFlight. Verify launch and complete capture-to-save with networking disabled, including every runtime asset. Validate sandbox purchase and restore with networking available.
- [ ] Audit privacy manifests, required-reason APIs, permission copy, App Privacy disclosures, privacy policy, support URL, licenses, IAP metadata, App Store screenshots and review notes. Recheck submission toolchain and current guidance. [Review guidelines](https://developer.apple.com/app-store/review/guidelines/) · [Upcoming requirements](https://developer.apple.com/support/upcoming-requirements/)

**Acceptance** — A reproducible signed archive passes validation. TestFlight evidence covers camera, editing, archive, Free quota and Pro recovery. Resolve crashes, data loss, unsafe composites, purchase errors and blocking visual or accessibility issues before submission.

### Device matrix and proposed performance targets

These are initial engineering targets for the trial. No device measurements have been collected.

| Check | Method and pass condition |
| --- | --- |
| Hardware | Test the oldest intended iPhone, a representative midrange phone and a recent model, including compact and large screens. Record the lowest OS/device pair that passes. Use release-mode builds for timing. |
| Preview | Target 30 processed fps. Start with a sustained floor of 24 fps on the baseline device over 60 seconds after warm-up. Measure distinct film-graded frames and frame age. Verify zero Vision segmentation calls throughout live capture. Repeat under heat for ten minutes and record degradation. |
| Capture | Time at least 30 exposures per device. Provisional p95 target of 250 ms from countdown end to exposure. Measure processing separately. Verify one-second mode, zero missed or duplicate shots and bounded queue depth. Delay the next countdown until capture is ready. |
| Developing | Record median and p95 time from final exposure to visible Review for Trio and single retakes separately. Break down file writes, Vision, compositing and first display. Establish the latency budget after the trial. Verify progress cannot complete early. |
| Fidelity | One and two people, varied skin tones, loose hair, glasses, hands crossing, similar clothing/background colors, partial exits, low light, backlight and outdoors. Inspect video for flicker and stills at full size for spill, clipped faces, lost subjects and false foreground. Record failures by fixture. |
| Memory and recovery | Repeat ten capture/edit/HD cycles. Demand no unbounded retained buffers, terminations or stale results. Simulate backgrounding, interruption, permission changes, missing masks, corrupt files, low storage and termination between write stages. |
| Output and access | Verify all 16 layout/footer/size combinations, caption extremes, day rollover, simultaneous attempts, different share extensions, offline entitlement and revoked access. Use fixed fixtures for output comparisons and physical devices for system handoffs. |

### EAS configuration correction · 24 December 2026

- [x] Consolidate app settings under `expo` in `app.json` so GitHub builds resolve `ios.bundleIdentifier` as `com.antinho.sinta`. Preserve the linked EAS project ID. Verified with the installed `expo/config` resolver and `git diff --check`. A remote preview build remains unverified.
