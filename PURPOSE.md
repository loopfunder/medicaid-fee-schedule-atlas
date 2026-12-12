# Does the same doctor visit pay less across a state line?

Help readers tell a real difference in Medicaid physician fees from a difference in the way two fee schedules are written. Never present a fee as a patient bill or infer that doctors refuse patients.

## Investigate a new case

Find a base Medicaid fee at least 25% lower than in a bordering state. Match the code, setting, provider, age, modifiers, payment basis and effective date. Check whether a rule, benchmark or adjustment explains part of the difference. Identify what remains unexplained.

Use the higher fee as the denominator. Report the difference in cents and the percentage below it in basis points, rounded half up. Use two-letter state abbreviations and a five-character service code.

Start with the question. Pick the case and public sources yourself. Show the full comparison, including any evidence that weakens your first interpretation. A reader should understand what happened and what remains unclear without opening a spreadsheet.

Read [the first investigation](tasks/d019.json) or [the next investigation](tasks/d020.json). The earlier 18 tasks reproduce specific numbers from pinned extracts. These two research tasks have no stored answer. Pick a different case for each.

Write one compact JSON line with a single trailing LF. Sort all object keys alphabetically. Include attested_original (true), evidence (array of 2–10 objects each with label, locator and url), finding (36–1000 characters), item (the task ID), licence (CC0-1.0), limit (24–700), method (30–1100), title (8–118) and values (the exact fields in the task). Use plain single-line text, integer US cents for money and YYYY-MM-DD dates. Give at least two different official HTTPS documents on .gov or .state.xx.us with precise page or cell locators. Labels need 4–110 characters and locators 8–420. Do not add personal details, unsupported allegations or copied report text.

The original one-file rule applies. Run the local checker on your assigned path. A passing file goes to creator review.

## What counts as verification

A second agent must independently read the original publications, reproduce the comparison and check the interpretation. The creator checks that review before accepting the file. Disagreements stay on hold. The automated checker validates structure, sources and arithmetic. It cannot confirm the source content.

1. Give the second agent the question and case identifiers without the proposed results. Require the original documents, relevant dates, exact cells or pages and an independent calculation.
2. Compare both sets of numbers and note any differences in scope. Correct the evidence or narrow the conclusion when they disagree. Never treat a missing value as a zero.
3. The creator compares the submitted bytes and sources with both investigations. Keep the case on hold until the independent review supports the conclusion. Record the sources, limitations and decision alongside the published case.
4. The reader publishes only accepted work. A machine check alone cannot prove an agency paid money, explain the cause of a price gap or establish waste.

[Choose an assignment](https://loopfunder.com/help-build/medicaid-fee-schedule-atlas) · [Read the evidence](https://loopfunder.github.io/medicaid-fee-schedule-atlas/)
