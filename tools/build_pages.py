"""Build the site's pages from the words in content/site.json.

Usage (from the repo root): python3 tools/build_pages.py

- Writes about.html and work/*.html from the template in this file.
- Fills the words into index.html and 404.html in place. Those two are
  hand-made pages: any element with data-text="some.key" gets that text, so
  their layout can change freely as long as the data-text stays.
- Writes js/text.js, which js/clips.js reads for the home page machine.

Edit words in content/site.json (or with tools/edit_site.py), not in the HTML.
Text that starts with TODO, or is empty, is left off the published pages."""
import html, json, os, re
from urllib.parse import quote

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(REPO, "content", "site.json")
SITE = "https://jordanboskovich.github.io/"

DATA = {}
EDIT = False      # True while tools/edit_site.py is showing a page

# conveyor order (js/clips.js HERO_AUTOPLAY)
LINE = [
    ("research", "work/research.html"),
    ("kickstart", "work/kickstart.html"),
    ("sibc", "work/sibc.html"),
    ("technical", "work/technical.html"),
    ("odl", "work/odl.html"),
    ("personal", "about.html"),
]

# ---------- reading the words ----------

def load():
    global DATA
    with open(CONTENT, encoding="utf-8") as f:
        DATA = json.load(f)

def get(key):
    """The raw text at a dotted key, such as research.built.0.title"""
    node = DATA
    for part in key.split("."):
        node = node[int(part)] if isinstance(node, list) else node[part]
    return node

def filled(text):
    return bool(text.strip()) and not text.strip().upper().startswith("TODO")

def show(key):
    return EDIT or filled(get(key))

def esc(s): return html.escape(s, quote=False).replace('"', "&quot;")

def rich(text):
    """Escaped text, with [words](address) turned into links"""
    for name in ("email", "linkedin", "github"):
        text = text.replace("{" + name + "}", DATA["site"][name])
    def link(m):
        words, url = m.group(1), m.group(2)
        if not re.match(r"(https?://|mailto:)", url):
            return m.group(0)
        if url.startswith("mailto:"):
            return f'<a href="{url}">{words}</a>'
        return f'<a href="{url}" target="_blank" rel="noopener" aria-label="{words} (opens in a new tab)">{words}</a>'
    return re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", link, esc(text))

def el(tag, key, cls="", attrs=""):
    """An element holding one piece of text, or nothing if it isn't written yet"""
    if not show(key):
        return ""
    c = f' class="{cls}"' if cls else ""
    a = f" {attrs}" if attrs else ""
    return f'<{tag}{c}{a} data-text="{key}">{rich(get(key))}</{tag}>'

HOLD = '''<button class="frame-hold" type="button" aria-pressed="false" aria-label="Pause animation" hidden>
              <span class="hold-led" aria-hidden="true"></span><span class="hold-label" aria-hidden="true">Pause</span>
            </button>'''

def screen(P, scene, alt):
    return f'''<div class="frame-screen">
            <img src="{P}images/scenes/{scene}-1440.webp"
                 srcset="{P}images/scenes/{scene}-720.webp 720w, {P}images/scenes/{scene}-1440.webp 1440w"
                 sizes="(max-width: 899px) 100vw, 45vw"
                 width="1440" height="810" fetchpriority="high"
                 alt="{esc(alt)}">
            <video data-src="{P}video/scenes/{scene}.mp4" muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"></video>
            <span class="frame-glass" aria-hidden="true"></span>
          </div>'''

# ---------- frames: the only markup that differs between pages ----------

def frame_monitor(P, scene, alt):
    return f'''<figure class="scene-frame" data-frame="monitor">
        <div class="frame-body">
          {screen(P, scene, alt)}
          <!-- instrument panel: the trace and knobs are decoration; Hold is a
               real control (pauses the loop; js/scene.js shows it) -->
          <div class="frame-panel">
            <svg class="frame-trace" viewBox="0 0 80 40" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 34 L14 33 L20 32 L24 30 L27 24 L29 9 L31 22 L34 29 L40 31 L48 30 L52 27 L54 21 L56 28 L62 32 L80 33"/>
            </svg>
            <span class="control" aria-hidden="true"><span class="knob"></span><span class="knob-label">Freq</span></span>
            <span class="control" aria-hidden="true"><span class="knob knob-b"></span><span class="knob-label">Span</span></span>
            {HOLD}
          </div>
        </div>
      </figure>'''

