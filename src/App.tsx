import { LiquidGlassNavbar } from './components/LiquidGlassNavbar'

export default function App() {
  return (
    <main className="page-shell">
      <section className="hero-panel">
        <LiquidGlassNavbar />

        <div className="hero-copy">
          <p className="eyebrow">Premium WebGL Navbar Demo</p>
          <h1>Liquid glass, gooey motion, and soft refraction in a standalone GitHub-ready project.</h1>
          <p className="body-copy">
            This demo recreates the expensive-looking hybrid you showed: translucent shell, animated liquid blobs,
            monochrome glass feel, and subtle pointer-reactive distortion.
          </p>
        </div>
      </section>
    </main>
  )
}
