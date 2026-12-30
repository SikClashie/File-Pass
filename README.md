<div align="center">

# File-Pass

**A file manager that draws your folders as a growing tree of branches.**

### ⬇ Download for [Windows](https://github.com/SikClashie/File-Pass/releases/latest/download/File-Pass-win-x64.zip) · [Linux](https://github.com/SikClashie/File-Pass/releases/latest/download/File-Pass-linux-x64.tar.gz) · [Android](https://github.com/SikClashie/File-Pass/releases/latest/download/File-Pass-android-test.apk)

The Linux and Android downloads are untested builds · [All releases](https://github.com/SikClashie/File-Pass/releases)

[![Watch the one minute video: File-Pass, a file browser with a Psycho-Pass inspired interface](docs/video.png)](https://www.youtube.com/watch?v=f4w5UcKLhew)

**▶ [Watch the one minute video on YouTube](https://www.youtube.com/watch?v=f4w5UcKLhew)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/title-dark.png">
  <img src="docs/title.png" alt="File-Pass in the center, with its features as branches around it">
</picture>

</div>

File-Pass runs on Windows and Linux, and there is a test version for Android tablets. Its look is based on the user interface of the PCs in the anime *Psycho-Pass*.

It is made for anyone who would like a different UI experience for a change, and for fans of sci-fi and cyberpunk.

> **This is a UI experiment, not a complete file manager.** Browsing, previews, search, copying, moving and renaming work on your real files. Other things are missing or simplified, for example deleting is only a demo. Keep your regular file manager around for everything else.

## Platforms

| | How to get it | Notes |
|---|---|---|
| **Windows** 10 or 11, 64-bit | [Download the zip](https://github.com/SikClashie/File-Pass/releases/latest/download/File-Pass-win-x64.zip), extract it and start `File-Pass.exe` | Not code-signed, so Windows may ask for confirmation on first launch |
| **Linux** x64 | [Download the tar.gz](https://github.com/SikClashie/File-Pass/releases/latest/download/File-Pass-linux-x64.tar.gz), extract it and start `File-Pass` | **Untested build.** The network layer and data stream have never run on Linux, see [Linux](#linux) |
| **Android** 8.0 or newer, tablet | [Download the APK](https://github.com/SikClashie/File-Pass/releases/latest/download/File-Pass-android-test.apk) and open it on the tablet | **Untested build**, debug-signed. Touch controls, without the network layer and data stream, see [Android](#android-tablet-test-build) |

## Screenshots

The folders, drives and hosts in these pictures are made up.

### Layers

Your local drives are one layer, your network is another. The stack tilts both into view, and your open tabs lie in between.

![Layer stack: the local layer on top, two tabs, the network layer below](docs/layers.png)

Point at a tab to bring it to the front, click to go there.

![Layer stack with a photo folder from another tab in front](docs/layers-tab.png)

On the network layer, hosts and their shares are branches too. The local layer stays faintly visible in the background.

![Network layer with hosts, a network drive and the data stream](docs/network.png)

### Folders and previews

![HOME with drives and folders, the network layer faintly behind it](docs/tree.png)
![Document folder with a PDF preview](docs/documents.png)
![Photo folder with an image preview](docs/preview.png)

### Dark mode

![Music player with spectrum and oscilloscope in dark mode](docs/music-dark.png)
![List view in dark mode](docs/list-dark.png)

## Features

- **Folder tree:** every folder opens as a new branch. Large folders are grouped, by artist for music and alphabetically otherwise.
- **List view:** switch any folder to a classic sortable list. The choice is remembered per folder.
- **Previews:** images, text, audio and video right next to the file.
- **Documents:** PDF, Word and PowerPoint page by page, Excel and CSV as a table with sheets. Works without Office and offline. PowerPoint is simplified, charts are shown as placeholders, and old `.doc` files as plain text.
- **Enhance:** scroll into a preview image and it breaks into blocks, gets scanned and comes back sharp.
- **Music and video:** built-in player with waveform seeking and a live spectrum or oscilloscope. Playback continues while you browse.
- **Search:** filters the open folder instantly and searches all subfolders, or every drive from HOME.
- **Network layer:** network drives, hosts and their shares live on a second layer behind your local drives. It shows faintly behind the branches, large, small or not at all. Click its center, use the layer switch or press Ctrl+E to change layers. In the settings you choose between diving in directly and a stack that tilts both layers into view, with your other tabs as sub-layers. Not available on Android.
- **Data stream:** CPU, memory, network traffic and the system event log scroll quietly in the background. All values are real, and it can be turned off in the settings. Not available on Android.
- **Long names:** shortened names scroll back and forth on hover until you have read them in full
- **Glitch and colour filter:** an optional short picture glitch now and then, and an optional teal tint for photos and videos. The tint only changes how they are shown, your files stay untouched.
- **Interface sounds:** quiet blips and glitches when you open folders, switch tabs or change layers. They step back while music plays, and the settings offer off, quiet and normal. All of them are generated by the program.
- **Tabs and pinned folders**
- **Light and dark mode**
- **English, German and Japanese**

## Your files

- **Delete is only a demo for now.** Entries disappear from the view, nothing is removed from disk.
- Copy, move and rename never overwrite anything.
- File-Pass sends nothing to the internet. On your local network it only asks hosts it finds there, or that your network drives point to, for their shares and response time. System values and events are only displayed, never stored or sent. The coffee cup in the settings opens a Ko-fi page in your browser, and only when you click it.
- Settings and recently opened files are stored in `%APPDATA%\File-Pass\einstellungen.json` on Windows and in `~/.config/File-Pass/einstellungen.json` on Linux.

## Controls

| Input | Action |
|---|---|
| Click | Open a folder, preview a file |
| Double-click | Open a file. Music and videos play in File-Pass, which can be changed in the settings |
| Right-click the open folder, "AS LIST" | Switch between tree and list |
| Right-click any other entry | Details and commands |
| Middle-click a folder | Open in a background tab |
| Ctrl+T, Ctrl+W, Ctrl+Tab, wheel over the tabs | New, close, switch tab |
| Drag a file onto a folder (tree view) | Copy or move |
| Drag a folder to the bottom right, "+ PIN" | Pin it. × only removes the shortcut |
| Hover a group | List its contents, click a name to jump there |
| Image or document preview: wheel, drag, double-click | Zoom, pan, full screen |
| Page Up, Page Down in a document | Previous, next page. Arrow keys work in full screen |
| Video: click, double-click, Space | Play or pause, full screen |
| Drag the background, wheel | Pan, zoom. If a mouse wheel is ever mistaken for a touchpad, set it to always zoom in the settings |
| Click an empty spot | Back one level |
| Touchpad: two fingers, pinch | Pan, zoom (also in the image preview). Ctrl+Plus/Minus zooms at the pointer |
| Ctrl+click, Space | Select several |
| Just type, Ctrl+F | Search |
| Ctrl+C, Ctrl+V | Copy, paste |
| Arrow keys, Enter | Navigate |
| Ctrl+E, click the center of the faint tree | Switch between local and network layer |
| Layer stack: click, Up/Down and Enter, Esc | Pick a layer, stay where you are |
| Ctrl+, | Settings |
| Esc, Backspace, mouse back button | Back |

## Linux

File-Pass also runs on Linux (tested target: x64 with GNOME). [Download the tar.gz](https://github.com/SikClashie/File-Pass/releases/latest/download/File-Pass-linux-x64.tar.gz), an untested build, and start it with:

```
tar xf File-Pass-linux-x64.tar.gz
./File-Pass-linux-x64/File-Pass
```

To build it yourself, see [Run from source](#run-from-source). The differences to Windows:

- **Drives** are `/` and everything mounted under `/media`, `/run/media` and `/mnt`.
- **Network drives** are mounted SMB, NFS and SSHFS shares. This part and the data stream have not been tested on Linux yet.
- **Hidden** means names starting with a dot.
- **Recent files** come from `~/.local/share/recently-used.xbel`, which most desktop programs share.
- **Thumbnails** come from the system thumbnail cache and the installed thumbnailers (`/usr/share/thumbnailers`), the same ones your file manager uses. Without a thumbnailer only JPG and PNG get a thumbnail.
- **Moving** between drives is refused, as on Windows: it would mean copying and then deleting, and File-Pass deletes nothing.
- Bahnschrift is a Windows font, so Linux falls back to Noto Sans.
- **Pinch to zoom** works directly in a Wayland session. Under X11 the touchpad gesture never reaches the program; there, File-Pass zooms on Ctrl+Plus / Ctrl+Minus at the pointer, and touchégg (preinstalled on Zorin OS, for example) can send those keys. Add this to `~/.config/touchegg/touchegg.conf`, inside `<touchégg>`:

  ```xml
  <application name="file-pass">
    <gesture type="PINCH" fingers="2" direction="IN">
      <action type="SEND_KEYS"><repeat>true</repeat><modifiers>Control_L</modifiers><keys>KP_Subtract</keys><decreaseKeys>KP_Add</decreaseKeys></action>
    </gesture>
    <gesture type="PINCH" fingers="2" direction="OUT">
      <action type="SEND_KEYS"><repeat>true</repeat><modifiers>Control_L</modifiers><keys>KP_Add</keys><decreaseKeys>KP_Subtract</decreaseKeys></action>
    </gesture>
  </application>
  ```

## Android (tablet test build)

There is an Android version for trying the interface on a tablet. [Download the APK](https://github.com/SikClashie/File-Pass/releases/latest/download/File-Pass-android-test.apk), an untested, debug-signed build, and open it on the tablet. Android asks whether to allow installing from this source. If it reports a conflict with an installed version, uninstall that one first. You can also [build it yourself](#build). It is the same interface (`src/index.html`, `app.js`, `style.css`, `sprache.js`), shown in a WebView. Only the part that `src/main.js` does under Electron is written again for Android, in Java under `android/`.

**How it works**

- `src/android.js` provides the same `window.api` as `src/preload.js`, but talks to the app through a JavaScript bridge (`Bruecke.java`). Under Electron the file does nothing.
- File access (`Dateien.java`) follows the same rules as `main.js`: copy, move and rename never overwrite anything, a move is only a rename, and nothing is deleted. The only file it removes is its own unfinished copy when a copy is cancelled.
- Thumbnails and media come from `https://appassets.androidplatform.net/dm/…` instead of `dm://` (`Lieferant.java`). Thumbnails use the system's own decoders: photos including HEIC and many RAW formats, video frames, PDF pages.
- "Open" hands the file to another app through a read-only content provider (`Teilen.java`). "File manager" opens the system Files app at that folder.
- The app runs without the status and navigation bars. A swipe from the edge brings them back for a moment.
- Full screen for images and videos is done by the app (`api.full`), because the WebView's own fullscreen API does not work for this layout.
- On touch-only devices the `:hover` rules are removed at startup, because the WebView keeps a tapped button in its hover state.
- The app asks for the display's highest refresh rate. Whether it gets it is up to the system: on Xiaomi/HyperOS the refresh-rate setting in the display settings caps it.
- Document previews (PDF, Word, Excel, PowerPoint) run in the WebView exactly as on the desktop. The PDF fonts and character maps come from `/dm/lib/…` instead of `dm://lib/`.
- No external libraries in the Java part and no network access. The interface files are copied from `src/` on every build, so there is only one copy to maintain.

**Storage**

- Instead of drives, HOME shows internal storage, the SD card and USB sticks, named as Android names them.
- File-Pass is a file manager, so on Android 11 and newer it asks for "All files access" (`MANAGE_EXTERNAL_STORAGE`). On Android 8 to 10 it asks for the normal storage permission. `Android/data` and `Android/obb` stay closed, as for every app.
- Recent files are the ones opened in File-Pass, because Android has no shared list. Settings are stored inside the app.
- Moving between internal storage and the SD card is refused, as between drives on Windows.

**Touch**

| Input | Action |
|---|---|
| Tap | Open a folder, preview a file |
| Tap empty space | Back: closes the panel or the open folder |
| Double-tap | Open a file (in an image preview: full screen) |
| Long press | Same as right-click: details and commands, or "AS LIST" on the open folder |
| Long press, then drag | Drag a file or folder onto another folder: copy or move |
| One finger | Pan |
| Two fingers | Pinch to zoom and pan, also in the image preview |
| Long press a pinned folder or a tab | Shows × to remove it |
| SELECT in the details panel | Start selecting several. After that every tap selects |
| Back button | Like Esc: closes the panel, then goes back folder by folder |

Touches are shown on screen: a ring spreads out from each tap, a swipe with one finger leaves a fading trail instead, a ring fills up during a long press, and two fingers are joined by a line that also shows how far each finger has moved. On devices used mainly by finger (`pointer: coarse`), tabs, the bottom bar and the buttons are larger.

The same gestures also work with a touchscreen on Windows and Linux.

### Build

Needs JDK 17 and the Android SDK (platform 35 and build tools). The simplest way is Android Studio: open the `android` folder and choose *Build > Build APK(s)*. From the command line (Gradle downloads itself through `gradlew`):

```
cd android
echo "sdk.dir=$HOME/Android/Sdk" > local.properties   # once, or set ANDROID_HOME
JAVA_HOME=/path/to/jdk-17 ./gradlew assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. Install it with `adb install -r` or copy it to the tablet. Android 8.0 or newer is required.

## Run from source

Requires Windows 10 or 11 or Linux, and Node.js.

```
npm install
npm start
```

`npm run build` writes the finished program to `programm/File-Pass-win32-x64/File-Pass.exe`, `npm run build:linux` to `programm/File-Pass-linux-x64/File-Pass`.

| File | Contents |
|---|---|
| `src/main.js` | File access |
| `src/app.js` | Tree, panels and input |
| `src/ebenen.js` | Network layer and data stream |
| `src/klang.js` | Interface sounds |
| `src/stoerung.js` | Glitch effect |
| `src/system.js` | Hosts, shares, system values, event log |
| `src/akten.js`, `src/akten-worker.js` | Document previews |
| `src/style.css` | Panels and frame |
| `src/sprache.js` | Translations |
| `src/android.js` | `window.api` for Android, see [Android](#android-tablet-test-build) |
| `android/` | Android app: WebView, file access, thumbnails |
| `test/drive.js` | Drives the real program with generated files: `npx electron test/drive.js <output folder> 1500x900 <part>`, parts are listed at the top of the file |

Code comments are in German.

## License

[MIT](LICENSE). You may use, change and share File-Pass, including commercially, as long as you keep the copyright and license notice.

Bundled libraries in `src/lib`, each with its license file: [PDF.js](https://github.com/mozilla/pdf.js) (Apache 2.0), [SheetJS](https://sheetjs.com) (Apache 2.0), [docx-preview](https://github.com/VolodymyrBaydalka/docxjs) (Apache 2.0), [JSZip](https://stuk.github.io/jszip/) (MIT).

If you use File-Pass or parts of it in your own project, I would be happy about a visible mention, for example "Based on File-Pass by SikClashie" with a link to this page. This is a friendly request, not a condition of the license.

This is an unofficial fan project, not affiliated with the rights holders of *Psycho-Pass*. It contains no images or audio from the series.

## Support

If you like File-Pass, you can buy me a coffee: [ko-fi.com/clashie](https://ko-fi.com/clashie)
