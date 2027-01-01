"""Check exact admitted mirrors; hosted CI also redownloads every public asset."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1] / "public"
TAG = "population-totals-v1"
BASE = f"https://github.com/nihonmetrics/demographics/releases/download/{TAG}/"
MIRROR = ROOT / "releases" / TAG
PINS = {
    "manifest.json": ("89a4ba80bd3db5cbb3780109971a1a16b2de1e7f3fcd5317390d5b62b79646a4", 41468),
    "facts.json": ("c2b40a310e87d369a4d91706753c8c15d0ece7eae637a13cf87807ad365aad05", 3194),
    "facts.csv.gz": ("48ab2ea6afa533b8f326f640531f54d9934353fc2325179c91c0add90b7e772d", 1141),
    "facts.parquet": ("b37f82ecdf5b810b49229fc3cd010d64944c0d7872085fb71134b24f124ae175", 7038)
}

def check(blob, name):
    digest, size = PINS[name]
    if len(blob) != size or hashlib.sha256(blob).hexdigest() != digest:
        raise ValueError("Size or digest mismatch: " + name)

def run(remote):
    for name in ("manifest.json", "facts.json"):
        check((MIRROR / name).read_bytes(), name)
    if hashlib.sha256((ROOT / "release-index.json").read_bytes()).hexdigest() != "4c49c8855c4f35fdde122e7fdcc76360a5e5362d9aa47e0ba7a40881dba2ed3f":
        raise ValueError("Registry pin mismatch")
    print("Exact public mirrors and registry verified.")
    if not remote:
        return
    repo = "repos/nihonmetrics/demographics"
    rel = json.loads(subprocess.check_output(["gh","api",f"{repo}/releases/tags/{TAG}"]))
    target = "f36ee77f3bed8fa0ef975d6edcc0096b8be95598"
    if (rel["id"] != 505986089 or rel["tag_name"] != TAG or rel["immutable"] is not True
            or rel["draft"] is not False or rel["prerelease"] is not False or rel["target_commitish"] != target):
        raise ValueError("Wrong release identity or immutability")
    ref = json.loads(subprocess.check_output(["gh","api",f"{repo}/git/ref/tags/{TAG}"]))
    if ref["object"]["type"] != "commit" or ref["object"]["sha"] != target:
        raise ValueError("Wrong release tag target")
    assets = rel["assets"]
    if len(assets) != 4 or {a["name"] for a in assets} != set(PINS):
        raise ValueError("Unexpected release assets")
    for a in assets:
        name = a["name"]
        digest,size = PINS[name]
        if (a["browser_download_url"] != BASE+name or a["digest"] != "sha256:"+digest
                or a["size"] != size or a["state"] != "uploaded"):
            raise ValueError("Artifact metadata changed: " + name)
        blob = subprocess.check_output(["curl","--fail","--silent","--show-error","--location",
                                        "--retry","2","--max-time","40",BASE+name])
        check(blob,name)
        if name in {"manifest.json","facts.json"} and blob != (MIRROR/name).read_bytes():
            raise ValueError("Mirror differs from public asset: " + name)
        print(f"Public {name} verified: {digest}")
    print("Immutable release and tag verified.")

if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--remote",action="store_true")
    run(parser.parse_args().remote)
