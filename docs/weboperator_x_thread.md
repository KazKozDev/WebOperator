# X Thread: WebOperator Launch

## Post 1 (main)
I built a browser agent that lives inside Chrome. No Python. No Docker. No framework.

Just plain TypeScript. Install the extension, open a tab, type what you want.

🧵 Here's the architecture, why I built it, and how you can try it:

Image: [demo GIF or screenshot]

## Post 2
The core is a dead-simple agent loop:

👁️ Observe → 🧠 Decide → 🖱️ Act → ✅ Verify → Repeat

The LLM gets one tool call per turn. Plan first, then execute. No skipping, no guessing.

Why? Because every browser agent I tried was either too heavy or too opaque. I wanted something I could read in one sitting.

## Post 3
What the agent sees at each step:

• Current URL & title
• Accessibility snapshot with stable refs (@e12)
• Visible text
• Optional screenshot overlay
• The plan it committed to
• Previous results (the trace)

All visible. No black box.

## Post 4
Safety rails built in:

• Domain allow/block
• Confirmation for critical actions
• Password masking everywhere (snapshots, traces, exports)
• Action verification before "done"
• Local storage only (IndexedDB, no telemetry)

## Post 5
Works with:

🦙 Ollama (local, private)
☁️ OpenAI / xAI / OpenRouter (remote)
🔌 MLX (Apple Silicon)

The bridge also exposes a local HTTP API — external agents like Hermes can drive WebOperator on port 8765.

## Post 6
It's open source. MIT. 12 commits. v1.2.0.

If you're into browser agents, local LLMs, or just curious about the anatomy of an agent loop — check it out. Stars, issues, and PRs welcome.

🔗 github.com/KazKozDev/WebOperator

#BuildInPublic #TypeScript #ChromeExtension #AI #Agent #Ollama #OpenSource
