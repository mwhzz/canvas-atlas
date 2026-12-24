# Canvas Atlas

A research workspace that works offline and keeps everything on your own computer.

The first time you open it, choose what you do. The app shows only what that work needs, and you can switch the rest on in Settings.

| You choose | You start with |
|---|---|
| **College or university** | Topics with rewards, one dashboard each for students, teachers and admins, and a library of verified papers |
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

Not sure where to start? Open **Example projects** from the Case page. There are ten real ones, with real pictures, film and sound: the Cuban missile crisis, the ship stuck in the Suez Canal, robberies on ships near Chattogram, and more. Their sources are listed in [js/real/README.md](js/real/README.md).

![Saved pictures and reports from the Cuban missile crisis, with filters on the left](docs/library.png)

![Patterns found in 41 real ship robberies: most happened between 21:00 and 05:00](docs/patterns.png)

![People and pictures connected on a canvas, with a short summary on the right](docs/screenshot.png)

![Two explanations of the Hindenburg fire compared, with evidence for and against](docs/compare.png)

![Map of Cuba with the places from the case](docs/world.png)

## Use it

**[Open the live app](https://mwhzz.github.io/canvas-atlas/)**, or download the repo and open `index.html`. There is nothing to install.

After the first visit the live app also opens without internet.

Your work is saved in your browser and nowhere else. Use **Backup** to keep a copy, or choose a folder in Settings and the app keeps a daily copy there (Chrome and Edge). You can lock it with a password, but a forgotten password cannot be recovered.

## Detailed maps

The live app has a world map, with main roads and towns for South Asia and the Middle East. Street maps are too large to include. To add them, download the repo and run:

```
node tools/get-maps.mjs bangladesh
```

Then open **Add detailed map** on the World page and choose the file. Bangladesh is 390 MB. `southasia` (India, Pakistan, Myanmar and neighbours) is 3.3 GB and `mideast` is 2.3 GB.

## For a university

![Topics offered by an example university](docs/college.png)

**[See the example university](https://mwhzz.github.io/canvas-atlas/#university)**. Its people, topics and rewards are made up. Switch between visitor, student, teacher and admin at the top.

1. The university offers topics, each with a reward and a last date.
2. A student registers for one topic, alone or with teammates.
3. They write their paper there, or hand in a PDF.
4. A teacher verifies it or asks for changes.
5. An admin pays the reward. Projects and tutorials get their full cost back, plus 10%, from the receipts the student added.

Each topic has its own page with what to hand in, what the teacher looks for, every step up to the reward, and a calculator for the money. Everyone sees their own department first. The others are one press away.

## Run it for a college

The live app has no accounts. For sign-in, teachers and shared research, run the included server: see [server/README.md](server/README.md).

## License

Map data: [Natural Earth](https://www.naturalearthdata.com), public domain, and © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, under the ODbL. Map files are packed by [Protomaps](https://protomaps.com).

See [LICENSE](LICENSE).
