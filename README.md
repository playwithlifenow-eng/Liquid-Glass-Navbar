# Liquid Glass Navbar Demo

A standalone React + Vite + Three.js demo of the premium WebGL liquid glass navbar.

## Stack

- React
- Vite
- Three.js
- React Three Fiber

## Run locally

```bash
npm install
npm run dev
```

## Build locally

```bash
npm run build
npm run preview
```

## Publish on GitHub Pages

This repository already includes a GitHub Actions workflow.

1. Create a new GitHub repository.
2. Upload all files from this project.
3. In GitHub go to **Settings → Pages**.
4. Under **Build and deployment**, choose **GitHub Actions**.
5. Push to `main`.
6. GitHub will build and deploy automatically.

## Notes

- This is shader-simulated glass, not physically correct ray tracing.
- The premium look comes from metaball fields, noise flow, translucency, blur and layered DOM styling.
- For weaker devices, reduce blob count, reduce blur, or lower DPR.
