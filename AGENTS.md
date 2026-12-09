# Repository Guidelines

## Project Structure

Tea Order is a mobile-first React and TypeScript app for collecting and grouping drink orders. Routes are registered in `src/main.tsx`, with route views in `src/pages/` and reusable UI in `src/components/`. Shared types live in `src/types.ts`, Firebase setup in `src/firebase.ts`, and room, menu, and order-grouping logic in `src/lib/`. Edit the menu in `src/data/menus/starbucks.json`. Its category and item order determines the order shown in the grouped summary. Global styles and Tailwind utilities live in `src/index.css`. Vite generates the Firebase Hosting output in `dist/`.

## Build and Development

- `npm ci` installs dependencies from the lockfile.
- `npm run dev` starts Vite at `http://localhost:5173`. Room creation and host registration require localhost or HTTPS for Web Crypto.
- `npm run typecheck` checks the TypeScript projects without bundling.
- `npm run build` type-checks and builds the production bundle. Use `npm run preview` to serve that build locally.

## Coding Style

Use two-space indentation, single quotes, and trailing commas in multiline TypeScript code. Follow the existing use of statement terminators and type-only imports. Use PascalCase for React component files such as `OrderSheet.tsx` and camelCase for helpers such as `hostKey.ts`. Reuse Tailwind utilities and keep user-facing copy in Korean. The project uses strict TypeScript and has no separate lint or format script.

## Testing

There is no unit-test runner or coverage target. For user-facing changes, check room creation, order submission from a separate browser session, and the host’s grouped summary and close-out flow. `npm run check:rules` runs `scripts/check-rules.mjs` against the deployed Firestore rules and creates short-lived test rooms. Extend that script with descriptive cases when permissions change. Keep host links and Firebase service-account credentials private.

## Commits and Pull Requests

Write both the commit subject and body in Korean. Keep the subject short and imperative. In the body, describe the motivation, changes, and verification in detail.

In pull requests, describe the change and how you verified it, link the relevant issue when available, and include screenshots for visible UI changes.
