# Last Shot visual reviews

Have an independent reviewer compare the running game directly with
`docs/art/rooftop-red-ink.png` on every visual pass. Follow
`.codex/agents/last-shot-playtest-judge.toml`. Open the matched frames from
`node tools/compare-art.mjs` and check the changed poses and scenes in motion.
For unpublished work use `npm run package` and add `--local` to the comparison
command. Repeat on the published build. Record visible problems, fix them,
and revisit them with fresh captures.
