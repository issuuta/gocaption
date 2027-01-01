<div align="center">

[한국어](README.md) · **English**

<img src="docs/images/icon.png" width="96" alt="GoCaption icon">

# GoCaption

**Live captions, translation and a chalkboard of key points, straight from speech. Free, for Windows.**

<a href="https://github.com/issuuta/gocaption/releases/latest/download/GoCaption-WIN-v1.2.1.zip"><img src="docs/images/download-button-en.png" width="480" alt="Download for Windows v1.2.1"></a>

**This has not been tested on a real Windows PC yet.** It was built on Linux and checked only in a simulated setup. See [Not checked yet](#not-checked-yet).

<img src="docs/images/main-en.png" width="900" alt="The control window: caption preview on the left, the log of what was said on the right">

</div>

## What it does

- **Live captions** appear while someone is speaking. It listens in 28 languages, including Korean, English, Chinese, Vietnamese, Japanese and Russian.
- **Translated captions** appear after each sentence, in any of 99 languages.
- **The board** picks key points and writes them in white on a black board. The audience sees only the lines you send.
- **The log** is saved as text and subtitle files, and you can summarise it afterwards.
- No account, ads or payments. **Sound and text never leave the computer.**

<img src="docs/images/board.png" width="820" alt="The board: key points in white chalk handwriting on black">

## What you need

1. **A Windows 10 or 11 PC (64-bit).** We suggest 8 GB of memory for captions and 16 GB for translation and the board. No graphics card is needed.
2. **A microphone or mixer.** A direct feed from the host microphone works best.
3. **Internet once,** to download the speech file for your language. After that it works offline.

## Getting started

1. Click **Download for Windows** above. Right-click the ZIP, choose **Extract All**, and run **GoCaption.exe**. There is no installer.
2. If the blue "Windows protected your PC" window appears, click **More info**, then **Run anyway**. It appears because the app is not code-signed. Open only files you downloaded from this page.
3. To see the app in English, open **설정**, the last tab, and choose English.
4. Press **Download** to get the speech file. Do this before you go to the venue.
5. Choose the microphone and press **Start listening** (F5).
6. Under **Output**, choose a display and press Open. In OBS, add a browser source with the address the app shows.
7. For the board, press **Board** above the log and turn it on. Press **Send** (F9) on the lines that are right.

<img src="docs/images/board-panel-en.png" width="820" alt="The board panel with a preview and lines waiting to be sent">

## Shortcuts

| Key | What it does |
|---|---|
| F5 | Start and stop listening |
| F6 | Hide and show captions |
| F7 | Clear the screen |
| F8 | Fix the last caption |
| F9 | Send the first waiting board line |

## How accurate and how fast

Measured on a cloud computer without a graphics card, not on a Windows PC.

| Measured | Result |
|---|---|
| Korean, quiet speech | 1.1 to 2.3% of characters wrong |
| Korean, orders in a noisy shop | 5.6% of characters wrong |
| English, Vietnamese, Russian | 4.6 to 5.9% of words wrong |
| Chinese, Japanese | 5.8 to 6.7% of characters wrong |
| Nonstop speech with translation on, 4 cores | captions 0.4 to 0.6 s, translation 2 to 7 s |
| Nonstop speech with translation on, 2 cores | captions 0.8 s, translation 13 s |
| Board lines reach the list, 4 cores | 4 to 16 s after speaking |

- **Lao is for trial only.** About one character in four is wrong.
- **The board and the summary can be wrong.** Words and numbers that were not spoken are filtered out, but a line can still miss the point. Check before you send.
- No native speakers have reviewed the translations.

## Good to know

- The app downloads speech, translation and board files from Hugging Face only when you press Download. Apart from that, it checks this page once at start for a new version. It never sends speech or text.
- Logs are saved in **GoCaption** in your Documents folder. Delete them yourself when you no longer need them.
- When a new version is out, a **Get version** button appears at the top. It opens the download page here. Extract the new ZIP and use that; your downloaded files and settings stay.
- Where accuracy matters, such as medical or legal settings, have a person check the captions.

## Not checked yet

It was tested on Linux with recordings. In a simulated Windows setup the listening, translation and board engines ran, but the window did not open there, so **the Windows screen itself has not been seen.** These have **not** been tried either:

- A real Windows PC
- A real microphone, mixer or venue
- A real projector or second monitor
- Real OBS
- Speeding it up with a graphics card

Please try it at a rehearsal first, and tell us how it went in Issues.

---

## For developers

- Electron app. Listening (`app/engine.js`) and translation, board and summary (`app/llm.js`) run in separate processes, so captions continue if one of them stops.
- Order of priority: listening, translation, board. The others pause while listening is computing.
- Building: see [`docs/build.md`](docs/build.md) (in Korean). Licences: [`THIRD-PARTY-NOTICES.txt`](THIRD-PARTY-NOTICES.txt).

Made with Claude.

## License

[MIT](LICENSE) © 2026 issuuta. The models the app downloads have their own licences.

Not affiliated with the gocaption Go library, GoCaptionMaker, OBS, Microsoft, or any other company named here.
