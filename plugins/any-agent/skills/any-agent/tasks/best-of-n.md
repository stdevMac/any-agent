# Task: best-of-N

`any-agent fanout codex,gemini,grok --mode chat -- "<prompt>"` returns one result per agent.

- Pick agents from different model families; skip ones that failed in `list`.
- Judge on the criteria the user cares about; say which answer you chose and why.
- Costs N times as much. Only when quality matters more than spend.
- `--text` prints one `## <agent>` section per answer, easier to compare than JSON.
- Code changes: `--mode write` without `--cwd` gives each agent its own scratch folder and returns the `files` it made. To let each one edit the real repo, make one git worktree per agent and run separate `ask ... --mode write --cwd <worktree> --background` calls, then compare the diffs. One shared `--cwd` is refused unless `--shared-cwd`.
