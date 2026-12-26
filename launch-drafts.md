# Launch drafts for WebOperator 1.6.0 (not committed, nothing posted)

Links used below:
- Release: https://github.com/KazKozDev/WebOperator/releases/tag/v1.6.0 (works once the tag is pushed)
- Demo GIF: https://raw.githubusercontent.com/KazKozDev/WebOperator/main/docs/assets/weboperator-demo.gif

---

## Show HN

**Title:** Show HN: WebOperator – a browser agent that works in your current Chrome tab, local models, MCP

**URL:** https://github.com/KazKozDev/WebOperator

**First comment:**

Most browser agents start their own browser: a cloud instance, a fresh headless Chrome, or a copy of your profile. WebOperator is a Chrome extension that works in the tab you already have open, so your sessions and logins are already there.

- The default model is a local one through Ollama, so pages never have to leave the machine. Remote providers and any OpenAI-compatible server work too.
- It runs a plan → act → verify loop and checks each step against a fresh accessibility snapshot of the page.
- Long collections check themselves: it stops at the total the pager claims and reports the real count when an infinite scroll runs dry.
- Schedules: once, hourly, daily or weekly, run by Chrome alarms even with the panel closed.
- A local bridge exposes the same live tab as an MCP server with 45 tools, so Claude Code, Hermes, OpenClaw and other clients can use your browser as a tool.
- Page text is fenced as untrusted data with a random per-observation tag. The prompt-injection fixtures are in the repo.

Install is a release zip loaded with Load unpacked; it isn't on the Chrome Web Store yet. MIT licensed. I'd most like to hear where it breaks on real sites.

---

## r/LocalLLaMA

**Title:** WebOperator 1.6.0: a Chrome agent that defaults to a local Ollama model and drives the tab you already have open

**Body:**

I built a browser agent for local models. It's a Chrome extension, so it works in your real tab with your logins. There's no second browser and no cookie copying, and the default provider is Ollama at 127.0.0.1:11434.

What's in 1.6.0:
- 45 MCP tools, so other agents (Claude Code, OpenClaw, Hermes) can drive the same tab
- self-checking collection of long lists and infinite scroll
- an `openai-compatible` provider for LM Studio, vLLM, llama.cpp, LiteLLM and similar servers
- models without vision or reasoning support no longer fail: the client drops the unsupported capability and retries

[Add one line from your own runs: which local model you use and where it struggles.] I'd like to hear which models work for you.

Demo GIF: [link]
Release: [link]

---

## r/ollama

**Title:** A Chrome agent that uses Ollama by default, plus an MCP server for the same tab

**Body:**

WebOperator is a Chrome side-panel agent that runs on Ollama out of the box. Point it at a tool-capable model and type a goal like "compare prices across these tabs" or "collect the 200 listings on this page", and it plans, clicks, types and verifies in your current tab.

If a model can't do vision or thinking, it no longer fails the task. The client notices Ollama's error, drops that capability for the model and keeps going from the page snapshot.

Install: download the 1.6.0 zip, open chrome://extensions, choose Load unpacked, then press Cmd/Ctrl+Shift+K.

Release: [link] · Demo: [link]

---

## LinkedIn

WebOperator 1.6.0 is out.

It's an open-source browser agent that lives in Chrome and works in the tab you already have open, with your sessions intact. The model can run locally through Ollama, so browsing data never has to leave your machine.

New in this release:
→ the browser exposed to other AI agents as an MCP server with 45 tools
→ long lists and infinite scroll that check their own completeness
→ any OpenAI-compatible model server (LM Studio, vLLM, LiteLLM)
→ a hardened boundary between page content and instructions

MIT licensed. Feedback and bug reports are welcome.

[demo GIF attached]
https://github.com/KazKozDev/WebOperator/releases/tag/v1.6.0

#AIAgents #BrowserAutomation #MCP #LocalLLM #OpenSource
