# Rama Krishnan | Portfolio
Use Node 24, Git and GitHub CLI. Run npm ci then npm run dev for local preview. Run npm test to build and check links.
Add posts in src/pages/posts using the same metadata as existing posts. Keep unpublished material outside the repository. Push changes through pull requests. Merging into main triggers deployment.

## Maintaining the portfolio
Use Node 24 and npm ci followed by npm test. Use npm run dev to preview. The existing site is already configured. Do not run launch again.

Edit src/projects.js for case studies. The approved résumé fields and shared project labels live in src/resume.json. After approval print /resume/ on A4 without browser headers and save the reviewed PDF in public/Rama-Krishnan.pdf. Never put private proposals, career records or local settings here.

## Public automation

Run `node sync.mjs` for a read-only report. Monday 03:30 UTC checks releases. Monday 04:15 UTC is the separately gated proposal schedule. The daily health run remains at 06:30 UTC. A Portfolio dispatch on a feature branch previews metadata and runs tests without publishing. A main dispatch redeploys current main after validation.

Only tag, stars and forks for the three pinned repository identities can change in src/metadata.json. The read-only job tests these values. The scheduled proposal job independently derives the same digest without installing dependencies. A single automation/metadata-<base SHA> branch holds a one-commit diff. Never push automation to main. A stale, altered or closed proposal requires owner attention. After an interrupted request inspect the audit log and branch before retrying. No automatic merge, approval or force push.

Before activation, obtain owner approval and apply an active main ruleset blocking deletion and force pushes, requiring a PR with zero peer approvals and the strict build check from GitHub Actions. Only the owner should merge. Inspect workflow, policy, dependency and editorial changes manually. Keep workflow defaults read-only. GitHub's repository switch allowing Actions to create and approve PRs is required for proposal creation. This workflow never uses the approval API. Review the increased capability separately.

Only after replacing the old direct writer on main, approve a separate policy PR setting production in automation.json to true. Set PORTFOLIO_AUTOMATION to approved last. Confirm the first scheduled PR, approve workflow execution if prompted, check build on the exact revision and review the diff before merging. The owner merge triggers a fresh main build and Pages deploy from its verified artifact. Check the deployment SHA and /metadata-revision.txt. If deployment fails, correct the cause and rerun on the current main tip.

To stop, remove PORTFOLIO_AUTOMATION, cancel active and queued scheduled runs, and close pending proposals. Revert the production flag by reviewed PR. Disable Portfolio entirely only if prepared to pause regular deployments too. Do not rerun old direct-writer jobs.

Run npm test on Node 24 with Git available. Tests use disposable repositories. Keep private documents, drafts and model output outside the public repository. Run node health.mjs for a public check. Contributions remain subject to individual approval.
