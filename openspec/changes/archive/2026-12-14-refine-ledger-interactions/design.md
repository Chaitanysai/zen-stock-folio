## Context
UI branch feat/zenfolio-premium-ui at 77637f4, 104 existing status entries, nothing staged. Reviewed ledger foundation, presentation, screens, features, continuity and populated views through their existing artifacts and UI owners. Phase 6 disclosures must keep local scroll and keyboard access.

src/index.css supplies 125/160/320ms tokens, 420ms routes and 640ms reveals. dashboard.css applies up to 198ms extra card delay via src/lib/dashboard/format.ts, alongside 170/350ms section transitions. UnrealisedChart.tsx has a separate 620ms mount and motion listener. Dialog combines a 200ms scrim with tokenized content. AssistantThread uses a 900ms pending pulse. These are source observations. Confirm overlap and theme differences in the browser before changing individual effects.

Existing dist/assets snapshot has nine JS files (3,394,610 bytes, 969,389 individually gzipped) and two CSS files (263,878 bytes, 47,747 gzipped). Provenance unknown. Do not attribute it to this revision. Establish paired source measurements and, where possible, equivalent fresh builds.

## Decisions
Use existing CSS variables, tailwindcss-animate, Radix states and Recharts controls. Prefer 125ms press/hover, 160–200ms state changes and 240–320ms grouped entrances. Exit no slower than entry. Cap group delay at 60ms and displacement at 4px. No double entrance on nested panels. Preserve existing transforms and portal lifecycles. Keep content present and usable immediately. Prefer opacity and border changes over layout animation. Share JS motion preference handling only where lifecycle semantics match. No frame-driven React state.

| Reference | Decision |
| --- | --- |
| [Motion](https://github.com/motiondivision/motion) | First alternative for shared layout or coordinated presence. Current states and Radix already cover exits, presses, disclosures and grouped entrances. Avoid another runtime. |
| [Anime.js](https://github.com/juliangarnier/anime) | Borrow bounded stagger timing only. No timeline runtime. |
| [Affect UI](https://github.com/flohoeller/affectui) | Reference granular agent feedback. Scope emphasis to the latest status or message. |
| [Ola](https://github.com/franciscop/ola) | Avoid interpolated portfolio numbers. Apply a single neutral cue at the final value. |
| [Lottie Web](https://github.com/airbnb/lottie-web) | No animation assets needed for existing text, skeletons and empty states. |

## Risks and safeguards
Gold emphasis can disappear against paper or dominate dark surfaces. Measure painted contrast in both themes. Use persistent labels and outlines independent of animation. Cancel stale cues on rapid changes, unmount and preference changes. Preserve focus, live regions, text selection, scroll, clipping and existing table overflow. Never key a form or thread by changing content. Revert only isolated Phase 7 hunks if a regression appears.