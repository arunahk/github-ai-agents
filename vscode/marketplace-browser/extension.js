const vscode = require('vscode');
const fs = require('fs');
const path = require('path');

function activate(context) {
  let disposable = vscode.commands.registerCommand('copilotMarketplace.open', async function () {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders) {
      vscode.window.showErrorMessage('Open a workspace to use Copilot Marketplace Browser.');
      return;
    }
    const root = folders[0].uri.fsPath;
    const manifestPath = path.join(root, '.github', 'copilot-plugin', 'marketplace.json');
    let manifest;
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    } catch (e) {
      vscode.window.showErrorMessage('Could not read marketplace manifest: ' + manifestPath);
      return;
    }
    const plugins = manifest.plugins || manifest.items || manifest;

    const panel = vscode.window.createWebviewPanel('copilotMarketplace', 'Copilot Marketplace', vscode.ViewColumn.One, { enableScripts: true });
    const pluginsJson = JSON.stringify(plugins);
    panel.webview.html = getHtml(pluginsJson);

    panel.webview.onDidReceiveMessage(async message => {
      const name = message.name;
      if (!name) return;
      if (message.command === 'copyInstall') {
        const text = `/plugin install ${name}`;
        await vscode.env.clipboard.writeText(text);
        vscode.window.showInformationMessage(`Install command copied to clipboard: ${text}`);
      } else if (message.command === 'openFolder') {
        const p = path.join(root, 'plugins', name);
        const uri = vscode.Uri.file(p);
        vscode.commands.executeCommand('revealInExplorer', uri);
      } else if (message.command === 'openDocs') {
        const readmePaths = [path.join(root, 'plugins', name, 'README.md'), path.join(root, 'plugins', name, 'readme.md')];
        let opened = false;
        for (const rp of readmePaths) {
          if (fs.existsSync(rp)) {
            const doc = await vscode.workspace.openTextDocument(rp);
            await vscode.window.showTextDocument(doc, { preview: true });
            opened = true;
            break;
          }
        }
        if (!opened) {
          const fallback = path.join(root, 'docs', 'plugins.md');
          if (fs.existsSync(fallback)) {
            const doc = await vscode.workspace.openTextDocument(fallback);
            await vscode.window.showTextDocument(doc, { preview: true });
          } else {
            vscode.window.showInformationMessage('No plugin README or docs/plugins.md found.');
          }
        }
      } else if (message.command === 'install') {
        const term = vscode.window.createTerminal({ name: 'Copilot Plugin Install' });
        term.show(true);
        term.sendText(`/plugin install ${name}`, false);
        vscode.window.showInformationMessage('Terminal pre-filled. Press Enter to run the install command.');
      }
    }, undefined, context.subscriptions);
  });
  context.subscriptions.push(disposable);
}

function getHtml(pluginsJson) {
  return `<!doctype html>
  <html>
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline';" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding:12px; }
      .plugin { border:1px solid #ddd; padding:10px; margin:8px 0; border-radius:6px; display:flex; justify-content:space-between; align-items:center; }
      .meta { flex:1; }
      .actions { display:flex; gap:8px; }
      button { padding:6px 10px; }
      input[type=search]{width:100%; padding:8px; margin-bottom:10px;}
    </style>
  </head>
  <body>
    <h2>Copilot Marketplace</h2>
    <div style="display:flex;gap:8px;margin-bottom:10px;align-items:center">
      <input id="search" type="search" placeholder="Filter plugins..." style="flex:1" />
      <select id="category" onchange="render()">
        <option value="">All categories</option>
      </select>
      <div id="count" style="min-width:120px; text-align:right; color:#555; font-size:13px"></div>
    </div>
    <div id="list"></div>
    <script>
      const vscode = acquireVsCodeApi();
      const plugins = ${pluginsJson};
      const arr = Array.isArray(plugins) ? plugins : (plugins.items || plugins || []);

      // build category list from manifest
      const categories = new Set();
      arr.forEach(p => { if (p.category) categories.add(p.category); });
      const catSelect = document.getElementById('category');
      Array.from(categories).sort().forEach(c => {
        const opt = document.createElement('option'); opt.value = c; opt.textContent = c; catSelect.appendChild(opt);
      });

      let timer = null;
      const searchEl = document.getElementById('search');
      searchEl.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(render, 180);
      });

      function highlight(text, q) {
        if (!q) return text;
        const re = new RegExp('(' + q.replace(/[-/\\^$*+?.()|[\]{}]/g,'\\$&') + ')','ig');
        return text.replace(re, '<mark>$1</mark>');
      }

      function render() {
        const q = document.getElementById('search').value.trim().toLowerCase();
        const sel = document.getElementById('category').value;
        const container = document.getElementById('list');
        container.innerHTML = '';
        let count = 0;
        for (const p of arr) {
          const name = p.name || p.id || p;
          const title = p.displayName || p.title || name;
          const desc = p.description || '';
          if (sel && p.category !== sel) continue;
          if (q) {
            const hay = (name + ' ' + title + ' ' + desc).toLowerCase();
            if (!hay.includes(q)) continue;
          }
          count++;
          const el = document.createElement('div'); el.className = 'plugin';
          el.innerHTML = '<div class="meta"><strong>'+highlight(title, q)+'</strong><div style="color:#555">'+highlight(desc, q)+'</div><div style="color:#888;font-size:12px">'+highlight(name, q)+'</div></div>';
          const actions = document.createElement('div'); actions.className = 'actions';
          const copy = document.createElement('button'); copy.textContent = 'Copy install'; copy.onclick = ()=>vscode.postMessage({command:'copyInstall', name:name});
          const open = document.createElement('button'); open.textContent = 'Open folder'; open.onclick = ()=>vscode.postMessage({command:'openFolder', name:name});
          const docs = document.createElement('button'); docs.textContent = 'View docs'; docs.onclick = ()=>vscode.postMessage({command:'openDocs', name:name});
          const install = document.createElement('button'); install.textContent = 'Install (prefill)'; install.onclick = ()=>vscode.postMessage({command:'install', name:name});
          actions.appendChild(copy); actions.appendChild(open); actions.appendChild(docs); actions.appendChild(install);
          el.appendChild(actions);
          container.appendChild(el);
        }
        document.getElementById('count').textContent = count + ' plugins shown';
      }

      render();
    </script>
  </body>
  </html>`;
}

function deactivate() {}

module.exports = { activate, deactivate };
