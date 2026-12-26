# Hacker News — Show HN

## Title
Show HN: WebOperator — a browser agent that lives inside Chrome (TypeScript, no framework)

## Text
I wanted a browser agent I could read in one sitting. Everything I tried was either a heavy Python framework with Docker dependencies, or a cloud service that sends my page content to someone else's servers.

WebOperator is a Chrome extension — you install it, open a side panel, and type what you want the browser to do. The agent loop is about 500 lines of TypeScript:

Observe the page → Ask LLM → Get ONE tool call → Execute → Verify → Repeat

The LLM must commit to a plan before acting. The trace is fully visible. Password masking is built in. Default backend is Ollama (local), but OpenAI/xAI/OpenRouter work too.

It's early (v1.2.0, 12 commits, MIT), but the architecture is solid and the task surface is stable. Also has a local HTTP bridge on port 8765 so external agents (like Hermes) can drive the browser.

Looking for feedback on the agent loop design, accessibility serialization, and the plan-enforcement mechanism.

🔗 github.com/KazKozDev/WebOperator

---

## Timing
Best: Tuesday/Wednesday, 14:00–16:00 UTC

## URL
https://news.ycombinator.com/submit
