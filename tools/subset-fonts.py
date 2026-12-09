#!/usr/bin/env python3
"""Rebuild the site's WOFF2 assets after editing copy or canvas sign labels.

Run from the repository with fontTools and brotli installed:
    python tools/subset-fonts.py --source .work/tmp/font-source

Put the upstream TTFs in --source: song.ttf and hei.ttf from Noto Serif SC
and Noto Sans SC, latin.ttf and italic.ttf from Cormorant Garamond, type.ttf
from Courier Prime, and hand.ttf from LXGW WenKai. Download original fonts
from google/fonts and lxgw/LxgwWenKai; keep the license files in assets/fonts.
The original TTFs stay off the site. The tiny interface subsets start the
first render; the reading subsets fill in the novel and Level-1 GB2312.
"""

import argparse
from pathlib import Path
from collections.abc import Iterable
from collections import Counter
import re

from fontTools import subset
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "assets" / "fonts"
FONT_CSS = ROOT / "assets" / "css" / "fonts.css"
ASCII = set(range(32, 127))
PUNCTUATION = {
    ord(char) for char in "“”‘’「」『』《》〈〉【】〔〕（）·、，。；：？！…–—¥©＆×／→←↗✓"
}
LATIN = ASCII | set(range(0xA0, 0x250)) | PUNCTUATION
BASIC = ASCII | PUNCTUATION | set(range(0xFF01, 0xFF5F)) | {0x3000, 0x306E}


def codepoints(paths: Iterable[Path]) -> set[int]:
    return {
        ord(char)
        for path in paths
        if path.is_file()
        for char in path.read_text(encoding="utf-8-sig").strip()
        if char.isprintable()
    }


def common_han() -> set[int]:
    result = set()
    for lead in range(0xB0, 0xD8):
        for trail in range(0xA1, 0xFF):
            try:
                result.add(ord(bytes((lead, trail)).decode("gb2312")))
            except UnicodeDecodeError:
                continue
    return result


def unicode_range(points: set[int]) -> str:
    runs = []
    for value in sorted(points):
        if runs and runs[-1][-1] == value - 1:
            runs[-1][1] = value
        else:
            runs.append([value, value])
    return ",".join(
        f"U+{start:X}" if start == end else f"U+{start:X}-{end:X}" for start, end in runs
    )


def emit(source: Path, file: str, family: str, selected: set[int], axes, style="normal") -> str:
    font = TTFont(source, recalcTimestamp=False)
    available = selected & font.getBestCmap().keys()
    options = subset.Options()
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14, 16, 17]
    options.hinting = False
    cutter = subset.Subsetter(options=options)
    cutter.populate(unicodes=available)
    cutter.subset(font)
    if axes is not None and "fvar" in font:
        instantiateVariableFont(font, {"wght": axes}, inplace=True)
    if isinstance(axes, tuple):
        weight = f"{axes[0]} {axes[1]}"
    else:
        weight = str(axes or 400)
    font.flavor = "woff2"
    font.save(OUTPUT / file)
    size = (OUTPUT / file).stat().st_size
    print(f"{file}: {len(available):,} encoded glyphs, {size:,} bytes")
    return (
        "@font-face {\n"
        f'  font-family: "{family}";\n'
        f'  src: url("../fonts/{file}") format("woff2");\n'
        f"  font-weight: {weight};\n"
        f"  font-style: {style};\n"
        "  font-display: swap;\n"
        f"  unicode-range: {unicode_range(available)};\n"
        "}\n"
    )


