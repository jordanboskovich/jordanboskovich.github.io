"""Edit the words on the site by clicking them.

Usage (from the repo root): python3 tools/edit_site.py
Then click any text in the browser window that opens. Changes are saved to
content/site.json and the pages are rebuilt straight away. Nothing is
published until you commit and push. Press Ctrl+C to stop.

Runs on this computer only."""
import html, json, os, sys, threading, webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_pages as site

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8010
HOSTS = {f"localhost:{PORT}", f"127.0.0.1:{PORT}"}
LOCK = threading.Lock()
PAGES = [("index.html", "Home", "home"), ("work/research.html", "Wireless Institute", "research"),
         ("work/kickstart.html", "Kickstart", "kickstart"), ("work/sibc.html", "SIBC", "sibc"),
         ("work/technical.html", "Technical", "technical"), ("work/odl.html", "ODL", "odl"),
         ("about.html", "About", "personal")]
HEADINGS = {"site": "Used everywhere", "shared": "Used on every project page", "not_found": "Page-not-found page",
            **{key: name for _, name, key in PAGES}}


def set_text(key, value):
    parts = key.split(".")
    node = site.get(".".join(parts[:-1])) if len(parts) > 1 else site.DATA
    last = int(parts[-1]) if isinstance(node, list) else parts[-1]
    if not isinstance(node[last], str):
        raise KeyError(key)
    node[last] = value


def save():
    tmp = site.CONTENT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(site.DATA, f, ensure_ascii=False, indent=2)
        f.write("\n")
    os.replace(tmp, site.CONTENT)


def texts():
    return {k: {"raw": v, "html": site.rich(v), "todo": not site.filled(v)} for k, v in site.walk()}


def editor_tags(path):
    data = json.dumps({"texts": texts(), "pages": PAGES, "path": path}, ensure_ascii=False).replace("<", "\\u003c")
    return (f'<link rel="stylesheet" href="/tools/editor.css"><script>window.EDITOR = {data};</script>'
            '<script src="/tools/editor.js" defer></script>')


def all_text_page():
    """Every piece of text as a form, including the words you can't click"""
    out, section = "", None
    for key, value in site.walk():
        top = key.split(".")[0]
        if top != section:
            section = top
            out += f'<h2 id="{top}">{html.escape(HEADINGS.get(top, top))}</h2>'
        label = key.split(".", 1)[1].replace("_", " ").replace(".", " › ")
        out += (f'<label class="ed-row"><span>{html.escape(label)}</span>'
                f'<textarea data-key="{html.escape(key)}" rows="1">{html.escape(value)}</textarea></label>')
    return ('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>All text</title>'
            '<meta name="viewport" content="width=device-width, initial-scale=1"></head>'
            f'<body class="ed-all"><main><h1>All text</h1><p>Everything on the site, including the search descriptions, '
            f'image descriptions and machine text you can’t click on the pages. Changes save when you leave a box.</p>{out}</main>'
            f'{editor_tags("all-text")}</body></html>')


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=site.REPO, **k)

    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def reply(self, body, kind="text/html", status=200):
        body = body.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", kind + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?")[0].split("#")[0].lstrip("/") or "index.html"
        if self.headers.get("Host") not in HOSTS:
            return self.send_error(403)
        if path == "all-text":
            with LOCK:
                return self.reply(all_text_page())
        if path in site.FILES:
            with LOCK:
                page = site.render(path).replace("</body>", editor_tags(path) + "</body>")
            return self.reply(page)
        return super().do_GET()

    def do_POST(self):
        # only this editor's own pages may save
        if (self.path != "/save" or self.headers.get("Host") not in HOSTS
                or self.headers.get("Origin", "").split("://")[-1] not in HOSTS):
            return self.send_error(403)
        try:
            size = int(self.headers.get("Content-Length", 0))
            change = json.loads(self.rfile.read(size))
            key, value = change["key"], " ".join(change["value"].split())
            with LOCK:
                site.load()             # pick up edits made in the file itself
                set_text(key, value)
                save()
                site.build_all()
                body = json.dumps({"texts": texts()}, ensure_ascii=False)
        except (KeyError, IndexError, ValueError, TypeError, AttributeError) as e:
            return self.reply(json.dumps({"error": str(e)}), "application/json", 400)
        self.reply(body, "application/json")


if __name__ == "__main__":
    site.load()
    site.build_all()
    site.EDIT = True
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    url = f"http://localhost:{PORT}/"
    print(f"Editing the site at {url}\nClick any text to change it. Ctrl+C to stop.")
    threading.Timer(0.5, webbrowser.open, [url]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped. Your changes are in content/site.json and the pages. Commit and push to publish.")
