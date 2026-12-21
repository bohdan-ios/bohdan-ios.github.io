"""Build one site in an empty directory and encode only its public files."""
import base64
import json
import os
from pathlib import Path
import sys
from build import build, DOMAINS
from version_assets import version_assets

site, source = sys.argv[1:]
root = Path(os.environ['RUNNER_TEMP'])
output = root / 'public'
if site in ('languageflag', 'scrcpy'):
    os.environ['TAILWIND_CLI'] = str(Path(__file__).resolve().parent / 'node_modules/tailwindcss/lib/cli.js')
build(site, Path(source), output, False)
html = (output / 'index.html').read_text()
if ('rel="canonical" href="https://' + DOMAINS[site] + '/"') not in html:
    raise ValueError('Wrong canonical URL')
if any(x in html for x in ('cdn.tailwindcss.com', 'bohdan-ios.github.io', 'your-domain.com')):
    raise ValueError('Unconverted development URL')
version_assets(output)
files = {
    path.relative_to(output).as_posix(): base64.b64encode(path.read_bytes()).decode('ascii')
    for path in sorted(output.rglob('*')) if path.is_file()
}
(root / 'site.json').write_text(json.dumps(files, separators=(',', ':')))
