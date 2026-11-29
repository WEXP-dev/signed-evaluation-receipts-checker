"""Offline end-to-end replay. All newly generated files live in a temporary directory."""
from pathlib import Path
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent
FREEZE = "cff0cc3fb7eeea83f5a21eb64018a4e50200293b"
ENV = dict(os.environ, PYTHONDONTWRITEBYTECODE="1")

def run(*args, **kwargs):
    return subprocess.run(args,cwd=ROOT,env=ENV,check=True,**kwargs)

def identical(a,b):
    if a.read_bytes() != b.read_bytes():
        raise RuntimeError(f"byte mismatch: {a.name} vs {b.name}")

def verify_manifest(path):
    for line in path.read_text(encoding="utf8").splitlines():
        digest, name = line.split("  ",1)
        if hashlib.sha256((ROOT/name).read_bytes()).hexdigest() != digest:
            raise RuntimeError(f"digest mismatch: {name}")

def cli_smoke(tmp, inputs, actual):
    for wanted, code in [("PASS",0),("FAIL",1)]:
        i = next(i for i,a in enumerate(actual) if a["verdict"]==wanted)
        key_path, receipt_path = tmp/"key.raw", tmp/"receipt.json"
        key_path.write_bytes(bytes.fromhex(inputs[i]["key_hex"]))
        receipt_path.write_bytes(bytes.fromhex(inputs[i]["receipt_hex"]))
        proc = subprocess.run(["node","src/cli.mjs",receipt_path,key_path],cwd=ROOT,capture_output=True)
        expected = {k:v for k,v in actual[i].items() if k in {"verdict","step","rule","point"}}
        if proc.returncode!=code or json.loads(proc.stdout)!=expected:
            raise RuntimeError("standalone CLI does not reproduce verdict")
    key_path.write_bytes(b"")
    proc = subprocess.run(["node","src/cli.mjs",receipt_path,key_path],cwd=ROOT,capture_output=True)
    if proc.returncode!=2 or json.loads(proc.stdout)!={"verdict":"INPUT_ERROR","step":None}:
        raise RuntimeError("standalone CLI input-error handling")

def main():
    verify_manifest(ROOT/"MANIFEST.sha256")
    verify_manifest(ROOT/"protocol/FREEZE.sha256")
    verify_manifest(ROOT/"results/OBSERVED.sha256")
    with tempfile.TemporaryDirectory() as where:
        tmp = Path(where)
        clone = tmp/"freeze"
        run("git","clone","--quiet","--branch","freeze",ROOT/"protocol/precomparison.bundle",clone)
        head = run("git","-C",clone,"rev-parse","HEAD",capture_output=True,text=True).stdout.strip()
        if head!=FREEZE:
            raise RuntimeError("unexpected frozen commit")
        files = run("git","-C",clone,"ls-files","-z",capture_output=True).stdout.decode().split("\0")
        for name in filter(None,files):
            identical(ROOT/name,clone/name)
        run("node","--test","test/verify.test.mjs")
        run(sys.executable,"tools/prepare_inputs.py",tmp)
        # Execute the adapter against the verifier checked out from the original bundle.
        shutil.copytree(ROOT/"tools",clone/"tools")
        run("node",clone/"tools/observe.mjs",tmp/"receiver-inputs.json",tmp/"observed.json")
        run(sys.executable,"tools/compare.py",tmp/"observed.json",tmp,stdout=subprocess.DEVNULL)
        for name in ["byte-audit.json","observed.json","per-vector.csv","summary.json"]:
            identical(tmp/name,ROOT/"results"/name)
        cli_smoke(tmp,json.loads((tmp/"receiver-inputs.json").read_bytes()),json.loads((tmp/"observed.json").read_bytes()))
    print("Replay OK: baseline, 12 local tests, byte audit, 66 observations, verdict/step/profile, CLI.")

if __name__=="__main__":
    main()
