# Sinta Photobooth — iOS development brief

## Start here with Codex

Use [Sinta-After-Capture.html](./Sinta-After-Capture.html) as the approved interactive reference. Keep both files together in `docs/`. This brief supersedes earlier instructions for live background replacement. The first milestone covers the camera through a basic export. Later sections describe the full release.

### Implementation prompt

Build the first working camera milestone for Sinta, an offline-first iPhone photobooth. Read this brief, inspect the repository and follow its project instructions. Preserve existing work and both reference files. If there is no app yet, set up an Expo TypeScript project with pnpm and an iOS development build.

Implement native screens with React Native and a local Swift Expo module. Match the interactive Booth flow in `Sinta-After-Capture.html`. Replace its sample photos, fixed animation timing and simulated capture with real device behavior. Keep the HTML out of the production app.

1. Show the front camera’s real surroundings with a live film preview. Include the curtain hint “Velvet after capture”. Keep person segmentation and background replacement off during preview and countdown.
2. Capture three full-resolution stills for Trio. After the last shot, show “Developing…” and run Vision on the stills locally. Preserve both people in a two-person shot. Composite each result over Velvet and apply the selected film once.
3. Open Review shots automatically when all three composites are ready. Support reordering, retaking one shot, changing Velvet to Walnut, switching between color and Noir, and exporting a 1080 px long-edge Trio PNG.
4. Exercise the acceptance checks below. Run available tests and report changed files, setup commands, results, missing assets and outstanding physical-device checks. Stop after this milestone and summarize evidence before adding purchases or the full editor.

### First milestone acceptance checks

- [ ] In airplane mode, capture and review a Trio. Verify that live film selection changes color while the room or outdoor scene stays visible. Confirm zero Vision segmentation requests during preview and countdown.
- [ ] After capture, show progress until processing completes. Check the first review for Velvet on all shots, the selected film and correct orientation, mirroring and crop.
- [ ] Choose Walnut, reorder the shots, then retake one. Verify the other shots and order stay intact, the replacement uses Walnut and the next new session defaults to Velvet after capture.
- [ ] Switch from Noir back to color. Verify that film and backdrop changes reuse saved sources and masks. Compare the exported PNG with the edited strip and check its long edge is 1080 px.
- [ ] Test denied camera access, interruptions, no person detected, failed masks and cancelled retakes. Never export an unprocessed shot or charge a failed attempt against the daily allowance.
- [ ] On a physical iPhone, test one and two people, moving hands, loose hair, low light and outdoor light. Record the device model, preview frame rate, capture delay and time from last shot to review. Separate measured results from untested assumptions.

### Why this stack

A pure SwiftUI app would simplify iOS integration. Expo plus Swift fits an experienced React Native developer and keeps UI code reusable. Defer Firebase, Supabase, Node.js, cloud storage, paid background removal, RevenueCat, Redux Toolkit and TanStack Query until a product requirement justifies them.

## Architecture and tools

Use Expo and TypeScript for the product interface. Keep capture, person masking and rendering together in Swift. This lets the team reuse React Native experience while keeping full-resolution images off the JavaScript thread.

### Recommended stack

- **App shell** — React Native, Expo development builds, TypeScript and Expo Router. Use pnpm and commit the lockfile.
- **Design and gestures** — React Native Unistyles, Reanimated, Gesture Handler, Expo Haptics and Expo Image for thumbnails.
- **Session state** — Zustand for shot order, active film, layout, backdrop, adjustments and selected export quality.
- **Local data** — MMKV for preferences. Expo SQLite for saved print records and export history. Expo FileSystem for photos and masks.
- **Native integration** — Expo Modules API with Swift views and functions. Use Xcode and a development build to test native changes.
- **Capture and masks** — AVFoundation for camera and stills. After capture, use Apple Vision’s `VNGeneratePersonSegmentationRequest` on each saved still.
- **Rendering** — Core Image with a reused Metal-backed CIContext for compositing and film effects. Core Graphics for print assembly.
- **Export and purchase** — Expo MediaLibrary, Expo Sharing and StoreKit 2 for a single lifetime unlock.
- **Quality and release** — Jest, React Native Testing Library and Maestro. Use Xcode Instruments, EAS Build and TestFlight. Sentry is optional.

### Suggested repository structure

app/ contains routes for Booth, Developing, Review, Studio, Print, Films, Backdrops, Paywall and Settings. Group feature code under src/features/ and shared UI, stores, services, database, theme and tests in dedicated directories.

modules/ contains sinta-camera, sinta-renderer and sinta-purchases. Bundle licensed curtains, textures, fonts, film LUTs and sounds under assets/.

Combine color lookup tables (LUTs) with adjustable grain, warmth and strength. Tune contrast, exposure and vignette per preset.

## Camera and editing

**The camera shows the real scene. Velvet appears after capture.** Velvet is also the name of a film preset. Store film and backdrop IDs separately. Choosing Noir, for example, should produce a monochrome Velvet curtain on first review.