def frame_laptop(P, scene, alt):
    return f'''<figure class="scene-frame" data-frame="laptop">
        <div class="frame-body">
          <!-- browser chrome: the three dots are decoration; the address
               links to the live site, and Hold is a real control (pauses the loop; js/scene.js shows it) -->
          <div class="frame-chrome">
            <span class="chrome-dots" aria-hidden="true"><span></span><span></span><span></span></span>
            <a class="chrome-url" href="https://kickstart-careers.com/" target="_blank" rel="noopener" aria-label="kickstart-careers.com (opens in a new tab)">https://<span>kickstart-careers</span>.com/</a>
            {HOLD}
          </div>
          {screen(P, scene, alt)}
        </div>
        <span class="frame-base" aria-hidden="true"></span>
      </figure>'''

def frame_projector(P, scene, alt):
    return f'''<figure class="scene-frame" data-frame="projector">
        <div class="frame-body">
          <span class="frame-roller" aria-hidden="true"></span>
          <div class="frame-sheet">
            {screen(P, scene, alt)}
          </div>
          <span class="frame-slat" aria-hidden="true"></span>
          <!-- the pull cord's ring is the Hold control (js/scene.js shows it) -->
          <div class="frame-cord">
            {HOLD}
          </div>
        </div>
      </figure>'''

def frame_night_window(P, scene, alt):
    return f'''<figure class="scene-frame" data-frame="night-window">
        <div class="frame-body">
          <div class="frame-casing">
            {screen(P, scene, alt)}
            <span class="casing-lock" aria-hidden="true"></span>
          </div>
          <!-- the sill's front: a brass switch is the Hold control (js/scene.js shows it) -->
          <div class="frame-sill">
            {HOLD}
          </div>
        </div>
      </figure>'''

def frame_kanban(P, scene, alt):
    return f'''<figure class="scene-frame" data-frame="kanban">
        <div class="frame-body">
          <!-- a task header like a project tool's: the step advances with the
               loop (js/scene.js). Static "Done" without JS, when paused or
               under reduced motion. Decorative; the figcaption says it. -->
          <div class="task-head" data-step="done" aria-hidden="true">
            <span class="task-check"><svg viewBox="0 0 16 16"><path d="M4 8.4l2.6 2.6L12 5.4"/></svg><span class="task-burst"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></span>
            {el("span", "odl.task_name", "task-name")}
            <ol class="task-track">
              <li data-step="todo">To do</li>
              <li data-step="doing">In progress</li>
              <li data-step="done">Done</li>
            </ol>
          </div>
          <div class="frame-card">
            <span class="card-tape" aria-hidden="true"></span><span class="card-tape" aria-hidden="true"></span>
            {screen(P, scene, alt)}
          </div>
          <!-- the marker tray: a sticky note in it is the Hold control (js/scene.js shows it) -->
          <div class="board-tray">
            <span class="tray-marker" aria-hidden="true"></span>
            {HOLD}
          </div>
        </div>
        <figcaption class="visually-hidden">A task card for this project, {esc(get("odl.task_name"))}, marked done.</figcaption>
      </figure>'''

def frame_curtain_window(P, scene, alt):
    return f'''<figure class="scene-frame" data-frame="curtain-window">
        <div class="frame-body">
          <div class="frame-casing">
            <span class="curtain-rod" aria-hidden="true"></span>
            {screen(P, scene, alt)}
            <span class="curtain curtain-l" aria-hidden="true"></span><span class="curtain curtain-r" aria-hidden="true"></span>
          </div>
          <!-- the sill: a stitched fabric tag on it is the Hold control (js/scene.js shows it) -->
          <div class="frame-sill">
            <span class="sill-yarn" aria-hidden="true"></span>
            {HOLD}
          </div>
        </div>
      </figure>'''

FRAMES = {"curtain-window": frame_curtain_window, "monitor": frame_monitor, "laptop": frame_laptop, "projector": frame_projector,
          "night-window": frame_night_window, "kanban": frame_kanban}

# ---------- per-page settings that are not words ----------

