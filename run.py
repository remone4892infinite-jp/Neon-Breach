#!/usr/bin/env python3
"""NEON BREACH のクロスプラットフォーム・ランチャー。

Windows / macOS / Linux で、同梱の静的サーバーを
起動し、Chrome・Edge・Chromium 系ブラウザを全画面で開きます。

使い方:
    python3 run.py
    python3 run.py --port 8090
    python3 run.py --no-browser        # URL を表示するだけ
    python3 run.py --browser /path/to/chrome
"""
from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
import tempfile
import time
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SERVER = ROOT / "tools" / "server.py"


def default_port() -> int:
    value = os.environ.get("PORT", "8080")
    try:
        return int(value)
    except ValueError:
        print(f"PORT の値が不正です: {value!r}。8080 番を使います。", file=sys.stderr)
        return 8080


def browser_profile() -> Path:
    """ブラウザ設定を混ぜないための専用プロファイル。"""
    if os.name == "nt":
        base = Path(os.environ.get("LOCALAPPDATA", Path.home() / "AppData" / "Local"))
        return base / "NeonBreach" / "browser-profile"
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / "NeonBreach" / "browser-profile"
    base = Path(os.environ.get("XDG_CONFIG_HOME", Path.home() / ".config"))
    return base / "neon-breach-browser"


def _windows_browser_candidates():
    roots = []
    for key in ("PROGRAMFILES", "PROGRAMFILES(X86)", "PROGRAMW6432", "LOCALAPPDATA"):
        value = os.environ.get(key)
        if value:
            roots.append(Path(value))

    # Chrome / Edge / Chromium / Brave の標準的なインストール先。
    installs = (
        ("Google/Chrome/Application/chrome.exe", "Google Chrome"),
        ("Microsoft/Edge/Application/msedge.exe", "Microsoft Edge"),
        ("Chromium/Application/chrome.exe", "Chromium"),
        ("BraveSoftware/Brave-Browser/Application/brave.exe", "Brave"),
    )
    seen = set()
    for root in roots:
        for relative, label in installs:
            candidate = root / relative
            key = str(candidate).lower()
            if key not in seen:
                seen.add(key)
                yield candidate, label

    for command in ("chrome", "msedge", "chromium", "brave"):
        found = shutil.which(command)
        if found:
            yield Path(found), command


