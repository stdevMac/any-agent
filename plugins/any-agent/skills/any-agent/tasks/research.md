# Task: web research / current facts

When: the answer depends on things after your cutoff, live docs, prices, news.

- Use an agent with built-in search (route "research"). `--mode chat` is usually not enough:
  some CLIs disable web tools in chat mode; use `--mode read` with a scratch or empty `--cwd`.
- Ask for sources (URLs) with every claim, then spot-check them.
- Never include private data from the user's project in a search prompt.
