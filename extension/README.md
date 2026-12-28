# Save to Dossier

Saves one Facebook post, with its pictures and the comments you have open, to Dossier. Works in Chrome and Edge on a computer.

## Add it

1. Download this repo (**Code**, then **Download ZIP**) and unpack it somewhere it can stay.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Choose **Load unpacked** and pick this `extension` folder.
4. Pin **Save to Dossier** beside the address bar.

If you open Dossier from `index.html` on your computer instead of the live site, also open **Details** for the extension and turn on **Allow access to file URLs**. Then open Dossier once, so the extension knows which copy to use.

## Use it

Move the mouse over a post on Facebook. A **Save** button appears near its top right corner.

- **Save** keeps the whole post in one click: text, pictures, video, date, counts and the comments that are open. You stay on Facebook.
- **⋯** opens a panel where you can check and correct everything first. "See more", comments and pictures you open on the post are added while it is open.

If Dossier is closed, the post waits and goes in when you open it. The number on the extension's button shows how many are waiting. You can also press Alt+S or right-click a post. To hide the Save button, right-click the extension's button and untick it.

Videos up to 400 MB are downloaded and play inside Dossier. You can save other posts while one is coming. Keep the page open until it is done. If a video cannot be read, one still picture is kept. Open the video on its own page and save again, or drop the video file into the saved post with **Add a file**.

Saving a post again adds only its new comments. If a date cannot be read, rest the mouse on the time of the post, or type it.

If something is not read, press **Something missing?**. It copies the shape of the post, without names or text, so the cause can be found.

After an update, press the reload arrow on the extensions page. Open Facebook and Dossier pages pick it up by themselves; if the button does not appear, reload the page.

## What it does and does not do

- It runs on Facebook pages to show the Save button. Until you click, it only looks for where a post is, and keeps or sends nothing.
- It reads only the post you pick. One click on Save also opens that post's "See more", so the text is complete. It does not scroll, load comments or collect in the background.
- It refuses posts marked as not public, and asks you when it cannot tell.
- Nothing is sent to a server. The post goes from the browser to your own copy of Dossier. Videos are downloaded from Facebook's video server when you save. Pictures come from the copy the browser already has where possible, otherwise they are loaded again from Facebook's picture server.

Facebook's terms do not allow collecting data by automated means without permission. This tool is made to stay close to copying by hand, but Facebook has not approved it. Keep to single public posts you need, and take care with the names of people who comment.
