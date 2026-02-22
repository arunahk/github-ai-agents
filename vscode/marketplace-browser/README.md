# Copilot Marketplace Browser (VS Code)

This minimal extension surfaces the repository's Copilot marketplace manifest (`.github/copilot-plugin/marketplace.json`) and plugin metadata in a read-only webview. It does not install or enable plugins automatically — install commands are copied or pre-filled into a terminal for explicit user confirmation.

Usage

- Open the workspace root for this repo in VS Code.
- Run the Command Palette (Cmd+Shift+P) and execute: `Copilot: Open Marketplace`.
- Browse plugins; use *Copy install* to copy `/plugin install <name>` or *Install (prefill)* to open an integrated terminal pre-filled with the install command (you must press Enter to run it).

Filtering & screenshots

The webview supports search and category filtering with debounced input and match highlighting. Example previews are included under `vscode/marketplace-browser/screenshots`:

- `marketplace-filtered.svg` — filtered list example
- `marketplace-search.svg` — search highlight example

Open these SVG files in VS Code to preview the UI if you can't run the extension immediately.

Notes

- This extension reads the repository files directly — no network calls.
- It respects the README's behavior: make the marketplace available for browsing but do not auto-load agents/skills.
