# Makes dist/Dossier-offline.zip, the one file to hand to people: the app, the browser extension, and Python, yt-dlp, FFmpeg and Deno
# for videos. Nothing has to be downloaded on the computer it is opened on. Use: python tools/pack-offline.py
import base64, hashlib, html, json, os, pathlib, subprocess, sys, zipfile

root = pathlib.Path(__file__).resolve().parent.parent
offline = root / "tools" / "offline"
sys.path.insert(0, str(offline))
sys.dont_write_bytecode = True
parts = __import__("get-parts")
subprocess.run([sys.executable, str(root / "tools" / "pack-extension.py")], check=True)
engine = parts.build()
guide = """DOSSIER

বাংলা
1. এই zip-এ ডান ক্লিক করে "Extract All" চাপুন। zip-এর ভিতর থেকে চালাবেন না।
2. "1 START DOSSIER" ফাইলে ডাবল ক্লিক করুন। ব্যস, চলবে। ইন্টারনেট লাগে না।
3. ফেসবুক, X, YouTube থেকে সেভ করতে চাইলে "DOCUMENTATION.html" খুলে ৪ আর ৫ নম্বর অংশ দেখুন।
Windows বা অ্যান্টিভাইরাস আটকালে আগে DOCUMENTATION.html-এর ১০ নম্বর অংশ দেখুন। অ্যান্টিভাইরাস বন্ধ করবেন না।
সব নিয়ম DOCUMENTATION.html-এ আছে।

ENGLISH
1. Right-click this zip and choose "Extract All". Do not run it from inside the zip.
2. Double-click "1 START DOSSIER". That is all. No internet is needed. It uses Chrome, or Edge, which comes with Windows.
3. To save from Facebook, X and YouTube (this needs the internet, because the posts are there):
   a. Open chrome://extensions (in Edge: edge://extensions), turn on Developer mode, press "Load unpacked" and choose the Extension folder.
   b. In the Details of Save to Dossier turn on "Allow access to file URLs". Reload Dossier.
   c. For videos from YouTube and other sites, double-click "2 INSTALL VIDEO ENGINE" once, then restart the browser. Python and all
      else it needs are inside; nothing is downloaded.

If Windows or an antivirus program stops a file, compare the SHA-256 of the zip with the one you were given before you go on, and do
not turn the antivirus off. Dossier itself also opens without the .bat file: open Dossier\\index.html in Chrome or Edge.

Your work is kept in the browser, not in this folder. To take it along, use Backup or a locked .dossier file.
"""
out = root / "dist" / "Dossier-offline.zip"
out.parent.mkdir(exist_ok=True)
listed = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard", "index.html", "manifest.json", "LICENSE", "css", "js", "fonts", "docs"], cwd=root, capture_output=True, check=True).stdout.decode().split("\0")
files = {}
for f in filter(None, listed):
    if f != "docs/save-to-dossier.zip":
        files["Dossier/" + f] = (root / f).read_bytes()
# A page opened from a folder cannot read a map file, but it can run one.
small = root / "maps" / "overview.pmtiles"
files["Dossier/maps/overview.js"] = b'window.OVERVIEW_MAP="' + base64.b64encode(small.read_bytes()) + b'";'
# Bangladesh with streets and buildings, in pieces of one megabyte, so that only what is looked at is read.
detail, whole = root / "dist" / "parts" / "bangladesh-14.pmtiles", root / "maps" / "bangladesh.pmtiles"
if not detail.exists():
    tool = pathlib.Path.home() / ".cache" / "canvas-atlas-pmtiles" / ("pmtiles.exe" if os.name == "nt" else "pmtiles")
    if not whole.exists() or not tool.exists():
        sys.exit("The map of Bangladesh is missing. Run: node tools/get-maps.mjs bangladesh")
    half = detail.with_suffix(".part")
    subprocess.run([str(tool), "extract", str(whole), str(half), "--maxzoom=14"], check=True)
    half.rename(detail)
data = detail.read_bytes()
for i in range(0, len(data), 1048576):
    files[f"Dossier/maps/bangladesh/{i // 1048576}.js"] = b'window.MAP_PIECE="' + base64.b64encode(data[i:i + 1048576]) + b'";'
files["Dossier/maps/list.js"] = ("window.MAP_LIST=" + json.dumps([{"name": "Bangladesh", "dir": "bangladesh", "size": len(data)}]) + ";").encode()
with zipfile.ZipFile(root / "docs" / "save-to-dossier.zip") as e:
    for n in e.namelist():
        if not n.endswith("READ ME FIRST.txt"):
            files["Extension/" + n.split("/", 1)[1]] = e.read(n)
for f in sorted(engine.rglob("*")):
    if f.is_file() and "__pycache__" not in f.parts:
        n = f.relative_to(engine).as_posix()
        files["Licenses/" + n[9:] if n.startswith("licenses/") else "Engine/" + n] = f.read_bytes()
for f in offline.glob("*.bat"):
    files[f.name] = f.read_bytes()
files["Licenses/noble-post-quantum.txt"] = (root / "tools" / "pq" / "LICENSE.txt").read_bytes()
files["READ ME FIRST.txt"] = ("\ufeff" + guide.replace("\n", "\r\n")).encode("utf-8")
size = lambda k: round(sum(len(b) for n, b in files.items() if n.startswith(k)) / 1048576)
e = lambda s: html.escape(str(s))
rows = "".join(f"<tr><td><a href='{e(p['site'])}'>{e(p['name'])}</a><br>{e(p['version'])}</td><td>{e(p['what'])}</td><td>{e(p['license'])}</td><td><code>{e(p['url'])}</code><br><code>{p['sha256']}</code>{'<br>Source: <code>' + e(p['source']) + '</code>' if 'source' in p else ''}</td></tr>" for p in parts.LIST)
version = json.loads((root / "extension" / "manifest.json").read_text(encoding="utf-8"))["version"]
page = (offline / "DOCUMENTATION.html").read_text(encoding="utf-8")
for k, v in {"VERSION": version, "SIZE": size(""), "MAP": round(len(data) / 1048576), "ENGINE": size("Engine/"), "PARTS": f"<table><tr><th>Name</th><th>Use</th><th>License</th><th>From, SHA-256</th></tr>{rows}</table>"}.items():
    page = page.replace("{{" + k + "}}", str(v))
files["DOCUMENTATION.html"] = page.encode("utf-8")
files["CHECKSUMS.txt"] = "".join(f"{hashlib.sha256(b).hexdigest()}  {n}\n" for n, b in sorted(files.items())).encode()
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for n, b in sorted(files.items()):
        z.writestr(n, b)
print(out, out.stat().st_size // 1048576, "MB")
print("SHA-256", hashlib.sha256(out.read_bytes()).hexdigest())
