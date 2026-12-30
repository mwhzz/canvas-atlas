# Dossier

A research workspace that works offline and keeps your work on your own computer.

The first time you open it, choose what you do. The app shows only what that work needs, and you can switch the rest on in Settings.

| You choose | You start with |
|---|---|
| **OSINT** | Look up a username, phone number, email or website, and see where it turns up again |
| **Investigation** | Questions to answer, a timeline, and people and events connected on a canvas |
| **Forensics** | Numbered files, fingerprint checks, and a history of who had each one |
| **Journalism** | Claims, with evidence for and against each |
| **Intelligence** | The whole cycle as a ring you can follow, plus source grades from A1 to F6 and grid positions |
| **Social media research** | Saved posts from every platform, and what works |

## The intelligence cycle

![The cycle for the Battle of Midway: six desks in a ring, and what to do next](docs/cycle.png)

Each step has its own desk with its own tools. The first page names the one job to do first: urgent warnings, then dates, then your most important question. It also shows what you are waiting for from others. At the end of a shift, **Hand over** writes down where things stand for the next person.

1. **Direction**: what do we need to know, and why?
2. **Collection**: who or what can tell us?
3. **Processing**: clean, translate and grade what came in, one item at a time.
4. **Analysis**: what does it mean, how likely is it, and what would change our mind?
5. **Report**: a short paper that leads with the answer.
6. **Share and act**: who got it, what was done, and what they still need to know. That becomes the next question.

**Protection** sits in the middle. It hides names and checks what is safe to share.

Three real examples show the whole cycle: Midway in 1942, the Cuban missile crisis in 1962, and Cyclone Sidr in 2007.

## More

It does not collect data from other sites for you. You save what you find.

In a case, **Patterns** shows when, where and in what order things keep happening, and says when it could just be chance. Long lists stay folded, so you see what matters first.

The whole app works in English and Bangla (বাংলা). Switch in Settings.

Not sure where to start? Open **Example projects** from the Case page. There are nine real ones, with real pictures, film and sound: the Cuban missile crisis, the ship stuck in the Suez Canal, robberies on ships near Chattogram, and more. Their sources are listed in [js/real/README.md](js/real/README.md).

![Saved pictures and reports from the Cuban missile crisis, with filters on the left](docs/library.png)

![Patterns found in 41 real ship robberies: most happened between 21:00 and 05:00](docs/patterns.png)

![People and pictures connected on a canvas, with a short summary on the right](docs/screenshot.png)

![Two explanations of the Hindenburg fire compared, with evidence for and against](docs/compare.png)

![Map of Cuba with the places from the case](docs/world.png)

## Use it

