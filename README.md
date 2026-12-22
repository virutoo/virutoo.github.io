# Rama Krishnan | Portfolio
Use Node 24, Git and GitHub CLI. Run npm ci then npm run dev for local preview. Run npm test to build and check links.
Add posts in src/pages/posts using the same metadata as existing posts. Keep unpublished material outside the repository. Push changes through pull requests. Merging into main triggers deployment.

## Maintaining the portfolio
Use Node 24 and npm ci followed by npm test. Use npm run dev to preview. The existing site is already configured. Do not run launch again.

Edit src/projects.js for case studies. The approved résumé fields and shared project labels live in src/resume.json. After approval print /resume/ on A4 without browser headers and save the reviewed PDF in public/Rama-Krishnan.pdf. Never put private proposals, career records or local settings here.

## Public automation

Run node sync.mjs for a read-only report. The weekly review patch remains an optional inspection aid. The Monday 04:15 UTC Pages run has a separate gated publication path. It checks the original numeric repository IDs, release URLs and public statistics. Only src/metadata.json may change. The allowed values are a version tag and integer star and fork counts for the three pinned projects.

The build job tests a snapshot without write permission. A separate scheduled job independently fetches the same facts, compares the tested SHA-256 digest and pushes one ordinary commit. Any change in the source, file list or base stops that update. Pages deploys the tested artifact in the same run, after a main-tip check. A deployment marker allows a later schedule to retry a missed deployment without a second commit. Check the job summary and Git history for the actual deployment commit.

Activation requires separate owner approval of production in automation.json and the repository variable PORTFOLIO_AUTOMATION set to approved. To stop future automated writes, delete the variable and cancel any queued or active scheduled run. Disable the workflow in Actions for a full stop including manual releases. A disabled schedule never commits. Manual pushes and dispatches to main still deploy reviewed content.

Tests use disposable Git repositories. Run npm test on Node 24 with Git available. Never put editorial data, private configuration or model output in the public repository.

Run node health.mjs to check the public site. Daily health checks and weekly discovery start only after merging the workflow files. Contribution links stay hidden while src/contributions.json is empty. Every new contribution needs individual review.
