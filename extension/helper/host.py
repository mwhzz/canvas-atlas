# The Dossier helper. The browser starts it for one download and it ends with it.
# It talks only to the Save to Dossier extension. Plain downloads go into the Dossier folder in Downloads.
import base64, json, os, re, shutil, struct, subprocess, sys, tempfile, threading

HERE = os.path.dirname(os.path.abspath(__file__))
MAX_SEND = 400 * 1024 * 1024
FIELDS = "id,title,channel,uploader,channel_url,uploader_url,webpage_url,upload_date,timestamp,view_count,like_count,comment_count,description,duration,thumbnail"
lock = threading.Lock()


def send(o):
    b = json.dumps(o).encode()
    with lock:
        sys.stdout.buffer.write(struct.pack("<I", len(b)) + b)
        sys.stdout.buffer.flush()


def read():
    head = sys.stdin.buffer.read(4)
    if len(head) < 4:
        return None
    n = struct.unpack("<I", head)[0]
    return json.loads(sys.stdin.buffer.read(n)) if 1 < n < 100000 else None


def downloads():
    if os.name == "nt":
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders") as k:
                return os.path.expandvars(winreg.QueryValueEx(k, "{374DE290-123F-4565-9164-39C4925E467B}")[0])
        except OSError:
            pass
    return os.path.join(os.path.expanduser("~"), "Downloads")


FOLDER = os.path.join(downloads(), "Dossier")


# Mister Download Manager keeps its own yt-dlp and ffmpeg, checked and up to date. If it is on this computer, those are used.
def of_mdm(tool, exe):
    top = os.path.join(os.environ.get("APPDATA", ""), "misterdownloadmanager", "tools", tool)
    try:
        with open(os.path.join(top, "current.json"), encoding="utf-8") as f:
            now = json.load(f)["exe"]
        if os.path.isfile(now):
            return now
    except (OSError, ValueError, KeyError, TypeError):
        pass
    try:
        found = [os.path.join(top, d, exe) for d in os.listdir(top)]
    except OSError:
        return None
    found = [f for f in found if os.path.isfile(f)]
    return max(found, key=os.path.getmtime) if found else None


# The offline zip puts FFmpeg and Deno beside this file.
def beside(tool, exe):
    p = os.path.join(HERE, tool, exe)
    return p if os.path.isfile(p) else None


def scripts():
    if shutil.which("deno"):
        return []
    own = beside("deno", "deno.exe")
    return ["--js-runtimes", "deno:" + own] if own else ["--js-runtimes", "node"] if shutil.which("node") else None


def engine():
    own = of_mdm("yt-dlp", "yt-dlp.exe")
    cmd = [own] if own else [sys.executable, "-m", "yt_dlp"]
    return cmd, shutil.which("ffmpeg") or of_mdm("ffmpeg", "ffmpeg.exe") or beside("ffmpeg", "ffmpeg.exe")


def options(want):
    if want == "audio":
        return ["-f", "ba/b", "-x", "--audio-format", "mp3", "--audio-quality", "2"]
    if want == "subs":
        return ["--skip-download", "--no-simulate", "--write-subs", "--write-auto-subs", "--sub-langs", "en,bn,en-orig,bn-orig", "--convert-subs", "srt"]
    if want in ("2160", "1440", "1080", "720", "480", "360"):
        return ["-S", f"res:{want},vcodec:h264,acodec:aac", "--merge-output-format", "mp4"]
    raise ValueError("want")


