# Project

## What is done

- A hiring manager can see who an interview scheduler may book. People sit on three rings — any time, in open hours, ask first — and parties outside the company can also be not bookable. Three weeks (a normal week, a release week, a hiring sprint) each keep their own arrangement.
- Drag a face inward or outward and it follows the pointer, then snaps to the nearest ring. The counters and the estimate for a four-person loop update as it moves. People who set their own ring stay put. A ring can end this week or the week after, and an undo toast puts a change back. Another move while that toast is still up keeps the bar where it is: the width eases, the message crossfades, and the timer starts over. Undo puts back the latest move. With reduced motion, the message changes in place.
- On a phone, that drag follows the finger. The page stays put while the finger is on a face, the ring holds a little past its edge, and a seat shows where the face will land. The landing label stays fully on screen. A tap shows the tooltip without a hover. Arrow keys move a focused face inward or outward.
- The loop screen shows one candidate's interviews and the scheduler's plan in time. The underlined words in that plan are choices. On a phone the header and each interview stack, so the page stays as wide as the screen and the footer stays at the bottom.
- The page follows the system theme, with a system / light / dark switch. The new theme spreads out from the switch. The choice is remembered on the next visit. If the browser cannot animate it, or motion is reduced, the theme changes immediately.
- The candidates panel counts who is waiting and the longest wait. Both numbers roll when the week changes. Each person still waiting has a thin bar against that longest wait. An empty list shows an icon and a short line.
- A specific arrangement is shareable. The open week, and the ring each person and outside party is on in every week, are packed into a short `r` query parameter. Opening that link restores the arrangement. A missing or invalid parameter is ignored and the built-in arrangement is shown. Moving someone, or switching week, updates the address bar with `replaceState`, so the back button is left alone. Copy link copies the URL and the button says Copied for a moment.
- Vercel Analytics is removed: the site runs on Cloudflare, where its script does not exist.
- On touch screens the theme buttons are 32px. The requests toggle and the footer links have a larger tap area with the same look.
