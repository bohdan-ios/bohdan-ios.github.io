"""Add a content revision to local assets in the final static build."""
import hashlib
import re

# Preserve external links, social preview URLs and fragment-only SVG references.
ASSET = re.compile(
    r"""(?P<prefix>\b(?:href|src|poster)\s*=\s*["']|\burl\(\s*["']?)"""
    r"""(?P<path>(?!//)[\w./-]+\.(?:css|js|png|webp|jpe?g|gif|avif|ico|svg|woff2?))"""
    r"""(?:\?v=\d+)?(?=["')#])""", re.I,
)


def version_assets(directory):
    root = directory.resolve()
    # Hash stylesheets and scripts only after revising URLs inside them.
    for pattern in ("*.css", "*.js", "*.html"):
        for path in root.rglob(pattern):
            def replace(match):
                url = match["path"]
                base = root if url.startswith("/") else path.parent
                asset = (base / url.lstrip("/")).resolve()
                if root not in asset.parents or not asset.is_file():
                    raise ValueError(f"Invalid asset {url} in {path.relative_to(root)}")
                rev = hashlib.sha256(asset.read_bytes()).hexdigest()[:12]
                return f'{match["prefix"]}{url}?rev={rev}'

            original = path.read_text(encoding="utf-8")
            updated = ASSET.sub(replace, original)
            if updated != original:
                path.write_text(updated, encoding="utf-8")
