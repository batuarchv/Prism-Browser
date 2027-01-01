# Agents: let Claude Code and other apps use Prism

Prism can run a small [MCP](https://modelcontextprotocol.io) server on your Mac, so Claude Code, Codex, Cursor and other apps that speak MCP can open pages in Prism, read them, and click and type in them, with your real sign-ins.

## Turn it on

Settings → Extensions → Agents → **Let apps use Prism**. It is off until you turn it on.

- **Claude Code:** press *Copy Command*, paste it in Terminal, then start Claude Code. It runs
  `claude mcp add --transport http prism http://127.0.0.1:47811/mcp --header "Authorization: Bearer <key>"`.
- **Codex:** press *Copy Settings* and add the lines to `~/.codex/config.toml`.
- **Other apps:** *Copy JSON* gives an `mcpServers` entry with the address and the key.

The first time an app does something, Prism asks: *Let “Claude Code” use Prism?* Choose **Allow** for this connection, tick **Always allow** to stop being asked for that app, or **Don’t Allow**. Connected apps are listed under *Connected*, each with *Disconnect*. *New Key* cuts every app off until you copy the setup again.

## What an agent can do

`list_tabs`, `list_spaces`, `open_tab` (in the background unless asked), `navigate` (address, back, forward, reload), `select_tab`, `close_tab` (only tabs it opened), `read_page` (text plus numbered links, buttons and fields), `click`, `type`, `select_option`, `press_key`, `scroll`, `wait_for`, `screenshot`.

## What stays out of reach

- Private tabs and locked spaces are never listed or touched.
- Only http and https pages: no `file://`, no Prism pages, no extension pages.
- Password, card number, security code and one-time code fields read as `(hidden)`. A password stays hidden after a
  site's "show password" button has turned it into plain text, and a screenshot covers it with dots.
- Prism offers no saved login, card or contact in a tab an agent has used in the last half minute, so an agent can
  never pick one. To sign in yourself in such a tab, wait a moment or type.
- There is no tool for saved passwords, cards, passkeys, cookies or running scripts.
- Agents can close only the tabs they opened.

## How it is protected

- Listens on `127.0.0.1` only, never on the network.
- Every request needs the key (a random 192-bit token kept in `agent-access.json`, mode 0600, never synced).
- Requests from web pages are refused (any `Origin` header), and so are requests under another host name (DNS rebinding).
- A connection quiet for 30 minutes is dropped and asks again when it comes back.

## Code and tests

- `src/agent-access.cjs` (MCP Streamable HTTP server, sessions, approval), `src/agent-page.cjs` (what runs in the page, in its own isolated world), `src/agent-access-ui.js` (Settings card), `src/agent-locales.js`.
- `node --test test/agent-access.test.cjs`
- Real app: `PRISM_TEST_AGENT_ANSWER=once PRISM_TEST_FLOW=agent-access-flow.cjs electron . --smoke-test`. Add `PRISM_TEST_MCP_CLIENT=<client.mjs>` to also run a client built on the official MCP SDK, or `PRISM_TEST_CLAUDE_CLI=1` to check `claude mcp list` with the copied command.
