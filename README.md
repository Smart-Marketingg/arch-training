# ARCH Training website: December 2026 revisions

Preview of the changes from the client review call on 2026-12-21.

- The first commit is a copy of arch-training.pages.dev as it was deployed on 2026-12-21,
  taken from the live site because the original source wasn't available.
- The commits after it are the revisions, one area at a time, so `git diff b860922 main`
  shows every change.
- Not included, because they can't be copied from a live site: the original `_headers`,
  `_redirects` and `functions/` folder (the `/api/collect` analytics endpoint).
- `_headers` here only adds `X-Robots-Tag: noindex` for the preview. Don't carry it to launch.

Static site, no build step: Cloudflare Pages with an empty build command and `/` as the output folder.
