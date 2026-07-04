# GPTBell

GPTBell is a lightweight browser extension for Chrome/Brave that plays a sound and shows a desktop notification when ChatGPT finishes responding.

It is useful when you send a prompt, switch to another tab, and want to know when the answer is ready.

## Features

- Plays a bell sound when ChatGPT finishes generating a response
- Shows a browser notification
- Works even when you are in another tab
- Supports `chatgpt.com` and `chat.openai.com`
- Uses a simple background-based detection flow
- Includes an offscreen audio document for reliable sound playback in Manifest V3

## Project Structure

```txt
gptBell/
├── manifest.json
├── background.js
├── content.js
├── offscreen.html
├── offscreen.js
├── done.mp3
├── icon.png
└── README.md
```

## Sound Credit

The notification sound used in this extension is from [Freesound.org](https://freesound.org/).