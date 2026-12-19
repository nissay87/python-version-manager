<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/banner-light.svg">
    <img alt="Python Version Manager" src="docs/assets/banner-dark.svg" width="100%">
  </picture>
</p>

<p align="center">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-6ea8ff?style=for-the-badge"></a>
  <img alt="Node 18+" src="https://img.shields.io/badge/node-%E2%89%A518-6ff0cf?style=for-the-badge&logo=node.js&logoColor=white">
  <img alt="Platforms" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-b18cff?style=for-the-badge">
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-0-3ddc97?style=for-the-badge">
  <a href="https://github.com/nissay87/python-version-manager/releases"><img alt="Release" src="https://img.shields.io/github/v/release/nissay87/python-version-manager?style=for-the-badge&color=ffb84d"></a>
</p>

<p align="center">
  <b><a href="https://nissay87.github.io/python-version-manager/">🌐 Website</a></b> ·
  <b><a href="#-download">⬇ Download</a></b> ·
  <b><a href="#-run-from-source">▶ Run from source</a></b> ·
  <b><a href="#-common-errors-and-fixes">🛠 Troubleshooting</a></b> ·
  <b><a href="#-source-code-guide">📖 Source code guide</a></b>
</p>

---

**Python Version Manager** is a small, friendly local app that finds **every Python, Anaconda and Miniconda** on your machine, checks whether each one is on your **PATH**, shows **where it is installed**, and keeps its **core, pip and packages up to date**. It can also **install new versions** (Python 2.7 and every 3.x, Anaconda, Miniconda) through **winget, scoop, Homebrew, pyenv** or a direct download.

> **Nothing runs until you approve it.** Every action first shows the *exact commands* it is about to execute. You press **Run** — or **Cancel**.

It is a single Node.js file with **zero npm dependencies**, a plain HTML front-end, and a live terminal that streams everything it does.

<p align="center">
  <img alt="Python Version Manager interface" src="docs/assets/preview.svg" width="100%">
</p>

## 📑 Table of contents