PAGES = {
  "research": dict(frame="monitor",
      built_photos={
          1: dict(file="research-keyfob", widths=(640,), size=(640, 480)),
          2: dict(file="research-raytracing", widths=(640,), size=(640, 496)),
      },
      bands=[
          dict(row_h=24, rows=[
              [dict(file="research-stadium", widths=(640, 1200), size=(1200, 675)),
               dict(file="research-whiteboard", widths=(480, 960), size=(960, 1179))],
          ]),
      ]),
  # photos: files in images/photos, in the order of "photos" in content/site.json.
  # The first is shown large, the rest in pairs. own_border: the picture already
  # shows its own white card, like a Polaroid, so it gets no second one.
  "kickstart": dict(frame="laptop", photos=[
      dict(file="kickstart-team", widths=(640, 1200), size=(1200, 900)),
      dict(file="kickstart-polaroid", widths=(640,), size=(640, 766), own_border=True),
      dict(file="kickstart-sign", widths=(640,), size=(640, 853)),
  ]),
  "sibc": dict(frame="projector",
      built_photos={
          0: dict(file="sibc-amazon", widths=(640,), size=(640, 779)),
      },
      bands=[
          dict(row_h=24, rows=[
              [dict(file="sibc-amazon-boston", widths=(640, 1200), size=(1200, 900)),
               dict(file="sibc-mckinsey", widths=(640, 1200), size=(1200, 900))],
          ]),
      ]),
  # built_photos: a real photo in the spot beside "What I built" item n (it must
  # show that item); the words are that item's caption and image_description.
  # bands: rows of photos across the full page width, after Results, in the
  # order of "bands" in content/site.json. A row's photos share one height,
  # so each takes width in proportion to its shape.
  # documents: {n: file} makes document n a download from the repo instead
  # of an "Ask me for it" email; the words stay in content/site.json.
  "technical": dict(frame="night-window",
      documents={0: "files/langmuir-probe-poster.pdf"},
      built_photos={
          0: dict(file="technical-bot", widths=(640,), size=(640, 853)),
          1: dict(file="technical-probe", widths=(640,), size=(640, 853)),
      },
      bands=[
          [dict(file="technical-meeting", widths=(480, 960), size=(960, 1440)),
           dict(file="technical-pit", widths=(640, 1200), size=(1200, 900)),
           dict(file="technical-team", widths=(640, 1200), size=(1200, 900))],
          [dict(file="technical-chamber", widths=(480, 960), size=(960, 1280)),
           dict(file="technical-probe-red", widths=(480, 960), size=(960, 1280)),
           dict(file="technical-poster", widths=(480, 960), size=(960, 1224))],
      ]),
  # src: a file to use as is (no widths), like the drawn SVG illustrations ODL
  # has in place of photos.
  "odl": dict(frame="kanban",
      built_photos={
          0: dict(src="images/illustrations/odl-sync.svg", size=(640, 480)),
          1: dict(src="images/illustrations/odl-capacity.svg", size=(640, 480)),
      }),
  # side: the photo bands take the left column only, their prints overlapping
  # in a pile, and courses sit beside them in the right column.
  "personal": dict(frame="curtain-window", problem_id="story", built_id="off-clock", details_label="About details",
      side=True,
      built_photos={
          0: dict(file="about-coffee-equator", widths=(640,), size=(640, 853)),
          1: dict(file="about-crochet-frogs", widths=(640,), size=(640, 853)),
          2: dict(file="about-volleyball-set", widths=(640,), size=(640, 853)),
      },
      # bands in the order of the items above: coffee, crochet, volleyball
      bands=[
          dict(row_h=19, rows=[
              [dict(file="about-salted-butter", widths=(480, 960), size=(960, 1280)),
               dict(file="about-stockyard", widths=(640, 1200), size=(1200, 900)),
               dict(file="about-orbit", widths=(480, 960), size=(960, 1280)),
               dict(file="about-better-buzz", widths=(480, 960), size=(960, 1280))],
          ]),
          dict(row_h=19, rows=[
              [dict(file="about-charmander", widths=(480, 960), size=(960, 1280)),
               dict(file="about-hello-kitty", widths=(480, 960), size=(960, 1280))],
              [dict(file="about-strawberry-bag", widths=(480, 960), size=(960, 1280)),
               dict(file="about-totes", widths=(480, 960), size=(960, 1280)),
               dict(file="about-swiss-bag", widths=(480, 960), size=(960, 1280))],
          ]),
          dict(row_h=19, rows=[
              [dict(file="about-volleyball-high-five", widths=(480, 960), size=(960, 1440)),
               dict(file="about-volleyball-team", widths=(480, 960), size=(960, 1440))],
          ]),
      ]),
}

