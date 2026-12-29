# Skate Spot

A responsive website for a skate shop and community:

- `index.html` — home
- `shop.html` — gear categories
- `activities.html` — community activities
- `editor.html` — in-browser video trimmer
- `visit.html` — the Skate Spot story
- `style.css` — shared styles
- `editor.js` — local video trimming and WebM export

Open `index.html` in a browser to preview the site. The editor processes video locally in the browser and exports WebM; it requires a browser that supports `MediaRecorder` and video stream capture. The home page embeds a skateboarding video from YouTube. The story page includes a map centered on Nairobi, not a precise shop pin. Before sharing it with customers, add the shop's exact address, contact details, social links, and activity dates. The activities page currently uses general descriptions and does not accept bookings or sell products online.

## Publish with GitHub Pages

In the repository, open **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/(root)`, then save. GitHub Pages will display the published URL in the same section.
