# Cleartrip Together

A design concept for the Razorpay Design Builder assignment: Clara, an AI travel agent, inside the Cleartrip mobile app. **It is not made by or connected to Cleartrip.** Prices, availability, hotels, hotel confirmations and friends' replies are sample data. The places and restaurants are real, but nobody has checked them for this trip.

## Try it

You are Aarav, who plans the trip. Zoya's phone sits next to yours and follows along live, with no link needed. On a phone, switch between them at the top. **Skip to Zoya's part** opens a ready-made itinerary, so you can try the friend's side straight away.

1. Aarav: **Plan a trip with Clara**, then **Plan your trip with Clara**. Tap in the details, type them, say them, or use the example. The budget is a range that moves in steps of ₹5,000.
   The example is for New Year weekend, when nothing in Aizawl fits ₹10,000. Clara says why and offers three ways on: a higher budget, a similar place, or a cheaper weekend. The New Year price rises are samples (`PEAK` in `data.ts`).
2. Watch Clara think, then choose **places and restaurants**. Each has a reason, and most link to a traveller who wrote about it. Add or remove any, and see how much fits in three days.
3. Look at the **itinerary**, then ask friends to review it. They can say it looks good or suggest a change, and Aarav decides.
4. Do the same for the **flight or train**, and then the **hotel**.
5. Swap, lock or remove anything in the full plan, or type a request such as "make it cheaper".
6. **Review and book.** Kabir drops out, and later the stay sells out during booking.

**Start again** resets the demo. On a computer, **Demo options** can make the next search fail, which shows the error state.

## How it works

- `src/engine/engine.ts`: costs, limits, search for the least disruptive fix, diffs, itinerary. Every total is calculated from one trip record.
- `src/engine/intent.ts`: reads typed requests with rules. There is no language model.
- `src/engine/data.ts`: the sample dataset, with sources for the facts that have one.
- `src/store.ts`: one shared trip, saved in the browser and synced between tabs of the same browser. There is no server, so it does not sync between devices.
- `src/coordinator.tsx`, `src/budget.tsx`, `src/places.tsx`, `src/decide.tsx`, `src/review.tsx`, `src/plan.tsx`, `src/friend.tsx`: the screens.
- `src/voice.tsx`: speech, using the browser's own recognition where there is one, or a labelled sample.

Photos: replace `src/photos/<name>.jpg` (for example `reiek.jpg`) with your own, then change its credit in `CREDITS` in `src/engine/data.ts`. Pictures marked "AI image" were made with Figma AI. The temple photo is by Amishjnu (CC0, Wikimedia Commons).

## Run and deploy

`npm install`, then `npm run dev`. `npm test` runs the engine tests. Pushing to `main` deploys to GitHub Pages once Pages is set to "GitHub Actions" in the repository settings.

## Limits

Three destinations to compare, but a full plan only for Guwahati to Aizawl, two sets of dates and groups of 4 to 8. Weather, road conditions and Sunday access to places are not checked.

## Map

The map in `src/map` is a picture drawn from open data: roads, rivers and place positions from Overture Maps (December 2026 release, © OpenStreetMap contributors), and hills from the Terrain Tiles open dataset on AWS. Routes follow the roads. Reiek's pin is the highest point beside Reiek village. Hotel pins are samples, because the hotels are made up.
