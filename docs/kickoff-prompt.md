# Kick-off prompt: Milestone 1

## Before the first session (on your machine, once)

1. Clone or pull the repo, then run `npm install`.
2. Start Claude Code in the repo folder. It reads `CLAUDE.md` and offers to enable the two MCP servers in `.mcp.json` (Playwright and Blender). Approve Playwright. Blender isn't needed for M1; for later milestones, install the add-on with `uvx mcp-for-blender install-addon` and enable *MCP for Blender* in Blender's preferences.
3. Optional but recommended: download press photo T_12831 (link in `docs/refs/README.md`) to `public/_ref/T_12831.jpg`. That folder is gitignored, and the dev `G` overlay uses the photo to align the camera.
4. Choose the model and effort (Opus 5.5 at high or extra effort, or Fable 5.2).

## Paste this

> Read CLAUDE.md, .claude/skills/hk-night-drive/SKILL.md and docs/brief.md. We're building Milestone 1 (vertical slice) only.
>
> Before coding: list M1's acceptance checks in your own words, the libraries and versions you'll install (check they're current), the files you'll create, and anything in the brief or CLAUDE.md you'd question. Wait for my OK.
>
> Work only on the develop branch (create it from main if it doesn't exist). Commit in small, focused chunks, one part per commit, and push develop as you go. Never commit to or push main, and don't merge; I'll review and refine on develop and merge myself.
>
> Then build, stopping at the three checkpoints in CLAUDE.md for my review (after camera + cabin blockout, after road + gantry, at the end). At each checkpoint, verify with the Playwright golden frames that exist so far (3, 4 and 5 by the end; seed 1997, 1440×900, High and Medium tiers): align frame 3 with the T_12831 overlay, read the console and log frame times. Fix what's off and verify once more.
>
> At each checkpoint, hand me the preview URL (with ?tune for the tuning panel), the frames, the frame-time numbers and the list of Leva tunables. Never create or show anything human.
