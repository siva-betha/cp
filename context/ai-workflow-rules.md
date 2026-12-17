# AI Workflow Rules

## Approach

Build this project incrementally using a spec-driven workflow. `PLAN.md`
defines the milestones. The files in `context/` define what to build, how to
build it and the current state of progress. Always implement against these
specs. Do not infer or invent behavior from scratch.

## Scoping Rules

- Work on one milestone at a time, and one feature unit at a time inside it
- Prefer small, verifiable increments over large speculative changes
- Do not combine unrelated system boundaries in a single implementation step
- Build the pure `lib` function and its tests first, then the UI on top of it

## When to Split Work

Split an implementation step if it combines:

- Pure color logic and UI interaction
- Client tools and the server extraction path
- Worker code and the UI that consumes it
- More than one export format or more than one tool page
- Behavior not clearly defined in the context files

If a change cannot be verified end to end quickly, the scope is too broad.
Split it.

## Handling Missing Requirements

- Do not invent product behavior not defined in the context files
- If a requirement is ambiguous, resolve it in the relevant context file before implementing
- If a requirement is missing, add it as an open question in `progress-tracker.md` before continuing
- If something cannot be built well, say so plainly instead of shipping a weak or fake version

## Protected Files

Do not modify the following unless explicitly instructed:

- `src/data/vendor/*` — Tailwind, Material and CSS named color sets, kept identical to their sources
- Any third-party library internals
- The blocked-range table and tests in `src/lib/website`, except to make them stricter

## Keeping Docs in Sync

Update the relevant context file whenever implementation changes:

- System architecture or boundaries
- Storage model decisions
- Code conventions or standards
- Feature scope

## Before Moving to the Next Unit

1. The current unit works end to end within its defined scope
2. No invariant defined in `architecture.md` was violated
3. `progress-tracker.md` reflects the completed work
4. `npm run check` passes (type check, lint, unit tests, build)

## Before Closing a Milestone

1. Everything above, plus `npm run e2e` passes
2. No placeholder controls, fake data or TODOs remain in the milestone's scope
3. Keyboard and screen reader behavior checked for new controls
4. The work is committed
5. The user gets a summary of what they can try, and anything that fell short