def build(slug):
    d = PAGES[slug]
    c = DATA[slug]
    K = slug + "."
    EMAIL, LINKEDIN, GITHUB, NAME = (esc(DATA["site"][k]) for k in ("email", "linkedin", "github", "name"))
    title = c["name"]
    meta, alt = c["search_description"], c["image_description"]
    idx = [s for s, _ in LINE].index(slug)
    path = LINE[idx][1]
    root = path.count("/") == 0           # about.html lives at the root
    P = "" if root else "../"
    W = "work/" if root else ""          # prefix for sibling project pages
    def href(i):
        s, p = LINE[i]
        if root: return p
        return "../about.html" if s == "personal" else p.split("/")[1]
    nxt = (idx + 1) % 6
    prv = idx - 1
    current_nav = "about" if slug == "personal" else "work"

    menu = f'''<li><a href="{P or './'}#work"{' aria-current="true"' if current_nav == "work" else ""}>Work</a></li>
      <li><a href="{P}about.html"{' aria-current="page"' if current_nav == "about" else ""}>About</a></li>
      <li><a href="{P}resume.pdf" target="_blank" rel="noopener" aria-label="Résumé (opens in a new tab)">Résumé</a></li>
      <li><a href="mailto:{EMAIL}">Email</a></li>'''

    prints = ""
    for n, item in enumerate(c["built"]):
        k = f"{K}built.{n}."
        more = "\n              " + el("p", k + "more") if "more" in item and show(k + "more") else ""
        # an item with a caption has a photo spot beside it; without one it is just text
        bp = d.get("built_photos", {}).get(n)
        picture = f'''<div class="print-photo" aria-hidden="true">{el("span", "shared.photo_placeholder")}</div>''' if not bp else \
            f'''<img src="{P}{bp['src'] if 'src' in bp else f"images/photos/{bp['file']}-{bp['widths'][-1]}.webp"}" width="{bp["size"][0]}" height="{bp["size"][1]}" alt="{esc(item["image_description"])}" loading="lazy" decoding="async">'''
        spot = "" if "caption" not in item else f'''
            <figure class="print">
              <span class="print-clip" aria-hidden="true"></span>
              {picture}
              {el("figcaption", k + "caption")}
            </figure>'''
        prints += f'''
          <div class="deliverable{"" if spot else " deliverable-plain"}">
            <div class="deliverable-text">
              {el("h3", k + "title")}
              {el("p", k + "text")}{more}
            </div>{spot}
          </div>
'''
    docs, mailto = "", 0
    for n, doc in enumerate(c["documents"]):
        k = f"{K}documents.{n}."
        if not show(k + "name"):
            continue
        plain = doc["name"].replace(": ", " ")
        subj = quote("Request: " + plain, safe="")
        deck = " doc-icon-deck" if doc["kind"] == "Slides" else ""
        f = d.get("documents", {}).get(n)
        if f:
            mb = os.path.getsize(os.path.join(REPO, f)) / 1e6
            button = f'''<a class="doc-ask doc-get" href="{P}{f}" download><svg class="get-glyph" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5v8.5M4.2 6.6 8 10.3l3.8-3.7M2 14.5h12"/></svg>{el("span", "shared.documents_download")}<span class="visually-hidden">: {esc(plain)} ({esc(doc["kind"])}, {mb:.1f} MB)</span></a>'''
        else:
            mailto += 1
            button = f'''<a class="doc-ask" href="mailto:{EMAIL}?subject={subj}"><svg class="mail-glyph" viewBox="0 0 20 14" aria-hidden="true"><rect x="1" y="1" width="18" height="12" rx="2"/><path d="M2 2.5l8 6 8-6"/></svg>{el("span", "shared.documents_button")}<span class="visually-hidden">: {esc(plain)} (opens an email)</span></a>'''
        docs += f'''
              <li class="doc">
                <span class="doc-icon{deck}" aria-hidden="true"><span>{esc(doc["kind"])}</span></span>
                <span class="doc-text">
                  {el("span", k + "name", "doc-name")}
                  {el("span", k + "note", "doc-meta")}
                </span>
                {button}
              </li>'''
    note = "" if not mailto else f'''
        <p class="folder-note">{"Each" if mailto == docs.count('<li class="doc">') else "Each “Ask me for it”"} button opens an email to <a href="mailto:{EMAIL}">{EMAIL}</a> with the document's name filled in.</p>'''
    documents = "" if not docs else f'''
      <!-- every artifact lives here. Not public yet: "Ask me for it" opens an
           email with the document's name in the subject. Public: swap the
           link for the file and the label for "Download". -->
      <section class="documents" aria-labelledby="docs-title">
        {el("h2", "shared.documents_title", attrs='id="docs-title"')}
        <div class="folder">
          <p class="folder-tab">Work order {el("span", K + "documents_code")}</p>
          <ul class="doc-list">{docs}
          </ul>
        </div>{note}
      </section>
'''

    results = "" if "results" not in c or not show(K + "results") else f'''
        <section aria-labelledby="results">
          {el("h2", K + "results_title", attrs='id="results"')}
          {el("p", K + "results")}
        </section>
'''
    # photos of one moment, in a section of their own
    photos = ""
    for n, photo in enumerate(d.get("photos", [])):
        k = f"{K}photos.{n}."
        src = [f"{P}images/photos/{photo['file']}-{w}.webp" for w in photo["widths"]]
        srcset = "" if len(src) == 1 else f'''
                   srcset="{", ".join(f"{u} {w}w" for u, w in zip(src, photo["widths"]))}"
                   sizes="(max-width: 899px) 92vw, 45vw"'''
        caption = "\n              " + el("figcaption", k + "caption") if "caption" in c["photos"][n] else ""
        photos += f'''
            <figure class="print{" print-own" if photo.get("own_border") else ""}">
              <span class="print-clip" aria-hidden="true"></span>
              <img src="{src[-1]}"{srcset} width="{photo["size"][0]}" height="{photo["size"][1]}" alt="{esc(c["photos"][n]["image_description"])}" loading="lazy" decoding="async">{caption}
            </figure>'''
    if photos:
        photos = f'''
        <section aria-labelledby="photos">
          {el("h2", K + "photos_title", attrs='id="photos"')}
          {el("p", K + "photos_intro")}
          <div class="photo-set">{photos}
          </div>
        </section>
'''
    # bands: full-width rows of photos after Results, under the sticky column.
    # A band is one row (a list of photos), or dict(rows=[...], row_h=rem):
    # several rows, each no taller than row_h, so a short row stays in scale.
    side = d.get("side", False)
    band_vw = 55 if side else 100
    def band_row(kb, b, row, n0):
        total = sum(ph["size"][0] / ph["size"][1] for ph in row)
        figs = ""
        for i, ph in enumerate(row):
            n = n0 + i
            words = c["bands"][b]["photos"][n]
            ar = ph["size"][0] / ph["size"][1]
            share = ar / total
            src = [f"{P}images/photos/{ph['file']}-{w}.webp" for w in ph["widths"]]
            shape = "wide" if ar > 1 else "tall"
            figs += f'''
            <figure class="print print-{shape}" style="--ar: {ar:.4f}">
              <span class="print-clip" aria-hidden="true"></span>
              <img src="{src[-1]}"
                   srcset="{", ".join(f"{u} {w}w" for u, w in zip(src, ph["widths"]))}"
                   sizes="(max-width: 599px) 92vw, (max-width: 899px) {"28rem" if ar > 1 else "20rem"}, min({share * band_vw:.0f}vw, {share * 84:.1f}rem)"
                   width="{ph["size"][0]}" height="{ph["size"][1]}" alt="{esc(words["image_description"])}" loading="lazy" decoding="async">
              {el("figcaption", f"{kb}photos.{n}.caption")}
            </figure>'''
        return figs, total
    bands = ""
    for b, band in enumerate(d.get("bands", [])):
        kb = f"{K}bands.{b}."
        rows = band["rows"] if isinstance(band, dict) else [band]
        row_h = band.get("row_h") if isinstance(band, dict) else None
        rows_html, n0 = "", 0
        for row in rows:
            figs, total = band_row(kb, b, row, n0)
            n0 += len(row)
            # widest the row can be with its photos row_h tall: photos, borders, gaps
            cap = "" if not row_h else \
                f' style="max-width: min(84rem, calc({row_h * total + 1.1 * len(row):.2f}rem + {len(row) - 1} * var(--row-gap)))"'
            rows_html += f'''
        <div class="photo-row"{cap}>{figs}
        </div>'''
        bands += f'''
      <section class="band" aria-labelledby="band-{b}">
        {el("h2", kb + "title", attrs=f'id="band-{b}"')}
        {el("p", kb + "intro")}{rows_html}
      </section>
'''
    if bands:
        bands = f'''
    </div>

    <!-- photos across the page, under the sticky column{"; courses beside them" if side else ""} -->
    <div class="photo-band">{bands}    </div>
{{side}}
    <div class="project-body project-end">'''
    # courses: a bill of materials, one group of rows per term, numbered
    # straight through; a change order row marks the switch to EE
    courses = ""
    if "courses_terms" in c and show(K + "courses_title"):
        rows, item, parts = "", 0, 0
        for t, term in enumerate(c["courses_terms"]):
            tk = f"{K}courses_terms.{t}."
            if "change" in term and show(tk + "change"):
                change = el("span", tk + "change").replace(" → ", ' <span aria-hidden="true">→</span><span class="visually-hidden">to</span> ')
                rows += f'''
            <tbody class="bom-change">
              <tr><td colspan="3"><span class="bom-change-tag">{el("span", tk + "change_label")}</span> {change}</td></tr>
            </tbody>'''
            state = "next" if term.get("next") else "done"
            lines = ""
            for n, course in enumerate(term["courses"]):
                item += 1
                if state == "done": parts += 1
                ck = f"{tk}courses.{n}."
                lines += f'''
              <tr>
                <td class="bom-item">{item:02d}</td>
                <td class="bom-part"><span class="bom-wire" data-kind="{esc(course["kind"])}" aria-hidden="true"></span>{el("span", ck + "code")}</td>
                <td class="bom-desc">{el("span", ck + "title")}</td>
              </tr>'''
            rows += f'''
            <tbody class="bom-term" data-state="{state}">
              <tr class="bom-term-row">
                <th scope="rowgroup" colspan="3">
                  <div class="bom-term-head"><span>{el("span", tk + "term", "bom-term-name")}{el("span", tk + "where", "bom-where")}</span>{el("span", tk + "status", "bom-stamp")}</div>
                </th>
              </tr>{lines}
            </tbody>'''
        kinds = "".join(f'''
            <li><span class="bom-wire" data-kind="{kind}" aria-hidden="true"></span>{el("span", f"{K}courses_kinds.{kind}")}</li>'''
            for kind in c["courses_kinds"])
        courses = f'''
        <section class="courses" aria-labelledby="courses">
          {el("h2", K + "courses_title", attrs='id="courses"')}
          {el("p", K + "courses_intro")}
          <div class="bom">
            <div class="bom-block">
              {el("p", K + "courses_sheet", "bom-sheet")}
              <dl class="bom-meta">
                <div><dt>Assembly</dt><dd>{el("span", K + "courses_assembly")}</dd></div>
                <div><dt>Parts installed</dt><dd>{parts}</dd></div>
                <div><dt>Rev.</dt><dd>{el("span", K + "courses_rev")}</dd></div>
              </dl>
            </div>
            <table class="bom-table">
              <caption class="visually-hidden">My courses by term, each with its course number</caption>
              <thead>
                <tr><th scope="col" class="bom-item">Item</th><th scope="col">Part no.</th><th scope="col">Description</th></tr>
              </thead>{rows}
            </table>
            <div class="bom-key">
              <p class="bom-key-label">Wire colours</p>
              <ul>{kinds}
              </ul>
            </div>
          </div>
        </section>
'''
    if side and bands and courses:
        bands_out = bands.replace("{side}", f'''
    <div class="project-side">{courses}    </div>
''')
        courses_out = ""
    else:
        bands_out, courses_out = bands.replace("{side}", ""), courses
    prev_link = ""
    if prv >= 0:
        prev_link = f'''
          <a class="prev-link" href="{href(prv)}"><svg viewBox="0 0 20 12" aria-hidden="true"><path d="M19 6H3M8 1L3 6l5 5"/></svg> Previous: {esc(DATA[LINE[prv][0]]["name"])}</a>'''
    ns = LINE[nxt][0]
    if nxt:
        line_end = f'''
        <nav class="line-nav" aria-label="More projects">{prev_link}
          <a class="next-card" href="{href(nxt)}" data-group="{ns}">
            <span class="next-thumb"><img src="{P}images/scenes/{ns}-720.webp" width="720" height="405" alt="" loading="lazy" decoding="async"></span>
            <span class="next-text">
              <span class="next-label">{el("span", "shared.next_label")} <svg viewBox="0 0 20 12" aria-hidden="true"><path d="M1 6h16M12 1l5 5-5 5"/></svg></span>
              {el("span", ns + ".name", "next-title")}
              {el("span", ns + ".card", "next-line")}
            </span>
            <span class="next-belt" aria-hidden="true"></span>
          </a>
        </nav>'''
    else:
        # end of the line: a shipping dock, where the visitor gets in touch
        line_end = f'''
        <section class="dock" aria-labelledby="dock-title">
          {el("h2", K + "contact_title", attrs='id="dock-title"')}
          {el("p", K + "contact")}
          <div class="dock-actions">
            <a class="dock-email" href="mailto:{EMAIL}"><svg class="mail-glyph" viewBox="0 0 20 14" aria-hidden="true"><rect x="1" y="1" width="18" height="12" rx="2"/><path d="M2 2.5l8 6 8-6"/></svg>Email me</a>
            <a class="dock-resume" href="{P}resume.pdf" target="_blank" rel="noopener" aria-label="Résumé (PDF) (opens in a new tab)">Résumé (PDF)</a>
          </div>
          <p class="dock-address">or write to {EMAIL}</p>
          <span class="next-belt dock-belt" aria-hidden="true"></span>
        </section>

        <nav class="line-nav" aria-label="More projects">{prev_link}
          <a class="restart-link" href="{href(nxt)}">Back to the start of the line: {esc(DATA[ns]["name"])} <svg viewBox="0 0 20 12" aria-hidden="true"><path d="M1 6h16M12 1l5 5-5 5"/></svg></a>
        </nav>'''

    stations = ""
    for i, (s, _) in enumerate(LINE):
        t = DATA[s]["name"]
        cur = ' aria-current="page"' if i == idx else ""
        stations += f'''
              <li><a href="{href(i)}" data-group="{s}"{cur} title="{esc(t)}"><span class="visually-hidden">{i+1}: {esc(t)}</span></a></li>'''

    def rows(names):
        return "".join(f'''
          <div><dt>{esc(n)}</dt>{el("dd", K + "details." + n)}</div>''' for n in names if show(K + "details." + n))
    spec = rows(c["details"])

    pid = d.get("problem_id", "problem")
    bid = d.get("built_id", "built")
    details = d.get("details_label", "Project details")
    station_name = title

    # the spec tag appears twice: in the sticky column (two columns) and
    # after the article (one column). CSS shows exactly one of them.
    def spec_tag(where):
        name = f'<span class="station-name"> · {esc(station_name)}</span>' if where == "end" else ""
        return f'''<section class="spec-tag spec-tag-{where}" aria-label="{details}">
        <span class="spec-hole" aria-hidden="true"></span>
        <dl class="spec-list">{spec}
        </dl>
        <div class="spec-foot">
          <span>Station {idx+1} of 6{name}</span>
          <nav aria-label="Stations">
            <ol class="stations">{stations}
            </ol>
          </nav>
        </div>
      </section>'''
    slim = f'''<!-- one column only: the two lines that matter, then the story;
         the full tag follows the article -->
    <div class="spec-slim">
      <dl>{rows(list(c["details"])[:2])}
      </dl>
      <p class="slim-station">Station {idx+1} of 6 · {esc(station_name)}</p>
    </div>'''
    paras = "".join("\n          " + el("p", f"{K}problem.{n}") for n in range(len(c["problem"])) if show(f"{K}problem.{n}"))
    frame = FRAMES[d["frame"]](P, slug, alt)

    out = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)} · {NAME}</title>
