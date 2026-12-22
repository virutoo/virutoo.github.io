# Rama Krishnan | Portfolio
Use Node 24, Git and GitHub CLI. Run npm ci then npm run dev for local preview. Run npm test to build and check links.
Add posts in src/pages/posts using the same metadata as existing posts. Keep unpublished material outside the repository. Push changes through pull requests. Merging into main triggers deployment.

## Maintaining the portfolio
Use Node 24 and npm ci followed by npm test. Use npm run dev to preview. The existing site is already configured. Do not run launch again.

Edit src/projects.js for case studies. The approved résumé fields and shared project labels live in src/resume.json. After approval print /resume/ on A4 without browser headers and save the reviewed PDF in public/Rama-Krishnan.pdf. Never put private proposals, career records or local settings here.

## Public automation

Run node sync.mjs for a read-only summary. Use node sync.mjs --apply in an isolated branch to refresh only src/metadata.json. The weekly review workflow produces a patch. Only RedPilot allows prereleases. The Pages schedule builds on Mondays, but cannot publish scheduled changes unless both production in automation.json and the PORTFOLIO_AUTOMATION repository variable are explicitly approved and enabled. Normal reviewed main deployments still use the existing Pages workflow.

Run node health.mjs to check the public site. Daily health checks and weekly discovery start only after merging the workflow files. Contribution links stay hidden while src/contributions.json is empty. Every new contribution needs individual review.
