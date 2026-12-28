# Tries the zip as on a new computer: no Python, no other tools, a folder name in Bangla, nothing written to the registry.
# Use: python tools/offline/check.py <an empty folder>
import os,sys,subprocess,zipfile,struct,json,threading,http.server,functools,shutil,base64,hashlib,time
S=sys.argv[1];T=os.path.join(S,"নতুন PC & test");shutil.rmtree(T,ignore_errors=True);Z=os.path.join(T,"Dossier zip");os.makedirs(Z)
zipfile.ZipFile("dist/Dossier-offline.zip").extractall(Z)
bad=[l for l in open(os.path.join(Z,"CHECKSUMS.txt"),encoding="utf8") if hashlib.sha256(open(os.path.join(Z,l[66:-1]),"rb").read()).hexdigest()!=l[:64]];print("checksums wrong:",len(bad))
H=os.path.join(T,"user","DossierHelper");W=os.environ["SystemRoot"]
env={"SystemRoot":W,"PATH":W+"\\System32;"+W,"APPDATA":T+"\\user\\r","LOCALAPPDATA":T+"\\user","TEMP":T+"\\tmp","TMP":T+"\\tmp","USERPROFILE":T+"\\user","COMSPEC":W+"\\System32\\cmd.exe","DOSSIER_HELPER":H,"DOSSIER_BROWSERS":";","HTTPS_PROXY":"http://127.0.0.1:9","PATHEXT":".COM;.EXE;.BAT","ProgramFiles":os.environ["ProgramFiles"]};os.makedirs(T+"\\tmp")
def bat(n,**k):
    r=subprocess.run('cmd /c ""'+os.path.join(Z,n)+'""',env={**env,**k},stdin=subprocess.DEVNULL,capture_output=True,cwd=W);return (r.stdout+r.stderr).decode("utf8","replace").strip()
t=time.time();print(bat("2 INSTALL VIDEO ENGINE.bat"),"|",round(time.time()-t,1),"s");t=time.time();print("again:",bat("Extension/helper/1 INSTALL.bat").replace("\n"," / ")[:200],round(time.time()-t,1),"s")
os.rename(os.path.join(Z,"Engine"),os.path.join(Z,"Engine-gone"))
# a small film on this computer only
V=T+"\\film";os.makedirs(V);ff=H+"\\ffmpeg\\ffmpeg.exe";print("film",subprocess.run([ff,"-v","error","-f","lavfi","-i","testsrc=d=3:s=640x360","-f","lavfi","-i","sine=d=3","-c:v","libx264","-c:a","aac",V+"\\film.mp4"],env=env).returncode)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(*a):pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",8791),functools.partial(Q,directory=V));threading.Thread(target=srv.serve_forever,daemon=True).start()
def host(m):
    p=subprocess.Popen('cmd /c ""'+H+'\\host.bat""',env=env,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,cwd=W);b=json.dumps(m).encode();p.stdin.write(struct.pack("<I",len(b))+b);p.stdin.flush();o=[]
    while True:
        h=p.stdout.read(4)
        if len(h)<4:break
        r=json.loads(p.stdout.read(struct.unpack("<I",h)[0]));o.append(r)
        if r.get("done") or r.get("error") or r.get("ok"):break
    p.stdin.close();p.wait(20);return o
print("hello",host({"op":"hello"}))
sys.path.insert(0,"extension/helper");sys.dont_write_bytecode=True
for w in("720","audio"):
    o=host({"op":"get","url":"http://127.0.0.1:8791/film.mp4","want":w,"send":True});d=b"".join(base64.b64decode(x["data"]) for x in o if "data" in x);n=[x["files"] for x in o if "files" in x];f=T+"\\out"+w;open(f,"wb").write(d);r=subprocess.run([H+"\\ffmpeg\\ffprobe.exe","-v","error","-show_entries","format=duration,format_name","-of","csv=p=0",f],capture_output=True,text=True).stdout.strip();print(w,n,len(d),r,o[-1])
y=[H+"\\python\\python.exe","-m","yt_dlp","-v","--js-runtimes","deno:"+H+"\\deno\\deno.exe","--simulate","http://127.0.0.1:8791/film.mp4"];r=subprocess.run(y,env=env,capture_output=True,text=True).stderr;print([l for l in r.split("\n") if "JS" in l or "Optional" in l or "ejs" in l.lower()])
s=open(os.path.join(Z,"1 START DOSSIER.bat"),encoding="utf8").read().replace('start "" ','echo RUN ').replace("pause","rem");open(os.path.join(Z,"t.bat"),"w",encoding="utf8",newline="").write(s);print(bat("t.bat"));shutil.move(os.path.join(Z,"Dossier"),os.path.join(T,"Dx"));print(bat("t.bat").replace("\n"," / "));shutil.move(os.path.join(T,"Dx"),os.path.join(Z,"Dossier"))
os.rename(os.path.join(Z,"Engine-gone"),os.path.join(Z,"Engine"));print(bat("3 REMOVE VIDEO ENGINE.bat"),os.path.exists(H));srv.shutdown()
