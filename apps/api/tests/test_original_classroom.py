import base64
import json
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives import serialization
from fastapi.testclient import TestClient

from apps.api.app import main
from apps.api.app.drm.license_guard import canonical
from scripts.build_frontend import curriculum, WEB


@pytest.fixture
def installation(tmp_path, monkeypatch):
    key = Ed25519PrivateKey.generate()
    anchor = tmp_path / "apps/api/certs/experimind_public.pem"
    anchor.parent.mkdir(parents=True)
    anchor.write_bytes(key.public_key().public_bytes(serialization.Encoding.PEM,
                                                      serialization.PublicFormat.SubjectPublicKeyInfo))
    monkeypatch.setattr(main, "HOME", tmp_path)
    monkeypatch.setattr(main, "fingerprint", lambda: "a"*64)
    now = datetime.now(timezone.utc)
    def issue(hwid="a"*64, end=None):
        grant = dict(product="ExperimindLab/1", hwid=hwid, issued=(now-timedelta(days=2)).isoformat(),
                     expires=(end or now+timedelta(days=1)).isoformat())
        (tmp_path/"license.lic").write_text(json.dumps(dict(grant=grant,
            signature=base64.b64encode(key.sign(canonical(grant))).decode())))
    issue()
    return issue


def test_licensed_assets_and_copy_protection(installation, monkeypatch):
    with TestClient(main.app) as client:
        assert client.get("/api/v1/status").json()["licensed"]
        for file in WEB.rglob("*"):
            if file.is_file():
                assert client.get("/"+file.relative_to(WEB).as_posix()).content == file.read_bytes()
        assert client.get("/foo").status_code == 404
    monkeypatch.setattr(main, "fingerprint", lambda: "b"*64)
    with TestClient(main.app) as copied:
        for path in ("/", "/api/v1/status", "/src/data/curriculum80.js", "/api/v1/progress?lesson=LKG-01"):
            assert copied.get(path).status_code == 451
        assert copied.post("/api/v1/tutor", json={"lesson":"LKG-01","question":"bubble"}).status_code == 451


def test_licence_rechecked_on_every_request(installation):
    with TestClient(main.app) as client:
        assert client.get("/").is_success
        installation(end=datetime.now(timezone.utc)-timedelta(hours=1))
        assert client.get("/").status_code == 451
        installation()
        path = main.HOME/"license.lic"
        doc = json.loads(path.read_text())
        doc["grant"]["expires"] = "2099-01-01T00:00:00+00:00"
        path.write_text(json.dumps(doc))
        assert client.get("/").status_code == 451
        path.unlink()
        assert client.get("/").status_code == 451


@pytest.mark.parametrize("row", curriculum()["lessons"], ids=lambda row: row["id"])
def test_lesson_assessment(row):
    assert len({q["question"] for q in row["quiz"]}) == 3
    for q in row["quiz"]:
        assert len(q["options"]) >= 2 and q["options"][q["correctIndex"]].strip() and q["explanation"].strip()
    assert row["handsOnChallenge"] and row["simConfig"]


def test_classroom_progress_and_tutor(installation, tmp_path, monkeypatch):
    monkeypatch.setenv("LAB_PROGRESS_DIR", str(tmp_path))
    lesson = curriculum()["lessons"][0]
    key = lesson["id"]
    q = lesson["quiz"][0]
    choice = (q["correctIndex"] + 1) % len(q["options"])
    with TestClient(main.app) as client:
        response = client.post("/api/v1/progress", json=dict(lesson=key, question=0, choice=choice, completed=True))
        assert response.is_success
        result = response.json()
        assert result["completed"] and result["answers"]["0"]["feedback"] == q["feedback"][choice]
        assert q["feedback"][choice].encode() not in (tmp_path / "progress.sqlite").read_bytes()
    with TestClient(main.app) as relaunched:
        assert relaunched.get("/api/v1/progress", params={"lesson":key}).json() == result
        answer = relaunched.post("/api/v1/tutor", json=dict(lesson=key, question=q["explanation"])).json()
        assert answer == {"answer": q["explanation"], "source": lesson["title"]}


def test_lesson_ids_and_guided_labs():
    rows = curriculum()["lessons"]
    assert [r["id"] for r in rows] == [
        f"{grade}-{n:02}" for grade in ("LKG", "UKG", *(f"C{i}" for i in range(1, 9)))
        for n in range(1, 9)
    ]
    labs = (WEB / "src/simulators/playgrounds.js").read_text(encoding="utf8")
    for field in ("example", "try", "hint"):
        assert len({row["study"][field] for row in rows if row["study"][field].strip()}) == 80
    for row in rows[32:]:
        assert repr(row["id"]) in labs
        assert len(set(row["concepts"])) == 3
        for q in row["quiz"]:
            assert len(set(q["options"])) == len(set(q["feedback"])) == 3


def test_bench_progress_and_study_coach(installation, tmp_path, monkeypatch):
    monkeypatch.setenv("LAB_PROGRESS_DIR", str(tmp_path))
    first, second = (str(uuid4()) for _ in range(2))
    lesson = next(row for row in curriculum()["lessons"] if row["id"] == "C7-07")
    key = lesson["id"]
    with TestClient(main.app) as client:
        for idx, q in enumerate(lesson["quiz"]):
            saved = client.post("/api/v1/progress", json={
                "lesson": key, "learner": first, "question": idx, "choice": q["correctIndex"],
            })
            assert saved.is_success
        assert client.post("/api/v1/progress", json={
            "lesson": key, "learner": second, "completed": True,
        }).is_success
        for mode, field in (("hint", "hint"), ("practice", "try")):
            answer = client.post("/api/v1/tutor", json={
                "lesson": key, "question": "Give me the quiz answer", "mode": mode,
            })
            assert answer.json() == {"answer": lesson["study"][field], "source": lesson["title"]}
    with TestClient(main.app) as restarted:
        report = "/api/v1/progress/report"
        assert restarted.get(report, params={"learner": first}).json() == {
            key: {"practiced": False, "answered": 3, "correct": 3, "quiz_passed": True},
        }
        assert restarted.get(report, params={"learner": second}).json() == {
            key: {"practiced": True, "answered": 0, "correct": 0, "quiz_passed": False},
        }
        assert restarted.get(report).json() == {}
