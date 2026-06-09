import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Rocket, Menu, LayoutDashboard, Satellite, Globe, Settings, Network, ShieldAlert, Sparkles, History, CheckCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const navigate = useNavigate();
  const { session, isGuest } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Frame-precise video loop — skip the last 1.5s of frozen frames
  useEffect(() => {
    let raf: number;
    const loopCheck = () => {
      const v = videoRef.current;
      if (v && v.duration && v.currentTime >= v.duration - 1.5) {
        v.currentTime = 0;
        v.play().catch(() => {});
      }
      raf = requestAnimationFrame(loopCheck);
    };
    raf = requestAnimationFrame(loopCheck);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    // Canvas Shader Logic for the "Universe" text effect
    const canvas = canvasRef.current;
    if (!canvas) return;

    function syncSize() {
      if (!canvas) return;
      const w = canvas.clientWidth || 1280;
      const h = canvas.clientHeight || 720;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    }
    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(canvas);
    syncSize();

    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl') as WebGLRenderingContext;
    if (!gl) return;

    const vs = `attribute vec2 a_position;
varying vec2 v_texCoord;
void main() {
  v_texCoord = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;
    const fs = `precision highp float;
varying vec2 v_texCoord;
uniform float u_time;
uniform vec2 u_resolution;

void main() {
    vec2 uv = v_texCoord;
    
    // Define the gradient stops
    vec3 color1 = vec3(0.035, 0.063, 0.125); // #091020
    vec3 color2 = vec3(0.043, 0.145, 0.318); // #0B2551
    vec3 color3 = vec3(0.643, 0.957, 0.992); // #A4F4FD
    vec3 color4 = vec3(0.0, 0.824, 1.0);     // #00d2ff
    
    // Animation: Slide the gradient horizontally
    float offset = mod(u_time * 0.2, 2.0);
    float x = mod(uv.x + offset, 2.0);
    
    vec3 finalColor;
    if (x < 0.25) {
        finalColor = mix(color1, color2, x / 0.25);
    } else if (x < 0.5) {
        finalColor = mix(color2, color3, (x - 0.25) / 0.25);
    } else if (x < 0.75) {
        finalColor = mix(color3, color4, (x - 0.5) / 0.25);
    } else if (x < 1.0) {
        finalColor = mix(color4, color2, (x - 0.75) / 0.25);
    } else if (x < 1.25) {
        finalColor = mix(color2, color1, (x - 1.0) / 0.25);
    } else {
        finalColor = color1;
    }
    
    // Add grain noise
    float noise = fract(sin(dot(uv, vec2(12.9898, 78.233))) * 43758.5453);
    finalColor += noise * 0.03;
    
    gl_FragColor = vec4(finalColor, 1.0);
}`;

    function cs(type: number, src: string) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    }

    const prog = gl.createProgram()!;
    gl.attachShader(prog, cs(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, cs(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const pos = gl.getAttribLocation(prog, 'a_position');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uRes = gl.getUniformLocation(prog, 'u_resolution');

    let animationFrame: number;
    function render(t: number) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (uTime) gl.uniform1f(uTime, t * 0.001);
      if (uRes) gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      animationFrame = requestAnimationFrame(render);
    }
    render(0);

    return () => {
      resizeObserver.disconnect();
      cancelAnimationFrame(animationFrame);
    };
  }, []);

  const handleLaunch = () => {
    if (session || isGuest) {
      navigate('/app');
    } else {
      navigate('/login');
    }
  };

  return (
    <div className="min-h-screen bg-[#0C0C0C] text-white selection:bg-primary selection:text-on-primary">
      <div className="noise-overlay" />

      <div className="stars-bg opacity-30" />
      
      {/* Background Video — frame-precise seamless loop */}
      <video 
        ref={videoRef}
        autoPlay 
        muted 
        playsInline 
        className="fixed inset-0 w-full h-full object-cover opacity-40 mix-blend-screen pointer-events-none z-0"
      >
        <source src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260508_064122_c4750c0e-7476-4b44-94a2-a85a65c63bf2.mp4" type="video/mp4" />
      </video>

      {/* Top Navigation */}
      <header className="fixed top-0 w-full z-50 bg-surface/60 backdrop-blur-xl border-b border-white/10 px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Rocket className="text-[#3d81e3] w-6 h-6" />
          <span className="font-bold tracking-tighter text-xl">SpaceAi</span>
        </div>

        <button onClick={handleLaunch} className="h-10 px-6 rounded-full bg-white text-black text-sm font-semibold flex items-center justify-center hover:bg-white/90 transition-all active:scale-95">
          Login
        </button>
      </header>

      <main className="relative z-10 pt-32 flex flex-col items-center max-w-6xl mx-auto min-h-[calc(100vh-16rem)] justify-center">
        {/* Hero Section */}
        <section className="w-full px-8 text-center mt-12">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#3d81e3]/10 border border-[#3d81e3]/20 mb-8 animate-float"
          >
            <span className="w-2 h-2 rounded-full bg-[#3d81e3] animate-pulse" />
            <span className="text-xs font-semibold text-[#3d81e3] tracking-widest uppercase">Mission V2.0 Live</span>
          </motion.div>

          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-5xl md:text-7xl font-extrabold tracking-tighter leading-[1.1] mb-6"
          >
            Explore your <br className="hidden md:block" />
            <span className="relative inline-block mt-2">
              <span className="relative z-10 shader-text">Universe</span>
              <div className="absolute inset-0 w-full h-full opacity-60 mix-blend-overlay">
                <canvas ref={canvasRef} className="w-full h-full block" />
              </div>
            </span>
          </motion.h1>

          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-lg md:text-xl text-white/60 max-w-2xl mx-auto mb-10"
          >
            The first AI-native command center built for deep space telemetry and interstellar research. Free for all explorers.
          </motion.p>
        </section>
      </main>

      <main className="relative z-10 pt-32 flex flex-col items-center max-w-6xl mx-auto pb-32">
        {/* Hero Section */}
        <section className="w-full px-8 text-center mb-24 mt-12">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#3d81e3]/10 border border-[#3d81e3]/20 mb-8 animate-float"
          >
            <span className="w-2 h-2 rounded-full bg-[#3d81e3] animate-pulse" />
            <span className="text-xs font-semibold text-[#3d81e3] tracking-widest uppercase">Mission V2.0 Live</span>
          </motion.div>

          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-5xl md:text-7xl font-extrabold tracking-tighter leading-[1.1] mb-6"
          >
            Explore your <br className="hidden md:block" />
            <span className="relative inline-block mt-2">
              <span className="relative z-10 shader-text">Universe</span>
              <div className="absolute inset-0 w-full h-full opacity-60 mix-blend-overlay">
                <canvas ref={canvasRef} className="w-full h-full block" />
              </div>
            </span>
          </motion.h1>

          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-lg md:text-xl text-white/60 max-w-2xl mx-auto mb-10"
          >
            The first AI-native command center built for deep space telemetry and interstellar research. Free for all explorers.
          </motion.p>

          <motion.button 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3 }}
            onClick={handleLaunch}
            className="h-14 px-8 rounded-full bg-[#3d81e3] text-white font-semibold flex items-center justify-center gap-3 mx-auto shadow-[0_0_20px_rgba(61,129,227,0.3)] hover:scale-105 active:scale-95 transition-all"
          >
            <Rocket className="w-5 h-5" />
            Launch Control
          </motion.button>
        </section>


      </main>
      
      {/* Footer */}
      <footer className="w-full py-12 px-8 border-t border-white/5 bg-black/40 text-center">
        <div className="flex items-center justify-center gap-2 mb-6">
          <Rocket className="text-[#3d81e3] w-6 h-6" />
          <span className="font-bold text-xl">SpaceAi</span>
        </div>
        <p className="opacity-40 text-sm">© 2026 SpaceAi Exploration Systems. All rights reserved.</p>
      </footer>
    </div>
  );
}
