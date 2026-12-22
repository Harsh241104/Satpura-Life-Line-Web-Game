# Operation Satpura Lifeline
## Level 1 — The Pench Ambush

An offline, cinematic browser FPS where UNIT-2 defends an armored convoy and secures the sealed cryo-vault.

Open **index.html** in a desktop browser with WebGL 2 and hardware acceleration. If you have the ZIP, extract it first. All art, speech, code and music run offline.

Choose **Start Mission** for a 32-second briefing and convoy sequence or **Skip Intro** for combat. During the sequence, Space skips to combat. Choose Medium before starting for a lower render resolution, bloom budget and shadow map size.

Prakash is the sole driver of the armored truck carrying the sealed cryo-vault. He stays in the cab. You play UNIT-2. UNIT-3 wears the headphones, UNIT-4 carries a photograph and UNIT-5 rides in the front passenger seat. The same five people appear throughout the mission.

After the final drone falls, your score locks and the four operators board the truck. The counter starts with Prakash already at the wheel and ends at five. Space or **View Results** takes you straight to the debrief.

| Control | Action |
|---|---|
| WASD, Shift | Move, sprint |
| Mouse, left click, right click | Aim, fire, aim down sights |
| 1, 2, R | Rifle, pistol, reload |
| Space | Dash or vault over low cover when there is room to land |
| F | Knife takedown within 2.8 m while facing a hostile |
| G | Throw a frag after eliminating the jammer |
| P, M | Pause and show controls, toggle sound |
| Esc | Release the mouse. Use the edges of the window to keep turning. Click to try pointer lock again. |

Move up against a low barricade to duck. Aiming or firing exposes you. Armor regenerates after four seconds without taking a hit. Edge arrows point toward offscreen enemies. When the jammer goes down, radar comes back and two frag grenades unlock. Destroy all four drones to finish. Retry goes straight to the checkpoint after the crash.

Your displayed clear time excludes the intro and pauses. Each knife takedown subtracts five seconds from your time for ranking. Accuracy counts firearm hits divided by shots fired, rounded to a whole percent. You receive the best rank for which you meet both thresholds.

| Rank | Adjusted time | Accuracy |
|---|---|---|
| S | Under 95 seconds | At least 55% |
| A | Under 140 seconds | At least 35% |
| B | Under 200 seconds | At least 20% |
| C | Any other successful clear | Any |

## Development

The editable source is in `src/`. With Node.js and npm installed, run `npm ci` followed by `npm run build` to recreate the single-file release. Run `npm test` with Google Chrome installed to exercise a separate instrumented build. The test advances simulation time and aims the camera programmatically while using the game's raycasts and scoring. The production file excludes these test hooks.

Run `node tests/release.cjs` after rebuilding to check the offline file in installed Chrome and Edge. The release ZIP contains just index.html. Rebuilding the HTML leaves existing ZIPs unchanged. To refresh and check the submission in PowerShell, run the following from the project folder.

```powershell
$zip = 'Operation-Satpura-Lifeline-Level-1.zip'
Compress-Archive -LiteralPath .\index.html -DestinationPath $zip -Force
$check = Join-Path $env:TEMP ("Satpura-" + [guid]::NewGuid())
Expand-Archive -LiteralPath $zip -DestinationPath $check
node tests/release.cjs (Join-Path $check 'index.html')
```

The title and result screens use original art produced with the built-in image generation tool. The prompt and PNG are in `output/imagegen/`. All in-game models, surfaces, particles and music are built in code. The English dialogue was synthesized locally with Kokoro via kokoro-onnx. The game embeds the rendered clips in `src/voices/` and reads subtitles from `src/dialogue.json`. No speech model is needed to rebuild or play. Three.js is bundled under the MIT license, included in the HTML.

The five identities, seats, duties and voice selections live in `src/crew.json`. For dialogue changes, run `$env:PYTHONPATH='output/voice-tools'` and `python output/record.py` in PowerShell with the local Kokoro model and voices installed. The build checks the recording manifest against the script, roster and MP3 contents.
