"""T15: Premier League history from football-data.co.uk (results + closing odds).

CSVs are cached in model/data/raw. Team names are mapped to API-Football's names so that
exported params line up with the `teams` table.
"""

from __future__ import annotations

import time
import urllib.request
from pathlib import Path

import pandas as pd

# Season codes as football-data uses them: "2526" = 2025/26. The last one is the current season.
SEASONS = ["2122", "2223", "2324", "2425", "2526", "2627"]
URL = "https://football-data.co.uk/mmz4281/{code}/E0.csv"
RAW_DIR = Path(__file__).resolve().parent.parent / "data" / "raw"
# The current season's file changes every matchweek; re-download when older than this.
CURRENT_MAX_AGE_S = 12 * 3600

# football-data name -> API-Football name (names not listed are identical)
TEAM_NAMES = {
    "Man City": "Manchester City",
    "Man United": "Manchester United",
    "Nott'm Forest": "Nottingham Forest",
    "Sheffield United": "Sheffield Utd",
}

COLUMNS = ["season", "date", "home", "away", "hg", "ag", "odds_h", "odds_d", "odds_a"]


def season_label(code: str) -> str:
    """'2526' -> '2025/26'"""
    if len(code) != 4 or not code.isdigit():
        raise ValueError(f"bad season code {code!r}")
    return f"20{code[:2]}/{code[2:]}"


def canonical_team(name: str) -> str:
    name = name.strip()
    return TEAM_NAMES.get(name, name)


def download(code: str, refresh: bool = False) -> Path:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    path = RAW_DIR / f"E0_{code}.csv"
    stale = code == SEASONS[-1] and path.exists() and time.time() - path.stat().st_mtime > CURRENT_MAX_AGE_S
    if refresh or stale or not path.exists():
        req = urllib.request.Request(URL.format(code=code), headers={"User-Agent": "tawaqo3-model/0.1"})
        with urllib.request.urlopen(req, timeout=30) as res:
            body = res.read()
        if not body.startswith((b"Div", b"\xef\xbb\xbfDiv")):
            raise RuntimeError(f"unexpected content for season {code}")
        path.write_bytes(body)
    return path


def parse_csv(path: Path, code: str) -> pd.DataFrame:
    """One season file -> rows with COLUMNS. Unplayed rows are dropped."""
    raw = pd.read_csv(path, encoding="utf-8-sig", encoding_errors="replace")
    raw = raw.dropna(subset=["HomeTeam", "AwayTeam", "FTHG", "FTAG"])

    def col(*names: str) -> pd.Series:
        for n in names:
            if n in raw.columns:
                return pd.to_numeric(raw[n], errors="coerce")
        return pd.Series(float("nan"), index=raw.index)

    out = pd.DataFrame({
        "season": season_label(code),
        "date": pd.to_datetime(raw["Date"], dayfirst=True, format="mixed"),
        "home": raw["HomeTeam"].map(canonical_team),
        "away": raw["AwayTeam"].map(canonical_team),
        "hg": raw["FTHG"].astype(int),
        "ag": raw["FTAG"].astype(int),
        # Market-average closing odds: benchmark only, never a model input (CLAUDE.md section 6)
        "odds_h": col("AvgCH", "PSCH"),
        "odds_d": col("AvgCD", "PSCD"),
        "odds_a": col("AvgCA", "PSCA"),
    })
    return out[COLUMNS]


def load_matches(codes: list[str] | None = None, refresh: bool = False) -> pd.DataFrame:
    frames = [parse_csv(download(c, refresh), c) for c in (codes or SEASONS)]
    df = pd.concat(frames, ignore_index=True).sort_values(["date", "home"], kind="stable")
    return df.reset_index(drop=True)
