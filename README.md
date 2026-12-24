# Vịnh Mây

A small browser game about building a seaside town. Click to stack houses, lay quays and open canals. Roofs, doors, balconies, bridges and supports arrange themselves around whatever you build. There are no goals and no score: just build and enjoy the view.

**[Play it here](https://cloudbay.peter-present.xyz/)** in English or Vietnamese. The game follows the language of your browser.

![A colourful harbour town with towers and tiled roofs mirrored in the sea, in Vịnh Mây](public/og.jpg)

| | |
| --- | --- |
| ![The building tools and colour palette around a town seen from above](docs/images/build.jpg) | ![The town at sunset, with clouds lit from behind](docs/images/sunset.jpg) |
| ![The town at night with lit windows](docs/images/night.jpg) | ![A train running through the shallow sea at sunset](docs/images/train.jpg) |

## Inspiration

Vịnh Mây ("Cloud Bay") is inspired by [Townscaper](https://oskarstalberg.com/Townscaper/) by Oskar Stålberg, from its one-click building to its organic, curving grid. This is a personal project written from scratch in TypeScript and Three.js. It is not an official product and is not affiliated with Townscaper or its creator.

## Features

- Two grid styles, 10 wall colours, towers, courtyards, bridges and houses on stilts over the water.
- Living water: clear shallows, foam rolling in, glints of sun and moon, and rougher waves in a storm.
- Solid drifting clouds catch the light, let sunbeams through and mirror in the sea. Nights bring stars, shooting stars and, now and then, the Milky Way, a meteor shower or northern lights.
- A full day passes every ten minutes, with moving shadows, sunrise, sunset and moonlight.
- Changing weather: clear skies, clouds, rain, sunshowers with a rainbow, thunderstorms, fog and snow that settles on the roofs.
- A free camera and a sea-level view. Seagulls fly round the town, a few cats sleep on its window sills and stroll along the quays, and every third day, by night and by day in turn, a train crosses the sea and calls at a small station that fades in and out with it. Get on and watch the town go by from a window seat.
- A soundscape made in code: waves, wind, rain, thunder, gulls, tower bells, ropes tapping masts at night, the passing train and quiet piano music.
- Available in English and Vietnamese, with a switch in the Options menu.
- Playable with a mouse, by touch, or with the keyboard alone.
- Towns are saved in your browser. Copy the link to share the whole town.
- Press P to take a photo of your town, or V to start and stop a video. Then save or share it.

## Run it locally

You need Node.js and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Then open http://localhost:3002. To change the map size, the tallest building or the length of a day, copy `.env-example` to `.env` and edit it.

Controls, code structure and testing are covered in the [technical guide](docs/KY-THUAT.md), and upcoming work is in the [roadmap](docs/LO-TRINH.md). Both are in Vietnamese.