### Rendering sequence

1. **Booth** — Use AVFoundation and Core Image for the native preview and live film effects. Use natural surroundings in Booth film thumbnails. Show the layout, film controls and curtain hint. Backdrop selection begins in Review.
2. **Capture** — Respect the timer and layout. Save clean stills with orientation, crop and mirror metadata in private local storage. Keep full-resolution buffers in Swift. Send React Native file references, shot IDs and processing state.
3. **Developing** — After the sequence, show a vintage print reveal and a progress indicator. Generate and cache an aligned mask per still, then composite the selected backdrop and apply the film. Use completed work to drive progress. Respect Reduce Motion. The HTML’s short delay and Skip countdown control are demo conveniences.
4. **Review shots** — Start a new session’s first review with Velvet. Select, move or retake a shot. Show the natural preview during retakes. Process only the replacement, using the current backdrop and film. Replace the selected shot only on success. Retain the old shot on failure or cancellation.
5. **Backdrop and Studio** — Let users change the backdrop across the strip in Review or Print Studio. Apply changes on confirmation and discard pending changes on Back. Use each clean source and mask to rebuild the composite, then apply film and adjustments, arrange frames and draw paper, captions, date and signature.
6. **Export** — Render the approved composition at the selected size, preserving aspect ratio. Never offer the real background as a final backdrop. Remove temporary files when no active session or saved project needs them.

### Failure handling

For denied camera access, explain how to enable it in Settings. On interruption, preserve completed work and offer a retry. If segmentation fails, identify the affected shot and offer retry or retake. Block export until every shot has a usable composite. Ignore late results from abandoned sessions.

### Film library and backdrops

Use one catalog of 9 bundled presets. Show all nine in a 3 × 3 grid without scrolling or category filters. Keep the same order in both horizontal film rows in Booth and Print Studio.

- **Row 1   /   Free** — Velvet (warm reds), Sepia (brown tones), Noir (high contrast)
- **Row 2   /   Pro** — Instant (faded blacks), Manila (warm highlights), Honey (amber)
- **Row 3   /   Pro** — Cocoa (deep browns), Pearl (soft mono), Linen (low contrast)

Mark locked films with Pro badges. Tapping one opens the purchase sheet. Highlight the selection and update the Use button with its name. Apply on confirmation. Back cancels.

Backdrop display order is Velvet, Walnut, Onyx, Mocha, Sunset, Ivory, Dots and Stars. Use stable IDs for access rules. Keep the real camera background out of the picker.

### Visual reference

Follow `Sinta-After-Capture.html` for the ivory canvas, rounded #A6231E buttons, italic headings and shot labels, DM Sans controls, four review icons and ivory Save image button.

## Access and delivery

Launch with a free tier and a proposed PHP 199 lifetime Pro unlock. Keep capture and editing local, with no sign-up, cloud storage or custom backend.

### Free and Pro behavior

- **Free** — One successful save or share per local calendar day. Standard PNG at 1080 px on the long edge with Sinta signature. Include 3 free films, 3 backdrops, 2 layouts and 2 papers.
- **Sinta Pro** — Unlimited exports, optional signature, 1080 or 2160 px PNG, all 9 films, 8 backdrops, 4 layouts, 4 papers, custom text and advanced adjustments.
- **Purchase handling** — Use a non-consumable StoreKit 2 product. Show the localized store price. Verify entitlements and handle purchase updates, cancellation and refunds. Offer Restore Purchases.
- **Export handling** — Keep Standard and HD in one sheet with dynamic details. Check access before export. Avoid double-counting retries. Test cancellation and sharing on a device.

A local daily limit is best effort. Clock changes or reinstalling can bypass it. Confirm how to count shares when completion cannot be verified. Purchases and recovery may require connectivity.

### Proposed roadmap   /   working days

- **01–02   Foundation** — Natural preview and after-capture proof of concept, 5–7 days. Complete the design system and project structure, 2–3 days.
- **03–04   Imaging** — Booth and countdown, 4–6 days. Still-image segmentation, backdrops and film rendering, 7–10 days.
- **05–06   Editing** — Review and Studio, 5–7 days. Export and local storage, 3–5 days.
- **07–08   Release** — StoreKit and limits, 3–4 days. Device testing and submission preparation, 5–7 days.

Planning estimate for one full-time developer is 34–49 working days, roughly 7–10 weeks. Revisit after the device trial. App Review time is separate.

[Apple AVCam](https://developer.apple.com/documentation/avfoundation/avcam-building-a-camera-app)

[Vision masks](https://developer.apple.com/documentation/vision/applying-matte-effects-to-people-in-images-and-video)

[Core Image](https://developer.apple.com/documentation/coreimage/cicontext)

[StoreKit 2](https://developer.apple.com/documentation/storekit/transaction/currententitlements)

[Expo Modules](https://docs.expo.dev/modules/overview/)