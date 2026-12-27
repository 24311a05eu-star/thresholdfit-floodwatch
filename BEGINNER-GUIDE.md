# ThresholdFit — start here (Windows)

Your GitHub project already contains the algorithm, working frontend, backend API, real benchmark data, tests, README and demo. You do not need to create an empty repository, paste code into individual files, or run npm install.

## 1. Try the project now — no Node.js or Git

1. Extract the downloaded ZIP completely (right-click → Extract All).
2. Open the extracted thresholdfit-floodwatch folder.
3. Double-click START-HERE.html. It opens in Chrome or Edge without an internet connection, Node.js, npm or a terminal.
4. Enter positions 0, 2, 5, 9, 14, 20, select 3 sensors, choose metres, and click Optimise placement. The answer should be 9 m and the chosen positions should be 0, 9, 20.
5. Try 5 sensors, and check the Benchmarks tab. Download CSV results if desired.

This offline preview uses the very same JavaScript algorithm and API handler in the browser, not an HTTP backend. It includes the recorded benchmark dataset. Do not call browser timings equivalent to the Node benchmark timings.

## 2. Run the real backend

Install Node.js LTS from https://nodejs.org/en/download if it is missing. Close and reopen VS Code after installation. Open the extracted folder in VS Code (File → Open Folder).

Option A: double-click START-WINDOWS.cmd in File Explorer. It checks Node.js, runs the tests and starts the real server. Leave its window open; visit http://localhost:3000 in Chrome/Edge.

Option B: in VS Code choose Terminal → New Terminal. Run each command separately:

```text
node -v
node --test
node src/server.js
```

If the terminal says node is not recognized, reinstall Node.js LTS with Add to PATH enabled and reopen VS Code. If npm.ps1 is blocked by PowerShell, choose Command Prompt in the VS Code terminal dropdown, or use npm.cmd. You do NOT need npm to run this project.

Open http://localhost:3000. To stop the server press Ctrl+C. If port 3000 is already in use, in Command Prompt run `set PORT=3001 && node src/server.js` and open http://localhost:3001.

## 3. GitHub — your code is already there

Repository: https://github.com/24311a05eu-star/thresholdfit-floodwatch

Log into the GitHub account that owns the repository. Click Code → Download ZIP to download the current source, or copy its link when asked for your repository. It is currently private: evaluators will need access; invite them as collaborators only if authorized, or change visibility only if your course requires that and you agree.

If you want to change code and preserve commit history, install Git and run in a folder outside the downloaded ZIP:

```text
git clone https://github.com/24311a05eu-star/thresholdfit-floodwatch.git
cd thresholdfit-floodwatch
```

After making a change in that cloned folder:

```text
git status
git add .
git commit -m "Describe your change"
git push
```

Before your first commit, set user.name and user.email in Git using your GitHub account details. GitHub may ask you to sign in. Never share credentials or tokens.

## 4. Hosted website

https://thresholdfit-floodwatch.largemesa512.chatgpt.site

The project has an existing publication with restricted access. Open it in your signed-in browser; do not assume evaluators can access it. Confirm sharing before submitting the public demonstration link. For an alternative host such as Render, choose a Node Web Service connected to your GitHub repo, use `npm start` as the start command, and verify the deployed URL. The application has no runtime dependencies. See docs/SUBMISSION.md for the deployment checklist.

## 5. What to explain in your demo

- Problem: select K distinct candidate sites to maximise the smallest distance between neighbours.
- Greedy feasibility: start at the earliest site, select the next site at least d away, and see if K sensors fit.
- Binary search on answer: when d works, a larger minimum gap may work; when d fails, larger gaps fail too.
- For the example, answer 9; gap 10 cannot fit 3 sensors. Linear probing and binary search agree.
- After sorting O(M log M), one greedy check is O(M); binary search O(M log R), worst-case linear probing O(MR).
- Saved 50,000-candidate benchmarks: at the 1% boundary, binary used 20 checks versus linear's 10,001. Full-range 50% and 99% linear runs were capped, not completed. Smaller windows provide completed comparisons. Actual timing depends on machine.
- The input data is synthetic; this is spacing optimisation, not flood prediction or real geographic coverage.

To rerun actual benchmarks: open the project terminal and use `node scripts/benchmark.js`. It writes results.json and results.csv in benchmarks/. A rerun may produce different timings; update the README and graph before reporting the new numbers. To regenerate the standalone demo with the updated numbers run `node scripts/build-offline.js`.

Read docs/interview.md for more questions, and open docs/demo-walkthrough.mp4 to see the original screenshot-based walkthrough.
