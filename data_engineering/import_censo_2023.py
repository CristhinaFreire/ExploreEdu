"""Create a deployable, traceable 2023 Censo ES course/IES cut.

The input is the official INEP microdata package.  The public extract retains
only offer and student-count fields needed by the browser; it intentionally
does not include student-level data.
"""
from pathlib import Path
import json
import shutil
import polars as pl

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "microdados_censo_da_educacao_superior_2023" / "dados"
COURSES = SOURCE / "MICRODADOS_CADASTRO_CURSOS_2023.CSV"
IES = SOURCE / "MICRODADOS_ED_SUP_IES_2023.CSV"
OUT = ROOT / "frontend" / "public" / "data"


def utf8_copy(source: Path) -> Path:
    """Polars scans UTF-8 only; INEP's 2023 CSV is Windows-1252."""
    target = ROOT / "work" / f"{source.stem}.utf8.csv"
    target.parent.mkdir(exist_ok=True)
    with source.open("r", encoding="cp1252", newline="") as read, target.open("w", encoding="utf-8", newline="") as write:
        shutil.copyfileobj(read, write)
    return target


def run() -> None:
    if not COURSES.exists() or not IES.exists():
        raise FileNotFoundError("Extraia os CSVs oficiais do Censo 2023 antes de executar a importação.")

    course_input, ies_input = utf8_copy(COURSES), utf8_copy(IES)
    course_columns = [
        "NU_ANO_CENSO", "SG_UF", "NO_MUNICIPIO", "CO_MUNICIPIO", "CO_IES", "NO_CURSO",
        "CO_CURSO", "NO_CINE_AREA_GERAL", "TP_GRAU_ACADEMICO", "TP_MODALIDADE_ENSINO",
        "QT_CURSO", "QT_VG_TOTAL", "QT_ING", "QT_MAT", "QT_CONC",
    ]
    ies_columns = ["CO_IES", "NO_IES", "TP_REDE", "TP_CATEGORIA_ADMINISTRATIVA", "TP_ORGANIZACAO_ACADEMICA"]
    cursos = (
        pl.scan_csv(course_input, separator=";", encoding="utf8", infer_schema_length=5000,
                    schema_overrides={"CO_IES": pl.Int64, "CO_CURSO": pl.Int64})
        .select(course_columns)
        .filter(pl.col("SG_UF") == "RS")
        .with_columns([
            pl.when(pl.col("TP_MODALIDADE_ENSINO") == 1).then(pl.lit("Presencial"))
              .when(pl.col("TP_MODALIDADE_ENSINO") == 2).then(pl.lit("EaD"))
              .otherwise(pl.lit("Não informado")).alias("modalidade"),
        ])
    )
    ies = (pl.scan_csv(ies_input, separator=";", encoding="utf8", infer_schema_length=5000,
                       schema_overrides={"CO_IES": pl.Int64})
           .select(ies_columns)
           .unique("CO_IES"))
    cut = (
        cursos.join(ies, on="CO_IES", how="left")
        .with_columns([
            pl.col("QT_CURSO").cast(pl.Int64, strict=False).fill_null(0),
            pl.col("QT_VG_TOTAL").cast(pl.Int64, strict=False).fill_null(0),
            pl.col("QT_ING").cast(pl.Int64, strict=False).fill_null(0),
            pl.col("QT_MAT").cast(pl.Int64, strict=False).fill_null(0),
            pl.col("QT_CONC").cast(pl.Int64, strict=False).fill_null(0),
        ])
        .select([
            pl.col("NU_ANO_CENSO").alias("ano"), pl.col("NO_MUNICIPIO").alias("municipio"),
            pl.col("CO_MUNICIPIO").alias("cod_municipio"), pl.col("CO_IES").alias("cod_ies"),
            pl.col("NO_IES").fill_null("IES sem denominação no recorte").alias("ies"),
            pl.col("NO_CURSO").alias("curso"), pl.col("CO_CURSO").alias("cod_curso"),
            pl.col("NO_CINE_AREA_GERAL").fill_null("Não classificada").alias("area_cine"),
            pl.col("TP_GRAU_ACADEMICO").alias("grau"), pl.col("modalidade"),
            pl.when(pl.col("TP_REDE") == 1).then(pl.lit("Pública")).otherwise(pl.lit("Privada")).alias("rede"),
            pl.col("TP_CATEGORIA_ADMINISTRATIVA").alias("categoria_administrativa"),
            # A row is the observable offer of a course by IES/localidade/modalidade.
            # QT_CURSO is zero in many EaD records, therefore it cannot represent offer
            # presence consistently across modalities.
            pl.lit(1).alias("ofertas"), pl.col("QT_VG_TOTAL").alias("vagas"),
            pl.col("QT_ING").alias("ingressantes"), pl.col("QT_MAT").alias("matriculas"), pl.col("QT_CONC").alias("concluintes"),
        ])
        .collect()
    )
    keys = ["ano", "cod_municipio", "cod_ies", "cod_curso", "modalidade"]
    if cut.select(keys).n_unique() != cut.height:
        raise ValueError("Grão inesperado: há chaves curso/IES/modalidade duplicadas.")
    if cut.select(pl.col("curso").is_null().sum(), pl.col("ies").is_null().sum()).row(0) != (0, 0):
        raise ValueError("Campos essenciais nulos no recorte.")
    OUT.mkdir(parents=True, exist_ok=True)
    target = OUT / "censo_es_cursos_ies_2023_rs.parquet"
    cut.write_parquet(target, compression="zstd")
    metadata = {
        "name": "censo_es_cursos_ies_2023_rs",
        "source": "Censo da Educação Superior 2023 — Inep",
        "source_url": "https://download.inep.gov.br/microdados/microdados_censo_da_educacao_superior_2023.zip",
        "period": 2023,
        "geography": "Rio Grande do Sul",
        "grain": "curso / IES / município de oferta / modalidade",
        "rows": cut.height,
        "columns": cut.columns,
        "quality_checks": ["chave única por curso/IES/modalidade", "curso e IES não nulos", "somente UF RS"],
    }
    (OUT / "censo_es_cursos_ies_2023_rs.metadata.json").write_text(json.dumps(metadata, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{cut.height:,} linhas; {target.stat().st_size / 1024 / 1024:.1f} MiB")


if __name__ == "__main__":
    run()
