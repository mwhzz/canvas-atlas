# Makes dist/Dossier-offline.zip: the whole app, the browser extension and a short guide. Nothing in it needs the internet.
# Use: python tools/pack-offline.py
import pathlib, subprocess, sys, zipfile

root = pathlib.Path(__file__).resolve().parent.parent
subprocess.run([sys.executable, str(root / "tools" / "pack-extension.py")], check=True)
guide = """DOSSIER - অফলাইন

শুরু করতে:
1. এই zip ফাইলটি Extract করুন। zip-এর ভেতর থেকে চালাবেন না।
2. "Dossier" ফোল্ডারটি এমন জায়গায় রাখুন যেখান থেকে সরবে না, যেমন Documents বা পেন ড্রাইভ।
3. ভেতরের index.html ফাইলে ডাবল ক্লিক করুন। Chrome বা Edge দিয়ে খুলুন।

ইন্টারনেট লাগে না। আপনার সব কিছু এই কম্পিউটারের ব্রাউজারে থাকে, কোথাও পাঠানো হয় না।

ওয়েবসাইটে আগে থেকে কাজ থাকলে:
ওয়েবসাইটে Backup চাপুন। এখানে Settings > Open a backup দিয়ে ফাইলটি খুলুন। একটি একটি করে প্রতিটি কেসের জন্য করুন।

ফেসবুক, X, YouTube থেকে সেভ করতে (ঐচ্ছিক, এতে ইন্টারনেট লাগে):
1. chrome://extensions খুলুন, Developer mode চালু করুন।
2. "Load unpacked" চেপে "Extension" ফোল্ডারটি দিন।
3. Save to Dossier-এর Details-এ গিয়ে "Allow access to file URLs" চালু করুন। এটা না করলে সেভ করা পোস্ট এখানে আসবে না।
4. Dossier একবার রিলোড করুন।

ব্যাকআপ:
সপ্তাহে একবার Backup চাপুন এবং ফাইলটি অন্য কোথাও রাখুন। অথবা Settings-এ "My folder" চালু করুন, সব কিছু নিজে নিজে সেখানে লেখা হবে।
ব্রাউজারের "Clear browsing data" দিয়ে Cookies and site data মুছলে Dossier-এর কাজও মুছে যায়।

------------------------------------------------------------

DOSSIER - OFFLINE

Start:
1. Extract this zip. Do not run it from inside the zip.
2. Put the "Dossier" folder where it can stay, such as Documents or a pen drive.
3. Double-click index.html in it. Use Chrome or Edge.

No internet is needed. Everything stays in the browser on this computer and is sent nowhere.

If you already have work on the website:
Press Backup there. Here, open Settings > Open a backup and choose the file. Do this once for each case.

To save from Facebook, X and YouTube (optional, this needs the internet):
1. Open chrome://extensions and turn on Developer mode.
2. Press "Load unpacked" and choose the "Extension" folder.
3. In the Details of Save to Dossier, turn on "Allow access to file URLs". Without it, saved posts do not arrive here.
4. Reload Dossier once.

Backup:
Press Backup once a week and keep the file somewhere else. Or turn on "My folder" in Settings, and everything is written there by itself.
Clearing "Cookies and site data" in the browser also deletes the work in Dossier.
"""
out = root / "dist" / "Dossier-offline.zip"
out.parent.mkdir(exist_ok=True)
listed = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard", "index.html", "manifest.json", "LICENSE", "css", "js", "fonts", "docs"], cwd=root, capture_output=True, check=True).stdout.decode().split("\0")
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("READ ME FIRST.txt", "\ufeff" + guide.replace("\n", "\r\n"))
    for f in filter(None, listed):
        if f != "docs/save-to-dossier.zip":
            z.write(root / f, "Dossier/" + f)
    with zipfile.ZipFile(root / "docs" / "save-to-dossier.zip") as e:
        for n in e.namelist():
            z.writestr("Extension/" + n.split("/", 1)[1], e.read(n))
print(out, out.stat().st_size // 1048576, "MB")
