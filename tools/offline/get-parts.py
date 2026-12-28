# Downloads every program the offline zip needs into dist/parts, from its maker, and refuses a file whose SHA-256 is not the one in
# parts.json. What is there already is not downloaded again. Then builds dist/parts/Engine from them.
import hashlib, json, pathlib, shutil, urllib.request, zipfile

here = pathlib.Path(__file__).resolve().parent
keep = here.parent.parent / "dist" / "parts"
LIST = json.loads((here / "parts.json").read_text(encoding="utf-8"))
sha = lambda f: hashlib.sha256(f.read_bytes()).hexdigest()


def fetch():
    keep.mkdir(parents=True, exist_ok=True)
    for p in LIST:
        f = keep / p["url"].rsplit("/", 1)[1]
        if not f.is_file() or sha(f) != p["sha256"]:
            print("Getting", f.name, flush=True)
            part = f.with_suffix(".part")
            with urllib.request.urlopen(p["url"]) as r, open(part, "wb") as o:
                shutil.copyfileobj(r, o)
            if sha(part) != p["sha256"]:
                part.unlink()
                raise SystemExit(f"{f.name} is not the expected file. Nothing was used.")
            part.replace(f)
        p["file"] = f


def build():
    fetch()
    mark = "\n".join(f"{p['name']} {p['version']} {p['sha256']}" for p in LIST) + "\n"
    to = keep / "Engine"
    if (to / "VERSION.txt").is_file() and (to / "VERSION.txt").read_text() == mark:
        return to
    shutil.rmtree(to, ignore_errors=True)
    lic = to / "licenses"
    lic.mkdir(parents=True)
    for p in LIST:
        with zipfile.ZipFile(p["file"]) as z:
            if p["to"] == "python":
                z.extractall(to / "python")
                shutil.copy(to / "python" / "LICENSE.txt", lic / "Python.txt")
            elif p["to"] == "lib":
                z.extractall(to / "python" / "lib")
            elif p["to"] == "pip":
                shutil.copy(p["file"], to / "pip.whl")
            for n in z.namelist():
                name = n.rsplit("/", 1)[-1]
                if p["to"] in ("ffmpeg", "deno") and name.lower().endswith((".exe", ".dll")) and name != "ffplay.exe":
                    (to / p["to"]).mkdir(exist_ok=True)
                    (to / p["to"] / name).write_bytes(z.read(n))
                if name and p["to"] != "python" and name.upper().startswith(("LICENSE", "LICENCE", "COPYING")):
                    (lic / f"{p['name']} {name}{'' if '.' in name else '.txt'}").write_bytes(z.read(n))
    # Only its own folders count, so a Python that is already on the computer never gets in the way.
    pth = next((to / "python").glob("python*._pth"))
    pth.write_text(pth.name.split(".")[0] + ".zip\n.\nlib\n")
    if not (lic / "Deno LICENSE.md").exists():
        shutil.copy(here / "deno-license.txt", lic / "Deno.txt")
    (to / "VERSION.txt").write_text(mark, newline="\n")
    return to


if __name__ == "__main__":
    print(build())