def get(m):
    url = str(m.get("url", ""))
    if len(url) > 3000 or not re.fullmatch(r"https?://[^\s\"<>\\^`{|}]+", url):
        raise ValueError("address")
    want = m.get("want")
    os.makedirs(FOLDER, exist_ok=True)
    tmp = tempfile.mkdtemp(prefix="dossier-")
    base, ffmpeg = engine()
    cmd = [*base, "--ignore-config", "--no-playlist", "--encoding", "utf-8", "--newline", "--progress", "--no-warnings", "--no-mtime",
           "--windows-filenames", "--concurrent-fragments", "4", "--retries", "5", "--socket-timeout", "25",
           "--print", ("video" if want == "subs" else "before_dl") + ":DINFO %(.{" + FIELDS + "})j",
           "--progress-template", "download:DPROG %(progress._percent_str)s|%(progress._speed_str)s",
           "-o", "%(title).120B [%(id)s].%(ext)s", "-P", tmp, *options(want)]
    if ffmpeg:
        cmd += ["--ffmpeg-location", os.path.dirname(ffmpeg)]
    cmd += scripts() or []
    try:
        p = subprocess.Popen(cmd + ["--", url], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace",
                             creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0), env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        stopped = threading.Event()

        # The browser closes the line when the person presses Stop.
        def watch():
            sys.stdin.buffer.read(1)
            stopped.set()
            if p.poll() is None:
                if os.name == "nt":
                    subprocess.run(["taskkill", "/PID", str(p.pid), "/T", "/F"], capture_output=True, creationflags=subprocess.CREATE_NO_WINDOW)
                else:
                    p.kill()

        threading.Thread(target=watch, daemon=True).start()
        errors = []
        reader = threading.Thread(target=lambda: errors.extend(p.stderr), daemon=True)
        reader.start()
        part, last = 0, 101.0
        for line in p.stdout:
            line = line.strip()
            if line.startswith("DINFO "):
                send({"info": json.loads(line[6:])})
            elif line.startswith("DPROG "):
                n = re.match(r"DPROG\s+([\d.]+)%\|\s*(.*)", line)
                if n:
                    now = float(n[1])
                    if now < last - 50:
                        part += 1
                    last = now
                    send({"p": now, "part": part, "speed": n[2]})
            elif re.match(r"\[(Merger|ExtractAudio)", line):
                send({"joining": True})
        p.wait()
        reader.join(5)
        if stopped.is_set():
            return
        made = [f for f in sorted(os.listdir(tmp)) if not re.search(r"\.(part|ytdl|vtt)$|\.part-", f)]
        if not made or p.returncode and want != "subs":
            why = [e.strip() for e in errors if "ERROR" in e]
            return send({"error": why[-1] if why else "no subtitles" if want == "subs" else "nothing was downloaded"})
        done = []
        # What goes into Dossier leaves no open copy in Downloads. Only a file too large to hand over is kept there.
        inside = bool(m.get("send")) and all(os.path.getsize(os.path.join(tmp, f)) <= MAX_SEND for f in made)
        if inside:
            done, made = [os.path.join(tmp, f) for f in made], []
        for f in made:
            base, ext = os.path.splitext(f)
            to, i = os.path.join(FOLDER, f), 2
            while os.path.exists(to):
                to, i = os.path.join(FOLDER, f"{base} ({i}){ext}"), i + 1
            shutil.move(os.path.join(tmp, f), to)
            done.append(to)
        send({"files": [{"name": os.path.basename(f), "size": os.path.getsize(f)} for f in done]})
        # The same files for Dossier, in pieces the browser accepts.
        if m.get("send"):
            for i, f in enumerate(done):
                if os.path.getsize(f) <= MAX_SEND:
                    with open(f, "rb") as s:
                        while (b := s.read(720000)) and not stopped.is_set():
                            send({"file": i, "data": base64.b64encode(b).decode()})
        send({"done": True})
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    if os.name == "nt":
        import msvcrt
        msvcrt.setmode(0, os.O_BINARY)
        msvcrt.setmode(1, os.O_BINARY)
    m = read()
    if not m:
        return
    try:
        if m.get("op") == "hello":
            send({"ok": True, "version": 1, "ffmpeg": bool(engine()[1]), "js": scripts() is not None})
        elif m.get("op") == "open":
            f = os.path.join(FOLDER, os.path.basename(str(m.get("name", ""))))
            if os.name == "nt":
                subprocess.Popen(f'explorer.exe /select,"{f}"' if os.path.isfile(f) else ["explorer.exe", FOLDER])
            send({"ok": True})
        elif m.get("op") == "get":
            get(m)
    except Exception as e:
        send({"error": str(e) or type(e).__name__})


if __name__ == "__main__":
    main()
    sys.stdout.flush()
    os._exit(0)
