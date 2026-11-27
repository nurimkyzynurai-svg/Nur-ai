#!/usr/bin/env python3
"""
Автонарезка Shorts из игровых стримов (GTA 6).

  python shorts.py                      # все видео из папки input/
  python shorts.py input/stream.mp4     # один файл
  python shorts.py "https://..."        # ссылка (скачается через yt-dlp)

Результат: output/<имя_видео>/short_01.mp4 + short_01.txt ... и clips.md.
Ничего никуда не загружается — только файлы на диске.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import platform
import re
import shutil
import subprocess
import sys
from dataclasses import dataclass, field, asdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent
INPUT, WORK, OUTPUT = ROOT / "input", ROOT / "work", ROOT / "output"
VIDEO_EXT = {".mp4", ".mkv", ".mov", ".webm", ".flv", ".ts", ".avi"}

MIN_LEN, MAX_LEN = 20.0, 40.0      # длина клипа, сек
TEASER_LEN = 2.5                   # сколько секунд «пика» показать в самом начале
GAP_CUT = 1.5                      # паузы длиннее этого вырезаются
GAP_PAD = 0.25                     # сколько тишины оставить по краям фразы
MIN_SCORE = 4.0                    # ниже этого порога момент считается слабым и пропускается


# ----------------------------------------------------------------------------- utils

def log(msg: str) -> None:
    print(msg, flush=True)


def need_ffmpeg() -> None:
    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            sys.exit(f"Не найден {tool}. Запусти setup.ps1 (Windows) или поставь ffmpeg.")


def run(cmd: list[str], cwd: Path | None = None) -> None:
    res = subprocess.run(cmd, cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                         encoding="utf-8", errors="replace")
    if res.returncode != 0:
        raise RuntimeError(f"Команда упала: {' '.join(cmd[:6])}...\n{res.stderr[-2000:]}")


def duration_of(path: Path) -> float:
    out = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                   "-of", "default=nw=1:nk=1", str(path)], text=True)
    return float(out.strip())


def has_audio(path: Path) -> bool:
    out = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries",
                                   "stream=index", "-of", "csv=p=0", str(path)], text=True)
    return bool(out.strip())


def fmt_ts(t: float) -> str:
    t = max(0.0, t)
    return f"{int(t // 3600):02d}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}"


def slug(text: str) -> str:
    s = re.sub(r"[^\w\-]+", "_", text, flags=re.UNICODE).strip("_")
    return s[:60] or "video"


# ----------------------------------------------------------------------------- input

def download(url: str) -> Path:
    import yt_dlp
    INPUT.mkdir(exist_ok=True)
    opts = {
        "outtmpl": str(INPUT / "%(title).80s [%(id)s].%(ext)s"),
        "format": "bv*[height<=1080]+ba/b[height<=1080]/b",
        "merge_output_format": "mp4",
        "quiet": False, "noplaylist": True,
    }
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=True)
        path = Path(ydl.prepare_filename(info)).with_suffix(".mp4")
    if not path.exists():  # yt-dlp иногда оставляет исходное расширение
        cands = sorted(INPUT.glob(f"*[[]{info['id']}[]].*"))
        if not cands:
            sys.exit("yt-dlp не смог скачать видео.")
        path = cands[0]
    return path


def collect_inputs(arg: str | None) -> list[Path]:
    if arg and re.match(r"^https?://", arg):
        return [download(arg)]
    if arg:
        p = Path(arg)
        if not p.exists():
            sys.exit(f"Файл не найден: {p}")
        return [p]
    files = sorted(p for p in INPUT.glob("*") if p.suffix.lower() in VIDEO_EXT)
    if not files:
        sys.exit(f"Положи видео в папку {INPUT} или передай путь/ссылку.")
    return files


# ----------------------------------------------------------------------------- transcription

@dataclass
class Word:
    start: float
    end: float
    text: str


@dataclass
class Segment:
    start: float
    end: float
    text: str
    words: list[Word] = field(default_factory=list)


def transcribe(video: Path, model_name: str, lang: str | None, cache: Path, gpu: bool) -> list[Segment]:
    if cache.exists():
        log(f"  транскрипт из кэша: {cache.name}")
        raw = json.loads(cache.read_text(encoding="utf-8"))
        return [Segment(s["start"], s["end"], s["text"], [Word(**w) for w in s["words"]]) for s in raw]

    from faster_whisper import WhisperModel
    log(f"  распознаю речь (модель {model_name}, это может занять время)…")
    device, ctype = ("cuda", "float16") if gpu else ("cpu", "int8")
    model = WhisperModel(model_name, device=device, compute_type=ctype)
    segs_iter, info = model.transcribe(
        str(video), language=lang, word_timestamps=True, vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 500}, beam_size=5,
    )
    log(f"  язык: {info.language} ({info.language_probability:.0%}), длительность {fmt_ts(info.duration)}")
    segments: list[Segment] = []
    for s in segs_iter:
        words = [Word(w.start, w.end, w.word.strip()) for w in (s.words or []) if w.word.strip()]
        segments.append(Segment(s.start, s.end, s.text.strip(), words))
        print(f"\r  …{fmt_ts(s.end)}", end="", flush=True)
    print()
    cache.write_text(json.dumps([asdict(s) for s in segments], ensure_ascii=False, indent=1), encoding="utf-8")
    return segments


# ----------------------------------------------------------------------------- loudness

def loudness_curve(video: Path, step: float = 0.5) -> list[float]:
    """Громкость (dB) каждые `step` секунд — громкие реакции = пики."""
    import numpy as np
    sr = 8000
    proc = subprocess.run(["ffmpeg", "-v", "error", "-i", str(video), "-vn", "-ac", "1", "-ar", str(sr),
                           "-f", "s16le", "-"], stdout=subprocess.PIPE, check=True)
    pcm = np.frombuffer(proc.stdout, dtype=np.int16).astype(np.float32) / 32768.0
    n = int(sr * step)
    if len(pcm) < n:
        return [-90.0]
    frames = pcm[: len(pcm) // n * n].reshape(-1, n)
    rms = np.sqrt((frames ** 2).mean(axis=1) + 1e-10)
    return list(20 * np.log10(rms))


# ----------------------------------------------------------------------------- moment scoring

KEYWORDS = {
    # смех
    "funny": (3.0, r"ха[хa]{2,}|ах[ах]{2,}|хех|лол|ржу|угар|ору|сме[шх]|haha+|lmao|lol\b|rofl"),
    # шок / эмоции
    "shock": (2.5, r"что\?*!|чего\?|охренеть|офигеть|обалдеть|жесть|капец|пипец|ничего себе|вау|"
                   r"бля|блин|ебать|нихуя|ахуеть|не может быть|серьезно\?|серьёзно\?|"
                   r"wtf|what the|oh my god|omg|no way|holy|bro what|are you kidding|insane|crazy"),
    # неожиданные повороты
    "twist": (2.0, r"внезапно|откуда|куда\?|подожди|стоп|смотри|смотрите|видели|ты видел|"
                   r"wait|look at|did you see|out of nowhere|suddenly|plot twist"),
    # победа / провал
    "hype": (2.0, r"го+\b|погнали|да+!|есть!|красава|изи|получилось|умер|сдох|взорвал|разбил|"
                  r"let'?s go+|yes+!|nice|clutch|dead|died|exploded|crashed|wasted|busted"),
    # GTA-специфика
    "gta": (1.0, r"полиц|копы|звезд|звёзд|розыск|погоня|танк|вертол|самол|взрыв|ограб|банк|"
                 r"police|cops|wanted|stars|chase|tank|heli|plane|explosion|heist|robbery"),
}
KEYWORD_RE = {k: (w, re.compile(p, re.IGNORECASE)) for k, (w, p) in KEYWORDS.items()}


@dataclass
class Moment:
    start: float
    end: float
    peak_start: float
    peak_end: float
    score: float
    reason: str
    hook: str
    title: str
    description: str
    hashtags: list[str]
    kind: str = "heuristic"


def seg_signal(seg: Segment, loud: list[float], base_db: float, step: float = 0.5) -> tuple[float, dict]:
    hits: dict[str, int] = {}
    score = 0.0
    for k, (w, rx) in KEYWORD_RE.items():
        n = len(rx.findall(seg.text))
        if n:
            hits[k] = n
            score += w * min(n, 3)
    score += 0.8 * min(seg.text.count("!"), 3) + 0.4 * min(seg.text.count("?"), 2)
    i0, i1 = int(seg.start / step), max(int(seg.start / step) + 1, int(math.ceil(seg.end / step)))
    window = loud[i0:i1] or [base_db]
    peak = max(window) - base_db           # насколько громче обычного
    if peak > 6:
        score += min((peak - 6) * 0.5, 5.0)
        hits["loud"] = int(peak)
    dur = max(seg.end - seg.start, 0.3)
    wps = len(seg.text.split()) / dur      # быстрая речь = эмоции
    if wps > 3.2:
        score += 1.0
    return score, hits


REASON_RU = {"funny": "смех", "shock": "шок/эмоции", "twist": "неожиданный поворот",
             "hype": "победа/провал", "gta": "экшен GTA", "loud": "громкая реакция"}
TAGS_BY_KIND = {"funny": "#funny", "shock": "#wtf", "twist": "#plottwist", "hype": "#epic",
                "gta": "#gtaonline", "loud": "#reaction"}


def short_hook(text: str, max_words: int = 7) -> str:
    words = re.sub(r"\s+", " ", text).strip().split(" ")
    h = " ".join(words[:max_words])
    return h.rstrip(",.;:") + ("…" if len(words) > max_words else "")


def heuristic_moments(segs: list[Segment], loud: list[float], total: float, count: int) -> list[Moment]:
    import numpy as np
    base_db = float(np.median(loud)) if loud else -40.0
    sig = [seg_signal(s, loud, base_db) for s in segs]
    cands: list[Moment] = []
    for i, seg in enumerate(segs):
        peak_score, hits = sig[i]
        if peak_score < 2.0:
            continue
        # окно: немного контекста до пика + развязка после
        start = max(0.0, seg.start - 8.0)
        j = i
        while j + 1 < len(segs) and segs[j + 1].end - start <= MAX_LEN:
            j += 1
        end = max(segs[j].end, start + MIN_LEN)
        end = min(end, start + MAX_LEN, total)
        if end - start < MIN_LEN * 0.9:
            continue
        inside = [k for k in range(len(segs)) if segs[k].start >= start and segs[k].end <= end]
        window_score = peak_score + 0.35 * sum(sig[k][0] for k in inside if k != i)
        all_hits: dict[str, int] = {}
        for k in inside:
            for h, n in sig[k][1].items():
                all_hits[h] = all_hits.get(h, 0) + n
        main = sorted(all_hits, key=lambda h: -all_hits[h])[:3]
        reason = ", ".join(REASON_RU[h] for h in main) + f" — пик: «{short_hook(seg.text, 10)}»"
        hook = short_hook(seg.text).upper()
        tags = ["#gta6", "#shorts", "#gta"] + [TAGS_BY_KIND[h] for h in main if h in TAGS_BY_KIND]
        tags = list(dict.fromkeys(tags + ["#vicecity", "#gaming"]))[:5]
        cands.append(Moment(
            start=start, end=end, peak_start=seg.start, peak_end=min(seg.end, seg.start + TEASER_LEN + 1),
            score=round(window_score, 2), reason=reason, hook=hook,
            title=f"{short_hook(seg.text, 6)} 😳 GTA 6",
            description=f"{short_hook(seg.text, 14)}\nЛучшие моменты GTA 6 каждый день — подпишись!\n"
                        f"Пиши в комментариях, что бы ты сделал на моём месте 👇",
            hashtags=tags,
        ))
    return pick_non_overlapping(cands, count)


def pick_non_overlapping(cands: list[Moment], count: int) -> list[Moment]:
    chosen: list[Moment] = []
    for m in sorted(cands, key=lambda m: -m.score):
        if m.score < MIN_SCORE:
            break
        if all(m.end <= c.start or m.start >= c.end for c in chosen):
            chosen.append(m)
        if len(chosen) >= count:
            break
    return sorted(chosen, key=lambda m: m.start)


# ----------------------------------------------------------------------------- optional: Claude picks moments

def llm_available() -> bool:
    return bool(os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"))


def llm_moments(segs: list[Segment], loud: list[float], total: float, count: int) -> list[Moment] | None:
    """Если задан ANTHROPIC_API_KEY — моменты выбирает Claude по тексту. Иначе/при ошибке — эвристика."""
    try:
        import anthropic
        from pydantic import BaseModel
    except ImportError:
        return None
    import numpy as np

    class Pick(BaseModel):
        start: float
        end: float
        peak_start: float
        peak_end: float
        confidence: float
        reason: str
        hook: str
        title: str
        description: str
        hashtags: list[str]

    class Picks(BaseModel):
        moments: list[Pick]

    base_db = float(np.median(loud)) if loud else -40.0
    lines = []
    for s in segs:
        i0, i1 = int(s.start / 0.5), max(int(s.start / 0.5) + 1, int(math.ceil(s.end / 0.5)))
        lvl = max(loud[i0:i1] or [base_db]) - base_db
        mark = f" [ГРОМКО +{lvl:.0f}dB]" if lvl > 6 else ""
        lines.append(f"[{s.start:.1f}-{s.end:.1f}]{mark} {s.text}")
    transcript = "\n".join(lines)

    prompt = f"""Ниже расшифровка игрового стрима GTA 6 с таймкодами в секундах (длина {total:.0f} с).
