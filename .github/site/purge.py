"""Invalidate only this site's public pages. Assets use content revisions."""
import http.client
import json
import os
from pathlib import Path
import re
import sys
import time
from urllib.parse import quote


def urls(host, public):
    if not re.fullmatch(r"(?:(?:languageflag|quickopenapp|scrcpy)\.)?bohdanios\.com", host):
        raise ValueError("Unknown site")
    paths = {"robots.txt", "sitemap.xml"}
    for page in public.rglob("*.html"):
        name = page.relative_to(public).as_posix()
        paths.add(name)
        if page.name == "index.html":
            paths.add(name[:-len("index.html")])
    if "" not in paths:
        raise ValueError("Missing index.html")
    return [f"https://{host}/{quote(path)}" for path in sorted(paths)]


def purge(files, zone, token):
    if not zone and not token:
        print("Cloudflare purge is not configured. Checking the public release directly.")
        return
    if not re.fullmatch(r"[a-f0-9]{32}", zone) or not token:
        raise ValueError("Check CF_ZONE_ID and CF_PURGE_TOKEN")
    for start in range(0, len(files), 30):
        body = json.dumps({"files": files[start:start + 30]})
        for delay in (0, 3, 10, 20):
            time.sleep(delay)
            api = http.client.HTTPSConnection("api.cloudflare.com", timeout=15)
            try:
                api.request("POST", f"/client/v4/zones/{zone}/purge_cache", body,
                            {"Authorization": "Bearer " + token, "Content-Type": "application/json"})
                response = api.getresponse()
                if response.status == 200 and json.load(response).get("success") is True:
                    break
                if response.status != 429 and response.status < 500:
                    raise SystemExit(f"Cloudflare purge rejected (HTTP {response.status})")
            except (OSError, http.client.HTTPException):
                pass
            finally:
                api.close()
        else:
            raise SystemExit("Cloudflare purge failed after retries")
    print(f"Cloudflare purged {len(files)} public URLs")


if __name__ == "__main__":
    purge(urls(sys.argv[1], Path(os.environ["RUNNER_TEMP"]) / "public"),
          os.environ.get("CF_ZONE_ID", ""), os.environ.get("CF_PURGE_TOKEN", ""))
