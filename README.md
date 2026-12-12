# APEX — Drive Manual.

A browser-based 3D highway driving simulator built with Three.js and Vite. It includes a six-speed manual gearbox, a progressive clutch and bite point, engine stalls and restart, rear-wheel-drive physics, moving highway traffic, and first-/third-person cameras.

## Run

```sh
npm install
npm run dev
```

`npm run build` creates the production build. `npm test` runs the physics tests.

## Controls

- **W / S** — throttle / brake (arrow keys also work)
- **A / D** — steer
- **Shift** — hold to depress the clutch
- **Q / E** — shift down / up while the clutch is depressed
- **1–6 / 0** — direct gear selection / neutral
- **Z / X** — feather the clutch; the clutch bar can also be dragged
- **Space** — handbrake
- **C** — switch camera
- **R** — restart a stalled engine
- **M** — toggle sound
- **P / Esc** — pause

Start in neutral, hold Shift + E to select first gear, add throttle, and release Shift smoothly. Releasing the clutch with too little throttle can stall the engine.

## Model attribution

The optimized BMW M4 Competition M Package model is by **𝙎𝙍𝙏 𝙋𝙚𝙧𝙛𝙤𝙧𝙢𝙖𝙣𝙘𝙚™**, used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), and adapted/recolored as an M3 Competition-inspired visual base. [Original model](https://sketchfab.com/3d-models/bmw-m4-competition-m-package-5c0a2dafb1ad408d9fc9eeef9aee531b) · [Source repository](https://github.com/coopercodes/bmwGLB). See `public/models/LICENSE.txt`. BMW names and marks belong to BMW AG; this project is not affiliated with or endorsed by BMW.
