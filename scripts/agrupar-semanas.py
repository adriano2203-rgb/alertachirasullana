"""Agrupa registros públicos del CDC Perú por distrito, año y semana.

Uso: python scripts/agrupar-semanas.py DENGUE.csv
Genera salud-semanas.js junto a salud.html. Solo conserva recuentos.
"""
import argparse
from collections import Counter
import csv
import json
from pathlib import Path

YEARS = (2023, 2024, 2025)
DISTRICTS = tuple(str(code) for code in range(200601, 200609))


def weekly_counts(path):
    counts = Counter()
    with path.open(encoding='utf-8-sig', errors='replace', newline='') as file:
        for row in csv.DictReader(file):
            if row['ubigeo'] not in DISTRICTS:
                continue
            if not row['ano'].isdigit() or not row['semana'].isdigit():
                continue
            year, week = int(row['ano']), int(row['semana'])
            if year in YEARS and 1 <= week <= 53:
                counts[row['ubigeo'], year, week] += 1
    if any(not any(y == year for _, y, _ in counts) for year in YEARS):
        raise ValueError(f'Sin registros de Sullana para uno de los años esperados: {path}')
    return {
        year: {
            code: [counts.get((code, year, week)) for week in range(1, 54 if
                   any(counts[other, year, 53] for other in DISTRICTS) else 53)]
            for code in DISTRICTS
        } for year in YEARS
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('dengue', type=Path)
    paths = parser.parse_args()
    series = weekly_counts(paths.dengue)
    target = Path(__file__).resolve().parents[1] / 'salud-semanas.js'
    target.write_text("'use strict';\n\n// Registros agregados del CDC Perú. Ver SALUD.md.\n"
                      'window.ALERTA_CHIRA_SEMANAS = ' +
                      json.dumps(series, ensure_ascii=False, separators=(',', ':')) + ';\n',
                      encoding='utf-8')
    print({year: sum(value or 0 for data in records.values() for value in data)
           for year, records in series.items()})


if __name__ == '__main__':
    main()
