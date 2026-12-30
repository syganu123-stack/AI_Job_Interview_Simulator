"""Local interview clock and recorder. Codex supplies questions and assessment."""
import json
import os
from pathlib import Path
import re
import sys
import uuid
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[2] / "interviews/local"
HEADINGS = ("Overall performance", "Strengths", "Knowledge gaps",
            "Incorrect or incomplete answers", "Suggested correct answers",
            "Recommended learning resources")


def next_stage(turns, seconds):
    count = len(turns)
    if turns[-1]["stage"] == "scenario":
        return "feedback"
    words = sum(len(t["answer"].split()) for t in turns)
    if count >= 5 or (count >= 3 and
                      (seconds >= 210 or words >= 240 or
                       (count == 4 and (seconds >= 155 or words >= 150)))):
        return "scenario"
    return ("basic", "intermediate", "intermediate", "advanced")[count - 1]


def quoted(value):
    return "\n".join("> " + line for line in value.split("\n"))


def run(action, sid="", value="", *, root=ROOT, now=None):
    now = now or datetime.now(timezone.utc)
    if action != "cancel" and not value.strip():
        raise ValueError("Missing input")
    if action == "start" and not sid:
        root.mkdir(parents=True, exist_ok=True, mode=0o700)
        sid = uuid.uuid4().hex
        state = dict(start=now.isoformat(), stage="basic", turns=[])
    elif not re.fullmatch("[a-f0-9]{32}", sid):
        raise ValueError("Invalid session ID")
    draft = root / f".{sid}.json"
    if action != "start":
        state = json.loads(draft.read_text(encoding="utf-8"))
    turns = state["turns"]
    stage = state["stage"]
    if action == "cancel":
        draft.unlink()
        return "Cancelled"
    if action in ("start", "ask") and stage not in ("waiting", "feedback"):
        turns.append(dict(stage=stage, question=value))
        state["stage"] = "waiting"
    elif action == "answer" and stage == "waiting":
        turns[-1]["answer"] = value
        seconds = int((now - datetime.fromisoformat(state["start"])).total_seconds())
        if seconds < 0:
            raise ValueError("Clock moved backwards")
        state.update(seconds=seconds, end=now.isoformat(), stage=next_stage(turns, seconds))
    elif action == "finish" and stage == "feedback":
        parts = re.split(r"^## (.+)$", value, flags=re.M)
        if tuple(parts[1::2]) != HEADINGS or not all(p.strip() for p in parts[2::2]):
            raise ValueError("Provide all six feedback sections in order")
        duration = f"{state['seconds'] // 60}m {state['seconds'] % 60}s"
        lines = ["# AI Job Interview Simulator", "Junior business analyst",
                 f"Started (UTC) {state['start']}", f"Ended (UTC) {state['end']}",
                 f"Duration {duration}"]
        for n, turn in enumerate(turns, 1):
            lines.extend([f"## Question {n}", quoted(turn["question"]),
                          "### Candidate response", quoted(turn["answer"])])
        lines.extend(["# Final feedback", value])
        path = root / f"{state['start'][:10]}-{sid}.md"
        with path.open("x", encoding="utf-8") as file:
            file.write("\n\n".join(lines) + "\n")
        draft.unlink()
        return f"{duration} {path}"
    else:
        raise ValueError(f"Cannot {action} during {stage}")
    temp = root / f".{sid}.tmp"
    temp.write_text(json.dumps(state, ensure_ascii=False), encoding="utf-8")
    temp.replace(draft)
    return f"{sid} {state['stage']} {state.get('seconds', 0)}s"


if __name__ == "__main__":
    os.umask(0o077)
    action, *args = sys.argv[1:]
    print(run(action, *args, value="" if action == "cancel" else sys.stdin.read().removesuffix("\n")))
