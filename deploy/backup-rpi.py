#!/usr/bin/env python3
"""Copia de seguridad atómica (online) de la base de datos SQLite de Mi Despensa.

Usa sqlite3.Connection.backup() para copiar sin riesgo de corrupción aunque la app
esté escribiendo, comprime en .gz y conserva los últimos 14 días.
"""

from datetime import datetime, timezone
import gzip
from pathlib import Path
import shutil
import sqlite3
import tempfile

APP_DIR = Path("/home/huelva/mi-despensa")
DB_PATH = APP_DIR / "data" / "midespensa.db"
BACKUP_DIR = APP_DIR / "backups"
KEEP_DAYS = 14


def main() -> None:
    if not DB_PATH.exists():
        print(f"Base de datos no encontrada en {DB_PATH}; omitiendo backup.")
        return

    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d_%H%M")
    out_gz = BACKUP_DIR / f"midespensa-{stamp}.db.gz"

    with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as tmp:
        tmp_path = Path(tmp.name)

    try:
        src = sqlite3.connect(str(DB_PATH))
        dst = sqlite3.connect(str(tmp_path))
        with dst:
            src.backup(dst)
        dst.close()
        src.close()

        with open(tmp_path, "rb") as f_in, gzip.open(out_gz, "wb") as f_out:
            shutil.copyfileobj(f_in, f_out)
    finally:
        tmp_path.unlink(missing_ok=True)

    # Retener solo los últimos KEEP_DAYS backups
    backups = sorted(BACKUP_DIR.glob("midespensa-*.db.gz"), reverse=True)
    for old in backups[KEEP_DAYS:]:
        old.unlink(missing_ok=True)

    size_kb = out_gz.stat().st_size / 1024
    print(f"Backup completado: {out_gz.name} ({size_kb:.1f} KB, retenidos {min(len(backups), KEEP_DAYS)})")


if __name__ == "__main__":
    main()
