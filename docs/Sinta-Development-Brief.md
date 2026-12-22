# Sinta Photobooth — iOS development brief

## Start here with Codex

Attach Sinta-Studio.html (version 17) as the visual reference. Copy the prompt below into Codex to begin the first milestone. The remaining pages describe the full product.

### Implementation prompt

Build the first working camera milestone for Sinta, an offline-first iPhone photobooth. Inspect the repository and its instructions first. Preserve existing work. If the repository is empty, initialize an Expo TypeScript project with pnpm and an iOS development build.

Use React Native for the interface and a local Swift Expo module for camera capture and rendering. Follow Sinta-Studio.html for appearance and navigation. Build native screens and controls. Treat sample portraits, simulated purchases and HTML camera behavior as prototype references only.

Implement a front-camera preview with AVFoundation, on-device person segmentation with Vision, and a Velvet curtain background with Core Image. Support two people in one frame. Add a timer and capture three shots. Keep each source photo and its aligned mask locally so edits remain reversible.

Build a minimal review screen where I can switch Velvet to Walnut, try Noir and return to color without taking another photo. Render a Trio strip at 1080 pixels on the long edge. Keep camera frames out of JavaScript. Handle denied permission, interruption and missing masks without revealing the real background in a saved print.

Add tests for shot order, edit state and output dimensions. Run available checks. Report changed files, exact setup commands, test results, missing assets and any steps that require a physical iPhone. Stop after this milestone and summarize the evidence before implementing purchases or the rest of the editor.

### What to verify on an iPhone

Try one person and two people, moving hands, loose hair, low light and outdoor light. Check for flicker, cropped faces and mismatched mirroring. Compare the saved strip with the preview. Record device model, preview frame rate and capture delay.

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
- **Capture and masks** — AVFoundation for camera and stills. Apple Vision for person segmentation with VNGeneratePersonSegmentationRequest.
- **Rendering** — Core Image with a reused Metal-backed CIContext for compositing and film effects. Core Graphics for print assembly.
- **Export and purchase** — Expo MediaLibrary, Expo Sharing and StoreKit 2 for a single lifetime unlock.
- **Quality and release** — Jest, React Native Testing Library and Maestro. Use Xcode Instruments, EAS Build and TestFlight. Sentry is optional.


### Suggested repository structure

app/ contains routes for Booth, Review, Studio, Print, Films, Backdrops, Paywall and Settings. Group feature code under src/features/ and shared UI, stores, services, database, theme and tests in dedicated directories.

modules/ contains sinta-camera, sinta-renderer and sinta-purchases. Bundle licensed curtains, textures, fonts, film LUTs and sounds under assets/.

Combine color lookup tables (LUTs) with adjustable grain, warmth and strength. Tune contrast, exposure and vignette per preset.

## Camera and editing

Start every booth session with Velvet. Keep a clean source image for each shot so the user can change the backdrop, film or print layout after capture.

### Rendering sequence

- **01   Preview** — Read camera frames in Swift. Produce a person mask with Vision, blend the person over Velvet and grade the composite. Drop stale preview frames when processing falls behind.
- **02   Capture** — Capture a high-resolution still and generate an aligned mask. Record orientation, crop and mirroring with the shot. Pass file references and lightweight state to React Native.
- **03   Review** — Select, move or retake a shot. Preserve unaffected shots. Update the backdrop without baking previous effects into the image.
- **04   Studio** — Composite each source and mask with the selected backdrop. Apply film and adjustments, assemble frames, then draw paper, captions, date and signature.
- **05   Export** — Use the same recipe for preview and final rendering. Render from the source files at the chosen size. Preserve aspect ratio and clear temporary files after use.


### Film library and backdrops

Use one catalog of 9 bundled presets. Show all nine in a 3 × 3 grid without scrolling or category filters. Keep the same order in both horizontal film rows in Booth and Print Studio.

- **Row 1   /   Free** — Velvet (warm reds), Sepia (brown tones), Noir (high contrast)
- **Row 2   /   Pro** — Instant (faded blacks), Manila (warm highlights), Honey (amber)
- **Row 3   /   Pro** — Cocoa (deep browns), Pearl (soft mono), Linen (low contrast)


Mark locked films with Pro badges. Tapping one opens the purchase sheet. Highlight the selection and update the Use button with its name. Apply on confirmation. Back cancels.

Backdrop display order is Velvet, Walnut, Onyx, Mocha, Sunset, Ivory, Dots and Stars. Use stable IDs for access rules. Keep the real camera background out of the picker.

### Visual reference

Follow version 17 for the ivory canvas, rounded #A6231E buttons, italic headings and shot labels, DM Sans controls, four review icons and ivory Save image button.

## Access and delivery

Launch with a free tier and a proposed PHP 199 lifetime Pro unlock. Keep capture and editing local, with no sign-up, cloud storage or custom backend.

### Free and Pro behavior

- **Free** — One successful save or share per local calendar day. Standard PNG at 1080 px on the long edge with Sinta signature. Include 3 free films, 3 backdrops, 2 layouts and 2 papers.
- **Sinta Pro** — Unlimited exports, optional signature, 1080 or 2160 px PNG, all 9 films, 8 backdrops, 4 layouts, 4 papers, custom text and advanced adjustments.
- **Purchase handling** — Use a non-consumable StoreKit 2 product. Show the localized store price. Verify entitlements and handle purchase updates, cancellation and refunds. Offer Restore Purchases.
- **Export handling** — Keep Standard and HD in one sheet with dynamic details. Check access before export. Avoid double-counting retries. Test cancellation and sharing on a device.


A local daily limit is best effort. Clock changes or reinstalling can bypass it. Confirm how to count shares when completion cannot be verified. Purchases and recovery may require connectivity.

### Proposed roadmap   /   working days

- **01–02   Foundation** — Camera proof of concept, 5–7 days. Complete the design system and project structure, 2–3 days.
- **03–04   Imaging** — Booth and countdown, 4–6 days. Backdrops and film rendering, 7–10 days.
- **05–06   Editing** — Review and Studio, 5–7 days. Export and local storage, 3–5 days.
- **07–08   Release** — StoreKit and limits, 3–4 days. Device testing and submission preparation, 5–7 days.


Planning estimate for one full-time developer is 34–49 working days, roughly 7–10 weeks. Revisit after the device trial. App Review time is separate.

[Apple AVCam](https://developer.apple.com/documentation/avfoundation/avcam-building-a-camera-app)

[Vision masks](https://developer.apple.com/documentation/vision/applying-matte-effects-to-people-in-images-and-video)

[Core Image](https://developer.apple.com/documentation/coreimage/cicontext)

[StoreKit 2](https://developer.apple.com/documentation/storekit/transaction/currententitlements)

[Expo Modules](https://docs.expo.dev/modules/overview/)