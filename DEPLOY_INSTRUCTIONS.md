# How herobase.io goes live

Merging to `main` deploys nothing. No GitHub Action deploys this site, and no comment does either.

## Going live

1. The change is merged here after its reviews and checks pass.
2. A go-live order is written in the owner's private `jratdish1/knowledge-base`, under `ops/`. It names one merge commit and its tree, and it is reviewed before anyone runs it.
3. The owner says yes, on GitHub and a second time outside it.
4. A server agent runs the reviewed scripts in `ops/herobase-go-live/`. They back everything up, build next to the live app, switch, check, and put the old version back if anything fails.
5. The agent posts a receipt with the commit, the checks and whether an undo was needed.

`/api/trpc/system.health` shows the live commit as `releaseSha`.

## Going back

The same scripts undo a go-live. Going back further is a new order with its own review.

Before old code goes back on the current database, run `node scripts/check-dao-rollback-compatibility.mjs` for that commit. It refuses code that doesn't know the current governance rules.

## What was here before

Until 2026-12-28 the comment `VETS DEPLOY <commit>` on issue #43 started a workflow called "Deploy to VPS1". None of its attempts ended in a verified release, and the site has since moved to another server. Both workflows, `deploy.sh` and `deploy-production.sh` were removed. They are still in git history.
