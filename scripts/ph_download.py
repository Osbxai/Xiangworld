#!/usr/bin/env python3
"""Download Poly Haven CC0 GLTF assets (with textures) into public/models/<name>/."""
import json, os, subprocess, sys, urllib.request

ASSETS = {
    # trees / vegetation (phase 1 world)
    "fir_tree_01": "1k", "pine_tree_01": "1k", "jacaranda_tree": "2k",
    "island_tree_01": "2k", "island_tree_02": "2k", "tree_small_02": "1k",
    "shrub_01": "1k", "shrub_02": "1k", "shrub_03": "1k", "shrub_04": "1k",
    "fern_02": "1k", "celandine_01": "1k", "dandelion_01": "1k",
    "tree_stump_01": "1k",
    # outdoor courtyard props
    "outdoor_table_chair_set_01": "1k", "wooden_picnic_table": "1k",
    "barrel_03": "1k", "wooden_crate_01": "1k", "wooden_lantern_01": "1k",
    "planter_pot_clay": "1k", "potted_plant_01": "1k", "potted_plant_02": "1k",
    "potted_plant_04": "1k", "ceramic_pot": "1k", "wooden_bucket_01": "1k",
    "wooden_broom": "1k", "wooden_ladder": "1k", "wine_barrel_01": "1k",
    # indoor furniture (phase 3 prep, cheap to grab now)
    "dining_table": "1k", "dining_chair_02": "1k",
    "painted_wooden_chair_01": "1k", "painted_wooden_nightstand": "1k",
    "painted_wooden_table": "1k", "wooden_bookshelf_worn": "1k",
    "Rockingchair_01": "1k", "antique_ceramic_vase_01": "1k",
    "lantern_chandelier_01": "1k", "wooden_stool_01": "1k",
}

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "models")

def fetch(url, path):
    subprocess.run(["curl", "-sSfL", "--retry", "3", "-o", path, url], check=True)

def main():
    names = sys.argv[1:] or list(ASSETS)
    ok, fail = [], []
    for name in names:
        res = ASSETS[name]
        dest = os.path.join(OUT, name)
        if os.path.exists(os.path.join(dest, f"{name}.gltf")):
            ok.append(name); continue
        os.makedirs(dest, exist_ok=True)
        try:
            meta = json.loads(subprocess.run(
                ["curl", "-sSfL", f"https://api.polyhaven.com/files/{name}"],
                check=True, capture_output=True, text=True).stdout)
            gltf = meta["gltf"][res]["gltf"]
            fetch(gltf["url"], os.path.join(dest, f"{name}.gltf"))
            for rel, info in gltf.get("include", {}).items():
                p = os.path.join(dest, rel)
                os.makedirs(os.path.dirname(p), exist_ok=True)
                fetch(info["url"], p)
            ok.append(name)
            print(f"OK  {name} ({len(gltf.get('include', {}))+1} files)")
        except Exception as e:
            fail.append(name)
            print(f"FAIL {name}: {e}")
    print(f"\ndone: {len(ok)} ok, {len(fail)} failed")
    if fail:
        print("failed:", fail)

if __name__ == "__main__":
    main()
