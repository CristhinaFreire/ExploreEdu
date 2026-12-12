import tempfile
import unittest
from pathlib import Path
import polars as pl
import duckdb
from data_engineering.pipeline import run, CITIES, YEARS, AREAS


class PipelineTests(unittest.TestCase):
    def test_analytics_query(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            run(root)
            source = Path(__file__).resolve().parents[1] / "frontend/src/queries.ts"
            sql = source.read_text(encoding="utf-8").split("`")[1]
            with duckdb.connect() as db:
                for file in (root/"data/gold").glob("*.parquet"):
                    db.read_parquet(str(file)).create_view(file.stem)
                whole = db.execute(sql,[0,2025,0,0])
                names = [c[0] for c in whole.description]
                rows = [dict(zip(names,row)) for row in whole.fetchall()]
                self.assertEqual(len(rows),len(CITIES)*len(YEARS))
                self.assertTrue(all(0 <= r["score"] <= 100 for r in rows))
                city = CITIES[0][0]
                subset = db.execute(sql,[1,2024,city,city]).fetchall()
                self.assertEqual(len(subset),len(YEARS)-1)
                self.assertTrue(all(r[names.index("city")]==city for r in subset))
                self.assertEqual(subset[-1][names.index("population")],
                    next(r["population"] for r in rows if r["city"]==city and r["year"]==2024))

    def test_reproducible_model(self):
        with tempfile.TemporaryDirectory() as a, tempfile.TemporaryDirectory() as b:
            first, second = Path(a), Path(b)
            run(first)
            run(second)
            public = Path("frontend/public/data")
            frames = {}
            for file in (first/public).glob("*.parquet"):
                frame = pl.read_parquet(file)
                self.assertTrue(frame.equals(pl.read_parquet(second/public/file.name)))
                self.assertLess(file.stat().st_size,25*1024*1024)
                frames[file.stem] = frame
            self.assertEqual(len(frames),7)
            self.assertEqual(frames["fat_demografia"].height,len(CITIES)*len(YEARS))
            self.assertEqual(frames["fat_caged"].height,len(CITIES)*len(YEARS)*len(AREAS))
            work = frames["fat_caged"]
            self.assertTrue(work.select((pl.col("balance")==pl.col("hires")-pl.col("exits")).all()).item())
            edu = frames["fat_educacao"]
            self.assertTrue(edu.select((pl.col("graduates")<=pl.col("enroll")).all()).item())
