# Catch-Up Map

Catch-Up Map helps college students plan a week of missed work. Add each task with a time estimate and an optional deadline and prerequisite. Set the time you have left today and the minutes you can spend on later days. The planner puts prerequisite work before the assignments that need it, explains what will not fit today, and flags deadlines the current plan will miss.

## Try it

Serve this folder over HTTP with Python 3.

```sh
python3 -m http.server 8764 --bind 127.0.0.1
```

Open <http://127.0.0.1:8764/> or the [public demo](https://rewaskc02-lang.github.io/catch-up-map-cosmo-hacks/) and choose **Load example**. With 60 minutes left today, the notes come before the lab due tomorrow, and a 10-minute message fills the final gap. Set today's budget to 15 minutes and the later daily budget to 35. The lab moves one day past its deadline because both the notes and lab cannot fit tomorrow. Raise the daily budget to 50 to move the lab back onto its due date. Edit a task, mark work complete, or copy the week's plan. The example is fictional.

## Implementation

HTML and CSS provide the interface. Browser JavaScript keeps the task list in local storage. No account, analytics, or API key is required. Each task can have one prerequisite. The planner passes earlier deadlines back to unfinished prerequisites, then repeatedly takes the earliest-deadline ready task that fits. The seven-day forecast repeats that process with simulated completion at the end of each planned session. It stays local and changes whenever tasks, time estimates, or available time change.

The forecast assumes a constant study budget after today and works with whole, unsplittable tasks. Its greedy ordering does not search for the optimal combination. A task longer than any available session remains unscheduled.

```sh
node --test plan.test.mjs
```

## AI assistance

OpenAI Codex assisted with product ideation, implementation, test design, and documentation. The app uses deterministic planning logic and makes no AI calls. The participant should be able to demonstrate the priority rule and explain its trade-offs.
