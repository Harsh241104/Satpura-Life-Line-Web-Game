# Operation Satpura Lifeline

## Published convoy edition

[Play The Pench Ambush](https://harsh241104.github.io/Satpura-Life-Line-Web-Game/) in a desktop browser. Choose **Start Mission** and hold **W** to drive. Choose **Combat Only** for the roadblock checkpoint.

The current edition has six acts. Prakash drives, UNIT-2 provides covering fire and UNIT-4 lifts the sheet and fights through the roadblock. After the last drone, return to the rear bay and press **F**. When all five are aboard, drive to the green gate. The game includes 30 synthetic Indian English voice clips for the five crew members.

Regression checks cover the opening crosshair, quick taps during covering fire, the firing interval across weapon changes, squad positions at the camera handoff, rear bay prompts, holding the accelerator during boarding and resetting the parcel on replay. The audio check decodes each clip and checks its duration against its subtitle window.

The current scripted test covers the opening drive, ambush, heave, defeat, checkpoint retry, four combat waves, 13 hostiles, grenade pickup, extraction, boarding and escape. The test controls aim and time. Its results do not measure human difficulty or hardware frame rate.

Run `npm test`, then `npm run build` and `node tests/release.cjs`. For the published game, pass the public URL to the release test. See the [README](./README.md) for details.

## Archived review of the earlier cinematic edition

The following notes describe the previous build. Its crew assignments, intro, controls, speech and ending have since changed.

One developer review using seven judging perspectives. The evidence comes from browser runs, rendered frames, code inspection and a scripted combat playthrough. No independent judges participated.

| Perspective | Finding and change | Evidence or remaining limitation |
|---|---|---|
| Story | A dispatch call puts UNIT-2 on duty. The route animation explains the destination and classified payload before the ambush. | The route is a schematic. The playable area is the Pench roadblock. |
| Characters | UNIT-3 touches the headphones, UNIT-4 studies a photo, and UNIT-5 rescues UNIT-2. Prakash stays behind the wheel of the armored truck carrying the cryo-vault. | Prakash has no weapon or combat assignment. The four operators return to their own seats. |
| Cinematography and animation | A wider shot shows the truck swerving under fire. Separate arm joints follow the wheel, rescue strap and weapons. The recovery uses bent knees and planted feet. | Inspected the cab, crash, drag, blackout, sheet toss and camera handoff. These are procedural animations. |
| Sound | Five synthesized English voices deliver 26 subtitled lines. Music drops in level during speech. Rain, footsteps, metal impacts and drum fills support the action. | Browser decoding and clip lengths were tested. Pronunciation and the speaker mix still need a listening check in the competition room. |
| Combat | Three teammates take supporting shots. The player must finish each target. The jammer restores radar and two grenades on destruction. The last drone locks the combat score before the boarding sequence. | The scripted clear covers 13 combat enemies across four waves. Programmatic aiming makes this unsuitable for estimating human clear time or difficulty. |
| Usability and replay | Pause exposes controls. Edge arrows show where to turn. Retry restores equipment and view. Each takedown earns five seconds toward the rank. | Tested mute, pause, weapon switching, reload, cover, death, retry, skip, victory and rank boundaries. Keyboard and mouse are required. |
| Technical delivery | The release embeds graphics, audio and code in one offline HTML file. | Tested the release in headless Chrome and Edge and exercised the mouse fallback. Simulation steps at 20, 30, 60 and 144 Hz gave the same vault distance and rifle shot count. These are not measured frame rates. |

## Final bug check

A separate bug-finding agent reproduced three issues during the playthrough. The release includes fixes and regression tests for all three.

| Issue | Verified behavior |
|---|---|
| Movement stopped when the mouse left the canvas or pointer lock ended. | Holding W keeps the operator moving. Firing stops and releasing W stops movement. |
| A grenade thrown immediately after a turn followed the previous view. | Pressing G in the same frame as the turn sends the grenade along the new heading. |
| Drones crossed through the Jabalpur sign. | Drones rise before the rotors reach the panel and return to their usual flight path away from it. |

The extracted ZIP contained one file, `index.html`, identical to the production build. It passed offline launch, gameplay rendering, pause and menu checks in headless Chrome and Edge. Chrome exercised the briefing and Space shortcut. Edge exercised Skip Intro and firing without pointer lock.

## Reproduce

Run `npm test`, then `npm run build` and `node tests/release.cjs`. Screenshots appear in `tests/`. For judging, extract the ZIP and open `index.html` on a desktop with accelerated WebGL 2. Choose **Start Mission** to see the story, then use **Retry Checkpoint** after a defeat.
