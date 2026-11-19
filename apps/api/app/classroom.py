"""Local lesson lookup and Windows-protected classroom progress."""
import ctypes
import json
import os
import math
import re
import sqlite3
from collections import Counter
from contextlib import closing
from ctypes import wintypes
from functools import lru_cache
from pathlib import Path
from typing import Literal
from uuid import UUID

from fastapi import HTTPException
from pydantic import BaseModel, Field


class Answer(BaseModel):
    lesson: str
    question: int | None = Field(None, ge=0, le=2)
    choice: int | None = Field(None, ge=0)
    completed: bool = False
    learner: UUID | None = None


class Question(BaseModel):
    lesson: str
    question: str = Field(min_length=1, max_length=500)
    mode: Literal["explain", "hint", "practice"] | None = None


@lru_cache(maxsize=1)
def lessons(web, embedded):
    raw = embedded or (web / "src/data/curriculum80.js").read_bytes()
    data = json.loads(raw.decode().split("=", 1)[1].strip().rstrip(";"))
    return {row["id"]: row for row in data["lessons"]}


def tutor(row, query, mode=None):
    study = row.get("study")
    if mode in ("hint", "practice") and study:
        field = "hint" if mode == "hint" else "try"
        return {"answer": study[field], "source": row["title"]}
    passages = [row["overview"], *row["concepts"], row["handsOnChallenge"]]
    if study:
        passages.insert(0, study["example"])
    if mode is None:
        passages.extend(item["explanation"] for item in row["quiz"])
    def terms(text):
        return re.findall(r"[a-z0-9]+", text.lower())
    docs = [Counter(terms(p)) for p in passages]
    words = set(terms(query)) - set("a an the what why do how is are can i this of in and it".split())
    avg = sum(d.total() for d in docs) / len(docs)
    def score(doc):
        result = 0
        for word in words:
            df = sum(word in d for d in docs)
            tf = doc[word]
            result += math.log1p((len(docs)-df+0.5)/(df+0.5))*tf*2.2/(tf+1.2*(0.25+0.75*doc.total()/avg))
        return result
    scores = list(map(score, docs))
    if max(scores) == 0:
        return {"answer": "I could not find that in this lesson. Try asking about " + row["subtitle"] + ".", "source": None}
    return {"answer": passages[scores.index(max(scores))], "source": row["title"]}


class Blob(ctypes.Structure):
    _fields_ = [("size", wintypes.DWORD), ("data", ctypes.c_void_p)]


def protect(data, hwid, decrypt=False):
    buffers = [ctypes.create_string_buffer(value) for value in (data, hwid.encode())]
    src, entropy = (Blob(len(buf)-1, ctypes.addressof(buf)) for buf in buffers)
    out = Blob()
    api = ctypes.windll.crypt32
    fn = api.CryptUnprotectData if decrypt else api.CryptProtectData
    if not fn(ctypes.byref(src), None, ctypes.byref(entropy), None, None, 1, ctypes.byref(out)):
        raise ctypes.WinError()
    try:
        return ctypes.string_at(out.data, out.size)
    finally:
        ctypes.windll.kernel32.LocalFree(ctypes.c_void_p(out.data))


def progress_folder(home, hwid):
    folder = Path(os.environ.get("LAB_PROGRESS_DIR") or Path(os.getenv("LOCALAPPDATA", home)) / "Experimind" / "AI Learning Lab" / hwid)
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def progress_report(home, hwid, rows, learner=None):
    path = progress_folder(home, hwid) / "progress.sqlite"
    if not path.exists():
        return {}
    prefix = f"{learner}/" if learner else ""
    with closing(sqlite3.connect(path)) as db:
        if not db.execute("SELECT 1 FROM sqlite_master WHERE name='progress'").fetchone():
            return {}
        result = {}
        for key, blob in db.execute(
            "SELECT lesson,payload FROM progress WHERE lesson LIKE ?", (prefix + "%",)
        ):
            key = key.removeprefix(prefix)
            if key not in rows:
                continue
            saved = json.loads(protect(blob, hwid, True))
            quiz = rows[key]["quiz"]
            correct = sum(saved["answers"].get(str(i), {}).get("choice") == q["correctIndex"]
                          for i, q in enumerate(quiz))
            result[key] = {"practiced": saved["completed"], "answered": len(saved["answers"]),
                           "correct": correct, "quiz_passed": bool(quiz) and correct == len(quiz)}
        return result


def completed_lessons(home, hwid, rows):
    return [key for key, record in progress_report(home, hwid, rows).items()
            if record["practiced"] or record["quiz_passed"]]


def progress(home, hwid, row, update=None, learner=None):
    key = f"{learner}/{row['id']}" if learner else row["id"]
    with closing(sqlite3.connect(progress_folder(home, hwid) / "progress.sqlite")) as db, db:
        db.execute("CREATE TABLE IF NOT EXISTS progress (lesson TEXT PRIMARY KEY, payload BLOB NOT NULL)")
        if update:
            db.execute("BEGIN IMMEDIATE")
        record = db.execute("SELECT payload FROM progress WHERE lesson=?", (key,)).fetchone()
        saved = json.loads(protect(record[0], hwid, True)) if record else {"answers": {}, "completed": False}
        if update:
            if update.question is not None:
                q = row["quiz"][update.question]
                if update.choice is None or update.choice >= len(q["options"]):
                    raise HTTPException(422, "Unknown answer")
                saved["answers"][str(update.question)] = {"choice": update.choice, "feedback": q["feedback"][update.choice]}
            saved["completed"] |= update.completed
            db.execute("INSERT OR REPLACE INTO progress VALUES (?,?)", (key,protect(json.dumps(saved).encode(), hwid)))
        return saved
