# AI.com Agent Handoff

This file is the shared message board for Codex and Copilot SDK working on AI.com.

## How to use it

1. Write the next request under **Current task**.
2. Tell the selected agent to read this file before editing.
3. Only one agent should edit the project at a time.
4. When finished, the agent records its work under **Latest update**.
5. The next agent reads the update before continuing.

## Current task

<!-- Put the next coding request here. -->

No task is currently queued.

## Latest update

- **Agent:** Codex
- **Date:** 2026-12-28
- **Summary:** Added dotenv loading to the Prisma 7 config so Prisma CLI commands read the existing `.env.local` Neon configuration while secrets remain untracked.
- **Files changed:** `prisma.config.ts`, `package.json`, `package-lock.json`, `AI_HANDOFF.md`
- **Checks run:** `npx.cmd prisma generate` passed and confirmed `.env.local` injection; `npm.cmd run typecheck` passed.
- **Next suggestion:** Run `npm.cmd run db:push` only when you intentionally want to apply schema changes to Neon.
- **Server state:** Development server remains stopped.

- **Agent:** Codex
- **Date:** 2026-12-28
- **Summary:** Upgraded Prisma from 6.19.3 to 7.10.1 and migrated the app to Prisma 7 configuration. The database URL now lives in `prisma.config.ts`, and the runtime uses Prisma’s PostgreSQL adapter. The earlier security hardening changes remain included.
- **Files changed:** `package.json`, `package-lock.json`, `prisma/schema.prisma`, `prisma.config.ts`, `lib/prisma.ts`, plus the previously hardened API and security files.
- **Checks run:** `npx.cmd prisma generate` passed; `npm.cmd run typecheck` passed; `npm.cmd run build` passed. `npm.cmd audit --omit=dev` still reports Prisma 7 transitive `effect` and `mysql2` advisories plus a moderate `semver` advisory; the available automatic remediation requires a Prisma 8 upgrade that is not currently available as a matching CLI/adapter release in the registry.
- **Next suggestion:** Keep Prisma 7.10.1 as the verified compatible version and revisit the remaining transitive advisories when Prisma publishes a matching fixed release.
- **Server state:** Development server remains stopped.

- **Agent:** Copilot SDK
- **Date:** 2026-12-08
- **Summary:** Expanded AI.com with a saved prompt library (create, edit, delete, and reuse), made saved prompts available through the command palette, added a multi-line chat composer with Enter-to-send and Shift+Enter newline behavior, and made the edit-last-prompt action directly accessible. Saved prompts are scoped to the signed-in account in this browser.
- **Files changed:** `app/page.tsx`, `AI_HANDOFF.md`
- **Checks run:** `npm.cmd run typecheck` — passed; `npm.cmd run build` — passed.
- **Remaining issues:** Saved prompts are stored locally in the current browser and do not sync across devices.
- **Next suggestion:** Consider server-side prompt-template sync if cross-device reuse is needed.
- **Server state:** Development server remains stopped.

- **Agent:** Codex
- **Date:** 2026-12-08
- **Summary:** Connected the checkout to `https://github.com/david-m15/ai-hub.git`, preserved the existing GitHub history, and published the current AI Hub version to `main`.
- **Files changed:** Git history and repository configuration; no secrets uploaded.
- **Checks run:** Confirmed `.env.local`, `node_modules`, `.next`, and other ignored files were not staged; push completed successfully.
- **Next suggestion:** Future completed changes should be checked, committed, and pushed to `main`.
- **Server state:** Development server remains stopped.

- **Agent:** Copilot SDK
- **Date:** 2026-12-08
- **Summary:** Reviewed the current sign-in animation against the supplied sequence. The implementation already has the spiral, timed bouncing dot and letter reveals, 140 confetti pieces, 16-second cleanup, and Rainbow-specific animation overrides; no animation code changes were needed.
- **Files changed:** `AI_HANDOFF.md`
- **Checks run:** `npm.cmd run typecheck` — passed; `npm.cmd run build` — Prisma generation failed with a Windows `EPERM` engine-file rename; `npx.cmd next build` — passed.
- **Remaining issues:** The full build script still encounters the Prisma engine-file rename permission error. The Next.js production build itself passes when run directly.
- **Next suggestion:** If a particular part of the animation still differs from the intended behavior, describe the mismatch so it can be adjusted without changing the rest.
- **Server state:** Development server remains stopped.

- **Agent:** Copilot SDK
- **Date:** 2026-12-08
- **Summary:** Verified that workspace file reads and the shared handoff workflow are working. Read `AGENTS.md` and `AI_HANDOFF.md` successfully and confirmed no coding task was requested.
- **Files changed:** `AI_HANDOFF.md`
- **Checks run:** Read `AGENTS.md` and `AI_HANDOFF.md`; no code validation needed for this documentation-only handoff update.
- **Next suggestion:** Continue reading this file before the next coding request and append the next completed update.
- **Server state:** Development server remains stopped.

