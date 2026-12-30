"""Synthetic fixture strings only. Every write goes to a temporary directory."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
import sys
import tempfile
import unittest

PROJECT = Path(__file__).resolve().parents[1]
SKILL = PROJECT / "skills/interview-simulator"
sys.path.insert(0, str(SKILL))
import session


class Interview(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.time = datetime(2026, 12, 30, tzinfo=timezone.utc)
        self.sid = ""
        self.sid = self.call("start", "Fixture Q1?").split()[0]

    def call(self, action, text=""):
        return session.run(action, self.sid, text, root=self.root, now=self.time)

    def simulate(self, interval, words, expected):
        stages = ["basic"]
        response = "fixture " * words + "\n## Ø ✓"
        for n in range(1, 7):
            self.time += timedelta(seconds=interval)
            stage = self.call("answer", response).split()[1]
            if stage == "feedback":
                break
            stages.append(stage)
            self.call("ask", f"Fixture Q{n+1}?")
        self.assertEqual(stages, expected)
        self.assertFalse(list(self.root.glob("*.md")))
        with self.assertRaises(ValueError):
            self.call("finish", "incomplete")
        feedback = "\n".join(f"## {h}\nfixture" for h in session.HEADINGS)
        self.time += timedelta(seconds=90)
        self.call("finish", feedback)
        path, = self.root.iterdir()
        self.assertTrue(path.name.startswith("2026-12-30-"))
        text = path.read_text()
        self.assertEqual(text.count("> fixture "), len(expected))
        self.assertEqual(text.count("> ## Ø ✓"), len(expected))
        for i in range(len(expected)):
            self.assertIn(f"Fixture Q{i+1}?", text)
        self.assertIn(feedback, text)
        m, s = divmod(len(expected)*interval, 60)
        self.assertIn(f"Duration {m}m {s}s", text)

    def test_short(self):
        self.simulate(20, 5, ["basic","basic","intermediate","intermediate","advanced","scenario"])

    def test_typical(self):
        self.simulate(60, 25, ["basic","basic","intermediate","intermediate","scenario"])

    def test_slow(self):
        self.simulate(75, 12, ["basic","basic","intermediate","scenario"])

    def test_long(self):
        self.simulate(20, 85, ["basic","basic","intermediate","scenario"])

    def test_turn_guards_and_cancellation(self):
        for action, text in [("ask","extra?"), ("finish","early"), ("answer"," ")]:
            with self.assertRaises(ValueError):
                self.call(action, text)
        self.call("answer", "skip")
        with self.assertRaises(ValueError):
            self.call("answer", "extra")
        self.call("cancel")
        self.assertFalse(list(self.root.iterdir()))

    def test_project_instructions(self):
        agents = (PROJECT / "AGENTS.md").read_text()
        self.assertIn('"Start interview"', agents)
        self.assertIn("skills/interview-simulator/SKILL.md", agents)
        skill = (SKILL / "SKILL.md").read_text()
        for item in (*session.HEADINGS, "wait for the candidate", "No hints",
                     "knowledge_base/sources.md", "knowledge_base/course_materials/",
                     "knowledge_base/transcripts/"):
            self.assertIn(item, skill)
        register = (PROJECT / "knowledge_base/sources.md").read_text()
        for i in range(1, 27):
            path = f"study/{i:02}.md"
            self.assertIn(path, register)
            self.assertIn("### Expected answer", (PROJECT / "knowledge_base" / path).read_text())
