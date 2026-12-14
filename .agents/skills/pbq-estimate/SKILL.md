---
name: pbq-estimate
description: Estimate AI-assisted active time and tokens for a PBQ package or spec from execution evidence and record the result without running sensors.
---

# Estimate

Use `/pbq-estimate <spec-id>/package-N` for one package or `/pbq-estimate <spec-id>` for its executed packages. Use `/pbq-estimate <bug-id>` for bug investigation, excluding implementation recorded on linked packages. From /pbq-implement or the dashboard review, run this workflow automatically after completing work on a package.

1. Resolve the exact spec and package from the local harness. Read the contract, progress, evaluation and relevant implementation evidence. Read recorded package measures through `pbq dashboard . --json`. Prefer existing reliable measurements per metric. Estimate only metrics that lack a reliable measurement.
2. Estimate total active time working with AI from available evidence about implementation, review, corrections, and test runs. Estimate tokens from attributable session usage or observed context, responses and tool outputs. For old or new packages with incomplete evidence, use comparable packages with recorded AI usage as a reference. Name the evidence and the assumptions. Leave a metric unavailable when there is no credible basis. Skip packages with no evidence of execution.
3. Record the cumulative estimate for the package with `pbq usage estimate . --spec <id> --package <N> --basis "<evidence and assumptions>" --active-minutes <minutes> --tokens <integer>`. Include only available metrics. For follow-up work, reassess the cumulative total using the earlier estimate and evidence for new work. A repeated run replaces the prior estimate for each supplied metric. Keep measured values and estimates distinct. This operation requires neither a start timestamp nor a sensor run.
4. Report hours and tokens with their origin. If Azure Boards is configured and the estimate changed, run `pbq azure-links pending <spec-id>/package-N` so the next backlog sync can publish the value.

For a bug, use `pbq usage estimate . --bug <id> --basis "<evidence>" --active-minutes <minutes> --tokens <integer>` for estimates. For a historical measurement with known tokens and minutes, use `pbq usage record . --bug <id> --basis "<stable source identifier>" --active-minutes <minutes> --tokens <integer>`. Reusing the same basis replaces that historical measurement. Supply both measured metrics for this path.