def share_title(song: Path, latin: Path) -> str:
    def outline(text: str, source: Path, size: int, weight: int, x: int, baseline: int, color: str):
        font = TTFont(source)
        cmap = font.getBestCmap()
        shapes = font.getGlyphSet(location={"wght": weight})
        scale = size / font["head"].unitsPerEm
        path = SVGPathPen(shapes, ntos=lambda value: f"{value:.2f}")
        for character in text:
            glyph = shapes[cmap[ord(character)]]
            glyph.draw(TransformPen(path, (scale, 0, 0, -scale, x, baseline)))
            x += glyph.width * scale
        return f'<path fill="{color}" d="{path.getCommands()}"/>'

    name = outline("三日鱼の屋", song, 60, 600, 56, 308, "#F7F4EE")
    transcription = outline("Mikkauo no Ya", latin, 38, 400, 58, 375, "#EAE3D2")
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="484" height="630" viewBox="0 0 484 630">\n'
        '<g fill="none" stroke="#B6A06A"><path d="M18 18h448v594H18z"/>'
        '<path opacity=".42" d="M24 24h436v582H24z"/><path d="M58 337h102"/></g>\n'
        f"{name}\n{transcription}\n</svg>\n"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=ROOT / ".work" / "tmp" / "font-source")
    parser.add_argument(
        "--interface-only",
        action="store_true",
        help="Use pre-subset critical-song.woff2 and critical-hei.woff2 when offline TTF masters are unavailable.",
    )
    args = parser.parse_args()
    source = args.source
    OUTPUT.mkdir(parents=True, exist_ok=True)
    required = ["song", "hei", "latin", "italic", "type", "hand"]
    files = {name: source / f"{name}.ttf" for name in required}
    if args.interface_only:
        for name in ["song", "hei"]:
            files[name] = source / f"critical-{name}.woff2"
    missing = [str(path) for path in files.values() if not path.is_file()]
    if missing:
        parser.error(f"Missing source TTFs in {source}: {', '.join(missing)}")

    interface = [
        *ROOT.glob("*.html"),
        *ROOT.glob("*.js"),
        *ROOT.glob("assets/js/*.js"),
        ROOT / "assets" / "walk-map.svg",
    ]
    interface_text = BASIC | codepoints(interface)
    full_text = interface_text | codepoints([
        *ROOT.glob("assets/story.js"),
        *ROOT.glob("*.md"),
        *ROOT.glob("docs/*.md"),
    ])
    common = common_han()
    # Existing site and story characters always win when trimming the spare common glyphs.
    common_spares = sorted(common - full_text)[: max(0, 3500 - len(common & full_text))]
    reading_text = full_text | set(common_spares)
    high_priority = [ROOT / "index.html", ROOT / "tour.html", ROOT / "menu.js", ROOT / "assets/js/copy.js"]
    counts = Counter(
        ord(char) for path in high_priority if path.is_file()
        for char in path.read_text(encoding="utf-8") if 0x3000 < ord(char) <= 0x9FFF
    )
    # Preloads cover the headings and the commonly repeated UI labels. Ordinary
    # Song weights outside this set are available in the reading font.
    front_matter = "".join(
        (ROOT / page).read_text(encoding="utf-8").split(marker, 1)[0]
        for page, marker in [("index.html", 'id="cakes"'), ("tour.html", 'id="drawer"')]
    )
    core = BASIC | {ord(char) for char in front_matter if 0x3000 < ord(char) <= 0x9FFF}
    core |= {char for char, _ in counts.most_common(470)}
    brush = "它在晒太阳西园星＆镜弦月百合山尤里签名风雨路本店今日休息霞鹜文楷批注童话里总藏着一个说谎的人"
    entry = ROOT / "assets/js/reader.js"
    if entry.is_file():
        configured = re.search(r"const annotations = \{(.*?)\};", entry.read_text(encoding="utf-8"), re.S)
        if configured:
            brush += configured[1]
    external = ROOT / "assets/js/annotations.js"
    brush_text = {ord(char) for char in brush + "0123456789 /·"} | codepoints([external])
    roles = [
        ("song", "mikkauo-song-ui.woff2", "Mikkauo Song", core, (400, 600), "normal"),
        ("song", "mikkauo-song-text.woff2", "Mikkauo Song", interface_text - core, 400, "normal"),
        ("song", "mikkauo-song-archive.woff2", "Mikkauo Song", reading_text - core - interface_text, 400, "normal"),
        ("hei", "mikkauo-hei-ui.woff2", "Mikkauo Hei", interface_text, 400, "normal"),
        ("hei", "mikkauo-hei-medium.woff2", "Mikkauo Hei",
         {ord(char) for char in "Aa0123456789%×合上书目录切换字号纸色和白燕麦夜读尤里批注"}, 500, "normal"),
        ("latin", "cormorant-garamond.woff2", "Cormorant Garamond", LATIN, (400, 600), "normal"),
        ("italic", "cormorant-garamond-italic.woff2", "Cormorant Garamond", LATIN, 400, "italic"),
        ("type", "courier-prime.woff2", "Courier Prime", LATIN, None, "normal"),
        ("hand", "lxgw-wenkai.woff2", "LXGW WenKai", brush_text, None, "normal"),
    ]
    if args.interface_only:
        roles = [role for role in roles if "-text." not in role[1] and "-archive." not in role[1]]
    css = [emit(files[name], file, family, points, axes, style)
           for name, file, family, points, axes, style in roles]
    FONT_CSS.write_text("/* Generated by tools/subset-fonts.py. */\n" + "\n".join(css), encoding="utf-8")
    (ROOT / "assets" / "share-title.svg").write_text(
        share_title(files["song"], files["italic"]), encoding="utf-8"
    )


if __name__ == "__main__":
    main()
