# Task: best-of-N

`any-agent fanout codex,gemini,grok --mode chat -- "<prompt>"` returns one result per agent.

- Pick agents from different model families; skip ones that failed in `list`.
- Judge on the criteria the user cares about; say which answer you chose and why.
- Costs N times as much. Only when quality matters more than spend.
