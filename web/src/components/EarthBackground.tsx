import createGlobe from 'cobe';
import { useEffect, useRef } from 'react';

export default function EarthBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let phi = 0;
    
    if (!canvasRef.current) return;

    const globe = createGlobe(canvasRef.current, {
      devicePixelRatio: 2,
      width: 1000 * 2,
      height: 1000 * 2,
      phi: 0,
      theta: 0.3,
      dark: 1,
      diffuse: 1.2,
      mapSamples: 16000,
      mapBrightness: 6,
      baseColor: [0.1, 0.2, 0.6], // Ocean blue
      markerColor: [0.2, 0.8, 0.3], // Land green
      glowColor: [0.3, 0.6, 1], // Atmosphere glow
      markers: [],
      onRender: (state) => {
        state.phi = phi;
        phi += 0.005; 
      },
    });

    return () => {
      globe.destroy();
    };
  }, []);

  return (
    <div className="absolute left-1/2 -translate-x-1/2 bottom-[-700px] w-[1000px] h-[1000px] pointer-events-none z-0 opacity-80">
      <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent z-10 pointer-events-none" />
      <canvas
        ref={canvasRef}
        style={{
          width: 1000,
          height: 1000,
          contain: 'layout paint size',
        }}
      />
    </div>
  );
}
