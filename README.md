# Cleartrip Together

A design concept for the Razorpay Design Builder assignment: Clara, an AI travel agent, inside the Cleartrip mobile app. **It is not made by or connected to Cleartrip.** Prices, availability, hotel confirmations and friends' yeses are sample data.

## Try it

You are Aarav, who plans the trip. A friend's phone appears next to yours once you share it. On a phone, switch between them at the top.

1. Aarav: **Plan a trip with Clara**, read the introduction, then tap in the details or use the example. **Share with friends** any time.
2. The trip is to Aizawl. Compare flights and trains, places, and two plans. Clara then asks the stay its questions. Zoya's phone follows along, with nothing to fill in, and Zoya can ask to help plan.
3. Swap, lock or remove anything, or type a request such as "make it cheaper".
4. **Review and book.** Kabir drops out, and later the stay sells out during booking.

**Start again** resets the demo. On a computer, **Demo options** can make the next search fail, which shows the error state.

## How it works

- `src/engine/engine.ts`: costs, limits, search for the least disruptive fix, diffs, itinerary. Every total is calculated from one trip record.
- `src/engine/intent.ts`: reads typed requests with rules. There is no language model.
- `src/engine/data.ts`: the sample dataset, with sources for the facts that have one.
- `src/store.ts`: one shared trip, saved in the browser and synced between tabs of the same browser. There is no server, so it does not sync between devices.
- `src/coordinator.tsx`, `src/decide.tsx`, `src/plan.tsx`, `src/friend.tsx`: the screens.

Photos: replace `src/photos/<name>.jpg` (for example `reiek.jpg`) with your own, then change its credit in `CREDITS` in `src/engine/data.ts`. Pictures marked "AI image" were made with Figma AI. The temple photo is by Amishjnu (CC0, Wikimedia Commons).

## Run and deploy

`npm install`, then `npm run dev`. `npm test` runs the engine tests. Pushing to `main` deploys to GitHub Pages once Pages is set to "GitHub Actions" in the repository settings.

## Limits

Three destinations to compare, but a full plan only for Guwahati to Aizawl, two sets of dates and groups of 4 to 8. Weather, road conditions and Sunday access to places are not checked.
