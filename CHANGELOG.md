# Changelog

All notable changes to this project are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html)
under the version rule in [docs/release-checklist.md](docs/release-checklist.md):
a patch fixes behaviour, a minor adds a supported task type, model client, or
runtime guard, and a major requires a stable task surface with green end-to-end
evals.

## [Unreleased]

## [1.8.0] — 2026-12-26

### Changed

- The side panel fits navigation, the model picker and settings in one row. Start a new task from the composer after a run finishes.
- Skills and Vault now expand at the bottom of Settings. The Task view opens without starter prompts.
- Site searches and fact checks use the Researcher skill. Explicit deep research requests take priority over general research.

### Fixed

- A new check removes identical trailing source lists from model answers. Deep Research adds missing source links and groups citations from the same page.

### Security

- Updated dependencies to address advisories in `semver`, `css-what` and `domutils`.

## [1.7.5] — 2026-12-09

### Changed

- The agent's on-page pointer is now a round, translucent dot like the iPad trackpad pointer instead of an arrow.
- The pointer is hidden until the agent moves or clicks, and fades out 1.2 seconds after the last movement. It used to stay on screen for the whole task.

## [1.7.4] — 2026-12-09

### Fixed

- Deep Research no longer rejects a quote that is on the page but outside the visible screen. `record_research_note` checked the quote only against the 30 passages in the viewport, so text the model had read through `extract` or `find` was refused, and the run scrolled and retried in circles. The quote is now checked against the whole visible text of the page, and a quote that does not appear there word for word is still refused.

## [1.7.3] — 2026-12-08

### Added

- `extract` with `refs="find"` and a `query` returns the best matching passages of a long page with their headings in one step. Before, locating a fact in a 47,000-character article meant reading it in nine consecutive chunks.

### Fixed

- The loop guard now counts loads of the same exact URL across the whole task. A run that toured the same three pages from different starting points never repeated a (page, action) key, so the tour was not caught; the third load of one URL is now refused.
- A `type` call on a ref that is not on the page now gets the real input fields in the error, so the next call can be right.
- `set_task_plan` accepts the plan as an array, as unnumbered lines or as one numbered line, trims a plan longer than five steps and tops up a one-step plan. Before, any of these was rejected, and a trace showed eight rejected plans in a row, each costing a model call.

## [1.7.2] — 2026-12-08

### Fixed

- The bridge reads `connectors.json` through the descriptor it checked, closing a check-then-read race flagged by CodeQL.

## [1.7.1] — 2026-12-08

### Fixed

- Planned tasks no longer swap a skill playbook into the system prompt at every step. Step descriptions matched a skill almost every time, so the prompt kept changing mid-task, which cost accuracy and made local models reprocess the whole prompt.

## [1.7.0] — 2026-12-08

### Added

- Deep Research skill, started by name ("deep research", "дипсерч") and never picked
  automatically. The agent splits the question, saves a verbatim passage from each
  source page with `record_research_note`, and recalls earlier passages with
  `read_research_notes`. A passage must appear in the current page snapshot. The
  final report cites notes as `[S#]`, needs two distinct source pages to count as
  complete, and gets the cited URLs appended by the browser. The step budget is the
  sweep budget and the action cache is skipped.
- The playbook for the step that is running is added to the system prompt, so a
  multi-step plan no longer carries every skill at once.

### Changed

- Skill playbooks for forms, data extraction, Google Sheets, mail and downloads now
  point at `confirm_submission`, `extract(refs="rows")`, `numbers_read`/`numbers_edit`,
  connectors and `inspect_csv`/`transform_csv`.

### Fixed