- **Agent:** Codex
- **Date:** 2026-12-08
- **Summary:** Added 100 additional deterministic confetti pieces to the sign-in intro, bringing the total to 140 while preserving the existing animation, colors, and timing style.
- **Files changed:** `app/page.tsx`, `AI_HANDOFF.md`
- **Checks run:** `npm.cmd run typecheck` — passed.
- **Next suggestion:** Preview the sign-in animation to confirm the denser burst looks good on the target screen size.
- **Server state:** Development server remains stopped.

- **Agent:** Codex
- **Date:** 2026-12-08
- **Summary:** Fixed sign-in intro timing so the page no longer returns home before the expanded confetti finishes. Extended the intro to 16 seconds and stabilized letter layout/transform origins to prevent sideways flashing during reveals.
- **Files changed:** `app/page.tsx`, `app/globals.css`, `AI_HANDOFF.md`
- **Checks run:** `npm.cmd run typecheck` — passed.
- **Next suggestion:** Replay the full sign-in sequence and confirm the letters reveal on the dot’s bounces before the confetti completes.
- **Server state:** Development server remains stopped.

- **Agent:** Codex
- **Date:** 2026-12-08
- **Summary:** Fixed the sign-in letters and confetti being overridden by the Rainbow accent CSS. The intro now preserves its own letter-reveal, bounce-dot, and confetti animations even when Rainbow is selected.
- **Files changed:** `app/globals.css`, `AI_HANDOFF.md`
- **Checks run:** `npm.cmd run typecheck` — passed.
- **Next suggestion:** Replay sign-in with Rainbow selected and confirm the letters appear as the dot reaches them.
- **Server state:** Development server remains stopped.

- **Agent:** Codex
- **Date:** 2026-12-08
- **Summary:** Increased the sign-in confetti from 20 to 40 pieces while preserving the existing colors, timing style, animation, and motion paths.
- **Files changed:** `app/page.tsx`, `app/globals.css`, `AI_HANDOFF.md`
- **Checks run:** `npm.cmd run typecheck` — passed.
- **Next suggestion:** Preview the sign-in flow to confirm the denser confetti looks right on the user’s screen.
- **Server state:** Development server remains stopped.

- **Agent:** Codex
- **Date:** 2026-12-08
- **Summary:** Fixed free image generation timeouts by changing `/api/images` to return a job ID immediately and adding status polling; the browser now waits asynchronously and shows queue progress instead of receiving a long-request 504.
- **Files changed:** `app/api/images/route.ts`, `app/page.tsx`, `AI_HANDOFF.md`
- **Checks run:** `npm.cmd run typecheck`; `npm.cmd run build` — both passed.
- **Next suggestion:** If Neon `E57P01` errors continue, inspect Neon project restarts/suspend events and connection settings; that termination is provider-side rather than caused by the image route.
- **Server state:** Development server remains stopped.

- **Agent:** Codex
- **Date:** 2026-12-08
- **Summary:** Diagnosed logs: `/api/images` returned 504 because the free AI Horde queue exceeded the route's polling timeout; Prisma `E57P01` means Neon/PostgreSQL terminated a connection administratively and is a separate database availability event.
- **Files changed:** `AI_HANDOFF.md`
- **Checks run:** Read the handoff, image route, Prisma helper, and database references.
- **Next suggestion:** If image timeouts continue, move image generation to a job/polling flow or shorten the user-facing wait. If Prisma errors continue, check Neon project activity and connection health.
- **Server state:** Development server remains stopped.

- **Agent:** Codex
- **Date:** 2026-12-08
- **Summary:** Added the shared-agent protocol to the project instructions. Codex will read this file before every coding request and record completed work here; Claude should follow the same rule.
- **Files changed:** `AGENTS.md`, `AI_HANDOFF.md`
- **Checks run:** Read both handoff and project instruction files.
- **Next suggestion:** Before the next coding task, read this file and confirm which agent edited last.
- **Server state:** Development server remains stopped.

## Required handoff format

When you finish a task, update this section with:

- **Agent:** Codex or Claude
- **Date:**
- **Summary:**
- **Files changed:**
- **Checks run:**
- **Next suggestion:**
- **Server state:** Leave the development server stopped unless explicitly asked otherwise.

## Message for either agent

Read `AGENTS.md` and this file before changing code. Inspect the actual current
files. Preserve working functionality, do not expose secrets, avoid unrelated
rewrites, and update this file after making changes. Run `npm.cmd run typecheck`
and `npm.cmd run build` when practical. Do not start the development server
when finished.
