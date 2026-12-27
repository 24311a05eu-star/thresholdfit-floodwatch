# Submission / publish checklist

The project source, API, tests, 50,000-position benchmark data and graphs, README, screenshots, backup screenshot-based video walkthrough, and interview notes are included. The build uses no runtime dependencies. Git history records the actual build milestones.

## GitHub repository

If you received the Git bundle (thresholdfit.bundle), download it to your computer and clone it:
```bash
git clone thresholdfit.bundle thresholdfit
cd thresholdfit
git log --oneline
npm test
npm start
```

The bundle preserves all authored incremental commits. If instead you extracted a source ZIP with a .git folder, simply enter that folder. To publish under your own GitHub account, authenticate using GitHub CLI on your computer (do not paste credentials into chat):
```bash
gh auth login
git remote remove origin
gh repo create thresholdfit-floodwatch --private --source=. --remote=origin --push
```
Use public visibility only if your course requires it and you're comfortable sharing the repository. If you prefer browser + Git, create an empty remote on your own GitHub account, add its exact URL and push main.

## Deploy
1. Push the repository to GitHub.
2. Choose a Node-capable hosting service that currently offers an eligible free plan.
3. Connect the repository, set the start command to `npm start`, let the service use its PORT environment variable (or use the supplied Dockerfile).
4. Open the deployed URL, try the default example and then change the sensor count to 5. Verify the benchmarks tab and CSV export. Share the live URL with evaluators only after verifying the intended access settings.
5. Add the deployed URL to the README.

For a local demo, open http://localhost:3000 after `npm start`. The backup video at docs/demo-walkthrough.mp4 is an actual-browser screenshot walkthrough. For a continuous browser recording, run `python scripts/demo.py http://localhost:3000` on a computer with Python Playwright, installed Chromium and ffmpeg (set CHROME_PATH if using a custom executable), or use your computer's screen recording shortcut during the live demo. Record a short voice explanation if required.

## Final evaluation
- [x] Exact core algorithm and naive baseline
- [x] Independent unit, differential and monotonicity tests
- [x] Tested REST API
- [x] Measured 5-repeat, 50,000-site benchmarks with cap disclosure
- [x] Graphs, functionality, README, screenshots, Git history
- [x] Backup screenshot walkthrough and recording script
- [ ] Continuous screen recording if course requires one
- [ ] GitHub upload using your authenticated account; verify live repository
- [ ] Verify public evaluation deployment and share URL
- [ ] Team members understand algorithm and defend all design decisions
