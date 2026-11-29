# SER −05 receiver • pre-comparison record

Scope: the ordered receipt verification procedure in §§3–5, with errors and local limits from §§5 and 8. The version-locked IETF plain text is in inputs/. RFC 8032, expressly invoked by §4.4, supplies Edwards arithmetic (the §5.1.4 mathematical addition formula was consulted). No b7n0de receiver, signer, validator, implementation repository or implementation advice was used. JavaScript's native number/string primitives and SHA-512 are general-purpose primitives. The verifier implements point decoding, the exact-order test and the equation itself. Node's independent built-in signer is used only for locally generated unit tests.

## Exposure and sequencing

The request, the draft contents (including Table 2, the named special cases and appendix material) and the repository metadata search precede the freeze. Published labels and several expected steps were visible. This is an independently written receiver evaluated on public known-answer data. There is no blinded-outcome claim. The machine-readable corpus has not been downloaded, inspected, or run at the time of this record. The source and local tests are frozen together with these decisions. A manifest, local Git commit, Git bundle and a hash reported in the conversation record the baseline. These records supply no independent wall-clock attestation.

1. Run local tests with locally generated inputs, including receipts signed with a separate general-purpose signer.
2. Freeze the verifier, tests, readings and exact specification digest. No corpus IDs, expected results or named test keys may enter the receiver code.
3. Obtain the published corpus and verify the Appendix A.3 byte length and SHA-256 before interpreting JSON. Inspect its transport schema to build an adapter. Committed receiver sources remain immutable for this run.
4. For each case validate lengths and SHA-256 values of the supplied binary blocks. Supply the exact Receipt bytes, including whitespace and broken encodings; use the external key specified in the vector's input instructions. Record the concrete key and its basis. Never infer the key from the envelope's hint, ID prefix, expected step or verdict.
5. Execute the frozen receiver on all inputs without supplying labels to the receiver. Persist actual verdict, first step, and rule/point where applicable before running a separate expected-result comparison. Include every mismatch and preserve the first run. Compare the Appendix A.3 labels with Table 2 independently where possible. A discrepancy in adapter or reporting must be distinguished from a receiver change.

## Decisions fixed before the run

| Area | Chosen reading and observable distinction |
|---|---|
| Key input (§5) | Exactly 32 external octets are required before step 1. A wrong length gives INPUT_ERROR. Any 32-byte sequence enters the procedure, with curve decoding delayed to step 11. |
| Limits (§§5, 8) | Local policy accepts up to 4 MiB of receipt text; the same byte ceiling applies to B. At most 128 nested containers including the root. Crossing a checked limit gives RESOURCE_LIMIT with no step. No universal size limit is inferred. |
| Steps 1/4 | Decode UTF-8 strictly, preserve BOM for rejection, require one object and RFC 8259 whitespace. Reject duplicate names after unescaping at every level, and lone surrogates and Unicode noncharacters in every name/value. Valid escaped surrogate pairs are accepted. No normalization. |
| Steps 1/2/3/9/10 | Step 1 checks the envelope and signature member sets. Literal types, the signature material and the key hint are checked only at their designated steps. Number tokens in an outer field are syntactically legal even on binary64 overflow. Canonical padded base64 requires exact round trip. A supplied hint must equal the canonical encoding of the external key. |
| Steps 4/5 | Strict JSON numbers use binary64. Infinity resulting from a well-formed token survives parsing and fails step 5. JCS applies to the entire value including nested or extra members before the schema check. Keys sort by UTF-16 code units. Numeric stringification is ECMAScript's finite Number serialization. Compare exact UTF-8 bytes; payload whitespace fails at 5. |
| Steps 6/7 | Only criteria_digest is optional. Digest fields must be strings at 6 and must satisfy the exact lowercase pattern at 7. n is an integer in [1, 2^53 − 1]. Digits are ASCII. UTC year 0000 and Gregorian leap years are supported. No leap seconds, offsets or fractions. |
| Step 8 | Decimal grammar at 6, signed exact ordering at 8, with signed zero and redundant fractional zeros equal. Never convert score or threshold to binary64. PASS can carry passed=false. |
| Step 11 (§4.4) | Rule-major order: decode A then R, then check exact order of A then R. Reject noncanonical y, failed square roots and the forbidden sign for zero x. Require nonidentity and [L]P=identity. Then S<L and the cofactorless equation. No scalar reduction before comparing S to L or when computing [L]P. Hash original encoded R and A, followed by PAE of the fixed media type and exact B; PAE lengths are byte counts. |
| Output conventions | PASS has no failed step (null). A negative returns the first numbered step. At 11 report rule 1–4 and key/R for rules 1–2. INPUT_ERROR and RESOURCE_LIMIT are local spellings for separate specification outcomes. A file-system/usage error exits independently of verification. |

PASS establishes well-formedness, internal agreement, and verification under the selected key. A run, its timing, completeness, external authorization, the opening of commitments and SCITT registration would each need other evidence.
