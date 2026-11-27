# Task: let another agent make a big or risky change

- Always in a separate git worktree or branch: `git worktree add ../wt-<name> -b <name>`.
- `--mode write --cwd <worktree>`; `yolo` only if the user agreed and it is a throwaway worktree.
- Set limits: `--max-turns`, `--budget-usd` (where the CLI supports it), `--timeout`.
- Long runs: `--background`, then `any-agent wait <id>`.
- Review the diff and run tests before bringing anything back.
