@AGENTS.md

## Project skills and agents

The skills in `.claude/skills/` (`playwright-tests`, `visual-check`, `fresh-eyes-review`, `delete-first`, `triage-dependency-pr`) are the procedures behind `AGENTS.md`; load the one that matches the task before you start. The agents `fresh-eyes-reviewer` (wraps `fresh-eyes-review`), `ui-verifier` (wraps `visual-check` and signs off visible changes), `lean-reviewer` (wraps `delete-first`) and `security-reviewer` in `.claude/agents/` run `sonnet`. Where a skill and `AGENTS.md` disagree, `AGENTS.md` wins.

## Models

In Claude Code the tiers in `AGENTS.md` are `haiku` (small and fast), `sonnet` (default) and `opus` (most capable). Set the `model` parameter of every `Agent` call and every `agent()` call in a Workflow script on purpose: leaving it out inherits the session's model.

`fable` is the model above them: never start a `fable` agent or set `model: fable` unless the user has authorised it for this task in words. If you think a task needs it, say why and ask.

## Workflows

Use the Workflow tool only when a task has a real pipeline or saves real work over doing it directly. If `ultracode` is not already on for the session, state the rough shape and cost in one or two sentences and wait for a go-ahead.

## Personal preferences

Claude Code also reads `CLAUDE.local.md` (git-ignored) for your own working style. A personal preference never overrides a rule in `AGENTS.md`.

## Editing the instruction files

This file and `AGENTS.md` load into every session, so each line costs context. Keep each under about 200 lines, state rules as specific, checkable instructions, and put a procedure that matters for one task in a skill. Do not import long documents with `@`. Rules that must hold every time belong in a hook, a test or the lint, not only in prose. When a rule changes, change it in one place and remove the old wording. Keep both files evergreen: describe what the site is now, with no history, removed features or migration notes (git has them), and point to `package.json` or the config for version numbers instead of copying them.
