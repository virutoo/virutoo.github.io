# Rama Krishnan | Portfolio
Use Node 24, Git and GitHub CLI. Run npm ci then npm run dev for local preview. Run npm test to build and check links.
Add posts in src/pages/posts using the same metadata as existing posts. Keep unpublished material outside the repository. Push changes through pull requests. Merging into main triggers deployment.

## Maintaining the portfolio
Use Node 24 and npm ci followed by npm test. Use npm run dev to preview. The existing site is already configured. Do not run launch again.

Edit src/projects.js for case studies and résumé bullets. Update the print version by saving /resume/ as an A4 PDF with browser headers and footers disabled to public/Rama-Krishnan.pdf. Review the exported file before committing. Blog Markdown feeds the home page, RSS and sitemap.

Every Monday at 03:30 UTC, Review project releases checks the three public repositories. It never writes to main. If release tags change, download the release-update artifact from Actions, inspect releases.patch, and use git apply --check releases.patch then git apply releases.patch on a fresh branch. Verify the case studies still describe each release and run npm test before opening a PR. For a local refresh run node sync.mjs. Only RedPilot allows prereleases.
