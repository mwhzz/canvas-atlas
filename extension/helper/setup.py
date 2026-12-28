# Sets up the Dossier helper for the person who is signed in. No administrator rights are needed.
# The offline zip has everything beside this folder, in Engine: Python, yt-dlp, FFmpeg and Deno. They are copied and nothing is
# downloaded. Without Engine: if Mister Download Manager is here, its yt-dlp is used, otherwise this makes a private Python folder and
# puts yt-dlp in it from PyPI. Then it tells the browser where the helper is.
# Run it again at any time to get the newest yt-dlp. To take everything away: python setup.py remove. With Engine: python setup.py update
import json, os, shutil, subprocess, sys

ID = "chfdpgpmbbbjmekbakfehnbebdjflmbe"
NAME = "com.dossier.helper"
BROWSERS = os.environ.get("DOSSIER_BROWSERS", r"Software\Google\Chrome;Software\Microsoft\Edge;Software\BraveSoftware\Brave-Browser").split(";")
BROWSERS = [b for b in BROWSERS if b]
TO = os.environ.get("DOSSIER_HELPER") or os.path.join(os.environ.get("LOCALAPPDATA", os.path.expanduser("~")), "DossierHelper")


def engine_of(here):
    d = os.path.normpath(os.path.join(here, "..", "..", "Engine"))
    return d if os.path.isfile(os.path.join(d, "python", "python.exe")) else ""


def same_mark(a, b):
    try:
        with open(os.path.join(a, "VERSION.txt")) as x, open(os.path.join(b, "VERSION.txt")) as y:
            return x.read() == y.read()
    except OSError:
        return False


def take(engine):
    if same_mark(engine, TO) and all(os.path.isfile(os.path.join(TO, *p)) for p in (("python", "python.exe"), ("ffmpeg", "ffmpeg.exe"), ("deno", "deno.exe"))):
        return
    if os.path.isfile(os.path.join(TO, "VERSION.txt")):
        os.remove(os.path.join(TO, "VERSION.txt"))
    for d in ("python", "ffmpeg", "deno"):
        if os.path.isdir(os.path.join(TO, d)):
            shutil.rmtree(os.path.join(TO, d))
        shutil.copytree(os.path.join(engine, d), os.path.join(TO, d))
    for f in ("pip.whl", "VERSION.txt"):
        shutil.copy(os.path.join(engine, f), TO)


def update():
    lib = os.path.join(TO, "python", "lib")
    if not os.path.isfile(os.path.join(TO, "pip.whl")):
        sys.exit("Install the video engine first.")
    new = lib + ".new"
    shutil.rmtree(new, ignore_errors=True)
    # The new one is complete before the old one goes.
    if subprocess.run([sys.executable, os.path.join(TO, "pip.whl", "pip"), "install", "--quiet", "--disable-pip-version-check", "--no-cache-dir", "--only-binary=:all:", "--target", new, "yt-dlp[default]"]).returncode:
        shutil.rmtree(new, ignore_errors=True)
        sys.exit(1)
    shutil.rmtree(lib)
    os.rename(new, lib)
    print("The video engine is up to date.")


def main():
    if os.name != "nt":
        sys.exit("This helper is for Windows.")
    import winreg
    here = os.path.dirname(os.path.abspath(__file__))
    keys = [b + "\\NativeMessagingHosts\\" + NAME for b in BROWSERS]
    if "remove" in sys.argv:
        for k in keys:
            try:
                winreg.DeleteKey(winreg.HKEY_CURRENT_USER, k)
            except OSError:
                pass
        if os.path.isfile(os.path.join(TO, NAME + ".json")):
            shutil.rmtree(TO, ignore_errors=True)
        return print("The helper was removed. Your downloads are still there.")
    if "update" in sys.argv:
        return update()
    if sys.version_info < (3, 10):
        sys.exit("Python 3.10 or newer is needed. Get it from https://www.python.org/downloads/")
    sys.dont_write_bytecode = True
    sys.path.insert(0, here)
    from host import of_mdm
    os.makedirs(TO, exist_ok=True)
    engine = engine_of(here)
    if engine:
        print("1/3  Copying Python, yt-dlp, FFmpeg and Deno to this computer. Nothing is downloaded.")
        take(engine)
        print("2/3  " + ("Mister Download Manager is here, so its newer video engine is used first" if of_mdm("yt-dlp", "yt-dlp.exe") else "The video engine is ready"))
        py = os.path.join(TO, "python", "python.exe")
    elif of_mdm("yt-dlp", "yt-dlp.exe"):
        print("1/3  Mister Download Manager found\n2/3  Its video engine will be used")
        py = sys.executable
    else:
        print("1/3  Making a folder for the helper")
        py = os.path.join(TO, "python", "Scripts", "python.exe")
        if not os.path.isfile(py):
            import venv
            venv.create(os.path.join(TO, "python"), with_pip=True)
        print("2/3  Getting yt-dlp from PyPI")
        subprocess.run([py, "-m", "pip", "install", "--quiet", "--disable-pip-version-check", "--upgrade", "yt-dlp[default]"], check=True)
    print("3/3  Connecting it to the browser")
    shutil.copy(os.path.join(here, "host.py"), TO)
    with open(os.path.join(TO, "host.bat"), "w", encoding="utf-8") as f:
        f.write(f'@chcp 65001 >nul\n@"{py}" -u "%~dp0host.py"\n')
    about = os.path.join(TO, NAME + ".json")
    with open(about, "w", encoding="utf-8") as f:
        json.dump({"name": NAME, "description": "Downloads videos for Save to Dossier", "path": os.path.join(TO, "host.bat"), "type": "stdio", "allowed_origins": [f"chrome-extension://{ID}/"]}, f, indent=1)
    for k in keys:
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, k) as key:
            winreg.SetValueEx(key, "", 0, winreg.REG_SZ, about)
    need = []
    if not engine and not shutil.which("ffmpeg") and not of_mdm("ffmpeg", "ffmpeg.exe"):
        need.append("winget install Gyan.FFmpeg")
    if not engine and not shutil.which("deno") and not shutil.which("node"):
        need.append("winget install DenoLand.Deno")
    print("\nDone. Go back to the browser.")
    if need:
        print("\nStill needed for full quality and YouTube. Type these here, then restart the browser:\n  " + "\n  ".join(need))


if __name__ == "__main__":
    main()
