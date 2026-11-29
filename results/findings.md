# Findings from the first comparison

**The specification yielded the published verdict and first failed step for all 66 cases on the first complete run.** For the ten signature-profile failures, the finer diagnostic also agreed. The frozen implementation was used throughout. The CSV shows every case including the ten successful receipts. A successful receipt can carry the issuer's assertion that the evaluation failed its threshold.

| First failed §5 step | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Count | 9 | 2 | 2 | 6 | 4 | 14 | 2 | 3 | 3 | 1 | 10 |

## Corpus identity and a metadata discrepancy

The received file has length 232309 and SHA-256 `710cb8abab7ca51cf61b85c5610018f9a153add4c3db4f71b2d597e57b1671d1`, both fixed by −05 Appendix A.3. The top-level `document` property contains `draft-gruszka-signed-evaluation-receipts-04`. A.3 describes that property as the name of the current draft. Both revisions publish the same file size and digest. A consumer using the revision name as an additional authenticity condition would discard the test data selected by −05. This experiment pinned the bytes as prescribed and retained the original file. An editorial clarification could say that an unchanged corpus may retain the identifier of a previous revision.

The audit included 66 Receipt blocks, 53 blocks labelled B and 12 labelled Payload bytes carried. N24 declares no B because its payload string does not decode. For each supplied block, the decoded hex length and SHA-256 matched the structured and textual metadata. All 66 IDs and expectations also matched the independent extraction of Table 2 from the draft. For the ten cases printed in Appendix A.2 the receipt hex matched byte-for-byte; all printed payload hex and stated lengths and digests matched as well.

## Where interpretation matters

- **Rules within step 11.** The order runs across both points per rule. N53 and N54 both returned the key as the source of the first violation. N59 failed rule 2 for R, N61 failed rule 2 for the external key. Reading the original encodings, doing the full order check, and evaluating the cofactorless equation are separate operations in the frozen source.
- **What a verdict alone cannot distinguish.** As §5 explains, none of the supplied cases isolates canonical decoding (rule 1) from exact-order checking (rule 2) at verdict level. In N59 the equation would also reject the signature. The detailed diagnostics and the independently inspectable code add evidence about evaluation order. A matching diagnostic alone does not prove that every internal operation is implemented correctly for arbitrary inputs.
- **Step boundaries in JSON.** A non-finite result of reading a well-formed JSON number in B reaches step 5. A numeric value in an envelope field is judged at that field's step. Whitespace outside the envelope JSON value is allowed; the same whitespace around B fails its JCS byte comparison. Binary64 for JSON serialization and exact decimal comparison for score/threshold serve different checks.
- **Local errors.** The specification distinguishes wrong-length external keys and resource exhaustion from numbered FAILs. The corpus exercises numbered FAILs and PASS. The local tests also exercise wrong-length inputs and byte/depth limits. The 4 MiB/128-container limits and the JSON error spellings are local receiver choices.
- **Meaning of this agreement.** The run establishes reproducibility on this identified, labelled corpus. It gives no estimate of performance on hidden cases or a universal uniqueness result for the prose. For a receipt, PASS establishes agreement and signature validity under the selected key. Evidence that the evaluation took place, that the selected key is authorized, or that a Transparency Service registered the statement belongs outside §5.

Primary references: [−05 §§4.4, 5 and Appendix A](https://www.ietf.org/archive/id/draft-gruszka-signed-evaluation-receipts-05.txt), [−04 Appendix A.3 for the historical pin](https://www.ietf.org/archive/id/draft-gruszka-signed-evaluation-receipts-04.txt).
