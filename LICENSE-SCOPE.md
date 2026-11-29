# License scope

## Project-authored material

The Apache License, Version 2.0 in [`LICENSE`](LICENSE) applies to this project's original contributions:

- The receiver and CLI in `src/` and the local tests in `test/`.
- The replay and comparison code in `reproduce.py` and `tools/`.
- The project-authored README, pre-comparison readings, findings, historical experiment report and repository configuration.
- Original contributions to generated observations, comparison tables, audit records and manifests.

This grant does not replace the terms for upstream material reproduced in those files. Source files and tests were retained unchanged to preserve the historical freeze; this scope file supplies the repository's licensing statement without rewriting that baseline.

## Third-party inputs

| Path | Source and retained terms |
| --- | --- |
| `inputs/draft-gruszka-signed-evaluation-receipts-05.txt` | The [IETF archive](https://www.ietf.org/archive/id/draft-gruszka-signed-evaluation-receipts-05.txt). Copyright 2026 IETF Trust and the identified authors. The document retains its BCP 78 / IETF Trust Legal Provisions notice, including the notice for extracted Code Components. It is not relicensed under Apache-2.0. |
| `inputs/test-vectors.json` | Unmodified corpus from [b7n0de/proofbundle at 746c68db3a62a59a005cc9eb6ca371f5c8136a84](https://github.com/b7n0de/proofbundle/blob/746c68db3a62a59a005cc9eb6ca371f5c8136a84/drafts/ser-04/test-vectors.json), also published at [signed-evidence.org](https://signed-evidence.org/eval-receipt/v1/test-vectors.json). The upstream repository's [MIT license at that commit](https://github.com/b7n0de/proofbundle/blob/746c68db3a62a59a005cc9eb6ca371f5c8136a84/LICENSE), copyright 2026 Konrad Gruszka, is retained verbatim in `licenses/proofbundle-MIT.txt`. The corpus is not relicensed under Apache-2.0. |

Upstream test data and specification material reproduced in derived records retain their applicable upstream terms. The repository's generated facts, digests and test results do not enlarge the rights granted for their source materials.

## Historical Git bundle

`protocol/precomparison.bundle` contains the original source, local tests, readings, source manifest and IETF draft at commit `cff0cc3fb7eeea83f5a21eb64018a4e50200293b`. It is a mixed-content container. Each component retains the scope described above; including it in a Git bundle does not relicense the IETF document or change any notice.

The original commit identity and metadata are preserved as historical records. This repository's licensing statement does not turn that metadata into an independent timestamp or an endorsement by the specification author or the IETF.
