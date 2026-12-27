# File-Pass

A file manager for Windows and Linux that draws your folders as a growing tree of branches. Its look is based on the user interface of the PCs in the anime *Psycho-Pass*.

It is made for anyone who would like a different UI experience for a change, and for fans of sci-fi and cyberpunk.

> **This is a UI experiment, not a complete file manager.** Browsing, previews, search, copying, moving and renaming work on your real files. Other things are missing or simplified, for example deleting is only a demo. Keep your regular file manager around for everything else.

![Folder tree with a text preview](docs/tree.png)
![Photo folder with an image preview](docs/preview.png)
![List view in dark mode](docs/list-dark.png)

## Download

Get the zip from [Releases](https://github.com/SikClashie/File-Pass/releases), extract it and start `File-Pass.exe`. Requires 64-bit Windows 10 or 11. The program is not code-signed, so Windows may ask for confirmation on first launch.

## Features

- **Folder tree:** every folder opens as a new branch. Large folders are grouped, by artist for music and alphabetically otherwise.
- **List view:** switch any folder to a classic sortable list. The choice is remembered per folder.
- **Previews:** images, text, audio and video right next to the file.
- **Documents:** PDF, Word and PowerPoint page by page, Excel and CSV as a table with sheets. Works without Office and offline. PowerPoint is simplified, charts are shown as placeholders, and old `.doc` files as plain text.
- **Enhance:** scroll into a preview image and it breaks into blocks, gets scanned and comes back sharp.
- **Music and video:** built-in player with waveform seeking and a live spectrum or oscilloscope. Playback continues while you browse.
- **Search:** filters the open folder instantly and searches all subfolders, or every drive from HOME.
- **Tabs and pinned folders**
- **Light and dark mode**
- **English, German and Japanese**

## Your files

- **Delete is only a demo for now.** Entries disappear from the view, nothing is removed from disk.
- Copy, move and rename never overwrite anything.
- File-Pass sends nothing over the network. The coffee cup in the settings opens a Ko-fi page in your browser, and only when you click it.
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
| Drag the background, wheel | Pan, zoom |
| Touchpad: two fingers, pinch | Pan, zoom (also in the image preview). Ctrl+Plus/Minus zooms at the pointer |
| Ctrl+click, Space | Select several |
| Just type, Ctrl+F | Search |
| Ctrl+C, Ctrl+V | Copy, paste |
| Arrow keys, Enter | Navigate |
| Ctrl+, | Settings |
| Esc, Backspace, mouse back button | Back |

## Linux

File-Pass also runs on Linux (tested target: x64 with GNOME). The differences:

- **Drives** are `/` and everything mounted under `/media`, `/run/media` and `/mnt`.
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

`npm run build:linux` writes the program to `programm/File-Pass-linux-x64/File-Pass`.

## Run from source

Requires Windows 10 or 11 or Linux, and Node.js.

```
npm install
npm start
```

`npm run build` writes the finished program to `programm/File-Pass-win32-x64/File-Pass.exe`.

| File | Contents |
|---|---|
| `src/main.js` | File access |
| `src/app.js` | Tree, panels and input |
| `src/akten.js`, `src/akten-worker.js` | Document previews |
| `src/style.css` | Panels and frame |
| `src/sprache.js` | Translations |
| `test/drive.js` | Drives the real program with generated files: `npx electron test/drive.js <output folder> 1500x900 <part>`, parts are listed at the top of the file |

Code comments are in German.

## License

[MIT](LICENSE). You may use, change and share File-Pass, including commercially, as long as you keep the copyright and license notice.

Bundled libraries in `src/lib`, each with its license file: [PDF.js](https://github.com/mozilla/pdf.js) (Apache 2.0), [SheetJS](https://sheetjs.com) (Apache 2.0), [docx-preview](https://github.com/VolodymyrBaydalka/docxjs) (Apache 2.0), [JSZip](https://stuk.github.io/jszip/) (MIT).

If you use File-Pass or parts of it in your own project, I would be happy about a visible mention, for example "Based on File-Pass by SikClashie" with a link to this page. This is a friendly request, not a condition of the license.

This is an unofficial fan project, not affiliated with the rights holders of *Psycho-Pass*. It contains no images or audio from the series.

## Support

If you like File-Pass, you can buy me a coffee: [ko-fi.com/clashie](https://ko-fi.com/clashie)
