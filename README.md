# Catch-Up Map

Catch-Up Map helps college students plan a week of missed work. Add each task with a time estimate and an optional deadline and prerequisite. Set the time you have left today and the minutes you can spend on later days. The planner puts prerequisite work before the assignments that need it, explains what will not fit today, and flags deadlines the current plan will miss.

## Try it

Serve this folder over HTTP with Python 3.

```sh
python3 -m http.server 8764 --bind 127.0.0.1
```

Open <http://127.0.0.1:8764/> or the [public demo](https://rewaskc02-lang.github.io/catch-up-map-cosmo-hacks/) and choose **Load an example**. With 60 minutes left today, the notes come before the lab due tomorrow, and a 10-minute message fills the final gap. Set today's time to 15 minutes. Select tomorrow on the date strip and try 35 minutes. The lab moves a day past its deadline. Raise tomorrow's time to 50 minutes to fit the notes and lab before the deadline. Other days keep their default. The example is fictional.

## Implementation

HTML and CSS provide the interface. Browser JavaScript keeps the task list in local storage. No account, analytics, or API key is required. Each task can have one prerequisite. The planner passes earlier deadlines back to unfinished prerequisites, then repeatedly takes the earliest-deadline ready task that fits. The seven-day forecast repeats that process with simulated completion at the end of each planned session. It stays local and changes whenever tasks, time estimates, or available time change.

Each future day starts with the default budget and can have an individual override. Set a day to zero to leave it free. Tasks stay whole and the planner uses a greedy ordering, so it can leave work unscheduled when a task exceeds the time available. Use **Copy week** for a plain-text plan or **Download calendar** for an importable `.ics` file. Calendar entries are dated, all-day, and marked free. The app does not connect to your calendar account.

```sh
node --test plan.test.mjs calendar.test.mjs
```

## Design references

[Things’ Today and Upcoming views](https://culturedcode.com/things/support/articles/4001304/) informed the separation between a selected day and the wider plan. [Linear’s design notes](https://linear.app/now/how-we-redesigned-the-linear-ui) informed the compact layout and visual hierarchy. The [GOV.UK functional-colour guidance](https://design-system.service.gov.uk/styles/colour/) informed the use of blue for interaction and rust for deadline risks.

## AI assistance

OpenAI Codex assisted with product ideation, implementation, test design, and documentation. The app uses deterministic planning logic and makes no AI calls. The participant should be able to demonstrate the priority rule and explain its trade-offs.
