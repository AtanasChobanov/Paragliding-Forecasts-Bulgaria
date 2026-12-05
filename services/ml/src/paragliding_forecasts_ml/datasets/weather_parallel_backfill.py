"""Bounded concurrent downloads with serial offline processing and SQLite writes."""

from __future__ import annotations

import shutil
from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait
from pathlib import Path

from . import weather_backfill_cli as backfill


def run_parallel(args, directory: Path, sample: dict, database_url: str) -> list[dict]:
    root = args.project_root.resolve()
    jobs = []
    for job in sample["jobs"]:
        if len(jobs) >= args.max_jobs:
            break
        state = backfill._job_status(root, job)
        if state["state"] == "persisted":
            backfill._require_persisted_row(database_url, root, job["run_key"], job)
            continue
        # Full bytes also cover partially downloaded jobs conservatively. Each
        # active or waiting job keeps scratch until serial processing completes.
        raw_bytes = (
            0 if state["state"] == "raw_complete_or_offline_pending" else job["selected_bytes"]
        )
        jobs.append((job, raw_bytes + 2 * 2**30))

    results = {}
    next_index = 0
    reserve = sample.get("minimum_free_gib", args.minimum_free_gib) * 2**30
    active = {}
    # Exiting this context waits for active downloads even on exceptions or
    # Ctrl+C, before the caller removes the batch lock. Completed raw is resumable.
    with ThreadPoolExecutor(max_workers=args.max_workers) as executor:
        while next_index < len(jobs) or active:
            while next_index < len(jobs) and len(active) < args.max_workers:
                # A download can fail while the coordinator processes another
                # run. Observe that failure before admitting more work.
                for future in active:
                    if future.done():
                        future.result()
                job, required = jobs[next_index]
                reserved = sum(item[1] for item in active.values())
                if shutil.disk_usage(root).free < reserve + reserved + required:
                    if active:
                        break
                    raise backfill.BackfillError(
                        "Free space is below planned job bytes plus reserve and active downloads."
                    )
                future = executor.submit(backfill._download_job, args, directory, job)
                active[future] = (next_index, required)
                next_index += 1
            done, _ = wait(active, return_when=FIRST_COMPLETED)
            for future in sorted(done, key=lambda item: active[item][0]):
                index, _required = active[future]
                timing = future.result()
                completed = backfill._finish_job(args, jobs[index][0], timing)
                results[index] = completed
                del active[future]
                if completed["status"] not in {
                    "inserted",
                    "revalidated_no_op",
                    "recovered_committed_write",
                }:
                    return [results[key] for key in sorted(results)]
    return [results[key] for key in sorted(results)]
