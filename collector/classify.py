"""Réapplique les tables de genres (règles puis IA) sans refaire de collecte, puis exporte."""
from pathlib import Path

from scene import db
from scene.genres import GenreMapper, apply_ia, reapply_rules

import export

con = db.connect(Path(__file__).resolve().parent.parent / "data" / "scene.db")
mapper = GenreMapper()
print(f"Règles réappliquées : {reapply_rules(con, mapper)} spectacles")
print(f"Genres choisis par l'IA appliqués : {apply_ia(con)}")
for v, l in sorted(mapper.unknown):
    print(f"  libellé absent de la table : {v}: {l}")
con.close()
export.main()
