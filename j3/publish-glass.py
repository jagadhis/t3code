"""Publish j3-verre.json to this Mac's T3 themes folder: python3 j3/publish-glass.py"""
import json, os

here = os.path.dirname(os.path.abspath(__file__))
data = os.path.expanduser("~/.t3/userdata")
theme = {"version": 1, **json.load(open(f"{here}/themes/j3-verre.json"))}
environment = open(f"{data}/environment-id").read().strip()
theme["css"] = theme["css"].replace("__LOCAL_ENVIRONMENT_ID__", environment)
with open(f"{data}/themes/j3-verre.json", "w") as out:
    json.dump(theme, out, indent=2, ensure_ascii=False)
