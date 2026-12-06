---
name: delete-first
description: "Challenge whether a change should be built at all, before and after it is written: whether the code, option, abstraction, file, dependency or document needs to exist, what the repository, the platform or an existing dependency already does, what can be deleted instead, and the smallest change that meets the goal. Use before building a feature, when a change looks large for what it claims, and when asked to simplify, cut or lean out a change. The independent read is the lean-reviewer agent."
---

# Delete first

`AGENTS.md` says to keep it simple and build only what is needed: delete what nothing needs. This skill is the procedure for asking that on one issue, plan or diff, earlier and stricter than a tidy-up of code already written.

## 1. Before building

Answer each in a sentence or two, with a path for anything you say exists. "Do not know" means look, not guess.

1. **Does it need to exist?** Which goal fails without it? Write who uses it today. A piece nobody uses is cut.
2. **What already does this?** Search the repository first (the verb and the noun), then the platform, then a dependency already installed, then a tool the workflow already runs. Prefer one that adds no dependency.
3. **What can be deleted instead?** A change that removes code, a branch, an option or a document and meets the goal beats one that adds. A deletion is its own change.
4. **What is the smallest change that meets the goal?** Describe it and compare it with what is planned.
5. **Does each addition earn its place?** For every new file, module, option, export, config key and document, name its first user. An interface needs two implementations, counting the fake. A config key needs a reader.

Stop at the first answer that removes work, and say what the change becomes.

## 2. At review

Read the diff for these, each with `path:line` and the deletion you propose: an addition no goal needs; duplication of an existing helper, script or platform feature; a speculative interface or abstraction; dead code, an unused export, a parameter always passed the same value; a flag argument or a config key nobody reads; a document that restates the code or describes something not built; a test that repeats another's assertions with different data and no different outcome. Report net lines (added minus removed).

## 3. What you never propose

The only test of a behaviour; any accessibility, privacy, security or licence check or review step; the 100% coverage gate; public commitments and the terms of a provider the project uses; error handling at a boundary where input is untrusted. A slow check is a reason to make it faster, not to drop it. A proposal never overrides `AGENTS.md`. When unsure whether something is a fixed point, report the question, not a cut.

## 4. Report

Order by risk, safest removal first: `path:line - what could go. Saves: N lines or files. Fix: delete, merge or simplify, and what stays`. Add a short "kept" list of what you questioned and found necessary. If you propose nothing, say what you searched. A proposal you cannot back with a path is not one. The author decides; a deletion that is its own change goes under Follow-ups.
