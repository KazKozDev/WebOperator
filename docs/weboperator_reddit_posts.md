# Reddit Posts

## r/programming — "I built a browser agent as a Chrome extension (pure TypeScript, no framework)"

I got tired of browser automation frameworks that need Docker, Python venvs, and 500MB of dependencies just to click a button.

So I built WebOperator — a Chrome extension that does one thing: you tell it what to do in natural language, and it looks at the page, asks an LLM, and executes browser tools.

The architecture is intentionally tiny:
- Content script handles page snapshotting and DOM actions
- Background worker runs the agent loop: observe → decide → act → verify
- The LLM gets exactly ONE tool call per turn. Plan first, then execute.

Built on TypeScript. Works with Ollama locally, or any OpenAI-compatible endpoint.

MIT license. 12 commits. Looking for feedback and contributors.

🔗 https://github.com/KazKozDev/WebOperator

---

## r/webdev — "I made a Chrome extension that turns natural language into browser actions"

Describe a task → the agent plans it → executes step by step.

Useful for:
- Filling forms
- Extracting data from tables
- Automating multi-step workflows
- Testing web apps

Runs locally with Ollama (no cloud dependency). The trace is fully visible — you see every decision.

MIT. Open source.

🔗 github.com/KazKozDev/WebOperator

---

## r/LocalLLaMA — "Browser agent as a Chrome extension — runs on Ollama locally"

Hey folks — I built a Chrome extension browser agent that talks to Ollama by default.

Key points:
- Accessibility-tree based page observation (not screenshot-only)
- One tool call per turn, forced planning step
- Credential vault with password masking
- Local storage only (IndexedDB), zero telemetry
- Also supports OpenAI, xAI, OpenRouter, MLX

If you're running Gemma, Llama, Mistral etc. on Ollama, this gives them a browser.

🔗 github.com/KazKozDev/WebOperator

---

## r/chrome_extensions — "WebOperator: AI agent that controls your browser (Chrome extension)"

A Chrome extension implementing a pure agent loop. You describe the task — it observes the page, plans, and executes browser actions.

Installation:
1. Clone the repo
2. cd core && npm install && npm run build
3. Load core/dist as unpacked extension
4. Open side panel and type a task

MIT license, open to contributions.
