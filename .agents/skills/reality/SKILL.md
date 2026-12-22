---
name: reality
description: Check and improve physical plausibility in Operation Satpura Lifeline. Use for game bugs involving movement, cover, aiming, camera continuity, hit detection, or effects that disagree with gameplay.
---

# Reality

Trace the issue from player input through world coordinates, damage and rendering. In this game, +Y is up, forward at zero yaw is −Z, and a standing operator is about 1.8 units tall.

- Reproduce a suspect behavior at the same starting pose. Compare different frame intervals for movement and fire rate. Check low cover, the sign, road edges and the convoy from both sides.
- Match the collision shape to what is visible. Test whether the sight line and the weapon can both reach the target. Trace impacts, lasers and the grenade path to the first obstruction. Keep damage and tracers consistent.
- Inspect feet, knee bends, eye height and the viewpoint at cover entry, landing and checkpoint recovery. Preserve limb proportions. Check that the camera and aiming reticle stay usable with pointer lock disabled or interrupted.
- Check transitions for leaked input, timers, audio and particles. Compare a natural intro handoff with skip and retry. Retain the non-graphic presentation and offline build.
- Record the regression in a test. Use `npm test` for the stepped simulation, then `npm run build` and `node tests/release.cjs` for browser checks. Inspect the relevant screenshots. Distinguish simulated tests from measured hardware performance.
