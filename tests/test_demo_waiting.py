"""The shared demo always keeps one request for the next visitor to approve."""
from __future__ import annotations

import pathlib
import sys
import threading
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from veto import demo_history  # noqa: E402


class FakeStore:
    """Only the two counts keep_one_waiting reads."""

    def __init__(self, total: int, actionable: int) -> None:
        self.total = total
        self.actionable = actionable

    def count_requests(self, workspace_id, status=None, agent_id=None, *, consent_state=None, **_):
        if status == "awaiting" and consent_state == "actionable":
            return self.actionable
        return self.total


class Clock:
    def __init__(self) -> None:
        self.now = 1_000.0

    def __call__(self) -> float:
        return self.now


class KeepOneWaitingTests(unittest.TestCase):
    def setUp(self) -> None:
        demo_history._refill_last = 0.0
        self.clock = Clock()
        self.calls: list[tuple[str, str]] = []

    def creator(self, *statuses: str):
        queue = list(statuses)

        def create(text: str, note: str) -> dict:
            self.calls.append((text, note))
            return {"id": f"REQ-{len(self.calls)}", "status": queue.pop(0)}

        return create

    def run_refill(self, store, create):
        return demo_history.keep_one_waiting(store, "wsp", create, clock=self.clock, log=lambda *_: None)

    def test_raises_a_request_when_nothing_is_left_to_approve(self) -> None:
        record = self.run_refill(FakeStore(total=20, actionable=0), self.creator("awaiting"))
        self.assertEqual(record["status"], "awaiting")
        self.assertEqual(self.calls[0][0], demo_history.WAITING_CARTS[0])
        # the record says the demo raised it, so nothing pretends an agent did
        self.assertEqual(self.calls[0][1], demo_history.WAITING_NOTE)

    def test_does_nothing_while_a_request_is_still_waiting(self) -> None:
        self.assertIsNone(self.run_refill(FakeStore(total=20, actionable=1), self.creator("awaiting")))
        self.assertEqual(self.calls, [])

    def test_leaves_an_empty_store_to_the_boot_replay(self) -> None:
        self.assertIsNone(self.run_refill(FakeStore(total=0, actionable=0), self.creator("awaiting")))
        self.assertEqual(self.calls, [])

    def test_falls_back_when_live_prices_do_not_hold_the_first_cart(self) -> None:
        record = self.run_refill(FakeStore(total=20, actionable=0), self.creator("blocked", "awaiting"))
        self.assertEqual(record["id"], "REQ-2")
        self.assertEqual([text for text, _ in self.calls], demo_history.WAITING_CARTS[:2])

    def test_gives_up_quietly_when_no_cart_holds(self) -> None:
        statuses = ["blocked"] * len(demo_history.WAITING_CARTS)
        self.assertIsNone(self.run_refill(FakeStore(total=20, actionable=0), self.creator(*statuses)))

    def test_a_failing_pipeline_never_raises(self) -> None:
        def broken(text, note):
            raise RuntimeError("catalogue down")

        self.assertIsNone(self.run_refill(FakeStore(total=20, actionable=0), broken))

    def test_waits_out_the_cooldown_between_refills(self) -> None:
        store = FakeStore(total=20, actionable=0)
        self.run_refill(store, self.creator("awaiting"))
        self.clock.now += demo_history.REFILL_COOLDOWN_SECONDS - 1
        self.assertIsNone(self.run_refill(store, self.creator("awaiting")))
        self.assertEqual(len(self.calls), 1)
        self.clock.now += 2
        self.assertIsNotNone(self.run_refill(store, self.creator("awaiting")))
        self.assertEqual(len(self.calls), 2)

    def test_concurrent_visitors_raise_only_one_request(self) -> None:
        store = FakeStore(total=20, actionable=0)
        gate = threading.Event()
        created: list[str] = []

        def slow(text, note):
            created.append(text)
            gate.wait(2)
            return {"id": "REQ-1", "status": "awaiting"}

        first = threading.Thread(target=self.run_refill, args=(store, slow))
        first.start()
        while not created:
            pass
        self.assertIsNone(self.run_refill(store, slow))  # lock held: skipped, not queued
        gate.set()
        first.join()
        self.assertEqual(len(created), 1)


if __name__ == "__main__":
    unittest.main()
