# Test: is "Any time" read as trust or as cost?

Refs [#4](https://github.com/sergushkincom/permission-rings/issues/4).

**The prediction (README, "What I'd test next"):** managers put their most senior people on
the inner ring because *Any time* reads as respect, not as a cost someone else pays.

**What we compare.** Only the inner ring's name and its one-line hint change. Everything
else, including the counters, stays the same.

| | Ring name | Hint in the detail panel | Link |
|---|---|---|---|
| A (default) | Any time | Can book over their focus time | https://permission-rings.vercel.app |
| B | Uses their focus | Spends their focus time on your interviews | https://permission-rings.vercel.app/?label=b |

Why B is worded this way: it names *what* is spent (focus) and *who* pays (them), the same
way the counter above it says *Books over focus*. It stays a plain description, not a
warning word like "costs" or "interrupts", so B tests the frame and doesn't push people
away from the ring. It is short enough to sit on the ring at 390 px.

## Who to recruit (5 people)

- People who hire or sit on interview panels: hiring managers, team leads, recruiters who
  coordinate loops. Not designers who know the project.
- Ask in your own network (LinkedIn, ex-colleagues, a design or product Slack): "15 minutes,
  a video call, you click a prototype and tell me what you think. No prep."
- Desktop, screen shared. Don't explain the rings first.
- Alternate the order: people 1, 3, 5 start on A; people 2 and 4 start on B.

## Script (about 15 minutes)

**1. Five-second test (first variant only).** Open the link, let them look at the rings for
five seconds, then hide the screen.
- "What does the ring closest to you mean? Your own words."
- Write it down verbatim. Later, code it as *trust / permission / closeness* or
  *cost / someone else's time* or *other*.

**2. Task (same variant).** Show the screen again.
- "Your release is next week and you need a four-person loop for a senior hire.
  Move people so the scheduler can do that."
- Watch, don't help. Note: who goes inward (senior people? people with few interview
  hours?), and whether they look at *Books over focus* or the panel hours before or after
  they move someone.

**3. Follow-up.**
- "When someone sits on that inner ring, who pays for it?"

**4. Compare.** Show the other variant.
- "Here the same ring is called [other name]. Would you have placed anyone differently?
  Which name would make you think twice?"

## What would change the design

Write the results into #4: one line per person (variant first seen, the verbatim answer to 1,
who they moved inward, answer to 3). No scores beyond that; 5 people show a direction, not
a proof.

- **Switch the default to B** if at least 3 of 5 describe *Any time* as trust or closeness
  and don't mention the other person's time, while people who start on B mention it.
- **Keep A** if most people already read *Any time* as spending someone's focus. It is
  shorter and the counter does the rest.
- **Keep A and make the panel-hours number louder** if B makes people avoid the inner ring
  even when the release task needs it. The wording then overcorrects, and the fix belongs to
  the scoreboard, not the label.
- If people move senior people inward under both names, the label isn't the lever: look
  at the face size and the hours, which is the second half of #4.
