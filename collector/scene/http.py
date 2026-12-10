"""Client HTTP « poli » : s'identifie, respecte robots.txt, espace les requêtes,
et archive chaque page brute (traçabilité de la méthode)."""
from __future__ import annotations

import hashlib
import time
import urllib.robotparser
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse

import requests

USER_AGENT = (
    "SceneArmonieBot/0.1 (projet etudiant M2 Data & Customer Experience - "
    "veille concurrentielle La Seine Musicale ; collecte limitee et espacee)"
)
DELAY_SECONDS = 3.0
TIMEOUT = 30


class BlockedByRobots(Exception):
    pass


class PoliteClient:
    def __init__(self, raw_dir: Path | None = None, delay: float = DELAY_SECONDS):
        self.session = requests.Session()
        self.session.headers.update({"User-Agent": USER_AGENT, "Accept-Language": "fr-FR,fr;q=0.9"})
        self.delay = delay
        self.raw_dir = raw_dir
        self._last_request: dict[str, float] = {}
        self._robots: dict[str, urllib.robotparser.RobotFileParser | None] = {}
        self.n_requests = 0

    # -- robots.txt -------------------------------------------------------
    def _robots_for(self, url: str):
        host = urlparse(url).netloc
        if host not in self._robots:
            rp = urllib.robotparser.RobotFileParser()
            robots_url = f"{urlparse(url).scheme}://{host}/robots.txt"
            try:
                r = self.session.get(robots_url, timeout=TIMEOUT)
                self.n_requests += 1
                if r.status_code == 200:
                    rp.parse(r.text.splitlines())
                    self._robots[host] = rp
                else:  # pas de robots.txt => tout est autorisé par convention
                    self._robots[host] = None
            except requests.RequestException:
                self._robots[host] = None
            self._last_request[host] = time.monotonic()
        return self._robots[host]

    def allowed(self, url: str) -> bool:
        rp = self._robots_for(url)
        return True if rp is None else rp.can_fetch(USER_AGENT, url)

    # -- requête ----------------------------------------------------------
    def get(self, url: str) -> str:
        if not self.allowed(url):
            raise BlockedByRobots(url)
        host = urlparse(url).netloc
        wait = self.delay - (time.monotonic() - self._last_request.get(host, 0))
        if wait > 0:
            time.sleep(wait)
        r = self.session.get(url, timeout=TIMEOUT)
        self._last_request[host] = time.monotonic()
        self.n_requests += 1
        r.raise_for_status()
        r.encoding = r.encoding or "utf-8"
        if self.raw_dir:
            self._archive(url, r.text)
        return r.text

    def _archive(self, url: str, body: str) -> None:
        day = datetime.now().strftime("%Y-%m-%d")
        host = urlparse(url).netloc.replace("www.", "")
        name = hashlib.sha1(url.encode()).hexdigest()[:12] + ".html"
        path = self.raw_dir / day / host
        path.mkdir(parents=True, exist_ok=True)
        (path / name).write_text(f"<!-- {url} -->\n{body}", encoding="utf-8")
