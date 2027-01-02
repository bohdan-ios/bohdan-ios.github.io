# Bohdan Bochkovskyi · iOS and macOS portfolio

[Open the desktop](https://bohdanios.com/) · [Read my CV](https://bohdanios.com/cv/) · [GitHub profile](https://github.com/bohdan-ios)

[![Bohdan Bochkovskyi’s portfolio with a macOS landscape and app icons](assets/bohdan-portfolio.jpg)](https://bohdanios.com/)

My portfolio works like a Mac desktop. Open a window from the Dock or press <kbd>⌘</kbd> + <kbd>K</kbd> (or <kbd>Ctrl</kbd> + <kbd>K</kbd>) to search with Spotlight. On a phone, tap an icon on the home screen.

## Projects

- [LanguageFlag](https://languageflag.bohdanios.com/) shows the active keyboard layout when you switch languages. [Swift source](https://github.com/bohdan-ios/LanguageFlag)
- [QuickOpenApp](https://quickopenapp.bohdanios.com/) opens a ring of apps around the pointer. [Demo and design](https://github.com/bohdan-ios/QuickOpenApp-Showcase)
- [UnitDial](https://unitdial.bohdanios.com/) converts measurements in both directions and shows how far a value is above or below a limit.
- [scrcpy Command Generator](https://scrcpy.bohdanios.com/) turns mirroring and recording options into a terminal command. [Source and examples](https://github.com/bohdan-ios/scrcpy-command-generator)

## Run locally

From the repository root, start a static server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the desktop](http://127.0.0.1:8000/) or [the CV](http://127.0.0.1:8000/cv/). The site uses HTML, CSS, and JavaScript. You can run the puzzle tests with Node.js.

```sh
node --test tests/escape.test.cjs
```

## Source guide

- [Desktop markup](index.html) and [window controls](assets/desktop.js)
- [Game and dialog handling](script.js)
- [Printable CV](cv/index.html)
- [Production build](.github/site/build.py) and [asset versioning](.github/site/version_assets.py)
