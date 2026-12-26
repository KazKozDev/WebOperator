# dev.to Article: "How I Built a Browser Agent as a Chrome Extension"

## Title options
1. "I Built a Browser Agent in 500 Lines of TypeScript (No Framework)"
2. "Building a Browser Agent as a Chrome Extension — The Architecture"
3. "How WebOperator Turns Natural Language into Browser Actions"

---

## Article

### The problem with browser agents

Every browser agent I tried had the same problem: too much machinery. Python environments, Docker containers, Playwright dependencies, cloud API keys — all to click a button on a webpage.

I wanted something I could read in one sitting. Something that installs like any other Chrome extension. Something that works with my local Ollama setup.

### The architecture: a pure agent loop

WebOperator is a Chrome extension with exactly three moving parts:

1. **Content script** — injected into the active tab. Handles accessibility tree extraction, element refs, DOM actions, and visual overlays.

2. **Background worker** — runs the agent loop. Builds prompts, calls the LLM, parses tool calls, dispatches actions, verifies results, and saves traces.

3. **Side panel** — React UI. Shows the task plan, current step, and full trace history.

The agent loop itself is dead simple:

```
snapshot page → build prompt → LLM returns ONE tool call → execute → verify → repeat
```

### Why one tool call at a time?

Most agent frameworks let the model output a JSON array of tool calls. This is faster, but it's also fragile — if one call fails, the rest are invalid.

WebOperator forces the model to make a single decision, execute it, observe the result, then decide again. This is slower, but it's debuggable. Every step is visible in the trace.

### Plan enforcement

Before the agent can browse, click, or type, it must commit to a plan via a special tool call:

```
set_task_plan(steps, reason)
```

The model states its interpretation of the user's intent, produces a 3–8 step plan, and the side panel tracks progress. If the model tries to act before planning, the loop blocks it.

This prevents the agent from going rogue and gives the user a chance to course-correct before execution starts.

### Safety rails

- Domain allow/block
- Confirmation for critical actions
- Password masking in snapshots, storage, UI, and exports
- Action verification (did the click actually land?)
- DOM hash checks (prevent cache replay)
- Local storage only (IndexedDB, no telemetry)

### Models

Default is Ollama (local, private), but you can configure any OpenAI-compatible endpoint, plus xAI, OpenRouter, and MLX for Apple Silicon.

### The bridge: external agents can drive WebOperator

The `weboperator-bridge/` exposes a local HTTP API on port 8765. External agents (like Hermes) can send browser commands and receive snapshots. This turns WebOperator into a browser backend for any AI agent.

```
curl http://127.0.0.1:8765/v1/browser/snapshot
curl -X POST http://127.0.0.1:8765/v1/browser/click -d '{"ref":"@e12"}'
```

### Try it

```bash
git clone https://github.com/KazKozDev/WebOperator.git
cd WebOperator/core
npm install && npm run build
# Load core/dist as unpacked extension in Chrome
```

MIT license. Stars, issues, and PRs welcome.

### Tags
#typescript #chrome #ai #agent #opensource #webdev #ollama #buildinpublic
