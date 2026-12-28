# Dossier

A research workspace that works offline and keeps everything on your own computer.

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

**Several people, one project:** each person works alone, without internet, and downloads a Backup. On one computer choose **Open or join backups** in the menu of the case, pick all the files at once and press **Put together**. The same post becomes one with the comments, pictures and files of everyone; each new post shows whose it is. Where two people wrote different things, both are kept and you choose. The same file can be added again later: only what is new comes in, and one Undo takes it all back.

**One zip for a computer without internet:** `python tools/pack-offline.py` makes `dist/Dossier-offline.zip` with the app, the browser extension and a guide in Bangla and English. Work saved on the website and in the folder are kept apart; a Backup carries it over.

**Tests:** `node tests/run.cjs` (needs Playwright). They cover use without internet, backup and restore, damaged and hostile files, 10,000 posts, the folder, and saving from imitation pages of each site.

After the first visit the live app also opens without internet.

Your work is saved in your browser and nowhere else. Use **Backup** to keep a copy, or choose **My folder** in Settings (Chrome and Edge). Everything is then kept in that folder, on a pen drive or any disk, as ordinary files: posts as text sorted by topic, pictures, videos, people and the canvas. The app itself goes along, so `Open Dossier.html` starts it from the pen drive without internet. The folder also opens in Obsidian. You can lock it with a password, but a forgotten password cannot be recovered.

## Save from Facebook

Every post gets a Save button. One click keeps its text, pictures, video and open comments, without leaving Facebook. On X, scroll through the comments after saving and they are all added. See [extension/README.md](extension/README.md) to add it to Chrome or Edge.

## Detailed maps

The live app has a world map, with main roads and towns for South Asia and the Middle East. Street maps are too large to include. To add them, download the repo and run:

```
node tools/get-maps.mjs bangladesh
```

Then open **Add detailed map** on the World page and choose the file. Bangladesh is 390 MB. `southasia` (India, Pakistan, Myanmar and neighbours) is 3.3 GB and `mideast` is 2.3 GB.


## License

Map data: [Natural Earth](https://www.naturalearthdata.com), public domain, and © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, under the ODbL. District outlines: [geoBoundaries](https://www.geoboundaries.org), from the Bangladesh Bureau of Statistics and OCHA, under [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). Map files are packed by [Protomaps](https://protomaps.com).

See [LICENSE](LICENSE).
