"""Convert the official IBGE municipal mesh to compact SVG paths for the browser."""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "work" / "rs-municipios-r5.geojson"
TARGET = ROOT / "frontend" / "public" / "data" / "rs-municipios.svg.json"


def rings(geometry):
    return geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]


def run():
    geo = json.loads(SOURCE.read_text(encoding="utf-8"))
    points = [point for feature in geo["features"] for polygon in rings(feature["geometry"])
              for ring in polygon for point in ring]
    min_x, max_x = min(point[0] for point in points), max(point[0] for point in points)
    min_y, max_y = min(point[1] for point in points), max(point[1] for point in points)
    scale = min(564 / (max_x - min_x), 344 / (max_y - min_y))

    def project(point):
        return (round(18 + (point[0] - min_x) * scale, 1), round(372 - (point[1] - min_y) * scale, 1))

    paths = []
    for feature in geo["features"]:
        commands = []
        projected = []
        for polygon in rings(feature["geometry"]):
            for ring in polygon:
                # The API quality-minima geometry is already simplified. Keep every second
                # interior vertex to stay light while retaining municipal boundaries.
                reduced = ring[:1] + ring[1:-1:2] + ring[-1:]
                coords = [project(point) for point in reduced]
                projected.extend(coords)
                commands.append("M" + " L".join(f"{x} {y}" for x, y in coords) + " Z")
        paths.append({"city": int(feature["properties"]["codarea"]), "path": " ".join(commands),
                      "bbox": [min(x for x, _ in projected), min(y for _, y in projected),
                               max(x for x, _ in projected), max(y for _, y in projected)]})
    TARGET.write_text(json.dumps(paths, separators=(",", ":")), encoding="utf-8")
    print(f"{len(paths)} municípios; {TARGET.stat().st_size / 1024:.0f} KiB")


if __name__ == "__main__":
    run()
