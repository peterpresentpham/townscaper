# Vịnh Mây

A small browser game about building a seaside town. Click to stack houses, lay quays and open canals. Roofs, doors, balconies, bridges and supports arrange themselves around whatever you build. There are no goals and no score: just build and enjoy the view.

**[Play it here](https://townscaper-taupe.vercel.app/)** (the interface is in Vietnamese)

![A colourful town with red tiled roofs and a lighthouse on the sea, in Vịnh Mây](public/og.jpg)

## Inspiration

Vịnh Mây ("Cloud Bay") is inspired by [Townscaper](https://oskarstalberg.com/Townscaper/) by Oskar Stålberg, from its one-click building to its organic, curving grid. This is a personal project written from scratch in TypeScript and Three.js. It is not an official product and is not affiliated with Townscaper or its creator.

## Features

- Two grid styles, 10 wall colours, towers, courtyards, bridges and houses on stilts over the water.
- A full day passes every ten minutes, with moving shadows, sunrise, sunset and moonlight.
- Changing weather: clear skies, clouds, rain, thunderstorms, fog and snow that settles on the roofs.
- A free camera, a sea-level view and a mode for watching the seagulls.
- Towns are saved in your browser. Copy the link to share the whole town.

## Run it locally

You need Node.js and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Then open http://localhost:3002. To change the map size, the tallest building or the length of a day, copy `.env-example` to `.env` and edit it.

Controls, code structure and testing are covered in the [technical guide](docs/KY-THUAT.md), and upcoming work is in the [roadmap](docs/LO-TRINH.md). Both are in Vietnamese.