def _mac_browser_candidates():
    bases = [Path("/Applications"), Path.home() / "Applications"]
    apps = (
        ("Google Chrome.app/Contents/MacOS/Google Chrome", "Google Chrome"),
        ("Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "Microsoft Edge"),
        ("Chromium.app/Contents/MacOS/Chromium", "Chromium"),
        ("Brave Browser.app/Contents/MacOS/Brave Browser", "Brave"),
    )
    seen = set()
    for base in bases:
        for relative, label in apps:
            candidate = base / relative
            key = str(candidate)
            if key not in seen:
                seen.add(key)
                yield candidate, label

    for command in ("chromium", "google-chrome", "microsoft-edge"):
        found = shutil.which(command)
        if found:
            yield Path(found), command


def _linux_browser_candidates():
    commands = (
        ("chromium", "Chromium"),
        ("chromium-browser", "Chromium"),
        ("google-chrome-stable", "Google Chrome"),
        ("google-chrome", "Google Chrome"),
        ("microsoft-edge", "Microsoft Edge"),
        ("brave-browser", "Brave"),
        ("brave", "Brave"),
    )
    for command, label in commands:
        found = shutil.which(command)
        if found:
            yield Path(found), label


def browser_candidates():
    if os.name == "nt":
        yield from _windows_browser_candidates()
    elif sys.platform == "darwin":
        yield from _mac_browser_candidates()
    else:
        yield from _linux_browser_candidates()


def find_browser(explicit=None):
    """ブラウザの実行ファイルと表示名を返す。見つからなければ None。"""
    if explicit:
        path = Path(explicit).expanduser()
        if path.is_file():
            return str(path), path.name
        found = shutil.which(explicit)
        if found:
            return found, Path(found).name
        return None

    seen = set()
    for path, label in browser_candidates():
        if not path.is_file():
            continue
        key = str(path.resolve()).lower()
        if key in seen:
            continue
        seen.add(key)
        return str(path), label
    return None


def start_server(port: int, host: str, verbose: bool):
    """サーバーを起動し、準備完了ファイルができるまで待つ。"""
    temp_dir = tempfile.TemporaryDirectory(prefix="neon-breach-")
    ready = Path(temp_dir.name) / "ready"
    command = [
        sys.executable,
        str(SERVER),
        "--port",
        str(port),
        "--host",
        host,
        "--no-open",
        "--ready-file",
        str(ready),
    ]
    if verbose:
        command.append("--verbose")

    process = subprocess.Popen(command, cwd=str(ROOT))
    for _ in range(100):
        if ready.exists():
            return process, temp_dir
        code = process.poll()
        if code is not None:
            temp_dir.cleanup()
            raise RuntimeError(
                f"サーバーを起動できませんでした（終了コード {code}）。\n"
                f"ポート {port} が使用中の可能性があります。\n"
                f"別のポートを試す: python3 run.py --port {port + 1}"
            )
        time.sleep(0.1)

    stop_process(process)
    temp_dir.cleanup()
    raise RuntimeError(
        "サーバーの起動がタイムアウトしました。\n"
        f"ポート {port} が使用中の可能性があります。\n"
        f"別のポートを試す: python3 run.py --port {port + 1}"
    )


def stop_process(process) -> None:
    if process is None or process.poll() is not None:
        return
    try:
        process.terminate()
        process.wait(timeout=3)
    except subprocess.TimeoutExpired:
        process.kill()
        try:
            process.wait(timeout=3)
        except subprocess.TimeoutExpired:
            pass
    except OSError:
        pass


def launch_browser(browser: str, url: str, fullscreen: bool, profile: Path):
    profile.mkdir(parents=True, exist_ok=True)
    args = [
        browser,
        f"--user-data-dir={profile}",
        "--no-first-run",
        "--no-default-browser-check",
        "--password-store=basic",
        "--disable-infobars",
        "--disable-session-crashed-bubble",
        "--autoplay-policy=no-user-gesture-required",
        "--new-window",
    ]
    if fullscreen:
        args.append("--start-fullscreen")
    args.append(url)
    return subprocess.Popen(
        args,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def wait_for_interrupt() -> None:
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        pass


def main() -> int:
    parser = argparse.ArgumentParser(description="NEON BREACH を起動します。")
    parser.add_argument("--port", type=int, default=default_port(), help="HTTP ポート（既定: 8080）")
    parser.add_argument("--host", default="127.0.0.1", help="バインドするホスト（既定: 127.0.0.1）")
    parser.add_argument("--browser", default=None, help="Chrome / Edge / Chromium の実行ファイル")
    parser.add_argument("--windowed", action="store_true", help="全画面ではなく通常ウィンドウで開く")
    parser.add_argument("--no-browser", action="store_true", help="ブラウザを自動で開かない")
    parser.add_argument("--verbose", action="store_true", help="サーバーのアクセスログを表示する")
    args = parser.parse_args()

    if not SERVER.is_file():
        print(f"サーバーが見つかりません: {SERVER}", file=sys.stderr)
        return 1

    display_host = "127.0.0.1" if args.host in ("0.0.0.0", "") else args.host
    url = f"http://{display_host}:{args.port}/"
    server = None
    temp_dir = None
    browser_process = None

    try:
        server, temp_dir = start_server(args.port, args.host, args.verbose)
        print()
        print("=" * 52)
        print("  NEON BREACH — 起動")
        print(f"  {url}")
        print("  終了するには Ctrl+C")
        print("=" * 52)
        print()

        if args.no_browser:
            print("ブラウザを自動で開かないモードです。上の URL を開いてください。")
            wait_for_interrupt()
            return 0

        found = find_browser(args.browser)
        if not found:
            print("Chrome / Edge / Chromium が見つかりませんでした。", file=sys.stderr)
            print(f"ブラウザで {url} を開いてください。", file=sys.stderr)
            try:
                webbrowser.open(url)
            except Exception:
                pass
            print("Ctrl+C でサーバーを停止します。")
            wait_for_interrupt()
            return 0

        browser, label = found
        print(f"{label} を起動しています...")
        try:
            browser_process = launch_browser(
                browser,
                url,
                fullscreen=not args.windowed,
                profile=browser_profile(),
            )
        except OSError as error:
            print(f"ブラウザを起動できませんでした: {error}", file=sys.stderr)
            print(f"ブラウザで {url} を開いてください。", file=sys.stderr)
            try:
                webbrowser.open(url)
            except Exception:
                pass
            wait_for_interrupt()
            return 0

        code = browser_process.wait()
        if code not in (0, None):
            print(f"ブラウザが終了コード {code} で終了しました。", file=sys.stderr)
            print(f"必要なら {url} をブラウザで開き直してください。", file=sys.stderr)
        return 0
    except RuntimeError as error:
        print(error, file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        return 0
    finally:
        if browser_process is not None and browser_process.poll() is None:
            stop_process(browser_process)
        if server is not None:
            stop_process(server)
        if temp_dir is not None:
            temp_dir.cleanup()
        print("サーバーを停止しました。")


if __name__ == "__main__":
    sys.exit(main())
