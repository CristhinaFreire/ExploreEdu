"""Package only project deliverables and verify the ZIP CRC."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
output = root.parent / "ExploreEdu.zip"
folders = ["data", "data_engineering", "docs", "scripts", "tests",
           "frontend/src", "frontend/public/data", "frontend/dist"]
files = [root/name for name in ("README.md", "requirements.txt", ".gitignore")]
files.extend(path for path in (root/"frontend").iterdir() if path.is_file())
for folder in folders:
    files.extend(path for path in (root/folder).rglob("*")
                 if path.is_file() and "__pycache__" not in path.parts)
with ZipFile(output, "w", compression=ZIP_DEFLATED) as archive:
    for path in sorted(files):
        archive.write(path, Path("ExploreEdu")/path.relative_to(root))
with ZipFile(output) as archive:
    bad = archive.testzip()
    if bad:
        raise RuntimeError(f"Falha CRC: {bad}")
    print(f"{len(archive.namelist())} arquivos verificados, {output.stat().st_size} bytes")
