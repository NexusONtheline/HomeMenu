# HomeMenu

🇪🇸 [Leer en español](README.es.md)

A console-style home menu for **Ryujinx** on Linux. Pick a game with your controller and it launches fullscreen. When you close the game, you're back in the menu.

Not affiliated with Nintendo or the Ryujinx project. HomeMenu doesn't include or download any games, keys or firmware. It only shows the games you already added to Ryujinx.

**[⬇ Download the latest AppImage](https://github.com/NexusONtheline/HomeMenu/releases/latest)** · 🎬 The promo video is attached to the release.

| Classic | Glass |
|---|---|
| ![Classic layout](docs/classic.jpg) | ![Glass layout](docs/glass.jpg) |
| **Big art** | **Theme editor** |
| ![Big art layout](docs/art.jpg) | ![Theme editor](docs/editor.jpg) |

## Features

- **3 layouts:** *Classic* (the familiar row of tiles with round buttons), *Glass* (sidebar, info panel and folders) and *Big art* (the selected game's artwork fills the screen).
- **8 ready-made themes** and a **theme editor**. You can change the layout, light/dark mode, highlight color, background, tile size, text size, corners and glass blur, and save your own themes.
- **Custom backgrounds:** gradients, the selected game's art, or your own image.
- **Widgets you can move anywhere:** user, clock, date, battery, internet, controller, total play time, last played, a note and button hints.
- **Favorites and folders.** Press **X** on a game to add it to either.
- **New game animation:** when you add a game in Ryujinx, it shows up in HomeMenu as a game card that spins in, with a "NEW" tag until you select it (can be turned off in Settings).
- **Controller-first:** works with Xbox, PlayStation and Nintendo controllers, and you can swap A/B for Nintendo layouts. Keyboard and mouse work too.
- **Home/Guide button closes the game** and brings you back to the menu.
- **Game art and names** come automatically from the Title ID. It reads the ID from inside the NSP, so it works even if the file has no `[TitleID]` in its name.
- **English and Spanish.**
- **Optional "console mode":** start HomeMenu automatically when you log in.

## Requirements

- Linux x86_64
- [Ryujinx](https://ryujinx.app) (Ryubing) set up with your own keys/firmware, opened at least once and with your game folders added. A native install, an AppImage or the Flatpak all work.
- An internet connection the first time, to download game art (it's cached afterwards).

## Install

1. Download `HomeMenu-x.y.z-x86_64.AppImage`.
2. Make it executable: right click → Properties → *Allow executing*, or run `chmod +x HomeMenu-*.AppImage`.
3. Double-click it.

If Ryujinx or your games aren't found, open **⚙ Settings**. From there you can pick the Ryujinx program, its data folder or extra game folders.

## Controls

| Controller | Keyboard | Action |
|---|---|---|
| A | Enter | Play / OK |
| B | Esc | Back |
| X | X | Game options (favorite, folders) |
| Y | Y | All games |
| LB / RB | Q / E | Switch tabs in *All games* |
| Home / Guide | — | While playing: close the game and return |
| — | F11 | Toggle fullscreen |

Right-clicking a game also opens its options.

## Troubleshooting

**The AppImage doesn't start (Ubuntu 22.04+ and similar).** Install FUSE 2: `sudo apt install libfuse2t64` (or `libfuse2`).

**"The SUID sandbox helper binary was found, but is not configured correctly"** (Ubuntu 24.04+). Run it with `--no-sandbox`:
```
./HomeMenu-*.AppImage --no-sandbox
```

**The Home/Guide button doesn't close the game.** HomeMenu needs permission to read controllers. Settings → Controller shows whether it works. To fix it:
```
sudo usermod -aG input $USER
```
Then log out and back in. Closing the Ryujinx window always works too.

**Ryujinx asks to update and then closes (Arch/CachyOS).** If you installed Ryujinx from the AUR (`ryujinx-bin`), its built-in updater can't write to system folders. Update it with your package manager instead (`paru -Syu` / `yay -Syu`) once the AUR has the new version. HomeMenu keeps working across Ryujinx updates.

**A Nintendo controller's A button acts as "Back".** Settings → Controller → *Confirm button* → *Right (Nintendo)*.

**Steam Deck:** in Desktop Mode, add the AppImage to Steam as a *Non-Steam Game*. You can then launch it from Game Mode.

## Where things are saved

- Settings, themes, folders: `~/.config/menu-switch/config.json`
- Your backgrounds: `~/.local/share/menu-switch/fondos/`
- Art cache: `~/.cache/menu-switch/`

## Build from source

```
npm install
npm start          # run
npm run dist       # build the AppImage into dist/
```

## How it was made

I'm not a professional developer. I came up with the idea and the design, tested everything on my own setup and decided what to change. The code was written with the help of an AI (Claude). The promo video and its music were also generated with code.

## License

MIT
