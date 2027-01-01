# Rollback, Issue Diagnosis & Recovery Guide

Meridian CRM provides two complementary rollback layers so you and your customers can recover immediately from any defect, bad data change, or unexpected rollout.

## Layer 1: In-App Release Snapshot & Rollback

Open **Releases & Rollback** in the left navigation bar:

1. **Before any change**: Click **Create Snapshot** with a semantic version tag (e.g., `v1.2.0`) and change notes. This saves:
   - A permanent release marker in Firestore (`/releases`) with record counts and operational metrics.
   - A downloadable JSON backup containing your accounts, contacts, leads, opportunities, cases, workflows, and settings.
   - A local quick-restore checkpoint in your browser for instant recovery.
2. **If an issue occurs**: Click **Roll Back** on any previous stable snapshot to:
   - Mark the target version as `Active` and flag the displaced version as `Rolled Back`.
   - Restore your workspace records from the snapshot backup (or upload a previously downloaded `.json` backup file).
3. **Always audit and inform**: Use the **Issue & Opportunity Diagnosis** form to log the incident and generate:
   - Likely root cause summary
   - **Areas of opportunity** (process, data hygiene, workflow, or engineering improvements)
   - **Focus metrics** with target thresholds and why they matter
   - Concrete recovery **insights** and a plain-language customer notice draft

## Layer 2: Infrastructure Rollback

### Docker / VPS
```bash
# Tag previous known-good image before updating
docker tag meridian-crm:latest meridian-crm:previous

# Roll back immediately
docker stop meridian-crm && docker rm meridian-crm
docker run -d -p 3000:3000 --env-file .env --name meridian-crm meridian-crm:previous
```

### Google Cloud Run
```bash
gcloud run revisions list --service meridian-crm
gcloud run services update-traffic meridian-crm --to-revisions=<PREVIOUS_REVISION>=100
```

### Git Release Rollback
```bash
git log --oneline -n 10
git revert <bad-commit-sha>
npm run build
```

## Key Metrics to Monitor During & After Rollback

| Metric | Target | Action Threshold | What It Signals |
| --- | --- | --- | --- |
| API Health (`/api/health`) | 200 OK | Any non-200 | Container/runtime availability |
| Firestore Permission Errors | 0 | >= 1 | Schema mismatch or rules regression |
| Lead Conversion Latency | < 2s | > 5s | Batch write contention or quota throttle |
| Open Escalated Cases | 0 critical | >= 1 critical | Customer-facing operational impact |
| At-Risk Account Churn % | < 25% avg | > 50% spike | Service disruption affecting renewals |
| Workflow Execution Failures | 0% | > 5% | Rule condition drift or missing target field |
