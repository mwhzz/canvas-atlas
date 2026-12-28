# Sets up the Dossier helper for the person who is signed in. No administrator rights are needed.
# It makes a private Python folder, puts yt-dlp in it from PyPI, and tells the browser where the helper is.
# Run it again at any time to get the newest yt-dlp. To take everything away: python setup.py remove
import json, os, shutil, subprocess, sys, venv

ID = "chfdpgpmbbbjmekbakfehnbebdjflmbe"
NAME = "com.dossier.helper"
BROWSERS = os.environ.get("DOSSIER_BROWSERS", r"Software\Google\Chrome;Software\Microsoft\Edge;Software\BraveSoftware\Brave-Browser").split(";")
TO = os.environ.get("DOSSIER_HELPER") or os.path.join(os.environ.get("LOCALAPPDATA", os.path.expanduser("~")), "DossierHelper")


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
    if sys.version_info < (3, 10):
        sys.exit("Python 3.10 or newer is needed. Get it from https://www.python.org/downloads/")
    print("1/3  Making a folder for the helper")
    py = os.path.join(TO, "python", "Scripts", "python.exe")
    if not os.path.isfile(py):
        venv.create(os.path.join(TO, "python"), with_pip=True)
    print("2/3  Getting yt-dlp from PyPI")
    subprocess.run([py, "-m", "pip", "install", "--quiet", "--disable-pip-version-check", "--upgrade", "yt-dlp[default]"], check=True)
    print("3/3  Connecting it to the browser")
    shutil.copy(os.path.join(here, "host.py"), TO)
    with open(os.path.join(TO, "host.bat"), "w") as f:
        f.write('@"%~dp0python\\Scripts\\python.exe" -u "%~dp0host.py"\n')
    about = os.path.join(TO, NAME + ".json")
    with open(about, "w", encoding="utf-8") as f:
        json.dump({"name": NAME, "description": "Downloads videos for Save to Dossier", "path": os.path.join(TO, "host.bat"), "type": "stdio", "allowed_origins": [f"chrome-extension://{ID}/"]}, f, indent=1)
    for k in keys:
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, k) as key:
            winreg.SetValueEx(key, "", 0, winreg.REG_SZ, about)
    need = []
    if not shutil.which("ffmpeg"):
        need.append("winget install Gyan.FFmpeg")
    if not shutil.which("deno") and not shutil.which("node"):
        need.append("winget install DenoLand.Deno")
    print("\nDone. Go back to the browser and press Check again.")
    if need:
        print("\nStill needed for full quality and YouTube. Type these here, then restart the browser:\n  " + "\n  ".join(need))


if __name__ == "__main__":
    main()
