# Save to Dossier

Saves one post from Facebook, X or YouTube, with its pictures, video and the comments you have open, to Dossier. Works in Chrome and Edge on a computer.

## Add it

1. Download **[save-to-dossier.zip](https://mwhzz.github.io/canvas-atlas/docs/save-to-dossier.zip)** and unpack it somewhere it can stay.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Choose **Load unpacked** and pick the `save-to-dossier` folder.
4. Pin **Save to Dossier** beside the address bar.

If you open Dossier from `index.html` on your computer instead of the live site, also open **Details** for the extension and turn on **Allow access to file URLs**. Then open Dossier once, so the extension knows which copy to use.

## Keep it up to date

When a new version is out, the window of the extension says so. Press **Update**. The first time, choose the `save-to-dossier` folder that you loaded; after that one press is enough, and nobody has to be sent a file. The new files come from this project on GitHub, only when you press. They are not signed, so whoever can change this project can change the extension. Every six hours at most, the extension asks GitHub for the number of the newest version. Versions before 1.26 do not have this yet, so they need the zip one last time.

## Use it

Move the mouse over a post on Facebook or X, or a video on YouTube. A **Save** button appears near its top right corner.

- **Save** keeps the whole post in one click: text, pictures, video, date, counts and the comments that are open. You stay on the page.
- The button is a small round mark until the mouse is on it. If it is in the way, **drag it** to another place on the post. It stays there on every post of that site.
- **⋯** opens a panel where you can check and correct everything first. "See more", comments and pictures you open on the post are added while it is open. If it is the wrong post, press **Delete**: nothing of it is kept, and if you saved it from this page a moment ago, it is taken out of Dossier again.

**A post saved with the wrong words or pictures:** press **Save** on it again. If what is in Dossier differs, choose **Put it right**. Its topic, labels and comments stay.

**Choose the comments:** on Facebook, X and YouTube, rest the mouse on a comment or a reply and press **Keep**. Press it again to let it go, or use Alt+K; on a touch screen, tap the comment first. Kept comments stay marked when you come back to the page. A reply is shown under the comment it answers, or says whom it answers when that comment was not kept. The small window after saving, and the ⋯ button, also offer **All** and **None**; each site remembers its own choice. If replies saved earlier stand apart, open them on the page and press **Save** again.

**All comments of a post on X:** choose **All**, open the post, press **Save**, then scroll down. Every comment that comes on the screen is added to the saved post, and a small counter shows how many there are. Press **Finish** when you have enough. From the feed, press **Choose comments** or **Add its comments** after saving; it opens the post for you. X shows only a part of the comments at first, so open "Show replies" and "Show more" yourself where you want them. The extension does not scroll or open anything.

If Dossier is closed, the post waits and goes in when you open it. The number on the extension's button shows how many are waiting. You can also press Alt+S or right-click a post. 

**Pictures in comments** are saved with the comments that are open, on Facebook and X. The **⋯** panel shows them; remove one with ×, or untick **Keep the pictures in the comments** to leave them all out from then on.

**On and off:** click the extension's icon and use the switch at the top. While it is off, no Save button is shown, no video addresses are remembered, and the icon says OFF.

After saving, a small window lets you choose a topic, move the post to another case, or **Undo**. A post you already have shows **Saved ✓**. Saving it again adds only what is new.

**Screenshots:** choose **Turn on screenshots** on the extension's options page. Chrome asks for access to all sites, because it has no smaller permission for this. It is used only for the post you save. A post longer than the screen is taken in up to four parts, so the page moves for a moment.

**YouTube:** keeps the title, channel, description, date, counts, picture and the comments you choose. With ⋯ you can also leave out the video file or the description and choose the size of the video (1080p unless you change it; 720p for videos over 25 minutes); the choice is remembered. With the helper below, the video file too.

**Video files from YouTube and other sites:** set up the helper once. Install [Python](https://www.python.org/downloads/), then double-click `helper/1 INSTALL.bat`. If [Mister Download Manager](https://github.com/anefzaoui/misterdownloadmanager) is on the computer, the helper uses its yt-dlp and ffmpeg and downloads nothing more. Otherwise it puts [yt-dlp](https://github.com/yt-dlp/yt-dlp) in its own folder and tells Chrome, Edge and Brave where it is. It needs ffmpeg for full quality, and Deno or Node.js for YouTube; it says so if one is missing. After that, click the extension's icon on the page of a video, choose the size, sound only or subtitles, and press **Download**. Files go to the Dossier folder in Downloads, and into Dossier up to 400 MB. Run INSTALL again when a site stops working. To remove it, run `python setup.py remove` in the `helper` folder. It uses no sign-in, does not open protected videos and does not take whole playlists. YouTube's terms do not allow downloading without permission, so use it for videos that are yours or that you may use.

**GitHub:** on a project's page, click the extension's icon. **Save in Dossier** keeps the name, description, language, licence, stars, README and a zip of all files. **Download zip** puts only the zip in Downloads. Chrome asks once for leave to read GitHub.

**Any other page:** click the extension's icon and **Save in Dossier**. It keeps the title, main text (or the part you marked), date, author, picture and a screenshot of what is on the screen.

**Documents:** on any page, click the extension's icon. It lists the PDF, Word, Excel, PowerPoint and similar files linked there, and Google Docs. Tick the ones you want, then save them in Dossier or download them. The page is looked at only when you open that window.

**Videos:** the post is saved first and its video is added when it is ready. Many videos come as separate picture and sound files; these are joined into one MP4 without losing quality. If the video files cannot be reached, the video is played once from the start and recorded, so a one minute video takes one minute. Keep it on the screen until then. Files up to 400 MB and recordings up to 15 minutes are kept.

If something is not read, press **Something missing?**. It copies the shape of the post, without names or text, so the cause can be found.

After you replace the files with a newer version, click the extension's icon and press **Update now**, or press the reload arrow on the extensions page. Posts that are waiting are kept. Open Facebook and Dossier pages pick it up by themselves; if the button does not appear, reload the page.

## What it does and does not do

- It runs on Facebook, X and YouTube pages to show the Save button. Until you click, it only looks for where a post is, and sends nothing. While it is on, it remembers the addresses of videos that play in your tabs, so it can find the one you save. They stay in memory and are gone when the tab or the browser is closed.
- It reads only the post you pick. One click on Save also opens that post's "See more", so the text is complete. It does not scroll, load comments or collect in the background. On X, after you save a post, it also adds the comments you scroll past on that post's page, until you press Finish or leave. For the date, link and video it also looks at what Facebook has already loaded into the page. If a video is not there, it asks Facebook for that video's own page once.
- It refuses posts marked as not public, and asks you when it cannot tell.
- No post is sent to a server of ours or of anybody else. It goes from the browser to your own copy of Dossier. Until Dossier has taken it in, it waits in the browser without encryption, also when Dossier has a password lock. Videos are downloaded from the video server of Facebook or X when you save. Pictures come from the copy the browser already has where possible, otherwise they are loaded again from the picture server of that site.

The terms of Facebook and of X do not allow collecting data by automated means without permission. This tool is made to stay close to copying by hand, but neither has approved it. Keep to single public posts you need, and take care with the names of people who comment.