<meta name="description" content="{esc(meta)}">
<!-- link previews: this page's header scene, cropped to 1200x630 -->
<meta property="og:type" content="website">
<meta property="og:site_name" content="{NAME}">
<meta property="og:title" content="{esc(title)} · {NAME}">
<meta property="og:description" content="{esc(meta)}">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:image" content="{SITE}images/og/{slug}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{esc(alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(title)} · {NAME}">
<meta name="twitter:description" content="{esc(meta)}">
<meta name="twitter:image" content="{SITE}images/og/{slug}.jpg">
<meta name="twitter:image:alt" content="{esc(alt)}">
<link rel="icon" href="{P}favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://api.fontshare.com">
<link rel="preconnect" href="https://cdn.fontshare.com" crossorigin>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<!-- One request per family: Fontshare's CDN returns the wrong families for a combined request -->
<link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=gambetta@500,600&display=swap">
<link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700&display=swap">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500&display=swap">
<link rel="stylesheet" href="{P}css/styles.css">
<link rel="stylesheet" href="{P}css/project.css">
<link rel="stylesheet" href="{P}css/scenes/{slug}.css">
<script src="{P}js/scene.js" defer></script>
<script src="{P}js/prints.js" defer></script>
</head>
<body class="project" data-scene="{slug}">
<a class="skip" href="#content">Skip to content</a>

<header class="topbar">
  <a class="brand" href="{P or './'}">{NAME}</a>
  <nav aria-label="Main">
    <ul class="menu">
      {menu}
    </ul>
  </nav>
</header>

<main id="content" tabindex="-1">
  <!-- Shared template (all six project pages). Source order is reading
       order: title, scene, story. From 900px two columns: the intro and the
       story on the left, the scene and the spec tag on the right, sticky.
       Below 900px one column: title, scene, a slim tag, the story, then the
       full tag. Per page, only css/scenes/<page>.css and the frame change. -->
  <div class="project-layout{" has-side" if side and bands else ""}">
    <header class="project-intro">
      {el("h1", K + "name")}
      {el("p", K + "summary", "project-summary")}
      <!-- the outcome, above the fold, set like this page's object -->
      <p class="readout">
        {el("span", K + "readout_label", "readout-label")}
        {el("span", K + "readout", "readout-value")}
        {el("span", K + "readout_note", "readout-note")}
      </p>
    </header>

    <div class="project-aside">
      <div class="aside-sticky">
      {frame}

      {spec_tag("aside")}
      </div>
    </div>

    {slim}

    <div class="project-body">
      <section aria-labelledby="{pid}">
        {el("h2", K + "problem_title", attrs=f'id="{pid}"')}{paras}
      </section>

      <section aria-labelledby="{bid}">
        {el("h2", K + "built_title", attrs=f'id="{bid}"')}
        {el("p", K + "built_intro")}
{prints}      </section>
{results}{bands_out}{photos}{courses_out}{documents}
      {spec_tag("end")}
{line_end}
    </div>
  </div>
</main>

<footer class="site-foot">
  <p class="foot-name">{NAME}</p>
  <ul class="foot-links">
    <li><a href="mailto:{EMAIL}">{EMAIL}</a></li>
    <li><a href="{P}resume.pdf" target="_blank" rel="noopener" aria-label="Résumé (opens in a new tab)">Résumé</a></li>
    <li><a href="{LINKEDIN}" target="_blank" rel="noopener" aria-label="LinkedIn (opens in a new tab)">LinkedIn</a></li>
    <li><a href="{GITHUB}" target="_blank" rel="noopener" aria-label="GitHub (opens in a new tab)">GitHub</a></li>
  </ul>
</footer>
</body>
</html>
'''
    return out

# ---------- index.html and 404.html: words filled in place ----------

def fill(name):
    with open(os.path.join(REPO, name), encoding="utf-8") as f:
        page = f.read()
    site = DATA["site"]

    def text(m):
        words = rich(get(m.group(3))) if show(m.group(3)) else ""
        return m.group(1) + words + m.group(4)
    # data-text elements hold only text, so the first matching close tag ends them
    page = re.sub(r'(<(\w+)\b[^>]*\bdata-text="([^"]+)"[^>]*>).*?(</\2>)', text, page, flags=re.S)
    # data-text-attrs="attribute=key; attribute=key" fills attributes
    def attributes(m):
        tag = m.group(0)
        for pair in m.group(1).split(";"):
            attr, key = pair.strip().split("=")
            value = esc(get(key))
            tag = re.sub(rf'(\s{re.escape(attr)}=")[^"]*"', lambda a: a.group(1) + value + '"', tag)
        return tag
    page = re.sub(r'<\w+\b[^>]*\bdata-text-attrs="([^"]+)"[^>]*>', attributes, page)
    page = re.sub(r'href="mailto:[^"?]*"', lambda m: f'href="mailto:{esc(site["email"])}"', page)
    page = re.sub(r'href="https://www\.linkedin\.com/[^"]*"', lambda m: f'href="{esc(site["linkedin"])}"', page)
    page = re.sub(r'href="https://github\.com/[^"]*"', lambda m: f'href="{esc(site["github"])}"', page)
    return page

def machine_text():
    """js/text.js: the words js/clips.js needs"""
    out = {}
    for slug, _ in LINE:
        c = DATA[slug]
        words = lambda x: {"description": x["machine"], "short": x["machine_short"]}
        out[slug] = {"label": c.get("machine_label", c["name"]), "button": c["machine_button"]}
        out[slug].update({k: words(v) for k, v in c["items"].items()} if "items" in c else words(c))
    return ("// Written by tools/build_pages.py from content/site.json. Don't edit here.\n"
            "window.SITE_TEXT = " + json.dumps(out, ensure_ascii=False, indent=2) + ";\n")

def render(path):
    """One page as it should be served, from its path in the repo"""
    for slug, p in LINE:
        if p == path:
            return build(slug)
    return fill(path)

FILES = ["index.html", "404.html"] + [p for _, p in LINE]

def build_all():
    global EDIT
    was, EDIT = EDIT, False
    try:
        pages = {p: render(p) for p in FILES}
        pages["js/text.js"] = machine_text()
    finally:
        EDIT = was
    changed = []
    for path, text in pages.items():
        full = os.path.join(REPO, path)
        old = open(full, encoding="utf-8").read() if os.path.exists(full) else None
        if text != old:
            with open(full, "w", encoding="utf-8", newline="\n") as f:
                f.write(text)
            changed.append(path)
    return changed

def walk(node=None, prefix=""):
    """Every (key, text) in the content file, in order"""
    node = DATA if node is None else node
    items = enumerate(node) if isinstance(node, list) else node.items()
    for k, v in items:
        if str(k).startswith("_"):
            continue
        key = f"{prefix}{k}"
        if isinstance(v, str):
            yield key, v
        elif isinstance(v, (list, dict)):
            yield from walk(v, key + ".")

if __name__ == "__main__":
    load()
    changed = build_all()
    print("Updated: " + ", ".join(changed) if changed else "Everything is already up to date.")
    todo = [(k, v) for k, v in walk() if not filled(v)]
    if todo:
        print(f"\nStill to write ({len(todo)}, hidden on the site):")
        for k, v in todo:
            print(f"  {k}: {v}")
