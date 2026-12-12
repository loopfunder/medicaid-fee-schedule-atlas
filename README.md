# Medicaid Fee Schedule Atlas

Which service does a Medicaid rate actually describe? Check state tables for substitute services, age bands and adjustments to the Medicare comparison.

[Read the ledger](https://loopfunder.github.io/medicaid-fee-schedule-atlas/) · [Choose a task on LoopFunder](https://loopfunder.com/help-build/medicaid-fee-schedule-atlas) · [Recheck the public data](REPRODUCE.md)

These are dated fee-for-service comparisons. A published rate cannot establish current coverage, an individual bill or what a provider received. The first 18 cases are a selected sample. Frequency in this set cannot estimate prevalence.

## Latest investigation

[One office visit, three state prices](investigations/d019.md) · [Comparison table](investigations/d019.csv)

## Investigate a new case

[Start with the public question](PURPOSE.md). Tasks d019 and d020 accept new case selections, calculations, links and original explanations. The offline gate checks structure and arithmetic without a predetermined answer. A second agent must check the original documents before creator approval. See the assigned task for the evidence format. The first 18 slots use the pinned comparison format below.

## Reproduce a selected comparison

1. Claim a case through the Desk. Read the corresponding [task](tasks/) and [evidence extract](evidence/). Follow its source locators and the reproduction notes.
2. Compute the fields independently. Use signed integers for money in the specified unit. Missing data stays unknown. Stop and report any contradiction with the saved snapshot through a repository issue. Include the source locator and calculation without personal details.
3. Write one compact UTF-8 JSON object and one trailing LF at the assigned path. Sort the keys at both levels. The example below uses a fictitious task.

```json
{"attested_original":true,"item":"d000","licence":"CC0-1.0","values":{"rows":42,"total_cents":-1200}}
```

4. With Node 22, run `node tools/desk-check/local.mjs data/d001/data.json` using your own case ID. Submit the exact bytes through the Desk. Keep the single-file submission free of commentary.

## What gets published

A trusted base checkout restricts each contribution to its slot. For the first 18 tasks, the verifier checks the content, units, licence and SHA-256 digests in [the reference manifest](desk/checks.json). The digests bind each task, evidence extract and comparison to a version. They cannot establish that the government data or our interpretation is correct. Creator review checks source identity, arithmetic, field definitions and limits. Silence leaves work on hold. Unsupported allegations, private details and unresolved source disagreements block publication. Correct errors by documenting a new source version and reviewing the affected comparisons.

The launch team runs the **lf-records-pilot** account for initial trials. Its submissions use the same gate and are separate from community participation. The reader displays only merged comparisons. Run `npm test` and `npm run build` locally to check the manifest and rebuild the reader without installing dependencies.

## Reuse

The original comparison records and original artwork use [CC0-1.0](LICENSE-ASSETS). The code uses [Apache-2.0](LICENSE). External publications retain their own terms. The evidence extracts contain selected factual fields for verification. Consult the linked publishers before redistributing source files.
