# Awesome List Submissions for WebOperator

## Target Lists

1. https://github.com/e2b-dev/awesome-ai-agents
2. https://github.com/kyrolabs/awesome-agents
3. https://github.com/angrykoala/awesome-browser-automation
4. https://github.com/fregante/Awesome-WebExtensions
5. https://github.com/caramaschiHG/awesome-ai-agents-2026

## Entry Text (adapt for each list)

### For AI agent lists (e2b-dev, kyrolabs, caramaschiHG):

```
- [WebOperator](https://github.com/KazKozDev/WebOperator) — A Chrome extension browser agent with a pure agent loop (observe → decide → act → verify). Runs locally on Ollama. Plain TypeScript, no framework.
```

### For browser automation list (angrykoala):

```
- [WebOperator](https://github.com/KazKozDev/WebOperator) — Chrome extension that turns natural language into browser actions. Accessibility-tree based observation, one-tool-at-a-time execution, local Ollama support.
```

### For WebExtensions list (fregante):

```
- [WebOperator](https://github.com/KazKozDev/WebOperator) — AI-powered browser agent as a WebExtension. Demonstrates content scripts, side panels, accessibility serialization, and local LLM integration.
```

## PR Process (per repo)

```bash
# Fork the repo on GitHub (manual or via gh CLI)
# Then:
gh repo fork <target-repo> --clone
cd <target-repo>
# Add entry to README.md
git commit -m "Add WebOperator — Chrome extension browser agent"
git push
gh pr create --title "Add WebOperator" --body "Added WebOperator, a Chrome extension browser agent with a pure agent loop. MIT license, TypeScript, runs locally on Ollama. $(date)"
```
