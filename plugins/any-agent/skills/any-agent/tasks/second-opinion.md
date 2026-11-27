# Task: second opinion / review

When: before merging a risky change, when stuck, when the user asks "what would X say".

1. Pick a different model family from yours (`any-agent route "review" ` does this).
2. Paste the diff or code into the prompt; use `--mode chat` so it touches nothing.
   For a whole-repo review use `--mode read --cwd <repo>` instead.
3. Prompt shape: goal of the change, the diff, "list concrete bugs with file:line, ranked by severity; say 'none' if none".
4. Verify every finding yourself before reporting it. Report which agent said what.

```
git diff main | any-agent ask codex --mode chat --prompt-file - 
any-agent ask gemini --mode read --cwd "$PWD" -- "Review the auth module for bugs. List file:line."
```
