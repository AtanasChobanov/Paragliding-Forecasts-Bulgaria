"""Deterministic Bulgarian evaluation report, with auditable FP/FN examples."""

from __future__ import annotations

from .backtest_metrics import classification
from .backtest_models import EvaluationCase

LIMITATIONS = (
    (
        "Оценяваме записано XC постижение в избрания cohort с проверима активност. "
        "Дните без полети са unknown, а не отрицателни примери; това не е оценка за всички календарни дни."
    ),
    (
        "Един независим исторически сезон; съседните дати могат да са зависими. "
        "Bootstrap групира по target date, но не моделира зависимостта между съседни дати."
    ),
    "95% интервалите за delta Brier са приблизителни и индивидуални, без едновременна 95% гаранция.",
    (
        "300+ е exploratory поради оскъдната подкрепа; повторенията с нула положителни случаи "
        "остават валидни за Brier и са преброени."
    ),
    (
        "Моделът остава baseline, not_calibrated и low confidence. Няма fit, калибрация, "
        "избор на прагове или повишаване на UI confidence по holdout резултатите."
    ),
    "Прогнозите са информационни; отчетът не оценява метеорологична безопасност и не гарантира полет.",
)


def number(value: float | None, *, percent: bool = False) -> str:
    if value is None:
        return "—"
    scaled = value * 100 if percent else value
    precision = 2 if percent else 4
    result = f"{scaled:.{precision}f}"
    if scaled and float(result) == 0:
        result = f"{scaled:.3e}"
    return result + ("%" if percent else "")


