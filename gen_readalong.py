#!/usr/bin/env python3
"""Generate the per-book read-along files (docs/readalong/<bookId>.json)
for the La Liga del Desayuno library. (Phase 56: one file per book,
fetched when the book first opens; the merged readalong.json is retired.)

Method: for each book chapter + language, the audiobook script (speaker turns,
verbatim from the finalized text) is aligned word-by-word against the reader's
paragraph stream (the <p> blocks of the chapter HTML in <book>.book.json).
Timings are estimated by cumulative character-length proportion: a turn's (and a
paragraph's) slice of the segment duration equals its share of the chapter's
total spoken characters. The first script turn is the spoken chapter
announcement (not in the text): it consumes its proportional slice at the start
and maps to no paragraph (p = null).

Alignment is verified while generating: every script word must match the next
paragraph-stream word (normalized: lowercase, punctuation stripped). Divergences
are counted and reported; a small resync search is attempted before giving up
on a turn. Chapters below ~98% matched words should be eyeballed before use.

Usage: python3 gen_readalong.py [book.json ...]   (default: la-torre.book.json)
Reads scripts from the paths in SCRIPT_DIRS below (edit per book if needed).
"""
import json, re, sys, html as htmlmod
from pathlib import Path

LIB = Path(__file__).resolve().parent / "docs"  # Phase 49: the site (book JSONs in, per-book read-along files out) lives in docs/
SCRIPT_DIRS = {
    # bookId: (es script dir, en script dir, es file pattern, en file pattern)
    "la-torre-que-quiso-celebrar": (
        Path.home() / "workspace/dnd/witchlight-oneshot-audio/audiobook/scripts",
        Path.home() / "workspace/dnd/witchlight-oneshot-audio/audiobook/scripts-en",
        "capitulo-{n:02d}.txt", "chapter-{n:02d}.txt",
    ),
}
WORD = re.compile(r"[^\W_]+", re.UNICODE)

def norm_words(text):
    return [w.lower() for w in WORD.findall(text)]

def parse_script(path):
    turns = []
    for block in re.split(r"\n\s*\n", path.read_text(encoding="utf-8").strip()):
        block = " ".join(block.split("\n")).strip()
        if not block:
            continue
        speaker, _, text = block.partition(":")
        turns.append({"speaker": speaker.strip(), "text": text.strip()})
    return turns

def chapter_paragraphs(chapter_html):
    paras = []
    for m in re.finditer(r"<p>(.*?)</p>", chapter_html, re.S):
        txt = re.sub(r"<[^>]+>", "", m.group(1))
        paras.append(htmlmod.unescape(txt).strip())
    return paras

def align(turns, paras):
    """Walk script turns against the paragraph word stream.
    Returns (turn_info, para_spans, stats). turn_info[i] = dict with
    p (paragraph index of first word or None), char span in the spoken stream.
    para_spans[p] = (first word spoken-char start, last word spoken-char end)."""
    # Paragraph word stream: list of (para_idx, word)
    pstream = []
    for pi, ptxt in enumerate(paras):
        for w in norm_words(ptxt):
            pstream.append((pi, w))
    # Spoken words with char spans inside their turn text
    turn_words = []  # per turn: list of (word, char_start_in_turn, char_end_in_turn)
    for t in turns:
        ws = [(m.group(0).lower(), m.start(), m.end()) for m in WORD.finditer(t["text"])]
        turn_words.append(ws)

    stats = {"matched": 0, "script_words": sum(len(w) for w in turn_words),
             "para_words": len(pstream), "divergences": []}
    turn_info = []
    para_first, para_last = {}, {}
    ptr = 0  # position in pstream
    turn_char_start = 0
    for ti, t in enumerate(turns):
        ws = turn_words[ti]
        info = {"speaker": t["speaker"], "p": None,
                "char_start": turn_char_start, "char_end": turn_char_start + len(t["text"])}
        if ws:
            # If this turn's words don't start at ptr, try a resync search
            if ptr >= len(pstream) or pstream[ptr][1] != ws[0][0]:
                found = -1
                probe = [w for w, _, _ in ws[:5]]
                for j in range(ptr, min(ptr + 400, len(pstream) - len(probe) + 1)):
                    if [w for _, w in pstream[j:j + len(probe)]] == probe:
                        found = j
                        break
                if found >= 0:
                    stats["divergences"].append(
                        {"turn": ti, "speaker": t["speaker"], "kind": "resync",
                         "skipped_para_words": found - ptr})
                    ptr = found
                else:
                    stats["divergences"].append(
                        {"turn": ti, "speaker": t["speaker"], "kind": "unmatched",
                         "text": t["text"][:60]})
                    turn_char_start += len(t["text"])
                    turn_info.append(info)
                    continue
            start_ptr = ptr
            ok = True
            for k, (w, cs, ce) in enumerate(ws):
                if ptr + k >= len(pstream) or pstream[ptr + k][1] != w:
                    stats["divergences"].append(
                        {"turn": ti, "speaker": t["speaker"], "kind": "midturn",
                         "at_word": k, "text": t["text"][:60]})
                    ok = False
                    break
                pi = pstream[ptr + k][0]
                gcs = turn_char_start + cs
                gce = turn_char_start + ce
                if pi not in para_first:
                    para_first[pi] = gcs
                para_last[pi] = gce
            if ok:
                stats["matched"] += len(ws)
                info["p"] = pstream[start_ptr][0]
                ptr += len(ws)
        turn_info.append(info)
        turn_char_start += len(t["text"])
    stats["total_chars"] = turn_char_start
    stats["leftover_para_words"] = len(pstream) - ptr
    return turn_info, para_first, para_last, stats

