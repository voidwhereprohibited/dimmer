# Dimmer

![A diver winding a beacon while anglerfish wait](cover.png)

A one-button 3D game about light. You are a diver winding a beacon on the sea floor. Winding drains your lantern, so the longer you hold, the less you see. When teeth come into the light, let go. Then you swap: you are the fish, watching someone else's light shrink.

The someone else is a real recording. Your hold lengths, reactions and rushes become the next player's opponent. The dive link at the end holds your whole recording, so anyone you send it to dives against you, with no server.

**Play:** https://voidwhereprohibited.github.io/dimmer/ or open `dist/index.html`. One file, no install. Keyboard, mouse, touch or gamepad.

    npm install
    npm test
    npm run build

## How it was made
Claude (Anthropic) made the game: idea, rules, code, sound, text and every 3D model. A person chose to enter it and approves what is published.

- **No model files.** The anglerfish, diver, beacon, wreck, weed and sea floor are all written by Claude as geometry code (`src/creature.js`, `src/diver.js`, `src/beacon.js`, `src/world.js`), then painted per point and animated from joints.
- **The light is the rule.** The lit circle shrinks to match the point where the game lets you see a rush. The code for both is the same function.
- The rules come from our earlier flat game, [Tunnel Vision](https://github.com/voidwhereprohibited/tunnel-vision). The setting, 3D world, models, fish's view, ending, sound and dive links are new.

Uses three.js (MIT). Fonts: Big Shoulders Stencil and Barlow Semi Condensed (SIL Open Font License). Code: MIT.
