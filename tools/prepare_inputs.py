"""Build receiver inputs without expected verdicts. Verify all published binary blocks first."""
import argparse
import base64
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SIZE = 232309
PIN = "710cb8abab7ca51cf61b85c5610018f9a153add4c3db4f71b2d597e57b1671d1"
KEYS = {
    "the issuer test key": base64.b64decode("x7ppA99DtumHO/Au0M/gumSK8IwCzNwPiID92BSFbak="),
    "the mixed-order test key": base64.b64decode("JBz17qgxoLE067Bf5k3hKZ6Pfmfx/iD8IEaped1NGoM="),
    "the neutral element, canonical encoding (01 followed by 31 zero bytes)": bytes.fromhex("01"+"00"*31),
    "the neutral element, non-canonical encoding y = p + 1 (EE, 30 bytes FF, 7F)": bytes.fromhex("ee"+"ff"*30+"7f"),
}

def require(ok, message):
    if not ok:
        raise ValueError(message)

def load_corpus():
    data = (ROOT / "inputs/test-vectors.json").read_bytes()
    require(len(data) == SIZE and hashlib.sha256(data).hexdigest() == PIN, "Appendix A.3 corpus pin")
    corpus = json.loads(data)
    ids = [v["id"] for v in corpus["vectors"]]
    require(len(ids) == len(set(ids)) == corpus["count"] == 66, "unique ID count")
    return corpus

def prepare(out):
    corpus = load_corpus()
    runnable, audit = [], []
    for v in corpus["vectors"]:
        vid = v["id"]
        instructions = v["items"]
        key_items = [s.removeprefix("verification key: ") for s in instructions if s.startswith("verification key: ")]
        require(len(key_items) == 1, vid + " key instruction")
        key = KEYS[key_items[0]]
        claims = {}
        missing_body = False
        for item in instructions:
            if item.startswith("verification key: "):
                continue
            if item == "payload bytes B: none, payload_b64 does not decode":
                missing_body = True
                continue
            m = re.fullmatch(r"(.+): ([0-9]+) bytes, SHA-256 ([0-9a-f]{64})",item)
            require(m is not None, vid + " malformed metadata")
            label = m[1]
            if label == "receipt bytes":
                label = "Receipt"
            elif label == "payload bytes B":
                label = "B"
            elif label.startswith("payload bytes carried ("):
                label = "Payload bytes carried"
            else:
                raise ValueError(vid + " unknown binary metadata")
            require(label not in claims, vid + " duplicate binary metadata")
            claims[label] = (int(m[2]), m[3])
        blocks, checks = {}, []
        for block in v["bytes"]:
            label = block["label"]
            require(label not in blocks, vid + " duplicate block")
            require(re.fullmatch(r"(?:[0-9a-fA-F]{2})*",block["hex"]) is not None, vid + " hex")
            data = bytes.fromhex(block["hex"])
            digest = hashlib.sha256(data).hexdigest()
            require((len(data),digest) == (block["length"],block["sha256"]) == claims[label], vid + " " + label)
            blocks[label] = data
            checks.append({"label":label, "length":len(data), "sha256":digest})
        require(set(blocks) == set(claims) and "Receipt" in blocks, vid + " block inventory")
        require(len(blocks) == (1 if missing_body else 2), vid + " payload inventory")
        runnable.append({"ordinal":len(runnable)+1, "receipt_hex":blocks["Receipt"].hex(), "key_hex":key.hex()})
        audit.append({"ordinal":len(audit)+1, "id":vid, "key_basis":key_items[0], "key_hex":key.hex(), "blocks":checks})
    out.mkdir(parents=True,exist_ok=True)
    (out/"receiver-inputs.json").write_text(json.dumps(runnable,indent=2)+"\n",encoding="utf-8")
    (out/"byte-audit.json").write_text(json.dumps(audit,indent=2)+"\n",encoding="utf-8")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("out",type=Path)
    prepare(parser.parse_args().out)