def build_book(book):
    out = {}
    report = {}
    scripts = SCRIPT_DIRS.get(book["id"])
    if not scripts:
        raise SystemExit(f"No SCRIPT_DIRS entry for book {book['id']}")
    es_dir, en_dir, es_pat, en_pat = scripts
    for lang, sdir, pat in (("es", es_dir, es_pat), ("en", en_dir, en_pat)):
        out[lang] = {}
        report[lang] = {}
        segs_by_ch = {}
        for s in book["segments"][lang]:
            segs_by_ch.setdefault(s["chapter"], []).append(s)
        for ch in book["chapters"][lang]:
            n = ch["n"]
            turns = parse_script(sdir / pat.format(n=n))
            paras = chapter_paragraphs(ch["html"])
            turn_info, pfirst, plast, stats = align(turns, paras)
            total_chars = stats["total_chars"]
            segs = sorted(segs_by_ch.get(n, []), key=lambda s: s["index"])
            total_dur = sum(s.get("duration", 0) for s in segs)
            # Global char->time map, then slice per segment window.
            def to_time(c):
                return c / total_chars * total_dur if total_chars else 0.0
            seg_entries = []
            win_start = 0.0
            for s in segs:
                dur = s.get("duration", 0)
                win_end = win_start + dur
                sturns, sparas = [], []
                for info in turn_info:
                    ts, te = to_time(info["char_start"]), to_time(info["char_end"])
                    mid = (ts + te) / 2
                    if win_start - 0.001 <= mid < win_end + 0.001 or (s is segs[-1] and mid >= win_start):
                        sturns.append({"p": info["p"], "speaker": info["speaker"],
                                       "start": round(max(ts, win_start) - win_start, 2),
                                       "end": round(min(te, win_end) - win_start, 2)})
                for pi in sorted(pfirst):
                    ts, te = to_time(pfirst[pi]), to_time(plast[pi])
                    mid = (ts + te) / 2
                    if win_start - 0.001 <= mid < win_end + 0.001 or (s is segs[-1] and mid >= win_start):
                        sparas.append({"p": pi,
                                       "start": round(max(ts, win_start) - win_start, 2),
                                       "end": round(min(te, win_end) - win_start, 2)})
                seg_entries.append({"index": s["index"], "duration": dur,
                                    "turns": sturns, "paras": sparas})
                win_start = win_end
            out[lang][str(n)] = {"segments": seg_entries}
            stats.pop("total_chars", None)
            report[lang][str(n)] = stats
    return out, report

def main():
    files = sys.argv[1:] or ["la-torre.book.json"]
    # Phase 56 (lazy loading): the timings ship PER BOOK —
    # docs/readalong/<bookId>.json holds exactly that book's
    # subtree (the old RA.books[<id>] value), and the app fetches
    # it when the book first opens. The merged readalong.json is
    # retired; regenerating one book rewrites only its own file.
    ra_dir = LIB / "readalong"
    ra_dir.mkdir(exist_ok=True)
    full_report = {}
    for f in files:
        book = json.loads((LIB / f).read_text(encoding="utf-8"))
        data, report = build_book(book)
        (ra_dir / (book["id"] + ".json")).write_text(
            json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        full_report[book["id"]] = report
    print(json.dumps(full_report, ensure_ascii=False, indent=1))

if __name__ == "__main__":
    main()
