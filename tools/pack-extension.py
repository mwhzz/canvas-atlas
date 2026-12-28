# Packs the extension folder into docs/save-to-dossier.zip, for giving to other people. Run it again after changing the extension.
import pathlib, zipfile
root = pathlib.Path(__file__).resolve().parent.parent
guide = """Save to Dossier
================

বাংলা
-----
ফেসবুক, X (Twitter) ও YouTube-এর পাবলিক পোস্ট, আর যেকোনো পেজের ডকুমেন্ট এক ক্লিকে Dossier-এ সেভ করে। কম্পিউটারের Chrome বা Edge লাগবে।

ইনস্টল:
1. এই zip ফাইলে ডান ক্লিক করে Extract All চাপুন। ফোল্ডারটা এমন জায়গায় রাখুন যেখান থেকে মুছবেন না।
2. Chrome-এ ঠিকানার ঘরে chrome://extensions লিখে Enter চাপুন। (Edge হলে edge://extensions)
3. Developer mode চালু করুন।
4. Load unpacked চাপুন, তারপর save-to-dossier ফোল্ডারটা বাছুন।
5. Dossier খুলুন: https://mwhzz.github.io/canvas-atlas/

YouTube ও অন্য সাইটের ভিডিও ফাইল চাইলে (ঐচ্ছিক):
helper ফোল্ডার খুলে "1 INSTALL" ফাইলে ডাবল ক্লিক করুন। আগে python.org থেকে Python ইনস্টল থাকতে হবে।
অনুমতি আছে এমন ভিডিওই নামান। YouTube-এর শর্তে অনুমতি ছাড়া ভিডিও নামানো নিষেধ।

ব্যবহার:
ফেসবুক, X বা YouTube-এ একটি পাবলিক পোস্ট বা ভিডিওর ওপর মাউস নিন, তারপর Save চাপুন।
ডকুমেন্ট নিতে যেকোনো পেজে এক্সটেনশনের আইকনে ক্লিক করুন।
চালু বা বন্ধ করতে এক্সটেনশনের আইকনে ক্লিক করে ওপরের সুইচ চাপুন।

মনে রাখুন:
- সেভ করা সবকিছু শুধু আপনার নিজের ব্রাউজারে থাকে। Dossier-এ মাঝে মাঝে Backup নিন।
- ফেসবুক বা X এই এক্সটেনশন অনুমোদন করেনি, আর তাদের নিয়মে অনুমতি ছাড়া অটোমেটিক তথ্য তোলা নিষেধ। শুধু দরকারি পাবলিক পোস্ট নিন।

English
-------
Saves public posts from Facebook, X and YouTube, and documents from any page, to Dossier in one click. Needs Chrome or Edge on a computer.

Install:
1. Right-click this zip and choose Extract All. Keep the folder somewhere you will not delete it.
2. Type chrome://extensions in the address bar and press Enter. (In Edge: edge://extensions)
3. Turn on Developer mode.
4. Choose Load unpacked and pick the save-to-dossier folder.
5. Open Dossier: https://mwhzz.github.io/canvas-atlas/

For video files from YouTube and other sites (optional):
Open the helper folder and double-click "1 INSTALL". Python from python.org must be installed first.
Download only videos you may use. YouTube's terms do not allow downloading without permission.

Use:
On Facebook, X or YouTube, move the mouse over a public post or video and press Save.
For documents, click the extension's icon on any page.
To turn it on or off, click the extension's icon and use the switch at the top.

Good to know:
- Everything you save stays in your own browser. Make a Backup in Dossier now and then.
- Neither Facebook nor X has approved this extension, and their terms do not allow collecting data by automated means without permission. Keep to public posts you need.
"""
# The app compares this mark with the one on the web, to tell when it is out of date.
import json, re
now = json.loads((root / "extension" / "manifest.json").read_text(encoding="utf-8"))["version"]
page = root / "index.html"
page.write_bytes(re.sub(rb'(<meta name="version" content=")[^"]*', lambda m: m[1] + now.encode(), page.read_bytes()))
out = root / "docs" / "save-to-dossier.zip"
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("save-to-dossier/READ ME FIRST.txt", "\ufeff" + guide.replace("\n", "\r\n"))
    for f in sorted((root / "extension").iterdir()):
        if f.is_file() and f.name != "README.md":
            z.write(f, "save-to-dossier/" + f.name)
with zipfile.ZipFile(out, "a", zipfile.ZIP_DEFLATED) as z:
    for n in ("1 INSTALL.bat", "setup.py", "host.py"):
        z.write(root / "extension" / "helper" / n, "save-to-dossier/helper/" + n)
print(out, out.stat().st_size // 1024, "KB")