**[Open the live app](https://mwhzz.github.io/canvas-atlas/)**, or download the repo and open `index.html`. There is nothing to install.

**Sort a post where you read it:** an open post has its topic, labels, how sure you are, date and district beside it. One click sets each, and the library, the timeline and the report filter by them. The arrow keys go to the next post, and **Choose several** sets many at once. The pen beside Topic or Labels renames, joins or removes one everywhere. Posts can also be found by date, by what is in them (pictures, video, documents, comments) and by what is still not checked.

**Pictures and video:** press a picture of an open post to see all of them large, zoom in and save one. Stop a video where you want it and keep that moment as a picture.

**Report:** print it, save it as PDF, or save it for Word and go on writing there.

**One case, one locked file:** choose **Lock this case** in **Settings, Backup and lock**, under **More ways to keep it safe**. All of it (posts, pictures, videos, sound, documents, canvas) moves into a single encrypted `.dossier` file on any disk, with a password of its own. It grows when you add, shrinks when you delete, and is the one thing you send to others. On a computer it works with Chrome or Edge. On a phone, and in Firefox and Safari, the app works on a locked copy in the browser, and **Send file** hands it on when you are done. Opened on the other device, the two are joined.

- Without the password nothing in it can be read, not even names or how many posts there are. Its file name is not secret: the app proposes the name of the case, so choose another one if that says too much. Otherwise only its size shows, that it is a Dossier file, and for how many people it was locked.
- The content is encrypted with AES-256-GCM under a random key. The password locks that key through Argon2id with 256 MB of memory for each guess. A device with little memory uses 64 MB, and one that cannot do that either uses PBKDF2 with 600,000 rounds, which is easier to guess against. The app says so when that happens. AES-256 is considered safe against quantum computers. A weak password can be guessed, so use the one the app makes for you.
- **For chosen people, without telling them the password:** each person makes a key once (**Settings, Backup and lock, My key**) and gives the others their card, a small public file. Compare the code on the card by phone. Then choose the person under **Who can open this file**, and they open it with the password of their own key. The lock is X25519 and ML-KEM-768 together (X-Wing), then HKDF-SHA-256 and AES-256-GCM, so both would have to be broken.
- **Signed:** with a key, every save is signed with ML-DSA-65, over the list of contents with a hash of every piece. A file changed in your name is refused. A card is signed once with SLH-DSA-SHA2-192s, which rests only on a hash function. Without a key a file is simply not signed, and the app says so.
- Taking a person out gives the file a new key and a new password. Copies they already have still open for them.
- These algorithms come from [`@noble/post-quantum`](https://github.com/paulmillr/noble-post-quantum), written in JavaScript. Its own maker checked it; no outside auditor has, and it cannot promise to be free of timing leaks. The tests open and check what the app writes with OpenSSL ([how the file was made](tools/pq/README.md)).
- Nobody can recover a lost password.
- **Older versions**, in the menu of the case, brings back what was deleted by mistake, also after the page was closed. They are kept for seven days in this browser, locked with the case, and are never in the file you send.
- The copy the browser works with is encrypted with the same password. The open copy from before is deleted once the file has been read back and checked; like any deleted file, traces of it can stay on the disk for a while. To avoid that, begin a sensitive case in a locked file.
- If two people work on copies of the file apart from each other, opening one over the other joins them.
- Every save writes the file anew and swaps it in at the end, so a pulled disk never leaves it half written. It therefore needs free room for a second copy, and a very large file takes a while to save.
- Things you download with the plain Download buttons, and posts the extension holds until Dossier is opened, are outside this file.

**Several people, one project:** each person works alone, without internet, and downloads a Backup. On one computer choose **Open or join** in **Settings, Backup and lock**, pick all the files at once and press **Put together**. The same post becomes one with the comments, pictures and files of everyone; each new post shows whose it is. Where two people wrote different things, both are kept and you choose. The same file can be added again later: only what is new comes in, and one Undo takes it all back.

**Backups in Telegram:** in **Settings, Backup and lock, Telegram**, connect a bot of your own ([BotFather](https://t.me/BotFather) makes one in a minute) and a private group with only you in it, or just your own chat with the bot. From then on every case that changed goes there by itself, about every half hour while you work, with its pictures, videos and files. **Save now** does it at once. **Open** lists what is there and opens one here, also on another computer. Backup files you downloaded earlier can be sent there too.

- Only locked files go there. The app makes a code of 256 random bits, and it is never sent. Each piece is locked with AES-256-GCM under a key of its own (HKDF-SHA-512). There is no password in it that could be guessed, and no public key that a quantum computer could break. The tests open everything that was sent with OpenSSL.
- Without the code nobody can open the backups. Keep it on paper or a pen drive, never in Telegram.
- Telegram still sees that there are files of Dossier, when they came, and roughly how large they are. A file of more than 19 MB travels alone, so its own size can be guessed.
- The code stays in this browser. The token does too, but it goes to Telegram with every question, because that is how a bot signs in. Set a **Password lock before you connect**: what was once written without a lock can leave traces on the disk, also after locking or disconnecting.

**One zip for a computer without internet:** `python tools/pack-offline.py` makes `dist/Dossier-offline.zip` (about 300 MB, Windows 10 and 11, 64 bit). It holds the app, a map of the whole world, the streets and buildings of Bangladesh, the browser extension, and the video engine with its own Python, yt-dlp, FFmpeg and Deno, so nothing is downloaded where it is opened. `DOCUMENTATION.html` in it (Bangla) explains every step and lists each part with its version, license, source and SHA-256. The parts are pinned in `tools/offline/parts.json`; they are fetched from their makers once and kept in `dist/parts`. Work saved on the website and in the folder are kept apart; a Backup carries it over.

**Tests:** `node tests/run.cjs` (needs Playwright). They cover use without internet, backup and restore, damaged and hostile files, 10,000 posts, the folder, and saving from imitation pages of each site.

After the first visit the live app also opens without internet.

Your work is saved in your browser. It goes elsewhere only when you choose that: a backup, a folder, Telegram. When you paste a link from YouTube, TikTok, X or GitHub, Dossier asks that site for the title, so the site sees the link. Use **Backup** to keep a copy, or choose **My folder** in Settings (Chrome and Edge). Everything is then kept in that folder, on a pen drive or any disk, as ordinary files: posts as text sorted by topic, pictures, videos, people and the canvas. The app itself goes along, so `Open Dossier.html` starts it from the pen drive without internet. The folder also opens in Obsidian. What you change there comes back with **Read changes** in Settings: changed and new notes, people, and posts put into the folder of another topic. For files deleted there it asks first. You can lock the work in the browser with a password, but a forgotten password cannot be recovered. Files that were put in the folder before that stay readable; delete those yourself. What was saved before the lock can leave traces on the disk, so set it before you begin. Not locked at all: reports, lists for Excel, the names of people in **My key**, and posts that wait in the extension.

## Save from Facebook

Every post gets a Save button. One click keeps its text, pictures and video, and the comments you choose, without leaving Facebook. On X, scroll through the comments after saving and they are all added. See [extension/README.md](extension/README.md) to add it to Chrome or Edge. When there is a new version, the extension updates itself with one click.

## Detailed maps

The live app has a world map, with main roads and towns for South Asia and the Middle East. The offline zip also has the streets and buildings of Bangladesh. They are too large for the live app. To add them there, download the repo and run:

```
node tools/get-maps.mjs bangladesh
```

Then open **Add detailed map** on the World page and choose the file. Bangladesh is 390 MB. `southasia` (India, Pakistan, Myanmar and neighbours) is 3.3 GB and `mideast` is 2.3 GB.


## License

Map data: [Natural Earth](https://www.naturalearthdata.com), public domain, and © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, under the ODbL. District outlines: [geoBoundaries](https://www.geoboundaries.org), from the Bangladesh Bureau of Statistics and OCHA, under [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). Map files are packed by [Protomaps](https://protomaps.com).

See [LICENSE](LICENSE).
