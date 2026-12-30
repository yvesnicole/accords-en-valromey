---
name: deploy-netlify
description: Use when deploying, publishing, shipping or rolling back the Accords en Valromey site, when checking whether a change is live, or when a Netlify build or Tina reindex commit fails. Triggers - "déploie", "mets en ligne", "publie", "est-ce en ligne ?", "annule la mise en ligne".
---

# Deploy to Netlify

A push to `main` IS the production deploy. Push only when the user asked to publish.

| Fact | Value |
|---|---|
| Production | `https://accordsenvalromey.com` (`.fr` does not resolve: never use it in code, content or emails) |
| Host | Netlify, configured by `netlify.toml` |
| Obsolete | Fly.io, abandoned. Never run `fly deploy`. An old copy may still answer at `accords-en-valromey.fly.dev`; it is not production |
| Other writers on `main` | TinaCMS (editors) and the `[tina-reindex]` bot, so local `main` is often behind |

## Procedure

Run from the root of the checkout that is on `main`, not from a worktree.

1. **Confirm the change.** `git diff` shows it. If page text changed, check whether the other language's page needs the same change.
2. **Sync.** `git fetch && git status -sb`. If behind: `git pull --rebase --autostash origin main`. In a content conflict, the editors' text on `origin/main` wins unless the user says otherwise. If `package-lock.json` changed, run `npm ci`.
3. **Check.** `bash .claude/skills/deploy-netlify/scripts/precheck.sh` (content, types, build). Stop on `FAIL types` or `FAIL build`. For `FAIL content`, stop if an ERROR names a file in this change; if every ERROR was already on `origin/main`, continue and report them to the user.
4. **Commit** the intended files by name, never `git add -A`: the build rewrites `tina/__generated__/client.ts` with a local path, and macOS can list accented image names as untracked duplicates. Commit `tina/__generated__/` and `tina/tina-lock.json` only for a schema change.
5. **Pick the proof.** Choose a text fragment of the new version and confirm production does not have it yet: `TIMEOUT=1 bash .claude/skills/deploy-netlify/scripts/verify-live.sh /programmation/ "new fragment"` must print `FAIL text not found`.
6. **Push.** `git push origin main`. If rejected, an editor or the bot pushed first: sync again, then push.
7. **Prove it is live.**
   `bash .claude/skills/deploy-netlify/scripts/verify-live.sh /programmation/ "new fragment"`
   It polls that page for up to 5 minutes, then checks every route. HTTP 200 alone does not prove the new version is live. Without a unique fragment, say that the deploy is unconfirmed.

A `[tina-reindex]` commit from the bot follows each normal deploy and triggers a second build. This is expected.

## Rollback

- Fastest: Netlify dashboard → Deploys → last good deploy → "Publish deploy". This stops auto-publishing until it is re-enabled there.
- By git: `git pull --rebase --autostash origin main && git revert --no-edit <sha> && git push origin main`, where `<sha>` is your own commit, not `HEAD`. Never force-push: it would erase editors' commits.
- Then run `verify-live.sh` with a fragment of the restored text.

## Build does not go live

| Symptom | Check |
|---|---|
| Fragment never appears | Netlify deploy log (`netlify login` needed for the CLI; otherwise the user opens the dashboard) |
| `ERR_MISSING_CLOUD_CREDS` | `NEXT_PUBLIC_TINA_CLIENT_ID` and `TINA_TOKEN`, in Netlify or local `.env` |
| `tina-reindex` fails | `REINDEX_GITHUB_TOKEN` expired, or a push race; see `plugins/tina-reindex/index.js` |
| Ghost folders in `/admin/` | `npm run reindex`. It commits and pushes to `main`, so it is also a deploy |
