"""Validate and assemble the classroom static application without a Node runtime."""
import json
import re
import subprocess
from pathlib import Path

WEB = Path(__file__).resolve().parents[1] / "apps/web/classroom"


def curriculum():
    source = (WEB / "src/data/curriculum80.js").read_text(encoding="utf8")
    return json.loads(source.removeprefix("window.EXPERIMIND_CURRICULUM = ").strip().removesuffix(";"))


def build_assets():
    data = curriculum()
    lessons = data["lessons"]
    ids = [row["id"] for row in lessons]
    if len(set(ids)) != 80 or len(data["grades"]) != 10:
        raise ValueError("Unexpected curriculum size")
    for grade in data["grades"]:
        members = [row["id"] for row in lessons if row["gradeId"] == grade["id"]]
        if members != grade["lessonIds"] or len(members) != 8:
            raise ValueError(grade["id"])
    for row in lessons:
        for field in ("title", "overview", "discussionGuide", "handsOnChallenge", "concepts", "simConfig"):
            if not row[field]:
                raise ValueError((row["id"], field))
        if len(row["quiz"]) != 3 or row["engine"] not in {f"ENG-{i:02}" for i in range(1, 11)}:
            raise ValueError(row["id"])
        for q in row["quiz"]:
            if not (q["explanation"] and q["question"] and len(set(q["options"])) == len(q["options"])
                    and 0 <= q["correctIndex"] < len(q["options"])):
                raise ValueError(q["id"])
    assets = {f.relative_to(WEB).as_posix(): f.read_bytes() for f in sorted(WEB.rglob("*")) if f.is_file()}
    for ref in re.findall(r'(?:src|href)="([^"]+)"', assets["index.html"].decode("utf8")):
        if ref.startswith("#"):
            if f'id="{ref[1:]}"' not in assets["index.html"].decode("utf8"):
                raise ValueError(f"Missing homepage anchor {ref}")
        elif not ref.startswith("data:") and ref not in assets:
            raise ValueError(f"Missing homepage asset {ref}")
    for name in assets:
        if name.endswith(".js"):
            subprocess.run(["node", "--check", str(WEB / name)], check=True)
    return assets


if __name__ == "__main__":
    print(f"{len(build_assets())} assets built for 80 lessons")
