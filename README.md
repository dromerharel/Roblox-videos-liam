# Roblox-videos-liam

A tool that turns a one-line idea into a short vertical video in a blocky, Roblox-like style.
No Roblox Studio and no paid video generator: our own 3D engine (three.js), rendered in headless Chromium,
encoded with ffmpeg. Narration in Hebrew, sometimes German. Separate from every other project.

## Status
Proof of look only (`proof/`): a 9-second scene — a blocky character walks down a blocky town street,
a floating number above his head, three camera shots and Hebrew captions.

```bash
npm install
node proof/render.mjs out/proof.mp4
```
`STILLS="1,4.5,8" node proof/render.mjs out/s.mp4` renders single frames instead of a video.
