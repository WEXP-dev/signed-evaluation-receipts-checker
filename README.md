# WEXP Signed Evaluation Receipts Checker

An independent JavaScript receiver for [Signed Evaluation Receipts, draft -05](https://www.ietf.org/archive/id/draft-gruszka-signed-evaluation-receipts-05.txt), with a reproducible conformance experiment and its original Git history.

The frozen implementation matches all **66 published vectors: 10 PASS and 56 FAIL**. All 56 failures match the first failing Section 5 step. The ten step-11 cases also match the Section 4.4 rule and the key/R distinction wherever the expected diagnostic specifies a point. The complete observations, comparison and input audit are retained under [`results/`](results/).

## External reproduction

On 6 December 2026, Konrad Gruszka reported that b7n0de ran `verify()` offline at commit `879cf459`. All 66 Table 2 verdicts, all 56 first failing steps, all ten applicable step-11 rules and all eight specified key/R points agreed. Four additional modified inputs were rejected at their expected step. The team did not run the local tests, replay script or CLI. See the [external reproduction record](docs/reproductions/2026-12-06.md).

## First challenge comparison

On 26 December 2026, Konrad Gruszka [confirmed](https://github.com/b7n0de/proofbundle/issues/613#issuecomment-8094993983) that all **200 first-run answers** for `ser-613-1` matched proofbundle 7.0.1 on verdict, first failing step and detail. The receiver returned 67 PASS and 133 FAIL. His team compared the submitted answers without running this checker.

The 66 published cases and 200 challenge cases give **266 matching results** across two sets. See the [comparison record](docs/comparisons/2026-12-26-ser-613-1.md) for the files, versions and limits.

## Run the replay

The replay covers the 66 published cases only. It leaves the challenge and its first answers untouched.

Install Node.js 24, Python 3 and Git, then run from a clone:

```sh
git clone https://github.com/WEXP-dev/signed-evaluation-receipts-checker.git
cd signed-evaluation-receipts-checker
python3 reproduce.py
```

The checker and replay use only built-in libraries. No npm or pip installation is needed. Once the clone and runtimes are available, the replay is offline and creates its outputs in a temporary directory.

The replay checks the repository manifest and the original source and observation manifests, restores the original Git bundle, and compares every frozen file with the working copy. It runs the 12 local tests, validates the corpus and all 131 supplied binary blocks, runs the frozen receiver on all 66 inputs, checks the expectations against Table 2 and the ten printed Appendix A.2 examples, and reproduces four recorded data files byte-for-byte. It also exercises the standalone CLI on PASS, FAIL and an input error.

The recorded environment was Node.js 24.22.3, Python 3.12.14, Git 2.56.1 and Linux x86_64. [CI](.github/workflows/ci.yml) runs the same replay on Node.js 24 with Python 3 and Git from the Ubuntu 24.04 runner. CI setup obtains the checkout and runtime through GitHub Actions; the replay itself has no network step.

## Check a receipt

Pass the exact receipt bytes and a file containing the **32 raw octets of an externally selected verification key**:

```sh
node src/cli.mjs receipt.json receiver-public-key.raw
```

The CLI writes one JSON result. Exit 0 means PASS, exit 1 means a numbered verification FAIL, and exit 2 covers input, resource, usage or I/O errors. A successful result has a null failing step. A profile failure can report:

```json
{"verdict":"FAIL","step":11,"rule":2,"point":"R"}
```

The module API is `verify(receiptOctets, externalKeyOctets)` in [`src/verify.mjs`](src/verify.mjs). It receives no vector ID, expected result, label or fixture key. The local resource policy accepts at most 4 MiB of receipt text and 128 nested containers; the same byte ceiling applies to the decoded payload. The pre-comparison [readings](protocol/readings.md) record the interpretation of each step and the separate `INPUT_ERROR` and `RESOURCE_LIMIT` outcomes.

PASS establishes the format checks, internal agreement and signature verification under the selected key. A receipt can PASS while asserting that its evaluation failed the threshold. Evidence that the evaluation took place, that the key is authorized, or that a Transparency Service registered the statement lies outside this procedure.

## Baseline and independence

The recoverable baseline is the original commit:

```text
cff0cc3fb7eeea83f5a21eb64018a4e50200293b
```

It is retained as an ancestor of this repository, with its original metadata, and in [`protocol/precomparison.bundle`](protocol/precomparison.bundle). The baseline contains the receiver, local tests, readings and exact draft text. Those files and the original comparison results remain byte-identical to the supplied experiment package.

The experiment record states that the receiver was written from the draft and the RFC 8032 mathematics without consulting the author's implementation. Published expected outcomes were already visible in the draft. This was an independent implementation exercise on known-answer data; it was not a blinded trial. The recorded sequence and Git snapshot supply no independent wall-clock attestation. Replaying the bundle verifies reproducibility of the supplied implementation, not the authorship of another independent implementation.

The complete original report is preserved in [`docs/history/SER-05-experiment-2026-11-29.md`](docs/history/SER-05-experiment-2026-11-29.md). Its associated [package manifest](docs/history/SER-05-package-2026-11-29.sha256) retains the original package paths and hashes. That historical manifest describes the original package, including its original README; the root [`MANIFEST.sha256`](MANIFEST.sha256) describes this repository's current files.

## Inputs and result boundaries

The retained corpus is exactly **232309 bytes**, with SHA-256:

```text
710cb8abab7ca51cf61b85c5610018f9a153add4c3db4f71b2d597e57b1671d1
```

These are the bytes pinned by -05 Appendix A.3. The original `document` member still names -04 and has been preserved. The sources are the [published corpus](https://signed-evidence.org/eval-receipt/v1/test-vectors.json) and its [fixed Git copy](https://github.com/b7n0de/proofbundle/blob/746c68db3a62a59a005cc9eb6ca371f5c8136a84/drafts/ser-04/test-vectors.json).

Agreement on these vectors does not establish correctness for every possible input. As Section 5 explains, the corpus does not isolate canonical point decoding from the exact-order check at verdict level. The recorded finer diagnostics and inspectable source provide additional evidence about the chosen order. [`results/findings.md`](results/findings.md) records these limitations and the JSON, decimal and local-error boundaries.

## Repository layout

| Path | Purpose |
| --- | --- |
| `src/`, `test/` | Frozen receiver, CLI and 12 local tests |
| `inputs/` | Unmodified third-party draft and corpus |
| `protocol/` | Pre-comparison readings, source manifest and original Git bundle |
| `results/` | Saved observations, their hash, byte audit, per-vector comparison and findings |
| `tools/`, `reproduce.py` | Input adapter, expectation-free observation, later comparison and offline replay |
| `docs/reproductions/`, `docs/comparisons/` | External API reproduction and comparison of submitted challenge answers |
| `docs/history/` | Unmodified original report and package manifest |
| `LICENSE`, `LICENSE-SCOPE.md`, `licenses/` | Licensing scope and retained third-party notice |

## Development

Keep this experiment reproducible. Changes to the receiver or its interpretation should record a new baseline and results separately, retaining the original source, readings, tests, observations and bundle. A new successful run must not overwrite or be described as the first run of this historical experiment.

For changes to repository documentation or CI, update the affected hashes in `MANIFEST.sha256`, run `python3 reproduce.py`, and inspect the diff. The root manifest covers every tracked file except itself. Preserve `protocol/FREEZE.sha256`, `results/OBSERVED.sha256` and the historical package manifest as records of their original scopes. No dependency installation, signing credentials, publishing job or deployment is part of CI.

## License

Project-authored code and documentation are available under the [Apache License 2.0](LICENSE). The IETF draft, upstream corpus and third-party material keep their original terms and notices. See [LICENSE-SCOPE.md](LICENSE-SCOPE.md) for the path-by-path boundary.
