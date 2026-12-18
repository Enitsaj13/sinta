# Sinta engineering conventions

Sinta is an offline-first iPhone photobooth for the App Store. Capture, editing, rendering and local history work in airplane mode. There is no account, backend, cloud media service or required analytics.

## Before changing the project

- Read the user's current request, [updated development brief](docs/Sinta-Development-Brief-updated.md), [approved After Capture prototype](docs/Sinta-After-Capture.html) and [development plan](DEVELOPMENT_PLAN.md). These references supersede the earlier camera flow. Keep all references in `docs/` read-only. The kickoff prompt describes a future milestone. Work only on the requested scope.
- Use the brief for product constraints and the live prototype for appearance and interaction. Check the live Developing transition and 84 indexed examples for additional states. Surface unresolved differences using the decision table in the plan. Browser simulations, fake system chrome and the design board are reference tools.
- Build native React Native screens. Never render the HTML in a WebView. Use iOS permission dialogs, the system photo picker, share sheet and StoreKit purchase UI.
- Inspect existing files before scaffolding. Preserve unrelated work. Update progress in the plan only when the associated criteria have evidence. Stop after the first camera milestone for device review before expanding the editor or adding purchases.

## Toolchain and dependencies

- Use pnpm exclusively, pin the package manager and commit `pnpm-lock.yaml`. Use a frozen lockfile for clean installs. Keep a single Expo application with strict TypeScript and Expo Router.
- Before each dependency change, check the current official Expo SDK matrix and package documentation, peer requirements, New Architecture support, minimum iOS, Xcode and Node versions. Prefer built-in APIs. Give each new dependency a concrete purpose.
- Once scaffolded, use `pnpm exec expo install <package>` for Expo-managed versions. Check with `pnpm exec expo install --check` and `pnpm dlx expo-doctor`. Investigate mismatches before overriding versions or changing pnpm's linker.
- Use an iOS development build for local Swift modules. Rebuild the client after native, config plugin or native asset changes. Keep native source under `modules/` and reproducible settings in app config or a small plugin. Avoid hand edits to generated projects.

## Code and ownership

- Keep routes thin in `app/`. Group screens, components and tests by feature under `src/features/`. Extract shared controls and design tokens when reused. Keep catalog, edit rules and access decisions pure and testable. Use typed IDs, explicit units and exhaustive handling of native outcomes.
- Use one session state owner. Persist a versioned, ordered list of shot IDs and a non-destructive edit recipe. Keep picker trials separate until Use. Cancel restores the originating screen and selection. Derive eligibility from stable catalog IDs and verified entitlements. Never use display positions to decide access.
- Swift owns AVFoundation, Vision, Core Image, Metal and print assembly. Exchange only commands, small events, opaque IDs, file references and metadata through Expo Modules. Never move camera buffers, masks, full-resolution images or base64 into JavaScript. Use bounded thumbnails.
- Serialize camera mutations off the main thread. Bound outstanding work, drop obsolete preview frames, preserve requested stills and ignore stale callbacks by session and generation. Release capture resources on interruption, backgrounding or exit.
- In Booth, countdown and retakes, show the natural scene with live film. Use natural imagery for Booth film thumbnails and show the curtain hint “Velvet after capture”. Run zero Vision segmentation requests or backdrop replacements during these states. Save full-resolution clean stills with orientation, crop and mirror metadata.
- Enter Developing after the final still is saved. Generate and cache an aligned mask per still, preserve both people, composite over Velvet for a new session and apply the selected film once. Keep film and backdrop IDs separate. Drive the accessible reveal from completed work, respect Reduce Motion and open Review automatically when all shots are ready. Omit demo countdown shortcuts and fixed delays.
- Allow backdrop changes from Review and Studio. Reuse sources and masks for edits and export. For a retake, process only the replacement with the current backdrop and film. Preserve the original shot and order until success, including on cancellation or failure.
- Identify any failed shot, offer retry or retake and block export until every required Booth composite is valid. Never use a natural camera image as a final backdrop or count a failed attempt against the daily allowance.
- Keep private media in protected app storage. Persist relative paths. Stage and validate writes before committing metadata. Replace a retake only when complete. Clean abandoned files safely. Keep originals, masks, captions and purchase payloads out of logs.
- Serialize export attempts. Check entitlement, recipe and local-day allowance at the output boundary, including repeat exports. Count a confirmed Free success once. Preserve edits on errors and cancellations. Treat StoreKit verification as the authority for Pro.

## UI and verification

- Match the final prototype styles, copy, icons, catalog order and sheet behavior. Use safe areas, accessible names and selected states, 44 pt touch targets, reduced motion and scalable text. Verify small and large iPhones. Keep fonts, artwork and film resources bundled and licensed.
- Run relevant checks available in the repository. After setup, include TypeScript, lint, Jest and React Native Testing Library for UI and domain behavior, XCTest for Swift geometry, masks and output, and Maestro for critical flows. Exercise release builds on physical iPhones for camera quality, performance and system integrations.
- Report changed files, exact commands and results, any unrun checks, missing assets and remaining device work. For imaging work include device, iOS, build, preview FPS, capture delay, last-shot-to-Review time, segmentation request counts by state and visual comparisons. Distinguish measured results from estimates. Use consented test fixtures and keep personal captures out of version control.

## Approved decisions · 18 December 2026

- Follow the approved architecture, sequence and decision table in DEVELOPMENT_PLAN.md. Use React Native StyleSheet with centralized design tokens. Phase 1 covers only the camera through basic signed Trio export.
- Set explicit entitlements on each catalog item. Velvet, Walnut and Onyx are Free backdrops. Mocha, Sunset, Ivory, Dots and Stars require Pro.
- Use the front camera only for MVP. Start with mirror and screen flash off. Limit captions to 30 user-perceived characters.
- Keep one recoverable draft, including incomplete captures. Local print history is optional. Failed and cancelled exports consume no allowance.