def report(metadata: dict, metrics: dict, cases: tuple[EvaluationCase, ...], rates: dict) -> bytes:
    lines = [
        "# Независим XC бактест — source season 2025",
        "",
        f"Модел: `{metadata['model_id']}`",
        f"Joined dataset: `{metadata['dataset_id']}`",
        f"Протокол: `{metadata['protocol_version']}`",
        "",
        "Delta = Brier(model) − Brier(constant); отрицателна стойност е по-добра за модела.",
        "Primary: равна средна от шестте клетки 100+/200+ × D+1/D+2/D+3.",
        "",
        "| Оценка | Model Brier | Constant Brier | Delta | 95% CI delta | Причина при липса |",
        "| --- | ---: | ---: | ---: | --- | --- |",
    ]
    primary = metrics["primary"]

    def ci_text(ci):
        if ci["undefined_reason"] is not None:
            return ci["undefined_reason"]
        interpretation = {
            "same_measured_brier": "еднакъв измерен Brier",
            "lower_model_brier": "подкрепа за по-нисък Brier на модела",
            "higher_model_brier": "подкрепа за по-висок Brier на модела",
            "inconclusive_direction": "неубедителна посока",
        }[ci["interpretation"]]
        return f"[{number(ci['lower'])}, {number(ci['upper'])}]; {interpretation}"

    lines.append(
        f"| Primary | {number(primary['model'])} | {number(primary['constant'])} | "
        f"{number(primary['delta_brier'])} | {ci_text(primary['delta_brier_ci95'])} | "
        f"{primary['undefined_reason'] or '—'} |"
    )
    for key, cell in metrics["cells"].items():
        lines.append(
            f"| {key} | {number(cell['model']['brier'] if cell['model'] else None)} | "
            f"{number(cell['constant']['brier'] if cell['constant'] else None)} | "
            f"{number(cell['delta_brier'])} | {ci_text(cell['delta_brier_ci95'])} | "
            f"{cell['scores_undefined_reason'] or '—'} |"
        )
    lines += [
        "",
        "## Покритие и подкрепа",
        "",
        (
            f"Сезонен одит: {metadata['audit_context']['calendar_site_days']} площадка–ден; "
            f"unknown по праг: {metadata['audit_context']['unknown_site_days']}."
        ),
        "",
        "| Клетка | Очаквани | Изключени | Липсващ prediction | Оценени | Площадка–ден | Дати | Положителни площадка–ден / дати | Валидни / невалидни bootstrap | Нула positives (300+) |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: |",
    ]
    for key, cell in metrics["cells"].items():
        c, ci = cell["coverage"], cell["delta_brier_ci95"]
        s = c["scored"]
        lines.append(
            f"| {key} | {c['expected']['row_count']} | {c['excluded']['row_count']} | "
            f"{c['prediction_missing']['row_count']} | {s['row_count']} | {s['site_day_count']} | "
            f"{s['target_date_count']} | {s['positive_site_day_count']} / {s['positive_target_date_count']} | "
            f"{ci['valid_replicates']} / {ci['invalid_replicates']} | {ci['zero_positive_replicates'] if ci['zero_positive_replicates'] is not None else '—'} |"
        )
    lines += [
        "",
        "Подкрепа по площадки (без отделни метрики/интервали):",
        "",
        "| Площадка | Праг | Очаквани | Изключени | Липсващи | Оценени | Положителни площадка–ден / дати |",
        "| --- | --- | ---: | ---: | ---: | ---: | --- |",
    ]
    for site, detail in metrics["sites"].items():
        for threshold, counts in detail["thresholds"].items():
            s = counts["scored"]
            lines.append(
                f"| {site}: {detail['site_slug']} | {threshold}+ | {counts['expected']['row_count']} | "
                f"{counts['excluded']['row_count']} | {counts['prediction_missing']['row_count']} | "
                f"{s['row_count']} | {s['positive_site_day_count']} / {s['positive_target_date_count']} |"
            )
    conversion = metadata["conversion"]
    lines += [
        "",
        "## Константи и диагностични прагове",
        "",
        (
            f"Development conversion support: {conversion['k']}/{conversion['n']}. "
            "Честотите са замразени от уникални development площадка–ден с sampling weights."
        ),
        "",
    ]
    for t in (100, 200, 300):
        lines.append(
            f"- {t}+: historical cutoff {number(rates[f'p{t}'], percent=True)}; отделна справка при 50%."
        )
    lines += [
        "",
        "p ≥ cutoff се брои за положителна прогноза. Това не е alert policy.",
        (
            f"P300 ≤ development conversion {conversion['k']}/{conversion['n']}. "
            "При conversion под 50% справката при 50% има TP=FP=0 и всички положителни етикети са FN."
        ),
        "",
        "## Вероятностни и classification диагностики",
        "",
        "| Клетка | Метод | Log loss | ROC-AUC | AP | Cutoff | TP / FP / TN / FN | Precision | Recall | F1 | Accuracy |",
        "| --- | --- | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: | ---: |",
    ]
    for key, cell in metrics["cells"].items():
        for name in ("model", "constant"):
            scores = cell[name]
            if scores is None:
                continue
            for cut, d in scores["diagnostics"].items():
                counts = " / ".join(str(d["confusion_counts"][k]) for k in ("tp", "fp", "tn", "fn"))
                lines.append(
                    f"| {key} | {name} | {number(scores['log_loss'])} | {number(scores['roc_auc'])} | "
                    f"{number(scores['average_precision'])} | {cut}: {number(d['cutoff'], percent=True)} | "
                    f"{counts} | {number(d['precision'])} | {number(d['recall'])} | "
                    f"{number(d['f1'])} | {number(d['accuracy'])} |"
                )
    lines += [
        "",
        "Undefined причините и weighted confusion counts са запазени изцяло в metrics.json.",
        "",
        "## Calibration диагностика (без корекция на модела)",
        "",
        "Интервалите са [lower, upper), последният включва 1. Празните bins са изрично празни.",
        "",
        "| Клетка | Метод | Bin | Редове | Weight | Positives | Площадка–ден / дати | Средна p | Наблюдавана честота |",
        "| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: |",
    ]
    for key, cell in metrics["cells"].items():
        for name in ("model", "constant"):
            if cell[name] is None:
                continue
            for b in cell[name]["calibration"]:
                bracket = "]" if b["upper_inclusive"] else ")"
                lines.append(
                    f"| {key} | {name} | [{b['lower']}, {b['upper']}{bracket} | {b['row_count']} | "
                    f"{number(b['weight_sum'])} | {b['positive_row_count']} | "
                    f"{b['site_day_count']} / {b['target_date_count']} | "
                    f"{number(b['mean_probability'], percent=True)} | {number(b['observed_frequency'], percent=True)} |"
                )
    lines += [
        "",
        "## Проследими FP/FN примери",
        "",
        (
            "До 5 FP (най-висока p) и 5 FN (най-ниска p) за всяка horizon/threshold/cutoff клетка; "
            "при равенство: target date, site ID, horizon, run. Всички случаи са в evaluation_rows.jsonl."
        ),
        "",
        "| Клетка | Cutoff | Случай | Дата / площадка | p | max km / полети | Run | Input SHA / Label SHA / Source flight IDs |",
        "| --- | --- | --- | --- | ---: | --- | --- | --- |",
    ]
    for index, t in enumerate((100, 200, 300)):
        for h in (1, 2, 3):
            for cut_name, cutoff in (("historical", rates[f"p{t}"]), ("reference_50", 0.5)):
                for error in ("fp", "fn"):
                    candidates = [
                        r
                        for r in cases
                        if r.horizon_days == h
                        and r.probabilities[index] is not None
                        and cutoff is not None
                        and classification(r.probabilities[index], r.labels[index], cutoff) == error
                    ]
                    candidates.sort(
                        key=lambda r: (
                            (-1 if error == "fp" else 1) * r.probabilities[index],
                            r.target_local_date,
                            r.site_id,
                            r.horizon_days,
                            r.run_key,
                        )
                    )
                    if not candidates:
                        lines.append(
                            f"| {t}/D+{h} | {cut_name} | {error.upper()}: 0 случая | — | — | — | — | — |"
                        )
                    for r in candidates[:5]:
                        ev = r.label_evidence
                        refs = ev["labels"][str(t)]["positive_source_flight_ids"]
                        lines.append(
                            f"| {t}/D+{h} | {cut_name}: {number(cutoff, percent=True)} | "
                            f"{error.upper()} (label {r.labels[index]}) | {r.target_local_date} / {r.site_slug} | "
                            f"{number(r.probabilities[index], percent=True)} | {ev['max_distance_km']} / {ev['flight_count']} | "
                            f"`{r.run_key}` | `{r.input_sha256}` / `{r.label_row_sha256}` / {', '.join(refs) or '—'} |"
                        )
    lines += ["", "## Ограничения", "", *(f"- {s}" for s in LIMITATIONS), ""]
    return "\n".join(lines).encode("utf-8")