Пометка [ГРОМКО] означает, что стример в этот момент заметно громче обычного.

Выбери до {count} лучших моментов для YouTube Shorts: смешное, сильные эмоции, неожиданные повороты, громкие реакции.
Требования:
- start/end — границы клипа, длина {MIN_LEN:.0f}–{MAX_LEN:.0f} секунд, клипы не пересекаются;
- peak_start/peak_end — самый цепляющий фрагмент внутри клипа (2–3 секунды), его покажем в самом начале как хук;
- confidence от 0 до 1. Если момент слабый или ты не уверен — НЕ включай его. Лучше меньше, но сильные;
- hook — первая фраза на экране, до 7 слов, КАПСОМ, интригует, но не врёт о содержании;
- title — заголовок Shorts до 70 символов; description — 2–3 строки с призывом подписаться/прокомментировать;
- hashtags — ровно 5 штук, первый #gta6, есть #shorts;
- reason — коротко, почему момент сильный (по-русски);
- язык hook/title/description — тот же, на котором говорит стример.

Расшифровка:
{transcript}"""

    try:
        client = anthropic.Anthropic()
        resp = client.messages.parse(
            model="claude-opus-5-5",
            max_tokens=16000,
            output_config={"effort": "medium"},
            messages=[{"role": "user", "content": prompt}],
            output_format=Picks,
        )
    except Exception as e:  # сеть, ключ, лимиты — откатываемся на эвристику
        log(f"  Claude недоступен ({type(e).__name__}: {e}); выбираю моменты эвристикой.")
        return None
    if resp.stop_reason == "refusal" or resp.parsed_output is None:
        log("  Claude не вернул результат; выбираю моменты эвристикой.")
        return None

    out: list[Moment] = []
    for p in resp.parsed_output.moments:
        if p.confidence < 0.6:
            continue
        start, end = max(0.0, p.start), min(total, p.end)
        if end - start < MIN_LEN * 0.9:
            end = min(total, start + MIN_LEN)
        if end - start > MAX_LEN:
            end = start + MAX_LEN
        ps = min(max(p.peak_start, start), end - 1.0)
        tags = [t if t.startswith("#") else f"#{t}" for t in p.hashtags][:5]
        out.append(Moment(start, end, ps, min(max(p.peak_end, ps + 1.0), end), round(p.confidence * 10, 1),
                          p.reason, p.hook, p.title, p.description, tags, kind="claude"))
    chosen: list[Moment] = []
    for m in sorted(out, key=lambda m: -m.score):
        if all(m.end <= c.start or m.start >= c.end for c in chosen):
            chosen.append(m)
    return sorted(chosen[:count], key=lambda m: m.start)


# ----------------------------------------------------------------------------- cutting & subtitles

def speech_intervals(words: list[Word], start: float, end: float) -> list[tuple[float, float]]:
    """Интервалы клипа без длинных пауз. Без речи — клип целиком (геймплей тоже важен)."""
    ws = [w for w in words if w.end > start and w.start < end]
    if not ws:
        return [(start, end)]
    iv: list[list[float]] = [[start, min(end, ws[0].end + GAP_PAD)]]
    for w in ws[1:]:
        if w.start - iv[-1][1] > GAP_CUT:
            iv.append([max(start, w.start - GAP_PAD), min(end, w.end + GAP_PAD)])
        else:
            iv[-1][1] = min(end, w.end + GAP_PAD)
    iv[-1][1] = end  # не обрываем развязку
    return [(a, b) for a, b in iv if b - a > 0.3]


def remap(t: float, intervals: list[tuple[float, float]], offset: float) -> float | None:
    acc = offset
    for a, b in intervals:
        if a <= t <= b:
            return acc + (t - a)
        acc += b - a
    return None


def ass_time(t: float) -> str:
    t = max(0.0, t)
    cs = int(round(t * 100))
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"


def ass_escape(s: str) -> str:
    return s.replace("\\", "").replace("{", "(").replace("}", ")").replace("\n", " ")


def build_ass(path: Path, hook: str, chunks: list[tuple[float, float, str]], font: str, total: float) -> None:
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,{font},84,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,7,2,2,60,60,560,1
Style: Hook,{font},88,&H0000E5FF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,8,3,8,60,60,230,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ev = []
    if hook:
        ev.append(f"Dialogue: 1,{ass_time(0)},{ass_time(min(3.0, total))},Hook,,0,0,0,,"
                  f"{{\\fad(0,250)}}{ass_escape(hook)}")
    for a, b, text in chunks:
        ev.append(f"Dialogue: 0,{ass_time(a)},{ass_time(b)},Sub,,0,0,0,,"
                  f"{{\\fscx115\\fscy115\\t(0,90,\\fscx100\\fscy100)}}{ass_escape(text.upper())}")
    path.write_text(head + "\n".join(ev) + "\n", encoding="utf-8")


def word_chunks(words: list[Word], parts: list[tuple[float, float, float]], per: int = 3) -> list[tuple[float, float, str]]:
    """Слова → куски по 2–3 слова на выходном таймлайне. parts = [(src_a, src_b, out_offset)]."""
    mapped: list[tuple[float, float, str]] = []
    for w in words:
        for a, b, off in parts:  # слово может попасть и в тизер, и в основную часть
            if a <= w.start < b:
                mapped.append((off + w.start - a, off + min(w.end, b) - a, w.text))
    mapped.sort()
    chunks = []
    i = 0
    while i < len(mapped):
        grp = mapped[i:i + per]
        # не тащим в кусок слово после паузы/знака конца фразы
        cut = len(grp)
        for k in range(1, len(grp)):
            if grp[k][0] - grp[k - 1][1] > 0.35 or re.search(r"[.!?…]$", grp[k - 1][2]):
                cut = k
                break
        grp = grp[:cut]
        text = " ".join(re.sub(r"[,.;:]+$", "", g[2]) for g in grp)
        nxt = mapped[i + len(grp)][0] if i + len(grp) < len(mapped) else grp[-1][1] + 0.4
        chunks.append((grp[0][0], min(max(grp[-1][1], grp[0][0] + 0.35), nxt), text))
        i += len(grp)
    return chunks


def default_font() -> str:
    return "Arial Black" if platform.system() == "Windows" else "DejaVu Sans"


def render(video: Path, m: Moment, words: list[Word], out_mp4: Path, tmp: Path, font: str,
           teaser: bool, audio: bool, src_total: float) -> float:
    teaser_iv: list[tuple[float, float]] = []
    if teaser:
        t0 = max(m.start, m.peak_start - 0.3)
        teaser_iv = [(t0, min(t0 + TEASER_LEN, m.end))]
    # после вырезания пауз клип может стать короче 20 с — тогда добираем продолжение
    while True:
        main = speech_intervals(words, m.start, m.end)
        length = sum(b - a for a, b in teaser_iv + main)
        if length >= MIN_LEN or m.end >= min(src_total, m.start + MAX_LEN * 2.5):
            break
        m.end = min(src_total, m.end + 2.0)
    # и не длиннее 40 с
    over = length - MAX_LEN
    while over > 0 and main:
        a, b = main[-1]
        if b - a > over + 0.5:
            main[-1] = (a, b - over)
            over = 0
        else:
            main.pop()
            over -= b - a
    parts_src = teaser_iv + main
    # таймлайн выхода
    parts: list[tuple[float, float, float]] = []
    acc = 0.0
    for a, b in parts_src:
        parts.append((a, b, acc))
        acc += b - a
    total = acc

    chunks = word_chunks([w for w in words if m.start <= w.start < m.end], parts)
    ass = tmp / (out_mp4.stem + ".ass")
    build_ass(ass, m.hook, chunks, font, total)

    seek = max(0.0, m.start - 1.0)
    fc = []
    for k, (a, b, _) in enumerate(parts):
        fc.append(f"[0:v]trim={a - seek:.3f}:{b - seek:.3f},setpts=PTS-STARTPTS[v{k}]")
        if audio:
            fc.append(f"[0:a]atrim={a - seek:.3f}:{b - seek:.3f},asetpts=PTS-STARTPTS,"
                      f"afade=t=in:d=0.04,afade=t=out:st={max(0, b - a - 0.04):.3f}:d=0.04[a{k}]")
    n = len(parts)
    if audio:
        fc.append("".join(f"[v{k}][a{k}]" for k in range(n)) + f"concat=n={n}:v=1:a=1[cv][ca]")
    else:
        fc.append("".join(f"[v{k}]" for k in range(n)) + f"concat=n={n}:v=1:a=0[cv]")
    fc.append("[cv]split[bgs][fgs]")
    fc.append("[bgs]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,"
              "boxblur=25:3,eq=brightness=-0.08[bg]")
    # геймплей по центру: лёгкий кроп краёв (4:3), чтобы картинка была крупнее
    fc.append("[fgs]crop='min(iw,ih*4/3)':ih,scale=1080:-2[fg]")
    fc.append(f"[bg][fg]overlay=(W-w)/2:(H-h)/2,subtitles={ass.name},fps=30,format=yuv420p[vout]")

    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss", f"{seek:.3f}",
           "-t", f"{m.end - seek + 0.5:.3f}", "-i", str(video.resolve()),
           "-filter_complex", ";".join(fc), "-map", "[vout]"]
    if audio:
        cmd += ["-map", "[ca]", "-c:a", "aac", "-b:a", "192k"]
    cmd += ["-c:v", "libx264", "-preset", "medium", "-crf", "20", "-movflags", "+faststart",
            str(out_mp4.resolve())]
    run(cmd, cwd=tmp)  # cwd = папка с .ass, чтобы не мучиться с экранированием путей Windows
    return total


# ----------------------------------------------------------------------------- main

def process(video: Path, args) -> None:
    log(f"\n▶ {video.name}")
    stem = slug(video.stem)
    tmp = WORK / stem
    out_dir = OUTPUT / stem
    tmp.mkdir(parents=True, exist_ok=True)
    out_dir.mkdir(parents=True, exist_ok=True)

    total = duration_of(video)
    audio = has_audio(video)
    if not audio:
        log("  в видео нет звука — выбирать моменты не из чего.")
        return
    segs = transcribe(video, args.model, args.lang, tmp / "transcript.json", args.gpu)
    if not segs:
        log("  речь не найдена — пропускаю.")
        return
    log("  анализирую громкость…")
    loud = loudness_curve(video)
    words = [w for s in segs for w in s.words]

    moments = None
    if not args.no_llm and llm_available():
        log("  выбираю моменты через Claude…")
        moments = llm_moments(segs, loud, total, args.count)
    if moments is None:
        log("  выбираю моменты эвристикой (смех, эмоции, громкость)…")
        moments = heuristic_moments(segs, loud, total, args.count)

    if not moments:
        log("  сильных моментов не нашлось — ничего не режу (лучше пропустить, чем взять слабое).")
        return
    if len(moments) < args.count:
        log(f"  уверенных моментов: {len(moments)} из {args.count}. Слабые пропущены.")

    md = [f"# Клипы: {video.name}\n", f"Метод выбора: {moments[0].kind}. Длина исходника {fmt_ts(total)}.\n",
          "| # | Таймкод в исходнике | Длина | Оценка | Хук | Почему выбран |", "|---|---|---|---|---|---|"]
    for i, m in enumerate(moments, 1):
        name = f"short_{i:02d}"
        log(f"  [{i}/{len(moments)}] {fmt_ts(m.start)}–{fmt_ts(m.end)}  {m.hook}")
        length = render(video, m, words, out_dir / f"{name}.mp4", tmp, args.font, not args.no_teaser, audio, total)
        (out_dir / f"{name}.txt").write_text(
            f"ХУК (первая фраза):\n{m.hook}\n\nЗАГОЛОВОК:\n{m.title}\n\nОПИСАНИЕ:\n{m.description}\n\n"
            f"ХЭШТЕГИ:\n{' '.join(m.hashtags)}\n\nИСХОДНИК: {video.name} {fmt_ts(m.start)}–{fmt_ts(m.end)}\n",
            encoding="utf-8")
        md.append(f"| {i} | {fmt_ts(m.start)} – {fmt_ts(m.end)} | {length:.0f} с | {m.score} | "
                  f"{m.hook.replace('|', '/')} | {m.reason.replace('|', '/')} |")
    (out_dir / "clips.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    log(f"  ✔ готово: {out_dir}")


def main() -> None:
    for stream in (sys.stdout, sys.stderr):  # консоль Windows (cp866) не падает на эмодзи/кириллице
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
    ap = argparse.ArgumentParser(description="Нарезка Shorts из игровых стримов")
    ap.add_argument("source", nargs="?", help="файл, ссылка или пусто (= все видео из input/)")
    ap.add_argument("--count", type=int, default=10, help="сколько шортсов (по умолчанию 10)")
    ap.add_argument("--model", default="small", help="модель whisper: tiny/base/small/medium/large-v3")
    ap.add_argument("--lang", default=None, help="ru или en; по умолчанию определяется сам")
    ap.add_argument("--font", default=default_font(), help="шрифт субтитров")
    ap.add_argument("--gpu", action="store_true", help="распознавать на видеокарте NVIDIA (нужны CUDA 12 + cuDNN 9)")
    ap.add_argument("--no-llm", action="store_true", help="не использовать Claude даже при наличии ключа")
    ap.add_argument("--no-teaser", action="store_true", help="не ставить пик-момент в начало клипа")
    args = ap.parse_args()

    need_ffmpeg()
    for d in (INPUT, WORK, OUTPUT):
        d.mkdir(exist_ok=True)
    for video in collect_inputs(args.source):
        try:
            process(video, args)
        except Exception as e:
            log(f"  ✖ ошибка на {video.name}: {e}")


if __name__ == "__main__":
    main()
