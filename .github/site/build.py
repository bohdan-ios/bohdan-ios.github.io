#!/usr/bin/env python3
"""Copy public website files only and rewrite URLs for the VPS."""
import argparse
import os
import pathlib
import re
import shutil
import subprocess
import tempfile

DOMAINS = {
    "bohdanios": "bohdanios.com",
    "languageflag": "languageflag.bohdanios.com",
    "quickopenapp": "quickopenapp.bohdanios.com",
    "scrcpy": "scrcpy.bohdanios.com",
}
URLS = {
    "https://bohdan-ios.github.io/languageflag-website/": "https://languageflag.bohdanios.com/",
    "https://bohdan-ios.github.io/scrcpy-command-generator/": "https://scrcpy.bohdanios.com/",
    "https://bohdan-ios.github.io/": "https://bohdanios.com/",
    "https://your-domain.com/": "https://languageflag.bohdanios.com/",
}
ALLOW = {
    "bohdanios": ["index.html", "styles.css", "script.js", "bug-squasher.js", "flappy-swift.js", "swift-runner.js", "particle-bird.js", "favicon.svg", "assets", "languageflag"],
    "languageflag": ["index.html", "styles.css", "main.js", "app-icon.png", "macos-wallpaper.png", "flags"],
    "quickopenapp": ["index.html", "styles.css", "app-icon.png"],
    "scrcpy": ["index.html"],
}
EXTS = {".html", ".css", ".js", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".ico", ".gif", ".woff", ".woff2", ".avif"}

def copy_public(p, target):
    if p.is_symlink():
        raise RuntimeError(f"Unexpected symlink: {p}")
    if p.is_dir():
        target.mkdir(parents=True, exist_ok=True)
        for child in p.iterdir():
            if not child.name.startswith("."):
                copy_public(child, target / child.name)
    elif p.suffix.lower() in EXTS:
        shutil.copy2(p, target)

def build(site, source, output, cdn):
    source, output = source.resolve(), output.resolve()
    if source == output or source in output.parents or output in source.parents or output.exists():
        raise RuntimeError(f"Output must be a new directory outside the source: {output}")
    output.mkdir(parents=True)
    for path in ALLOW[site]:
        p = source / path
        if not p.exists():
            raise RuntimeError(f"Missing required asset: {p}")
        copy_public(p, output / path)
    for path in output.rglob("*"):
        if path.suffix.lower() in (".html", ".js", ".css"):
            text = path.read_text(encoding="utf-8")
            for old, new in URLS.items():
                text = text.replace(old, new)
            if site == "bohdanios" and path == output / "index.html":
                # Both desktop and mobile entries were disabled; link to the actual landing page.
                pattern = r'<button class="dock-icon disabled" data-tooltip="QuickOpenApp \(Coming Soon\)"\s+aria-label="QuickOpenApp — coming soon" aria-disabled="true">([\s\S]*?)</button>'
                text, n = re.subn(pattern, r'<a class="dock-icon" data-tooltip="QuickOpenApp" aria-label="Visit QuickOpenApp website" href="https://quickopenapp.bohdanios.com/">\1</a>', text)
                if n != 1 and "https://quickopenapp.bohdanios.com/" not in text:
                    raise RuntimeError("QuickOpenApp desktop link not found")
                pattern = r'<div class="ios-app-icon disabled" aria-disabled="true">([\s\S]*?<span>QuickOpenApp</span>\s*)</div>'
                text = re.sub(pattern, r'<a class="ios-app-icon" href="https://quickopenapp.bohdanios.com/" aria-label="Visit QuickOpenApp website">\1</a>', text)
            path.write_text(text, encoding="utf-8")
    domain = DOMAINS[site]
    (output / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: https://{domain}/sitemap.xml\n")
    pages = sorted(path.parent.relative_to(output).as_posix() for path in output.rglob("index.html"))
    urls = "".join(f"<url><loc>https://{domain}/{page + '/' if page != '.' else ''}</loc></url>" for page in pages)
    (output / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
    # Serve local production CSS rather than Tailwind's development CDN.
    index = output / "index.html"
    html = index.read_text()
    if 'src="https://cdn.tailwindcss.com"' in html and not cdn:
        with tempfile.TemporaryDirectory() as tmp:
            input_css = pathlib.Path(tmp) / "input.css"
            input_css.write_text("@tailwind base;\n@tailwind components;\n@tailwind utilities;\n")
            cli = (["node", os.environ["TAILWIND_CLI"]] if os.environ.get("TAILWIND_CLI")
                   else ["npx", "--yes", "tailwindcss@3.4.17"])
            subprocess.run(cli + ["-i", str(input_css), "-o", "tailwind.css",
                                  "--content", "./**/*.{html,js}", "--minify"],
                           cwd=output, check=True)
        html = re.sub(r'<link rel="preconnect" href="https://cdn.tailwindcss.com">\s*', "", html)
        html = html.replace('<script src="https://cdn.tailwindcss.com"></script>', '<link rel="stylesheet" href="tailwind.css">')
    if site == "languageflag":
        html = html.replace('href="/sitemap.xml"', 'href="sitemap.xml"')
    if site == "scrcpy" and not (output / "og-image.png").exists():
        html = re.sub(r' *<meta property="og:image" [^>]*og-image\.png"\s*/?>\n', '', html)
    # Marker lets migration verify the correct domain before deleting WordPress.
    html = html.replace("</head>", f'<meta name="racknerd-site" content="{site}">\n</head>', 1)
    index.write_text(html)
    print(f"Built {domain}: {sum(p.stat().st_size for p in output.rglob('*') if p.is_file()):,} bytes")

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("site", choices=DOMAINS)
    p.add_argument("source", type=pathlib.Path)
    p.add_argument("output", type=pathlib.Path)
    p.add_argument("--keep-cdn", action="store_true", help="Offline testing only; retain Tailwind CDN.")
    a = p.parse_args()
    build(a.site, a.source, a.output, a.keep_cdn)
