# Changelog

## 1.0.0
- First public release.
- Detects every Python, Anaconda and Miniconda (python.org, winget, scoop, Homebrew, pyenv, conda).
- Core update, pip upgrade and package updates per Python version (conda uses `conda update --all`).
- PATH doctor: user / system / session PATH, `python` resolution, Microsoft Store stub warning, one-click "Add to PATH".
- Shows the installed path of every Python; quick tips for running a specific version (`py -3.12`, `python3.12`).
- Install Python 2.7 / 3.x, Anaconda and Miniconda through winget, scoop, Homebrew, pyenv or direct download.
- Bootstraps scoop and winget when they are missing (Windows).
- Every change is shown as an exact command plan and runs only after confirmation.
- Live terminal over Server-Sent Events. Local-only server with Host / Origin checks.
- Standalone binaries for Windows, macOS and Linux.