- The bridge no longer runs open by default. Without `WEBOPERATOR_API_TOKEN` it
  falls back to `~/.weboperator/bridge-token` (0600, created on first start), which
  the MCP server and agent client read too. `WEBOPERATOR_ALLOW_UNAUTHENTICATED_BRIDGE=1`
  still turns auth off for development (#67).
- A connector test raced the server's stderr and failed intermittently on Linux CI.

### Internal

- Dead code removed (#62, #63, #66); the four OpenAI-compatible provider clients share
  one implementation (#65); `formatTaskResultForAgent` lives once in `tools.js` (#64).
- Dev dependencies updated: `npm audit` is clean again; vite, vitest, dexie, pdfmake
  and `@crxjs/vite-plugin` 3.0.0.

## [1.6.1] — 2026-11-24

### Added

- Form submissions are journaled in the task record before the click. After a
  service-worker restart, Resume first looks for the stored record: a confirmation
  notice or a `confirm_submission` call backed by a submitted value on the page
  confirms it. A resubmission needs the user's approval, so a request created
  before the restart is not sent twice.
- `inspect_csv` and `transform_csv` read a downloaded CSV, filter rows, edit or
  select columns, and write a separate verified copy through the native bridge.
  `upload_attachment` attaches that copy after rechecking its hash.
- Connectors: the in-extension agent can list and call external MCP servers that the
  user configures in `~/.weboperator/connectors.json`. Calls that change data use the
  same confirmation as browser submits, and interrupted calls are journaled.
- `numbers_read` and `numbers_edit` drive the Numbers app on macOS: edit cells of a
  downloaded spreadsheet, export a verified `.xlsx` copy, and attach it to a page.

## [1.6.0] — 2026-11-22

### Added

- A shared 45-tool MCP catalogue for stdio and HTTP, including images, select options,
  JavaScript dialogs, task pause/resume/wait, tabs, network/console, storage and files.
- Complete OpenClaw tool configuration with the same 45 tools.
- Long collections check themselves: a request for 200 records stops at the total the
  page's pager claims, a scroll that adds nothing is rechecked once before the run reports
  the actual count, and long text is read in paragraph-sized chunks that record the last
  section reached.
- `browser_extract` with `mode:"rows"` or `mode:"chunk"` gives MCP clients the same
  self-checking collection: the extension pages, scrolls and rechecks within a 12 s budget
  per call, saves progress under `collectionId`, and returns `complete` and `stopReason`.
- An `openai-compatible` provider: a base URL, an optional API key, and a model
  name, for any server speaking the OpenAI chat-completions dialect — LM Studio,
  vLLM, llama.cpp, LiteLLM, Together, Groq, Fireworks, or a corporate gateway.
  The key is optional, so a keyless local server works, and the base URL is
  accepted as a bare host, a `/v1` root, or a full endpoint.
- Two built-in skills. `site-search` drives a site's own search box, filters and
  pagination, for answers that live inside one site rather than on a results
  page. `fact-checker` verifies a single claim against its primary source and
  reports CONFIRMED, REFUTED or UNVERIFIABLE with a dated source.
- The `researcher` playbook now narrows a query with operators before opening
  links, picks a specialised index over a general engine, and works down a
  ladder of fallbacks — archive, text mirror, PDF version, another source —
  before giving up on a blocked page.

### Fixed

- Content script loading on pages that block dynamic extension-module imports.
- Vite security advisories by upgrading to 8.3.4.
- The bridge no longer runs open by default. A missing `WEBOPERATOR_API_TOKEN`
  left every HTTP and socket call unauthenticated, the opposite of what the docs
  said, so any local process or a web page posting `text/plain` to
  `127.0.0.1:8765` could drive the browser. The bridge now falls back to a token
  in `~/.weboperator/bridge-token` (0600, created on first start), which the MCP
  server and agent client read too, so existing MCP setups keep working.
  `WEBOPERATOR_ALLOW_UNAUTHENTICATED_BRIDGE=1` still turns auth off for
  development. Plain HTTP clients now have to send the token.

- The MCP server's HTTP fallback, which never worked: it sent the extension's
  request types (`browser.snapshot`) to an API that takes tool names
  (`browser_snapshot`), so with the socket unavailable every tool came back
  "Unknown tool". It now uses the routes the bridge has. The fallback is also
  taken only when the socket cannot be opened; an error the bridge returned is
  reported as it is, where it used to be replaced by the failed retry's, and a
  socket timeout no longer sends the same click or keystroke a second time.
- Page content could break out of the block that marks it as untrusted. The
  observation fence used fixed, public markers, so a page that printed the
  closing marker in its own text had everything after it read as instruction
  rather than data — and the URL and tab title, both page-controlled, sit at the
  top of that block. The fence now carries a random per-observation tag the page
  cannot guess, and marker-shaped text inside it is defanged.
- A model without reasoning or vision support no longer fails every task. The
  agent asks for thinking on the first step of every run and attaches a
  screenshot under the default vision policy; Ollama answers an unsupported
  capability with an error rather than ignoring the request, so a tool-capable
  model missing either died before its first browser action. The client now
  drops the capability the error names, remembers it for that model, and
  retries. The step trace says which capability was dropped, so a run working
  from the page snapshot alone is visible rather than silent.
- Skill keywords matched anywhere inside a word, so "форма" fired on
  "информацию" and pulled the form filler into every research task. Keywords now
  start at a word boundary, and long Russian keywords match by stem so inflected
  forms still hit. Short keywords have to be the whole word, which stops "поле"
  from firing on "полезные" and "form" on "format".
- At most two skill playbooks now reach a task prompt, chosen by routing score
  with keyword hits ranked above semantic ones, and skills declared as
  conflicting resolve to the better-scoring one. Every matching skill used to be
  concatenated into the prompt at once.
- The semantic router no longer indexes skill prompts, so rewording a playbook
  cannot silently change which goals it matches.

## [1.5.0] — 2026-08-31

### Added

- Stopping a run now keeps its work. A stopped task gets its own `stopped`
  status instead of being recorded as a failure, and the agent writes a summary
  of what it collected and what the goal still does not cover — falling back to
  a summary built without the model when a provider is unreachable.
- Follow-up questions about a finished or stopped run, answered from that run's
  own evidence without revisiting any page.
- Resuming after a pause tells the model the page, tab, or login state may have
  changed while it was stopped, so a user's intervention is not mistaken for
  the agent's own progress.

### Changed

- Migrated to `@types/chrome` 0.2.x, which types `chrome.storage` reads as an
  untyped bag rather than pretending the stored shape is known. Settings,
  memory and checkpoint reads now state what they expect and keep their
  existing runtime guards. No behaviour change.
- Updated ESLint, Knip and typescript-eslint.
- Moved to React 19. No source changes were needed: the panel already mounts
  through `createRoot` and uses none of the APIs React 19 removed.
- Contribution, security and conduct documents, issue and pull-request
  templates, Dependabot, CodeQL and a nightly `npm audit`, plus a coverage
  floor wired into CI.
- Tagging a release now builds and publishes the unpacked extension as a zip
  archive, so installing needs no Node and no build step.

## [1.4.0] — 2026-08-31

### Added

- CAPTCHA handling grew from detection into an autonomous solver: Cloudflare
  Turnstile, reCAPTCHA and hCaptcha checkboxes, slider puzzles, visual text
  challenges, and generic AWS WAF, GeeTest and Arkose flows, with retry polling
  and natural pointer events. Anything it cannot clear is handed back in the
  live tab with a sticky resume banner, and the task resumes automatically
  instead of failing silently.
- PDF export for task reports, replacing the raw JSON trace download.
- Smart scroll with container detection and boundary feedback.
- AssistantBench eval tasks and a fetch script for them.
- An Agent Connection section in the side panel, with Export moved next to Copy.
- CI runs the check gate on `ubuntu-latest` and `macos-latest`, and the README
  carries a check badge.

### Changed

- Node is pinned through `.nvmrc` and `engines.node`, with the requirements
  documented in `docs/requirements.md`.
- The loop guard is stricter, cutting repeated no-progress actions earlier.

### Fixed

- Page state is read from the main frame rather than whichever iframe answers
  first — an ad or embed could previously win the race and describe the wrong
  document.
- Transient LLM rate limits are retried, and duplicate subtasks no longer
  appear in the task view.
- CAPTCHA detection no longer fires on ordinary pages running background
  scripts.

## [1.3.0] — 2026-08-29

### Added

- A Custom Skills Builder in the UI, with storage integration.
- Neural skills, a Turnstile solver, a file reader, checkpoint resume, smart
  crop, and voice input.
- A framed agent bridge protocol.

### Fixed

- Bridge startup arguments are redacted from logs.
- The local bridge and markdown link handling were hardened.

## [1.2.0] — 2026-05-08

### Added

- A task event streaming API.

### Removed

- The legacy MCP server, superseded by `weboperator-bridge`.
- The Hermes-specific connector, replaced by the generic MCP configs.

## [1.1.0] — 2026-05-08

### Added

- A local agent API bridge.
- Documentation for skills, schedules, and the credential vault.

## [1.0.0] — 2026-05-08

First public release. A Chrome side-panel browser agent running a
plan → act → verify loop, with local and remote model providers, scheduled
tasks, history with inspectable traces, and an MCP bridge exposing the browser
as a tool to external agents.

[Unreleased]: https://github.com/KazKozDev/WebOperator/compare/v1.8.0...HEAD
[1.8.0]: https://github.com/KazKozDev/WebOperator/compare/47cbaa6...v1.8.0
[1.7.5]: https://github.com/KazKozDev/WebOperator/compare/v1.7.4...v1.7.5
[1.7.4]: https://github.com/KazKozDev/WebOperator/compare/v1.7.3...v1.7.4
[1.7.3]: https://github.com/KazKozDev/WebOperator/compare/v1.7.2...v1.7.3
[1.7.2]: https://github.com/KazKozDev/WebOperator/compare/v1.7.1...v1.7.2
[1.7.1]: https://github.com/KazKozDev/WebOperator/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/KazKozDev/WebOperator/compare/v1.6.1...v1.7.0
[1.6.1]: https://github.com/KazKozDev/WebOperator/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/KazKozDev/WebOperator/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/KazKozDev/WebOperator/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/KazKozDev/WebOperator/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/KazKozDev/WebOperator/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/KazKozDev/WebOperator/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/KazKozDev/WebOperator/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/KazKozDev/WebOperator/releases/tag/v1.0.0
