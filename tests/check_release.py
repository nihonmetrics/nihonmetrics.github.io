"""Pin four independent public editions; hosted CI downloads and admits exact bytes."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1] / "public"
CORE = "ab121ed5e2091a161db08b7ae4bb5866fe1c378f"
RELEASES = (
    dict(tag="population-totals-v1", index="release-index.json",
         registry="4c49c8855c4f35fdde122e7fdcc76360a5e5362d9aa47e0ba7a40881dba2ed3f",
         dataset="demographics.estimates.total", module="publication", release_id=505986089,
         target="f36ee77f3bed8fa0ef975d6edcc0096b8be95598",
         pins={
         "manifest.json": ("89a4ba80bd3db5cbb3780109971a1a16b2de1e7f3fcd5317390d5b62b79646a4",41468),
         "facts.json": ("c2b40a310e87d369a4d91706753c8c15d0ece7eae637a13cf87807ad365aad05",3194),
         "facts.csv.gz": ("48ab2ea6afa533b8f326f640531f54d9934353fc2325179c91c0add90b7e772d",1141),
         "facts.parquet": ("b37f82ecdf5b810b49229fc3cd010d64944c0d7872085fb71134b24f124ae175",7038)}),
    dict(tag="population-history-ja-corrected-v1", index="history-index.json",
         registry="603c392d35fd9800e4df6d12821cc4bd6f355de31b1cff1280d656fef6b4fbd4",
         dataset="demographics.estimates.historical.jacorrected", module="historical_publication",
         release_id=506238148,target="bc70ba74949e775eb8196e80693539103b058e2d",
         pins={
         "manifest.json": ("e4574a805903e5a25989a135787528cf68d3a0c5abd1b3ff7cf246cd02d888fc",42375),
         "facts.json": ("681e2e1702f200517c6d30b13984a8ef1574fa6566ad6dbb4c20166046aba393",24492),
         "facts.csv.gz": ("ebcca3e922fa7a62fcb762ccd7327af8f748cca6a562c5609364285264bf57d4",2948),
         "facts.parquet": ("82357dce5533d7f7e2c8a8a282893ccd3e9e5b770b59aad735c469fe71025be4",9895)}),
    dict(tag="population-censusbase-2025-v1", index="censusbase2025-index.json",
         registry="f12d1e912d5574bb55fe157089e0209ee636f2045747f0921df761285ab6c46b",
         dataset="demographics.estimates.censusbase2025", module="censusbase2025_publication",
         release_id=507172640,target="c5b6249ff8720c34f0adf649a604080b521f7cc6",
         pins={
         "manifest.json": ("09fbcc2b910d956f4b6a86561017453dbdb510aad2ab9f401a8308181e1ac055",37429),
         "facts.json": ("aa9f1b11c7fc165f258b4fc7b0c7baf483ae55516d1c0d31aa9470bcb4a3ae13",1060),
         "facts.csv.gz": ("4899739ca01700587a03419d743b6310e45ca0eb666ee3470b4b78a95252b2c0",639),
         "facts.parquet": ("4cbdcd1dbc376eb993690ae835cd71653b3575f9d1ab239a015ed73fdc4c90d8",7957)}),
    dict(tag="population-precensus-1872-v1", index="precensus1872-index.json",
         registry="8085dec9c895d4a8e101cc07fb8090ca5723a56ee19ddcfa44a2a401a4d128cb",
         dataset="demographics.estimates.precensus1872", module="precensus1872_publication",
         release_id=507347292,target="f63a946c14001c93f0c8b56970e410816dabc580",
         pins={
         "manifest.json": ("4e3eedbe572e79a36562380f56df69922ef11034a5e09a2a2f75fe0ae5fe6d30",48191),
         "facts.json": ("6b6daa6ed282e7278aad215f45ebd96195befa89ec6a64aa807980b16c16b528",54986),
         "facts.csv.gz": ("860fd742b32b871bf1f8371eb6ef7f45b84dacb7c73dfb8b8b6ba11ab52d536b",5490),
         "facts.parquet": ("96ad3faf62d5e8f94dbbed238096aa583b349591401128fbba33749c941583d9",13065)}),
)


def check(blob,name,pins):
    digest,size=pins[name]
    if len(blob)!=size or hashlib.sha256(blob).hexdigest()!=digest:
        raise ValueError("Size or digest mismatch: "+name)


def run(remote):
    core=os.environ.get("VERIFIED_CORE_PATH")
    if remote:
        if not core:
            raise ValueError("Remote admission requires the pinned shared core checkout")
        core=Path(core).resolve()
        if subprocess.check_output(["git","-C",str(core),"rev-parse","HEAD"],text=True).strip()!=CORE:
            raise ValueError("Incorrect core revision")
        if subprocess.check_output(["git","-C",str(core),"status","--porcelain","--untracked-files=no"],text=True).strip():
            raise ValueError("Core checkout has tracked changes")
    for r in RELEASES:
        tag,pins=r["tag"],r["pins"]
        mirror=ROOT/"releases"/tag
        registry=(ROOT/r["index"]).read_bytes()
        if hashlib.sha256(registry).hexdigest()!=r["registry"]:
            raise ValueError("Registry pin mismatch: "+tag)
        for name in ("manifest.json","facts.json"):
            check((mirror/name).read_bytes(),name,pins)
        print("Exact public mirrors and registry verified:",tag,flush=True)
        if not remote:
            continue
        repo="repos/nihonmetrics/demographics"
        base=f"https://github.com/nihonmetrics/demographics/releases/download/{tag}/"
        rel=json.loads(subprocess.check_output(["gh","api",f"{repo}/releases/tags/{tag}"]))
        if (rel["id"]!=r["release_id"] or rel["tag_name"]!=tag or rel["immutable"] is not True
                or rel["draft"] is not False or rel["prerelease"] is not False or rel["target_commitish"]!=r["target"]):
            raise ValueError("Wrong release identity or immutability: "+tag)
        ref=json.loads(subprocess.check_output(["gh","api",f"{repo}/git/ref/tags/{tag}"]))
        if ref["object"]["type"]!="commit" or ref["object"]["sha"]!=r["target"]:
            raise ValueError("Wrong release tag target: "+tag)
        assets=rel["assets"]
        if len(assets)!=4 or {a["name"] for a in assets}!=set(pins):
            raise ValueError("Unexpected release assets: "+tag)
        with TemporaryDirectory() as tmp:
            bundle=Path(tmp)
            (bundle/"registry.json").write_bytes(registry)
            out=bundle/"release";out.mkdir()
            for a in assets:
                name=a["name"];digest,size=pins[name]
                if (a["browser_download_url"]!=base+name or a["digest"]!="sha256:"+digest or a["size"]!=size or a["state"]!="uploaded"):
                    raise ValueError("Artifact metadata changed: "+name)
                blob=subprocess.check_output(["curl","--fail","--silent","--show-error","--location",
                                              "--retry","2","--max-time","40",base+name])
                check(blob,name,pins)
                if name in {"manifest.json","facts.json"} and blob!=(mirror/name).read_bytes():
                    raise ValueError("Mirror differs from public asset: "+name)
                (out/name).write_bytes(blob)
                print(f"Public {tag}/{name} verified: {digest}",flush=True)
            # Production admission replays current rights, C/D, exact semantic
            # scope, boundary policy, hashes and three-format parity.
            subprocess.run(["python3","-m","nihonmetrics."+r["module"],"verify",str(bundle),r["dataset"],"1"],
                           cwd=core,check=True)
        print("Immutable release, tag and production admission verified:",tag,flush=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--remote",action="store_true")
    run(parser.parse_args().remote)
