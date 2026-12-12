"""Generate a deterministic academic dataset. All measures are fictional."""
from pathlib import Path
from random import Random
import json
import polars as pl

ROOT = Path(__file__).resolve().parents[1]
CITIES = [
    (4314902, "Porto Alegre", -30.03, -51.23, 1300000),
    (4305108, "Caxias do Sul", -29.17, -51.18, 470000),
    (4314407, "Pelotas", -31.77, -52.34, 320000),
    (4316907, "Santa Maria", -29.69, -53.81, 270000),
    (4314100, "Passo Fundo", -28.26, -52.41, 200000),
    (4315602, "Rio Grande", -32.03, -52.10, 190000),
    (4304606, "Canoas", -29.92, -51.18, 350000),
    (4313409, "Novo Hamburgo", -29.68, -51.13, 230000),
    (4302105, "Bento Gonçalves", -29.17, -51.52, 120000),
    (4301602, "Bagé", -31.33, -54.11, 115000),
    (4322400, "Uruguaiana", -29.75, -57.09, 118000),
    (4316808, "Santa Cruz do Sul", -29.72, -52.43, 130000),
]
AREAS = [(1,"Tecnologia","TI"), (2,"Saúde","Serviços de saúde"), (3,"Gestão","Administração"), (4,"Engenharias","Indústria")]
YEARS = list(range(2020,2026))


def rows():
    rng = Random(413)
    for city, _, _, _, base in CITIES:
        for year in YEARS:
            pop = round(base * (1 + .009 * (year - YEARS[0])) * rng.uniform(.98, 1.02))
            yield "demografia", dict(city=city, year=year, population=pop,
                youth=round(pop*rng.uniform(.13,.21)), income=round(rng.uniform(1600,4800)))
            for area, _, _ in AREAS:
                seats = max(20, round(pop*rng.uniform(.0002,.002)))
                enroll = round(seats*rng.uniform(.48,.98))
                jobs = round(pop*rng.uniform(.009,.055))
                yield "educacao", dict(city=city,year=year,area=area,seats=seats,
                    enroll=enroll,graduates=round(enroll*rng.uniform(.12,.4)),
                    courses=max(1,seats//100), institutions=max(1,seats//250))
                yield "rais", dict(city=city,year=year,area=area,jobs=jobs,
                    wage=round(rng.uniform(1900,8200)))
                yield "caged", dict(city=city,year=year,area=area,
                    hires=round(jobs*rng.uniform(.09,.32)), exits=round(jobs*rng.uniform(.08,.30)))


def run(root=ROOT):
    public = root / "frontend/public/data"
    public.mkdir(parents=True, exist_ok=True)
    for layer in ("bronze","silver","gold"):
        (root/"data"/layer).mkdir(parents=True,exist_ok=True)
    dims = {
        "dim_municipio":pl.DataFrame([dict(city=c,name=n,lat=lat,lon=lon) for c,n,lat,lon,_ in CITIES]),
        "dim_tempo":pl.DataFrame({"year":YEARS}),
        "dim_area_formacao":pl.DataFrame([dict(area=a,label=l,sector=s) for a,l,s in AREAS]),
    }
    gold = dict(dims)
    generated = list(rows())
    for name in ("demografia","educacao","rais","caged"):
        raw = root/"data/bronze"/f"{name}.ndjson"
        items = [row for group,row in generated if group == name]
        raw.write_text("".join(json.dumps(row)+"\n" for row in items),encoding="utf-8")
        keys = ["city","year"] + ([] if name == "demografia" else ["area"])
        clean = pl.read_ndjson(raw).sort(keys)
        if clean.select(keys).n_unique() != len(items) or any(clean.null_count().row(0)):
            raise ValueError(f"Chaves duplicadas ou valores nulos: {name}")
        for key, dim in zip(keys, dims.values()):
            if clean.join(dim,on=key,how="anti").height:
                raise ValueError(f"Chave órfã: {name}.{key}")
        if name == "caged":
            clean = clean.with_columns((pl.col("hires")-pl.col("exits")).alias("balance"))
        silver = root/"data/silver"/f"{name}.parquet"
        clean.write_parquet(silver)
        gold[f"fat_{name}"] = pl.read_parquet(silver)
    catalog = []
    for name,frame in gold.items():
        for target in (root/"data/gold",public):
            frame.write_parquet(target/f"{name}.parquet")
        catalog.append({"name":name,"rows":frame.height,"columns":frame.columns})
    (public/"catalog.json").write_text(json.dumps(catalog,indent=2),encoding="utf-8")
    print(f"Gold: {len(gold)} tabelas, {sum(f.height for f in gold.values())} linhas")


if __name__ == "__main__":
    run()
