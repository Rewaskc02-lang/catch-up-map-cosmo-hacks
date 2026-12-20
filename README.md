# Catch-Up Map

Catch-Up Map helps college students make a practical study session after missing class. Add each task with a time estimate and an optional deadline and prerequisite. Choose the time you have today. The planner puts prerequisite work before the assignments that need it and explains what cannot fit.

## Try it

Serve this folder over HTTP with Python 3.

```sh
python3 -m http.server 8764 --bind 127.0.0.1
```

Open <http://127.0.0.1:8764/>, choose **Load example**, and leave the budget at 60 minutes. The notes come before the lab due tomorrow, and a 10-minute message fills the final gap. Set the budget to 15 minutes to see the lab wait on its prerequisite. Edit a task, mark work complete, or copy the plan. The example is fictional.

## Implementation

HTML and CSS provide the interface. Browser JavaScript keeps the task list in local storage. No server, account, analytics, or API key is required. Each task can have one prerequisite. The planner passes earlier deadlines back to unfinished prerequisites, then repeatedly takes the earliest-deadline ready task that fits. It confirms that prerequisites precede dependent work, but the greedy schedule does not attempt to optimize every possible combination or model work across multiple days.

```sh
node --test plan.test.mjs
```

## AI assistance

OpenAI Codex assisted with product ideation, implementation, test design, and documentation. The app uses deterministic planning logic and makes no AI calls. The participant should be able to demonstrate the priority rule and explain its trade-offs.
