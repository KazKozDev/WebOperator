# WebOperator — AI browser agent and MCP server for Chrome automation

Ask WebOperator to compare two tabs, collect a list across pages or check a release feed every week. It works in your current browser session, so it can use sites where you’re already signed in.

Follow the steps in Chrome’s side panel. You can pause a run, inspect what the agent found and save the answer as a PDF.

[Download the Chrome extension](https://github.com/KazKozDev/WebOperator/releases/latest) · [Build from source](#from-source) · [Connect an MCP client](#connect-an-mcp-client)

![WebOperator opens the Travel category on Books to Scrape, selects the first book and reports 19 copies in stock](docs/assets/weboperator-live.gif)

Chrome 120+ · Local or hosted models · 45 MCP tools · MIT

---

## Quick start

You need a model that supports tool calls. Use a running Ollama server with a model you’ve installed, or have a hosted provider’s API key ready.

**Start on a public page.** WebOperator can click, type and submit forms in your signed-in session. A hosted model receives your goal and page observations, which can include screenshots. Some actions trigger a confirmation prompt. Others run immediately.

1. Download the file ending in `-chrome.zip` from [Releases](https://github.com/KazKozDev/WebOperator/releases/latest) and unzip it.
2. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`.
3. Open the [WebOperator releases page](https://github.com/KazKozDev/WebOperator/releases). Click the extension icon to open the panel. The suggested shortcut is `Cmd+Shift+K` on macOS or `Ctrl+Shift+K` elsewhere.
4. Open **Settings** and choose your provider. For Ollama, enter the name of an installed model in **Ollama Model**. For a hosted provider, enter its key and choose a model.
5. Return to **Task** and send this request.

```text
Read the latest release on this page. Give me its version, publication date
and the exact name of the Chrome ZIP. Don’t download anything.
```

Check the answer against the release heading and its **Assets** list. For example, the ZIP for [v1.7.4](https://github.com/KazKozDev/WebOperator/releases/tag/v1.7.4) is `weboperator-1.7.4-chrome.zip`. Open **History** to review the steps.

## Compare sources across tabs

Open two articles about the same announcement. Ask for a comparison you can check against the originals.

```text
Deep research: compare the launch dates reported in these two tabs.
Quote the passage behind each date. Distinguish the announcement date
from the first day customers could use the product. Flag any disagreement.
```

Deep Research checks each saved passage against the page text. Markers such as `[S1]` connect claims to source pages. A completed multi-source report requires citations from at least two distinct pages. Check that each quote supports the conclusion drawn from it.

For a long list, give the agent a target and the fields you need. For example, ask it to collect 30 distinct job listings with title, location and URL. The [collection tools](docs/mcp-tools.md) track unique rows across pages and report progress if the list stops growing.

## Schedule a weekly release check

Open **Schedule**, create a task and set its start URL to `https://github.com/KazKozDev/WebOperator/releases`. Choose the first run time, select **Weekly** and enter the goal below.

```text
Read the latest release notes. Give me the version, date and three
changes with a link to the release.
```

<p align="center">
  <img src="docs/assets/schedule.png" width="400" alt="WebOperator Schedule panel with a weekly release check ready to save">
</p>

Save the schedule. With the browser running, a Chrome alarm opens the start URL in a background tab. The panel can stay closed. Check **History** for the result and **Schedule** for the next run. A status of `needs_user` means the run needs your attention.

You can also run a task once, hourly or daily. Choose **Pause** to suspend future runs. **Stop** requests cancellation of a running task and cannot undo actions already taken.

## Connect an MCP client

The optional bridge gives an external agent access to your live browser. Only connect clients you trust. Tool results go to the client and may reach its model.

On macOS or Linux, install Node.js and run the following from a [source checkout](#from-source). The installer registers a Native Messaging host in your browser configuration. Keep the checkout in place and reload the extension.

```bash
./weboperator-bridge/install.sh
```

Add this entry to your client’s MCP server configuration. Replace `/absolute/path/to/WebOperator` with the checkout’s full path. The client starts the server over stdio.

```json
{
  "mcpServers": {
    "weboperator": {
      "command": "node",
      "args": ["/absolute/path/to/WebOperator/weboperator-bridge/mcp-server.js"]
    }
  }
}
```

With the releases page active, ask your client to try a read-only call.

```text
Call browser_snapshot once. List the first three links and their element
references. Do not click anything.
```

The snapshot includes numbered references to interactive elements. Use a fresh snapshot after a page change because references can go stale.

| Example tools | What the client can do |
| --- | --- |
| `browser_snapshot`, `browser_screenshot` | Read page structure or capture visible content |
| `browser_click`, `browser_type`, `browser_press` | Change fields and submit forms |
| `tabs_open`, `tabs_close`, `browser_download` | Change the tab set or save files |
| `cookies_set`, `storage_set`, `clipboard_write` | Change session data, site storage or the clipboard |
| `weboperator_execute_goal` | Start a multi-step task that can act on your behalf |

See the [full tool catalogue](docs/mcp-tools.md), [Hermes example](weboperator-bridge/hermes-config.json) and [OpenClaw example](weboperator-bridge/openclaw-tools.json).

## How it works

The extension reads the page into an accessibility snapshot. The model chooses an action, and the background service worker checks the result before continuing. You can inspect the plan and individual steps in **Task**.

```text
Goal → page snapshot → tool call → result check → next step or answer
```

The **Skills** section adds instructions for specific tasks. Matching skills activate automatically. Pin a skill to include it on every run, or add your own. **Vault** stores site logins by origin. In the source build both sections expand at the bottom of **Settings**. In v1.7.4 they have separate tabs.

## Configuration

| Setting | Default | What it controls |
| --- | --- | --- |
| Provider | Ollama | Where the agent sends model requests |
| Ollama URL | `http://127.0.0.1:11434` | Local inference endpoint |
| Fast profile | `gemma4:26b` | Ollama model when no override is set |
| OpenAI-compatible URL | `http://127.0.0.1:8080/v1` | Endpoint for a compatible server |
| Screenshot policy | `auto` | When the agent includes visual context |
| Follow active tab | On | Whether the agent follows a tab switch |
| Action timeout | 10 seconds | Time allowed for one action attempt |

The provider menu also includes MLX, Anthropic, DeepSeek, Gemini, OpenAI, OpenRouter, SiliconFlow and xAI. A provider may charge for requests, including scheduled runs.

<details>
<summary>Browser permissions, storage and access</summary>

| Permission | Why WebOperator requests it |
| --- | --- |
| `<all_urls>`, `activeTab`, `tabs`, `scripting` | Inspect pages and frames, run actions, switch tabs and reach model endpoints |
| `debugger` | Use the Chrome DevTools Protocol for browser actions. Chrome may show a debugging banner |
| `storage`, `sidePanel`, `alarms` | Save settings, show the panel and start scheduled tasks |
| `downloads`, `nativeMessaging` | Save requested files and communicate with the local bridge |
| `bookmarks`, `tabGroups` | Optional access to bookmarks and tab groups |

Task history and steps live in IndexedDB. The extension writes provider keys and Vault passwords to `chrome.storage.local` without a separate encryption layer. Anyone with access to that profile’s storage may be able to read them. Delete saved logins in **Vault**, remove keys in **Settings** and clear unwanted runs in **History**.

The bridge listens on `127.0.0.1:8765` by default. It uses `WEBOPERATOR_API_TOKEN` when supplied, otherwise it reads or creates `~/.weboperator/bridge-token`. The stdio server reads the same token. See [HTTP authentication and configuration](docs/api.md) before connecting other clients.

</details>

## Requirements

Use Chrome 120 or later and a tool-capable model. The unpacked extension also runs in Brave. The source build requires Node.js 24 or later and npm. The bridge installer supports macOS and Linux.

## Limitations

Pages can change between observation and action. Canvas controls may expose little text, and login challenges or bot detection can interrupt a run. Review the trace before retrying a submission. See [known limitations](docs/known-limitations.md) and [model evaluations](docs/evals.md).

<details>
<summary>Troubleshooting</summary>

- **Ollama returns 403.** Restart Ollama with the exact extension origin shown in the panel’s error message. For the bundled extension ID, use `OLLAMA_ORIGINS="chrome-extension://phbohkmfojcjbmgfnaikenmgemgckdpg,http://localhost:*" ollama serve`.
- **The model stops calling tools.** Check that the selected model supports tool calls and that a local server has the model installed.
- **Chrome rejects the folder.** Choose the directory that directly contains `manifest.json`. For a source build this is `core/dist`.
- **The bridge returns 401.** Check that the client and bridge use the same token. Send it as an `Authorization: Bearer` header for HTTP calls.

</details>

<details>
<summary>Build and development</summary>

### From source

```bash
git clone https://github.com/KazKozDev/WebOperator.git
cd WebOperator
npm --prefix core ci
npm --prefix core run build
```

Load `core/dist` using the [Quick start](#quick-start) instructions. Run `npm --prefix core run dev` for watch builds. Reload the extension after rebuilding.

### Development

Install ShellCheck and run `./scripts/check.sh` for fixture checks, bridge tests, type checking, linting, unit tests and the production build. Report security issues privately as described in [SECURITY](SECURITY.md).

The [November 2026 comparison](docs/browser-agent-comparison.md) records how the browser and MCP options differed at the time.

</details>

---

<div align="center">

[![Chrome](https://img.shields.io/badge/Chrome-120%2B-333?style=flat-square)](core/manifest.config.ts) [![Check](https://img.shields.io/github/actions/workflow/status/KazKozDev/WebOperator/check.yml?branch=main&style=flat-square&label=check)](https://github.com/KazKozDev/WebOperator/actions/workflows/check.yml) [![Node.js](https://img.shields.io/badge/Node.js-24%2B-333?style=flat-square)](core/package.json) [![LICENSE](https://img.shields.io/badge/LICENSE-MIT-333?style=flat-square)](LICENSE)

[Issues](https://github.com/KazKozDev/WebOperator/issues) · [CONTRIBUTING](CONTRIBUTING.md) · [SECURITY](SECURITY.md) · [LICENSE](LICENSE) · [ARCHITECTURE](docs/architecture.md) · [CHANGELOG](CHANGELOG.md) · [Agent protocol](docs/agent-protocol.md) · [LinkedIn](https://www.linkedin.com/in/kazkozdev/)

</div>
