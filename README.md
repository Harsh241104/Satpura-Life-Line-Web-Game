# Operation Satpura Lifeline

**[Play The Pench Ambush in your browser](https://harsh241104.github.io/Satpura-Life-Line-Web-Game/)** · [Offline ZIP](./Operation-Satpura-Lifeline-Level-1.zip) · [Hear the crew](https://harsh241104.github.io/Satpura-Life-Line-Web-Game/crew-preview.mp3) · [Title screen](./menu.jpg)

[![Operation Satpura Lifeline - an armored convoy approaching a burning roadblock in the rain](./cover.jpg)](https://harsh241104.github.io/Satpura-Life-Line-Web-Game/)

The scout is out front, the escort is behind you and the cryo-vault is sealed. Get the convoy through the ambush on NH 44 and bring all five crew members out of Pench.

## Start a round

Open https://harsh241104.github.io/Satpura-Life-Line-Web-Game/ on a desktop with a mouse, keyboard and WebGL 2. No account or installation is required. For offline play, extract the ZIP and open **index.html**. Choose **Graphics** to switch from High to Medium if the game runs slowly.

- **Start Mission** puts you at the wheel as Prakash. Hold **W** to follow the scout. Give covering fire as UNIT-2, then use **Space** or **F** to lift the sheet as UNIT-4.
- **Combat Only** starts at the roadblock. **Retry Checkpoint** returns here after a defeat.
- **Copy Link** copies the public game address from either edition.

## Controls

| Input | Action |
|---|---|
| W, A, S, D | Move on foot. In the truck, accelerate with W, steer with A and D, and brake with S. |
| Shift | Sprint |
| Mouse | Look and aim. Move to the edges to turn if the browser cannot capture the pointer. |
| Left click | Fire, strike with the knife or throw a grenade |
| Right click | Reload |
| Q, E | Cycle through rifle, pistol, knife and grenades |
| Space | Jump, vault low cover or lift the sheet |
| F | Lift the sheet, collect grenades or secure the parcel at the rear bay |
| Esc, P | Pause and view controls. Press P or click Resume to continue. |
| M | Toggle sound |

## Finish the mission

Approach a barricade to duck. Armor starts regenerating after four seconds without a hit. Destroy the jammer to restore radar, then collect two grenades at the truck's rear bay with **F**. After the final drones fall, return to the bay and press **F** to secure the parcel. Wait for all five crew members to board, then hold **W** to drive through the green gate.

The timer counts combat, the return to the truck and the escape drive. Each knife takedown deducts five seconds for ranking. Accuracy is the percentage of firearm shots that hit, rounded to the nearest whole percent. Both thresholds apply.

| Rank | Adjusted time | Accuracy |
|---|---|---|
| S | Under 95 seconds | At least 55% |
| A | Under 140 seconds | At least 35% |
| B | Under 200 seconds | At least 20% |
| C | Any other successful clear | Any |

## Development

With Node.js and npm installed, run `npm ci` and `npm run build` to recreate the single-file release from `src/` and the convoy artwork. Run `npm test` with Chrome installed for the simulation tests and scripted mission. These use a separate instrumented build. The production HTML excludes the test hooks.

Run `node tests/release.cjs` after rebuilding to check the offline file in installed Chrome and Edge. The release ZIP contains just index.html. Rebuilding the HTML leaves existing ZIPs unchanged. To refresh and check the submission in PowerShell, run the following from the project folder.

```powershell
$zip = 'Operation-Satpura-Lifeline-Level-1.zip'
Compress-Archive -LiteralPath .\index.html -DestinationPath $zip -Force
$check = Join-Path $env:TEMP ("Satpura-" + [guid]::NewGuid())
Expand-Archive -LiteralPath $zip -DestinationPath $check
node tests/release.cjs (Join-Path $check 'index.html')
```

## Publication

GitHub Pages serves the root of the main branch. Rebuild and commit the HTML and ZIP together. For artwork changes, run `node tests/cover.cjs` to capture the title screen and generate the linked cover. After deployment, verify the public build with fresh Chrome and Edge contexts.

```sh
node tests/release.cjs https://harsh241104.github.io/Satpura-Life-Line-Web-Game/
```

The public check compares the downloaded HTML with the local release, checks the sharing URL, starts the convoy and combat, and exercises pause, firing, reloading and weapon switching.

## Assets

The title and results use original artwork edited with the built-in image generation tool. The images and prompts are in `output/imagegen/`. The game draws its models, surfaces and effects in code and generates music locally. The HTML includes the MIT license for Three.js.

### Crew voices

The five crew members speak Indian English. The 30 radio lines were synthesized locally with Kokoro using blends of Hindi and English voices. The game embeds MP3s from `src/voices/`, lowers music and effects during speech, and displays matching subtitles. Audio plays offline without a speech service or model download. The preview plays Prakash, UNIT-2, UNIT-3, UNIT-5 and UNIT-4 in that order.

Character roles live in `src/crew.json`. Each entry in `src/dialogue.json` contains the speaker, subtitle, time in seconds and pronunciation. The build verifies the recording manifest and file hashes. Rebuilding the game requires only the committed clips.

To regenerate dialogue, install kokoro-onnx, numpy, soundfile and lameenc in a Python environment. Place `kokoro-v1.0.int8.onnx` and `voices-v1.0.bin` in `output/`. Run `python output/record.py` from the project root. Review the results in `output/recordings/`, place the new lines and manifest in `src/voices/`, and copy `crew-preview.mp3` to the project root. Run the mission tests to verify decoding and timing.
