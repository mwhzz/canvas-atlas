# Save to Dossier

Saves one Facebook post, with its pictures and the comments you have open, to Dossier. Works in Chrome and Edge on a computer.

## Add it

1. Download this repo (**Code**, then **Download ZIP**) and unpack it somewhere it can stay.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Choose **Load unpacked** and pick this `extension` folder.
4. Pin **Save to Dossier** beside the address bar.

If you open Dossier from `index.html` on your computer instead of the live site, also open **Details** for the extension and turn on **Allow access to file URLs**. Then open Dossier once, so the extension knows which copy to use.

## Use it

1. On Facebook, click the button or press Alt+S, then click the post. You can also right-click a picture or text in the post and choose **Save this post to Dossier**. If a single post is open, it is picked for you.
2. A panel shows what was read and what is still missing. Click "See more" or open comments on the post, and they are added to the panel. You can correct anything.
3. Press **Save**. You stay on Facebook. If Dossier is closed, the post waits and goes in when you open it. The number on the button shows how many are waiting.

Saving a post again adds only its new comments. A video is saved as one still picture. If a date cannot be read, rest the mouse on the time of the post, or type it.

If something is not read, press **Something missing?**. It copies the shape of the post, without names or text, so the cause can be found.

After an update, press the reload arrow on the extensions page, then reload Facebook and Dossier.

## What it does and does not do

- It has no standing access to Facebook. It can read the page only after you click its button.
- It reads only the post you pick, and keeps reading that post only while its panel is open. It does not scroll, open or click anything for you, and does not collect in the background.
- It refuses posts marked as not public, and asks you when it cannot tell.
- Nothing is sent to a server. The post goes from the browser to your own copy of Dossier. Pictures come from the copy the browser already has where possible, otherwise they are loaded again from Facebook's picture server.

Facebook's terms do not allow collecting data by automated means without permission. This tool is made to stay close to copying by hand, but Facebook has not approved it. Keep to single public posts you need, and take care with the names of people who comment.
