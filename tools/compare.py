"""Join previously saved observations to two published sources of expected results."""
import argparse
import csv
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

from prepare_inputs import ROOT, load_corpus, require

def table2(draft):
    start = draft.index("   +=====+=============+==========+")
    text = draft[start:draft.index("\n                                  Table 2",start)]
    rows = []
    for line in text.splitlines():
        if not line.lstrip().startswith("|"):
            continue
        fields = [cell.strip() for cell in line.split("|")[1:-1]]
        if len(fields) != 4:
            continue
        vid, step, verdict, _ = fields
        if re.fullmatch(r"[PN][0-9]+",vid):
            rows.append([vid,step,verdict])
        elif not vid and step and rows:
            rows[-1][1] += " " + step
    return rows

def appendix2(draft, vectors):
    appendix = draft.split("\nA.2.  Vector Set\n",1)[1].split("\nA.3.  The Complete Vector Set\n",1)[0]
    sections = re.split(r"(?m)^A\.2\.[0-9]+\.  ([PN][0-9]+) \(",appendix)
    checks = []
    for vid, body in zip(sections[1::2],sections[2::2]):
        v = vectors[vid]
        blocks = {b["label"]:b for b in v["bytes"]}
        parts = re.split(r"(?m)^   (B|Receipt|Payload bytes carried) \(hex\):",body)
        explicit = {}
        for label, excerpt in zip(parts[1::2],parts[2::2]):
            octets = bytes.fromhex("".join(re.findall(r"(?m)^ *([a-f0-9]+) *$", excerpt)))
            require(octets.hex() == blocks[label]["hex"].lower(), vid + " printed " + label)
            explicit[label] = len(octets)
        require("Receipt" in explicit,vid + " printed Receipt")
        # In A.2 some payloads refer back to P1. Check the text's stated length and hash too.
        for b in blocks.values():
            descriptor = re.search(r"\b"+str(b["length"])+r" bytes, SHA-256\s+"+b["sha256"],body)
            # Page headers between size and hash are normalized by the caller.
            require(descriptor is not None,vid + " printed digest " + b["label"])
        checks.append({"id":vid,"printed_hex_lengths":explicit})
    require(len(checks)==10, "Appendix A.2 case count")
    return checks

def normal(verdict, step):
    if (verdict,step) == ("PASS","all"):
        return {"verdict":"PASS","step":None}
    m = re.fullmatch(r"([1-9]|10|11)(?: \(profile ([1-4])(?:, (key|R))?\))?",step)
    require(verdict=="FAIL" and m is not None,"unexpected expected value: "+repr((verdict,step)))
    result = {"verdict":"FAIL","step":int(m[1])}
    if m[2]:
        result["rule"] = int(m[2])
    if m[3]:
        result["point"] = m[3]
    return result

def compare(observations, out):
    corpus = load_corpus()
    draft = (ROOT/"inputs/draft-gruszka-signed-evaluation-receipts-05.txt").read_text(encoding="utf-8")
    # Some page breaks split table row continuations or appendix paragraphs.
    draft = re.sub(r"Gruszka +Expires 28 May 2027 +\[Page [0-9]+\]\s+Internet-Draft +Signed Evaluation Receipts +November 2026","",draft)
    table = table2(draft)
    vs = corpus["vectors"]
    require([x[0] for x in table] == [v["id"] for v in vs],"Table 2 order and IDs")
    observed_bytes = observations.read_bytes()
    actual = json.loads(observed_bytes)
    require(len(actual)==len(vs),"observation count")
    rows = []
    for index, (v, obs, (vid, text_step, text_verdict)) in enumerate(zip(vs,actual,table),1):
        expected = normal(v["expected"],v["step"])
        spec_expected = normal(text_verdict,text_step)
        result = {k:obs[k] for k in ("verdict","step","rule","point") if k in obs}
        receipt = next(b for b in v["bytes"] if b["label"]=="Receipt")
        require(index==obs["ordinal"] and obs["receipt_sha256"]==receipt["sha256"],vid+" input join")
        rows.append({"id":vid,"label":v["label"],"receipt_length":receipt["length"],
            "receipt_sha256":obs["receipt_sha256"],"verification_key_hex":obs["key_hex"],
            "expected_verdict":expected["verdict"],"actual_verdict":result["verdict"],
            "expected_step":expected["step"],"actual_step":result.get("step"),
            "expected_rule":expected.get("rule"),"actual_rule":result.get("rule"),
            "expected_point":expected.get("point"),"actual_point":result.get("point"),
            "table2_match":expected==spec_expected,"match":result==expected})
    out.mkdir(parents=True,exist_ok=True)
    with (out/"per-vector.csv").open("w",newline="",encoding="utf-8") as f:
        writer = csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    printed = appendix2(draft,{v["id"]:v for v in vs})
    summary = {
        "receiver_freeze":"cff0cc3fb7eeea83f5a21eb64018a4e50200293b",
        "observations_sha256":hashlib.sha256(observed_bytes).hexdigest(),
        "document_field":corpus["document"],
        "receipt_count":len(vs),"checked_byte_blocks":sum(len(v["bytes"]) for v in vs),
        "verdict_matches":sum(r["expected_verdict"]==r["actual_verdict"] for r in rows),
        "first_step_matches_including_pass":sum(r["expected_step"]==r["actual_step"] for r in rows),
        "full_matches":sum(r["match"] for r in rows),
        "table2_oracles_agree":sum(r["table2_match"] for r in rows),
        "actual_verdicts":dict(Counter(r["actual_verdict"] for r in rows)),
        "actual_failure_steps":dict(sorted(Counter(r["actual_step"] for r in rows if r["actual_step"] is not None).items())),
        "step11_full_matches":sum(r["match"] for r in rows if r["expected_step"]==11),
        "step11_cases":sum(r["expected_step"]==11 for r in rows),
        "appendix_A2_checked":printed,
        "mismatches":[r["id"] for r in rows if not (r["match"] and r["table2_match"])]}
    (out/"summary.json").write_text(json.dumps(summary,indent=2)+"\n",encoding="utf-8")
    return summary

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("observations",type=Path)
    p.add_argument("out",type=Path)
    args = p.parse_args()
    result = compare(args.observations,args.out)
    print(json.dumps(result,indent=2))
    raise SystemExit(bool(result["mismatches"]))