- [Features](#-features)
- [Download](#-download)
- [Run from source](#-run-from-source)
- [Using the app](#-using-the-app)
- [Platform support](#-platform-support)
- [Common errors and fixes](#-common-errors-and-fixes)
- [How it works](#-how-it-works)
- [Source code guide](#-source-code-guide)
- [Build the binaries and publish a release](#-build-the-binaries-and-publish-a-release)
- [Publish the website](#-publish-the-website-github-pages)
- [Security and privacy](#-security-and-privacy)
- [FAQ](#-faq)
- [Contributing](#-contributing) · [License](#-license)

---

## ✨ Features

| | Feature | Details |
|---|---|---|
| 🔎 | **Finds every Python** | Scans the `py` launcher, python.org installs, the new Python install manager (3.14+), winget, scoop, Homebrew, pyenv, Anaconda and Miniconda. Shows exact version and 32/64-bit build. |
| ⬆ | **Newest on top** | Sorted by version, newest first. Install a new Python and it appears at the top after the automatic rescan. |
| 🧩 | **Core updates** | Compares each install with the latest release of its minor version on python.org, then updates through the official installer, `scoop update` or `brew upgrade` (pyenv installs the new patch side by side). Python 2.7 is marked *End of life*. |
| 📦 | **pip + packages per version** | Upgrades pip first, then every outdated package. Expand a version to see **all** packages with *Updated* / *Update required*, or update a single package. Conda installs use `conda update -n base --all -y`. |
| 🛣 | **PATH doctor** | Shows whether `python.exe` and `Scripts` are on your **User** PATH, **System** PATH or only the current **session**; marks which Python wins `python`; warns when the Microsoft Store stub shadows it. |
| 🩹 | **One-click “Add to PATH”** | Windows: appends the folders to your *user* PATH in the registry (keeps `REG_EXPAND_SZ`, broadcasts the change). macOS / Linux: appends one `export PATH=…` line to your shell rc. Never reorders PATH. |
| 📍 | **Shows where it is installed** | The full path of the selected Python is always visible with **Copy** and **Open folder**. |
| 💡 | **Quick tips per version** | Copy-ready commands for the exact version selected: `py -3.12 -m pip install <package>`, `python3.12 -m venv .venv`, the full-path form, … |
| ⌨ | **Quick pip runner** | Type a package, press **Install / Upgrade / Uninstall**; the app builds the right `-m pip` command for the selected Python and shows it first. |
| ＋ | **Install anything** | Python 2.7 and every 3.x, Anaconda 2/3, Miniconda — via **winget** (exact versions), **scoop**, **Homebrew**, **pyenv** or **direct download**. You choose the manager. Optional “Add to PATH” for direct Python installs. |
| 🧰 | **Bootstraps winget & scoop** (Windows) | Missing a package manager? The app can install **scoop** (`Set-ExecutionPolicy RemoteSigned -Scope CurrentUser` + `get.scoop.sh`, or the `-RunAsAdmin` variant when elevated) and **winget** (App Installer directly, or via scoop). |
| 🛡 | **Confirm before running** | Every change is a *plan* of numbered commands. Nothing is executed before you press **Run**. A failed step stops the plan. |
| 🖥 | **Live terminal** | Every command and every line of output streams into the built-in terminal in real time (Server-Sent Events), colour-coded. |
| 🔒 | **Local-only** | Listens on `127.0.0.1`, rejects foreign `Host` / `Origin` headers and POSTs without a custom header. |
| 📦 | **Zero dependencies** | One `server.js`, one `public/index.html`. `npm install` has nothing to download. |
| 💻 | **Standalone binaries** | Windows, macOS (Apple Silicon + Intel) and Linux (x64 + arm64) builds via `@yao-pkg/pkg`. |

---

## ⬇ Download

No Node.js needed — grab the binary for your system from the **[latest release](https://github.com/nissay87/python-version-manager/releases/latest)**:

| System | File |
|---|---|
| 🪟 Windows x64 | `python-version-manager-win-x64.zip` |
| 🍎 macOS Apple Silicon | `python-version-manager-macos-arm64.tar.gz` |
| 🍏 macOS Intel | `python-version-manager-macos-x64.tar.gz` |
| 🐧 Linux x64 | `python-version-manager-linux-x64.tar.gz` |
| 🥧 Linux arm64 | `python-version-manager-linux-arm64.tar.gz` |

```powershell
# Windows (PowerShell)
Expand-Archive python-version-manager-win-x64.zip .
.\python-version-manager-win-x64.exe
```

```bash
# macOS / Linux
tar -xzf python-version-manager-*.tar.gz
chmod +x python-version-manager-*
./python-version-manager-linux-x64          # or -macos-arm64 / -macos-x64 / -linux-arm64
```

The app starts a local server and opens your browser at **http://127.0.0.1:8765**.

**Verify the download** against `SHA256SUMS.txt` from the same release:

```powershell
Get-FileHash .\python-version-manager-win-x64.zip -Algorithm SHA256     # Windows
```
```bash
sha256sum -c SHA256SUMS.txt --ignore-missing                            # Linux
shasum -a 256 -c SHA256SUMS.txt --ignore-missing                        # macOS
```

> **The binaries are not code-signed.** Windows SmartScreen may show *“Windows protected your PC”* → **More info → Run anyway**. On macOS: right-click → **Open**, or `xattr -dr com.apple.quarantine ./python-version-manager-macos-arm64`. If you would rather review the code first, [run from source](#-run-from-source) — it is one small file.

---

## ▶ Run from source

**Requirements:** [Node.js](https://nodejs.org) **18 or newer** (`node --version`). Nothing else.

```bash
git clone https://github.com/nissay87/python-version-manager.git
cd python-version-manager
npm install
npm start
```

The app opens at **http://127.0.0.1:8765**. Stop it with <kbd>Ctrl</kbd> + <kbd>C</kbd>.

> 💡 `npm install` finishes instantly because the project has **no runtime dependencies**. (`node server.js` works even without it.)

Don’t have Node yet?

| OS | Command |
|---|---|
| Windows | `winget install OpenJS.NodeJS.LTS` |
| macOS | `brew install node` |
| Linux | your package manager, or [nodejs.org](https://nodejs.org) |

### Options

| Option | Meaning |
|---|---|
| `--port=8800` | Use another port (default `8765`). The `PORT` environment variable works too. |
| `--no-open` | Don’t open the browser automatically. |

```bash
npm start -- --port=8800 --no-open
```
```powershell
$env:PORT = 8800; npm start            # PowerShell
```
```bat
set PORT=8800 && npm start             :: cmd.exe
```

Other scripts: `npm test` (smoke test), `npm run build` (standalone binaries), `start.bat` / `start.sh` (double-click launchers).

---

## 🧭 Using the app

### The toolbar

| Button | What it does |
|---|---|
| **⟳ Scan / Check all** | Rescans for Pythons, refreshes PATH info, fetches the latest releases and re-checks every Python’s packages. |
| **Update core (selected)** | Plans a core update for the selected Python (installer, `scoop update`, `brew upgrade`, or pyenv install). |
| **Update pip + packages (selected)** | Plans `pip install --upgrade pip`, then upgrades all outdated packages. Conda: `conda update -n base --all -y`. |
| **Update selected package** | Updates only the package row you selected. |
| **⬆ Update EVERYTHING** | One plan with the core + pip + package updates of **every** install. |
| **Add to PATH** | Enabled when the selected Python (or its `Scripts` folder) is not on PATH. |
| **+ Install Python version** | Opens the install dialog (see below). |

### The list

Click a Python to select it **and** expand/collapse its packages. Colours: <span style="color:#1a7f37">green</span> = up to date, <span style="color:#c25700">orange</span> = update available, black = nothing to compare. A ★ marks the Python that wins `python` on PATH.

| Column | Meaning |
|---|---|
| **Installed** | The version found on disk. |
| **Latest** | Newest release of the same minor version that has an installer on python.org (`—` if none). |
| **Status** | `Core up to date` · `Core update available` · `No newer installer` (older minors only get source-only security fixes) · `End of life` (2.7) · `Managed by conda`. Packages: `Updated` / `Update required`. |
| **PATH** | `✔ User` / `✔ System` (saved PATH) · `✔ session only` (Windows, current process only) · `✔ on PATH` (macOS/Linux) · `✔ scoop shims` / `✔ pyenv shims` · `⚠ no Scripts` · `✘ not on PATH`. |
| **Location** | The full path to the interpreter. |

### The info strip

For the selected Python it shows the **install path** (Copy / Open folder), the **PATH status** with a hint, the **short command** (`py -3.12`, `python3.12`), four **quick tips**, and the **Package box** (Install / Upgrade / Uninstall). On macOS/Linux it also warns when a Python is *externally managed* (PEP 668).

### The confirm dialog

Every action opens a dialog like:

```
Update pip + packages of Python 3.13.15

1. Upgrade pip
   "C:\Users\you\…\Python313\python.exe" -m pip install --upgrade pip
2. Upgrade 1 package(s)
   "C:\Users\you\…\Python313\python.exe" -m pip install --upgrade yt-dlp

Nothing has run yet.            [ Cancel ]  [ Run ]
```

### Installing a version

1. **Install** — Python (2.x and 3.x), Anaconda or Miniconda.
2. **With** — a manager (unavailable ones are greyed out) or **Direct download**.
3. Filter the list, pick a version (winget also lets you pick an **exact version**; direct Python installs offer **Add to PATH**).
4. **Show command…** → review → **Run**.

---

## 🖥 Platform support

| Feature | Windows | macOS | Linux |
|---|:---:|:---:|:---:|
| Find Pythons / Anaconda / Miniconda | ✅ | ✅ | ✅ |
| pip + package updates per version | ✅ | ✅ | ✅ |
| conda update (`--all`) | ✅ | ✅ | ✅ |
| PATH check + default `python` | ✅ user / system / session | ✅ | ✅ |
| “Add to PATH” | ✅ registry | ✅ `~/.zshrc` | ✅ `~/.bashrc` |
| Quick tips (`py -3.12` / `python3.12`) | ✅ | ✅ | ✅ |
| PEP 668 (externally managed) detection | — | ✅ | ✅ |
| Install via **winget** / **scoop** | ✅ | — | — |
| Install via **Homebrew** / **pyenv** | — | ✅ | ✅ |
| Direct **python.org** installer (2.7 + 3.x) | ✅ | — | — |
| Direct **Anaconda / Miniconda** installer | ✅ | ✅ | ✅ |
| Bootstrap winget / scoop | ✅ | — | — |
| Standalone binary | x64 | arm64 + x64 | x64 + arm64 |

> Windows is the primary platform and has the most install options. On macOS and Linux, installing a plain Python is delegated to Homebrew or pyenv (python.org’s macOS `.pkg` needs `sudo` and can’t be run unattended).

---

## 🛠 Common errors and fixes

<details>
<summary><b>`'node' is not recognized…` / `command not found: node`</b></summary>

Node.js is missing, or the terminal was opened before installing it. Install Node 18+ and open a **new** terminal.

```powershell
winget install OpenJS.NodeJS.LTS      # Windows
brew install node                     # macOS
node --version                        # should print v18 or newer
```
</details>

<details>
<summary><b>`npm install` fails (EACCES, EPERM, ETIMEDOUT)</b></summary>

The project has no dependencies, so `npm install` should not download anything. If it still fails:

- **EACCES / EPERM** – don’t use `sudo`; move the folder into your home directory or fix its permissions.
- **ETIMEDOUT / proxy** – `npm config set proxy http://host:port` (and `https-proxy`).
- You can skip it entirely: `node server.js`.
</details>

<details>
<summary><b>`Port 8765 is already in use` (EADDRINUSE)</b></summary>

Another program — or a second copy of this app — uses the port.

```bash
npm start -- --port=8800
```
```powershell
$env:PORT = 8800; npm start
```
</details>

<details>
<summary><b>The browser didn’t open / the page says “Forbidden”</b></summary>

Open **http://127.0.0.1:8765** yourself (or start with `--no-open` on headless / SSH / WSL setups). The page only works on `127.0.0.1` or `localhost`; the server rejects other host names (LAN IPs, tunnels, reverse proxies) on purpose, to stop other websites from controlling it.
</details>

<details>
<summary><b>“No Python found” although Python is installed</b></summary>

Scanned locations:

| Windows | macOS / Linux |
|---|---|
| `py -0p` output | every folder on `PATH`, `/usr/bin`, `/usr/local/bin`, `~/.local/bin` |
| `%LOCALAPPDATA%\Programs\Python\Python*` | `/opt/homebrew/bin`, `/home/linuxbrew/.linuxbrew/bin` |
| `%LOCALAPPDATA%\Python\*` (install manager) | `~/.pyenv/versions/*` |
| `%ProgramFiles%\Python*`, `%ProgramFiles(x86)%\Python*`, `C:\Python*` | `/Library/Frameworks/Python.framework/Versions/*` |
| `~\scoop\apps\python*`, `…\*conda*` (and `%ProgramData%\scoop`) | `~/*conda*`, `/opt/*conda*`, `/opt/conda` |
| `~\*conda*`, `%LOCALAPPDATA%\*conda*`, `%ProgramData%\*conda*` | |

Pythons in custom folders are not scanned — add one to PATH or check `py -0p` / `which -a python3`. The Microsoft Store `python.exe` stub is ignored on purpose.
</details>

<details>
<summary><b>Typing `python` opens the Microsoft Store</b></summary>

Windows ships a stub that shadows real Pythons. **Settings → Apps → Advanced app settings → App execution aliases** → turn off `python.exe` and `python3.exe`. The app shows a yellow warning when it detects this.
</details>

<details>
<summary><b>I added a Python to PATH but the app still says “not on PATH”</b></summary>

PATH changes only reach **new** programs. Close all terminals (and the app), open a new terminal and start the app again. The app reads the saved User/System PATH from the registry; “session only” means it exists only in the current process.
</details>

<details>
<summary><b>`externally-managed-environment` / “managed by your operating system (PEP 668)”</b></summary>

Debian, Ubuntu, Fedora, Homebrew and others mark their Python as *externally managed* so pip can’t break system tools. The app respects that and won’t force it (no `--break-system-packages`). Use a virtual environment, or `pipx` for command-line tools:

```bash
python3 -m venv .venv
. .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install requests
```
</details>

<details>
<summary><b>scoop: “Running the installer as administrator is disabled by default”</b></summary>

scoop refuses to install from an elevated shell. The app detects administrator mode and switches to scoop’s `-RunAsAdmin` installer option; the cleaner fix is to start the app from a normal (non-admin) terminal. If PowerShell blocks scripts, the plan already runs `Set-ExecutionPolicy RemoteSigned -Scope CurrentUser`.
</details>

<details>
<summary><b>winget installed but “not recognized” / lists nothing</b></summary>

Sign out and in (or open a new terminal) so the App Installer alias appears. winget needs **Windows 10 1809+** and is missing on some LTSC / Server / Sandbox images — install **App Installer** from the Microsoft Store. If searches return nothing, run `winget source update` once.
</details>

<details>
<summary><b>An installer ends with exit code 1602 / 1603</b></summary>

`1602` = cancelled (for example a UAC prompt was declined). `1603` = generic installer failure — close other installers, reboot if Windows asks, then run the plan again. Exit code `3010` (“restart required”) is treated as success.
</details>

<details>
<summary><b>“No 64-bit Windows installer is published” / “No newer installer”</b></summary>

Older minor versions (for example 3.12) only receive **source-only** security releases — python.org stops building Windows installers for them. Nothing is wrong; the *Latest* column shows the newest installable patch.
</details>

<details>
<summary><b>Anaconda / Miniconda install looks frozen</b></summary>

The silent installer has **no progress bar** and can take several minutes (Anaconda is multiple GB). Watch the target folder in your user profile grow. Antivirus scanners can slow it down a lot.
</details>

<details>
<summary><b>“Could not reach python.org” (corporate proxy / offline)</b></summary>

Scanning, pip updates and PATH checks work offline. The *Latest* column and direct python.org / anaconda.com downloads need direct internet access — the built-in downloader does **not** read proxy environment variables. Use winget, scoop or Homebrew instead (they honour system proxy settings), or download the installer in your browser.
</details>

<details>
<summary><b>SmartScreen, Gatekeeper or antivirus blocks the binary</b></summary>

The binaries are not code-signed. **Windows:** More info → Run anyway. **macOS:** right-click → Open, or `xattr -dr com.apple.quarantine <file>`. **Linux:** `chmod +x`. Packaged Node apps are sometimes flagged by antivirus heuristics — verify the SHA-256 from `SHA256SUMS.txt`, or run from source.
</details>

<details>
<summary><b>macOS asks to install the Command Line Tools</b></summary>

`/usr/bin/python3` on macOS is a stub that opens that installer. The app skips `/usr/bin` unless `xcode-select -p` succeeds. Install Python from Homebrew, pyenv or python.org instead.
</details>

<details>
<summary><b>pyenv install fails with “BUILD FAILED”</b></summary>

pyenv compiles Python from source and needs build dependencies (a compiler, openssl, zlib, readline, sqlite, xz …). Install them as described in the pyenv wiki (“Suggested build environment”) and run the plan again.
</details>

<details>
<summary><b>`Cannot start command: spawn … ENOENT / EINVAL`</b></summary>

The executable in the plan doesn’t exist (a manager was removed after the last scan) or Node is too old. Click **⟳ Scan / Check all** and make sure `node --version` is 18+.
</details>

<details>
<summary><b>Python 2.7 packages won’t update</b></summary>

Python 2.7 is end-of-life: its last pip is 20.3.4 and most modern packages dropped support.
</details>

Still stuck? [Open an issue](https://github.com/nissay87/python-version-manager/issues) and paste the terminal output.

---

## ⚙ How it works

```mermaid
flowchart LR
  subgraph Browser
    UI["public/index.html<br/>list · info strip · dialogs · terminal"]
  end
  subgraph "Node.js (server.js on 127.0.0.1)"
    API["HTTP API"]
    SCAN["scan(): discovery + PATH + pip checks"]
    PLAN["buildPlan(): exact commands"]
    EXEC["executePlan(): run steps"]
    SSE["SSE: log · state · busy"]
  end
  OS["Pythons · pip · conda<br/>winget · scoop · brew · pyenv<br/>python.org · anaconda.com"]
  UI -- "POST /api/plan" --> API --> PLAN
  PLAN -- "plan (steps)" --> UI
  UI -- "POST /api/execute {id}" --> API --> EXEC --> OS
  SCAN --> OS
  EXEC --> SSE --> UI
```

**Plan → confirm → execute**

```mermaid
sequenceDiagram
  participant U as You
  participant B as Browser
  participant S as server.js
  U->>B: click "Update pip + packages"
  B->>S: POST /api/plan {action:"pkgs", key}
  S-->>B: {id, title, steps:[{title, display}]}
  B-->>U: dialog with the exact commands
  U->>B: press Run
  B->>S: POST /api/execute {id}
  loop each step
    S->>S: spawn command
    S-->>B: SSE "log" lines
  end
  S->>S: rescan (scan(false))
  S-->>B: SSE "state"
```

---

## 📖 Source code guide

```
python-version-manager/
├── server.js                  # the whole backend (~1,000 lines, no dependencies)
├── public/
│   └── index.html             # the whole front-end (HTML + CSS + JS)
├── test/smoke.js              # starts the server and checks UI, API and security headers
├── docs/                      # the website (GitHub Pages)
│   ├── index.html             #   landing page, dark/light, interactive demo
│   └── assets/                #   banner-dark/light.svg, preview.svg, favicon.svg
├── .github/workflows/
│   ├── ci.yml                 # Linux/macOS/Windows × Node 18/20/22: syntax check + npm test
│   └── release.yml            # builds the 5 binaries and attaches them to a GitHub Release
├── package.json               # scripts, pkg config (targets, assets)
├── start.bat / start.sh       # double-click launchers
├── CHANGELOG.md · LICENSE (MIT) · README.md
```

### `server.js` — section by section

The file is organised in numbered banner sections, top to bottom.

#### 1. Bootstrap and CLI flags
`IS_WIN`, `IS_MAC`, `PORT` (from `--port=` or `PORT`, default 8765), `NO_OPEN`. Constants for the python.org FTP listing and the Anaconda / Miniconda repositories.

#### 2. Logging and Server-Sent Events
`emit(type, data)` writes an SSE message to every connected browser. `log(text, tag)` keeps the last 2 500 lines in a ring buffer (`logBuf`, replayed to new browsers as the `backlog` event) and emits a `log` event. Tags `cmd`, `ok`, `err` colour the terminal.

#### 3. Utilities
| Function | Purpose |
|---|---|
| `vparts`, `cmpV`, `minorOf` | Parse and compare versions (`3.13.15` → `[3,13,15]`, minor `3.13`). |
| `natkey`, `natCmp` | Natural “newest first” ordering for strings with numbers (`latest` sorts first). |
| `keyOf(path)` | Real path of an interpreter, lower-cased on Windows — the **identity** of an install, so two paths to one Python are shown once. |
| `spawnP(file,args)` | Cross-platform spawn; on Windows `.cmd` / `.bat` files (scoop) run through the shell with quoting. |
| `capture(file,args)` | Run and collect stdout/stderr/exit code (used for checks — not shown in the terminal). |
| `stream(file,args)` | Run and stream every output line to the terminal with `LineSplitter`; returns the exit code; supports `okCodes` (e.g. `[0,3010]`) and `verbatim` arguments (needed by the NSIS `/D=` flag). |
| `runPs(script)` | Run PowerShell via `-EncodedCommand` (Base64 UTF-16LE) so quoting can never break. |
| `findInPath`, `whereAll` | Locate executables (`where` on Windows, PATH walk elsewhere). |

#### 4. HTTP client
`request` (follows redirects), `httpGet`, `head`, `download` (progress every 10 %), `cachedGet` (listing cache). Uses Node’s built-in `https`; **no proxy support** (see troubleshooting).

#### 5. State and `withTask`
One in-memory `state` object (`managers`, `admin`, `pythons` Map, `latest`, `warnings`, `busy`, `task`). `withTask(name, fn)` is a **mutex**: only one task at a time; it emits `busy` events and a final `state` event.

#### 6. Package managers — `refreshManagers()`
Windows: finds `winget` (`where` or the WindowsApps alias) and `scoop` (`~/scoop/shims/scoop.cmd`, adding the shims folder to `process.env.PATH` so a freshly installed scoop works at once), detects administrator mode with `fltmc`. macOS/Linux: `brew` and `pyenv`, root detection with `getuid()`.

#### 7. PATH inspection
`loadPathSets()` reads the **saved** User and System PATH from the registry (`reg query`) plus the process PATH. `pathScope(sets, dir)` answers `User` / `System` / `Session` (Windows) or `PATH` (macOS/Linux). `norm()` expands `%VARS%`, strips trailing slashes and lower-cases on Windows.

#### 8. Discovery
- `winCandidates()` / `posixCandidates()` — the folder lists in the [troubleshooting table](#-common-errors-and-fixes).
- `pyLauncher()` — parses `py -0p` (`-V:3.14`, `-3.12-64`, `*` default marker) into short arguments like `-3.14`.
- `describe(exe)` — `conda` / `scoop` / `pyenv` / `brew` / `system`, plus a label (`Python`, `Anaconda`, `Miniconda`).
- `fetchLatest()` — lists python.org, takes the six newest patches of each 3.x minor and keeps the first with a real installer (`HEAD` request). Result: `{ "3.13": "3.13.17", … }`.
- `PROBE` — one Python one-liner (works on 2.7 and 3.x) that prints `version bits externally-managed`.
- `posixRunCmd()` — finds the short command (`python3.12`) that really resolves to a given interpreter.
- **`scan(full)`** — the main routine: refresh managers → gather candidates → dedupe by `keyOf` → probe versions in parallel → work out the default `python` (also resolves scoop `.shim` files) → build each **install info object** → fetch latest releases → `checkPackages()` for each. Emits `state` after every step so the UI fills in progressively.
- `checkPackages(key)` — `pip list --format=json` and `pip list --outdated --format=json`.

#### 9. Listing installable items
`listItems(cat, mgr)` dispatches to `listWinget` (`winget search`, regex over IDs, with a built-in fallback list), `wingetVersions` (`winget show --versions`), `listScoop` (HEAD/GET of the manifests in the scoop *Main / Versions / Extras* repos on GitHub — independent of buckets you have added), `listBrew` (`brew search /^python@/`), `listPyenv` (`pyenv install --list`) and `listDirect` (python.org listing, or the Anaconda / Miniconda repository filtered by OS + CPU via `condaTag()`).

#### 10. Plans — the safety core
A **plan** is `{ id, title, notes, steps[] }`; a **step** is one of:

| `type` | Fields | Executed by |
|---|---|---|
| `exec` | `file`, `args`, `okCodes?`, `verbatim?` | `stream()` |
| `ps` | `script` | `runPs()` (Windows) |
| `download` | `url`, `dest` | `download()` |
| `append` | `file`, `line` | appends one line to a shell rc if missing |

`newPlan()` stores the plan server-side (last 50) and returns only **titles and display strings** to the browser. The browser can later ask to run a plan **by id** — it can never send arbitrary commands.

Builders, selected by `buildPlan(body)` on `body.action`:

| `action` | Builder | Notes |
|---|---|---|
| `core` | `coreSteps(info)` | conda → hint; 2.7 → EOL note; scoop → `scoop update <app>`; brew → `brew upgrade`; pyenv → `pyenv install -s`; Windows → `directPythonSteps()` |
| `pkgs` | `pkgSteps(info, only?)` | PEP 668 → venv hint; conda → `conda update --all`; else `ensurepip` if needed → `pip install --upgrade pip` → upgrade outdated packages |
| `all` | both of the above for every install | |
| `path` | `pathAddScript()` / `shellRc()` | Windows: registry script; else: append `export PATH="$PATH:<dir>"` |
| `pip` | whitelist `install · uninstall · list · show · freeze · check`, tokens must match `SAFE_TOKEN` | refuses `install`/`uninstall` on externally-managed Pythons |
| `manager` | `managerPlan()` | scoop (PowerShell one-liner), winget (App Installer **or** via scoop) |
| `install` | `installPlan()` | winget / scoop (adds `git` and the bucket if missing) / brew / pyenv / direct |

`directPythonSteps(version)` reads the python.org folder listing, picks `python-X-amd64.exe` (or an `.msi`), and plans *download → silent per-user install* (`/passive InstallAllUsers=0 PrependPath=0|1 Include_test=0`).

#### 11. Execution
`runStep(step)` runs one step; `executePlan(plan)` runs steps in order, **stops at the first failure**, and finally calls `scan(false)` to refresh the list (only unchecked Pythons are re-queried).

#### 12. HTTP server
`allowed(req)` enforces the Host/Origin rules. Routes:

| Method & path | Body / query | Result |
|---|---|---|
| `GET /` | | `public/index.html` |
| `GET /api/state` | | full state JSON |
| `GET /api/events` | | SSE stream: `backlog`, `state`, `log`, `busy` |
| `GET /api/list` | `cat` = python·anaconda·miniconda, `mgr` | `{ items[] }` |
| `GET /api/winget-versions` | `id` | `{ versions[] }` |
| `POST /api/scan` | `{ full }` | starts a scan task |
| `POST /api/check` | `{ key }` | re-checks one Python’s packages |
| `POST /api/plan` | `{ action, … }` | a plan (nothing runs) |
| `POST /api/execute` | `{ id }` | runs a confirmed plan |
| `POST /api/open` | `{ key }` | opens the folder in Explorer / Finder / file manager |

All `POST`s need the header `X-PM: 1`.

#### 13. Start-up
Listens on `127.0.0.1`, opens the browser (`start` / `open` / `xdg-open`) unless `--no-open`, and starts the first scan. `EADDRINUSE` prints how to change the port.

### The install info object

```jsonc
{
  "key": "c:\\users\\you\\appdata\\local\\programs\\python\\python313\\python.exe", // identity (real path)
  "exe": "C:\\Users\\you\\AppData\\Local\\Programs\\Python\\Python313\\python.exe",
  "dir": "C:\\Users\\you\\AppData\\Local\\Programs\\Python\\Python313",
  "scriptsDir": ".../Python313/Scripts",
  "version": "3.13.15", "arch": "64",
  "kind": "system",            // system | scoop | pyenv | brew | conda
  "label": "Python",           // Python | Anaconda | Miniconda | Conda
  "runCmd": "py -3.13",        // short command, or null  (python3.13 on macOS/Linux)
  "isDefault": false,          // wins `python` on PATH
  "isPyDefault": false,        // default for the `py` launcher
  "externallyManaged": false,  // PEP 668
  "path": { "python": null, "scripts": null, "shims": null },   // "User" | "System" | "Session" | "PATH" | null
  "pkgs": [ { "name": "yt-dlp", "version": "2026.12.6" } ],
  "outdated": { "yt-dlp": "2026.12.12" },   // lower-case name → latest version
  "checked": true, "pipMissing": false
}
```

### `public/index.html` — the front-end

One file; no build step, no framework.

| Part | What it does |
|---|---|
| **CSS** | Windows-style light UI: toolbar, tree table, info strip, black terminal, modals. |
| `api()` | `fetch` wrapper; adds `X-PM: 1` to POSTs and turns error JSON into exceptions. |
| **SSE** | `EventSource('/api/events')` → `backlog`/`log` append to the terminal, `state` replaces `S` and calls `render()`, `busy` toggles the buttons/status bar. |
| `render()` | Rebuilds the manager bar, warnings and the table body from `S`; `OPEN` (expanded rows) and `SEL` (selection) survive re-renders. |
| `coreStatus()`, `pathStatus()`, `runner()` | Pure helpers that turn an install object into status text, PATH text and the short command. |
| `renderInfo()` | The info strip; keeps what you typed in the Package box across refreshes. |
| `review(body)` | `POST /api/plan` → shows the confirm dialog → on **Run** `POST /api/execute`. Used by every action. |
| **Install dialog** | `loadItems()` calls `/api/list`; filter, version select (winget), *Add to PATH* checkbox; **Show command…** sends an `install` plan request. |
| **Click handling** | One delegated `click` listener for copy buttons, package buttons, manager-install buttons and row selection. |

### Adding another package manager (example: Chocolatey)

1. `refreshManagers()` — add `choco: { path, version }` to `state.managers` (the UI builds the manager bar and the install dialog from `state.managers`).
2. `listItems()` — add `if (mgr === 'choco') return listChoco(cat);` returning `[{ label, id }]`.
3. `installPlan()` — add a branch that returns `newPlan(title, [exec('choco install …', mgrPath('choco'), ['install', ref.id, '-y'])])`.
4. Optional: handle it in `coreSteps()` for “Update core”.

No front-end change is needed.

### Tests

`npm test` runs `test/smoke.js`: starts the server on port 8794 and checks that the UI is served, `/api/state` returns JSON, a foreign `Host` is rejected, a POST without `X-PM` is rejected, and a foreign `Origin` is rejected. CI runs it on Linux, macOS and Windows with Node 18, 20 and 22.

---

## 📦 Build the binaries and publish a release

**Automatically (recommended)** — push a tag; GitHub Actions builds every binary on its native runner, ad-hoc signs the macOS ones, packs them, writes `SHA256SUMS.txt` and attaches everything to a Release:

```bash
git tag v1.0.0
git push origin v1.0.0
```

**Manually** — `npm run build` (all targets) or `build:win` / `build:linux` / `build:mac`. This uses [`@yao-pkg/pkg`](https://github.com/yao-pkg/pkg) with `--no-bytecode` so cross-compiling works; results land in `dist/`. macOS binaries must be signed on a Mac: `codesign --force --sign - dist/python-version-manager-macos-arm64`.

The packaging config lives in `package.json` (`pkg.targets`, `pkg.assets` = `public/**/*`).

## 🌐 Publish the website (GitHub Pages)

The website is the `docs/` folder. In the repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, Folder: `/docs`**. It goes live at `https://nissay87.github.io/python-version-manager/`.

---

## 🔐 Security and privacy

- Listens **only** on `127.0.0.1`. Requests with another `Host` or a foreign `Origin` get `403` (DNS-rebinding / cross-site protection).
- Every `POST` needs a custom header (`X-PM: 1`), which browsers only allow after a CORS pre-flight — other websites can’t send it.
- The browser never sends commands: it asks for a **plan** and then confirms it **by id**. `pip` quick-commands use a whitelist of sub-commands and a strict token pattern; no shell is used (arguments are passed as an array).
- Only your **user** PATH is edited; folders are appended, never reordered.
- No telemetry, no accounts. Outbound requests: `python.org`, `repo.anaconda.com`, `raw.githubusercontent.com` (scoop manifests), plus whatever your package managers contact.

---

## ❓ FAQ

**Why `py -3.10 -m pip install xxx` and not `py -3.10 install xxx`?** — `py` only picks the interpreter. `-m pip` runs pip *inside that interpreter* so the package lands in the right Python. The Quick tips always write it this way.

**Does it change my default Python?** — No. “Add to PATH” appends; installers run with PATH changes off unless you tick the option.

**Does it need admin rights?** — No. Installs are per-user and only the user PATH is edited. Some installers show their own UAC prompt.

**Can it uninstall Pythons?** — Not yet. Use Settings → Apps, `winget uninstall`, `scoop uninstall` or `brew uninstall`.

**Why is the app’s own UI light-only?** — It mirrors a classic desktop tool. The website and this README support dark and light themes.

---

## 🤝 Contributing

Issues and pull requests are welcome. Please run `node --check server.js` and `npm test` before opening a PR. Ideas on the roadmap: uninstall support, Chocolatey / apt / dnf backends, a dark theme for the app, proxy-aware downloads, code-signed binaries.

## 📄 License

[MIT](LICENSE) © 2026 [nissay87](https://github.com/nissay87). Python is a trademark of the Python Software Foundation; this project is not affiliated with it.
