# Signed Evaluation Receipts −05 • independent receiver experiment

**First comparison: 66/66.** The frozen receiver returned 10 PASS and 56 FAIL. All 56 first failing steps matched, with at least one case at each step 1–11. All ten step-11 cases matched the profile rule, including the key/R distinction wherever the expected diagnostic specified a point. The verifier receives exactly two inputs: the receipt octets and a caller-selected verification key. No expected outcome, vector ID, label or fixture key is part of its interface.

## Reproduce offline

Unpack the ZIP, change into its `SER-05-independent-verifier` directory and run:

```sh
python3 reproduce.py
```

The recorded environment was Node.js 24.22.3, Python 3.12.14, Git 2.56.1, Linux 6.18.57 x86_64. The replay uses only built-in libraries and the executables `node`, `python3` and `git`. It verifies the package manifest, clones the bundled freeze locally, compares the frozen files, runs the 12 local tests, checks the vector bytes and replays all 66 cases against that checkout. It compares the resulting four data files byte-for-byte with the recorded run and exercises the standalone CLI. Output files are generated in a temporary directory.

To verify a separate receipt, provide its exact bytes and a file containing the 32 raw octets of the externally selected key:

```sh
node src/cli.mjs receipt.json receiver-public-key.raw
```

The CLI prints one JSON result. Exit 0 is PASS, exit 1 is a verification FAIL, and exit 2 covers input or resource errors and CLI/I/O errors. A complete PASS has a null failing step; a failing signature may report `{"verdict":"FAIL","step":11,"rule":2,"point":"R"}`. The module API is `verify(receiptOctets, externalKeyOctets)` in `src/verify.mjs`.

## What was fixed and when

| UTC on 29 Nov 2026 | Record |
|---|---|
| 18:32:15 | After the local tests and before downloading the corpus: commit `cff0cc3fb7eeea83f5a21eb64018a4e50200293b` (branch `freeze`). Its Git bundle, readings, source manifest and specification text are included. SHA-256 of the manifest: `54fc389caefdec597f94a34adfa3691146170913cd597bb183f6913e58363bcc`. |
| After the freeze | The Appendix A.3 file was fetched and verified before JSON parsing. The adapter was then written against its transport format. It selected keys from the input instructions and their public constants in Appendix A.1. |
| 18:33:27 | The 66 receiver observations were on disk and hashed before comparison with expectations. SHA-256 of `results/observed.json`: `586a5fd2cd104b2227eab9ced064e3dd1e12f43fba673b263f518d983259e304`. |
| After observations | A separate comparator joined each observation to the expected output, checked all 66 entries against Table 2 and compared the ten A.2 examples against the corpus. The receiver, local tests and readings stayed byte-identical to the frozen commit. |

This was an independent implementation from the published draft and its normative mathematics. The author's implementations were never inspected. The public draft identifies expected outcomes, Table 2 was visible, and the public corpus contains labels. The chronology demonstrates a pre-comparison freeze; it supplies no independent timestamp or evidence of a blinded trial.

## Results and files

| File | What it records |
|---|---|
| `protocol/readings.md` | Pre-run interpretation by step, trust input, errors, limits, and prior exposure |
| `src/`, `test/` | Receiver, standalone CLI, synthetic conformance tests |
| `inputs/` | Exact IETF −05 plain text and hash-pinned original corpus, including its original metadata |
| `protocol/precomparison.bundle`, `protocol/FREEZE.sha256` | Recoverable pre-comparison Git commit and its file hashes |
| `results/per-vector.csv` | One row per case: receipt digest, length, concrete external key, expected/observed verdict, first step, profile rule and point, and agreement with Table 2 |
| `results/byte-audit.json` | Each vector's external-key instruction and all 131 supplied binary blocks, checked against both their block metadata and textual length/digest declarations |
| `results/observed.json`, `results/OBSERVED.sha256` | Ordered independent outputs produced before the expected-result join |
| `results/summary.json`, `results/findings.md` | Counts, appendix checks, metadata discrepancy, limits of what the vectors distinguish |
| `tools/`, `reproduce.py` | Input preparation, expectation-free observation, comparison and offline replay |

The sources for the experiment are the [archived IETF −05](https://www.ietf.org/archive/id/draft-gruszka-signed-evaluation-receipts-05.txt) and its [published test data](https://signed-evidence.org/eval-receipt/v1/test-vectors.json).
