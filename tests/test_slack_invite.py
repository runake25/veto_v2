"""The Slack invite on Integrations comes from the environment, so it can be swapped live."""
from __future__ import annotations

import os
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))

from server_harness import load_server  # noqa: E402

INVITE = "https://join.slack.com/t/vetollc/shared_invite/zt-example"


class SlackInviteTests(unittest.TestCase):
    def setUp(self) -> None:
        self.server = load_server()

    def invite(self, value: str | None) -> str | None:
        env = {k: v for k, v in os.environ.items() if k != "VETO_SLACK_INVITE"}
        if value is not None:
            env["VETO_SLACK_INVITE"] = value
        with mock.patch.dict(os.environ, env, clear=True):
            return self.server.slack_invite_url()

    def test_an_https_invite_is_passed_on(self) -> None:
        self.assertEqual(self.invite(INVITE), INVITE)
        self.assertEqual(self.invite(f"  {INVITE}\n"), INVITE)

    def test_the_demo_invite_is_the_default(self) -> None:
        self.assertEqual(self.invite(None), self.server.DEFAULT_SLACK_INVITE)
        self.assertTrue(self.server.DEFAULT_SLACK_INVITE.startswith("https://join.slack.com/"))

    def test_an_empty_setting_hides_the_link(self) -> None:
        self.assertIsNone(self.invite(""))
        self.assertIsNone(self.invite("   "))

    def test_only_an_https_link_is_shown(self) -> None:
        self.assertIsNone(self.invite("http://join.slack.com/t/x"))
        self.assertIsNone(self.invite("javascript:alert(1)"))
        self.assertIsNone(self.invite("https://join.slack.com/t/x oops"))

    def test_a_changed_invite_is_read_without_a_restart(self) -> None:
        self.assertEqual(self.invite(INVITE), INVITE)
        self.assertEqual(self.invite(INVITE + "-new"), INVITE + "-new")


if __name__ == "__main__":
    unittest.main()
