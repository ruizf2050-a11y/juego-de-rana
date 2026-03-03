/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, RotateCcw, Trophy, ArrowLeft, ArrowRight } from 'lucide-react';

// --- Constants ---
const CANVAS_WIDTH = 400;
const CANVAS_HEIGHT = 600;
const GRAVITY = 0.25;
const JUMP_STRENGTH = -10;
const PLATFORM_WIDTH = 60;
const PLATFORM_HEIGHT = 12;
const FROG_SIZE = 24;
const INITIAL_PLATFORMS = 10;

type GameState = 'START' | 'PLAYING' | 'GAMEOVER';

interface Platform {
  x: number;
  y: number;
  width: number;
  height: number;
  type: 'normal' | 'moving' | 'breaking';
  direction?: number;
  isBroken?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>('START');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);

  // Game state refs to avoid closure issues in requestAnimationFrame
  const gameRef = useRef({
    frog: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 100, dx: 0, dy: 0 },
    platforms: [] as Platform[],
    particles: [] as Particle[],
    cameraY: 0,
    keys: { left: false, right: false },
    lastPlatformY: CANVAS_HEIGHT,
    score: 0,
  });

  const initGame = () => {
    gameRef.current = {
      frog: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 100, dx: 0, dy: 0 },
      platforms: [],
      particles: [],
      cameraY: 0,
      keys: { left: false, right: false },
      lastPlatformY: CANVAS_HEIGHT,
      score: 0,
    };

    // Initial platforms
    let y = CANVAS_HEIGHT - 50;
    for (let i = 0; i < INITIAL_PLATFORMS; i++) {
      const x = Math.random() * (CANVAS_WIDTH - PLATFORM_WIDTH);
      gameRef.current.platforms.push({
        x,
        y,
        width: PLATFORM_WIDTH,
        height: PLATFORM_HEIGHT,
        type: 'normal',
      });
      y -= 80 + Math.random() * 40;
      gameRef.current.lastPlatformY = y;
    }
    
    // Ensure first platform is under the frog
    gameRef.current.platforms[0].x = CANVAS_WIDTH / 2 - PLATFORM_WIDTH / 2;
    gameRef.current.platforms[0].y = CANVAS_HEIGHT - 50;

    setScore(0);
    setGameState('PLAYING');
  };

  const createParticles = (x: number, y: number, color: string) => {
    for (let i = 0; i < 8; i++) {
      gameRef.current.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 4,
        vy: (Math.random() - 0.5) * 4,
        life: 1,
        color,
      });
    }
  };

  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;

    const update = () => {
      const { frog, platforms, keys, particles } = gameRef.current;

      // 1. Movement
      if (keys.left) frog.dx = -5;
      else if (keys.right) frog.dx = 5;
      else frog.dx *= 0.8;

      frog.x += frog.dx;
      frog.dy += GRAVITY;
      frog.y += frog.dy;

      // Screen wrap
      if (frog.x + FROG_SIZE < 0) frog.x = CANVAS_WIDTH;
      if (frog.x > CANVAS_WIDTH) frog.x = -FROG_SIZE;

      // 2. Camera follow
      if (frog.y < gameRef.current.cameraY + CANVAS_HEIGHT / 2) {
        gameRef.current.cameraY = frog.y - CANVAS_HEIGHT / 2;
      }

      // 3. Platform collisions (only when falling)
      if (frog.dy > 0) {
        for (const p of platforms) {
          if (p.isBroken) continue;
          
          if (
            frog.x + FROG_SIZE > p.x &&
            frog.x < p.x + p.width &&
            frog.y + FROG_SIZE > p.y &&
            frog.y + FROG_SIZE < p.y + p.height + frog.dy
          ) {
            frog.dy = JUMP_STRENGTH;
            createParticles(frog.x + FROG_SIZE / 2, frog.y + FROG_SIZE, '#10b981');
            
            if (p.type === 'breaking') {
              p.isBroken = true;
            }
            break;
          }
        }
      }

      // 4. Update Platforms & Generate New Ones
      platforms.forEach((p) => {
        if (p.type === 'moving') {
          p.x += (p.direction || 1) * 2;
          if (p.x <= 0 || p.x + p.width >= CANVAS_WIDTH) {
            p.direction = -(p.direction || 1);
          }
        }
      });

      // Remove old platforms
      gameRef.current.platforms = platforms.filter(
        (p) => p.y < gameRef.current.cameraY + CANVAS_HEIGHT + 100
      );

      // Add new platforms
      while (gameRef.current.lastPlatformY > gameRef.current.cameraY - 100) {
        const typeRoll = Math.random();
        let type: Platform['type'] = 'normal';
        if (typeRoll > 0.85) type = 'moving';
        else if (typeRoll > 0.7) type = 'breaking';

        const x = Math.random() * (CANVAS_WIDTH - PLATFORM_WIDTH);
        const y = gameRef.current.lastPlatformY - (80 + Math.random() * 60);
        gameRef.current.platforms.push({
          x,
          y,
          width: PLATFORM_WIDTH,
          height: PLATFORM_HEIGHT,
          type,
          direction: Math.random() > 0.5 ? 1 : -1,
        });
        gameRef.current.lastPlatformY = y;
      }

      // 5. Update Particles
      gameRef.current.particles = particles.filter((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.02;
        return p.life > 0;
      });

      // 6. Score
      const currentHeight = Math.floor(-frog.y + (CANVAS_HEIGHT - 100));
      if (currentHeight > gameRef.current.score) {
        gameRef.current.score = currentHeight;
        setScore(currentHeight);
      }

      // 7. Game Over
      if (frog.y > gameRef.current.cameraY + CANVAS_HEIGHT + 50) {
        setGameState('GAMEOVER');
        setHighScore((prev) => Math.max(prev, gameRef.current.score));
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      const { frog, platforms, cameraY, particles } = gameRef.current;

      // Background gradient
      const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
      grad.addColorStop(0, '#bae6fd'); // sky-200
      grad.addColorStop(1, '#e0f2fe'); // sky-100
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Draw Platforms
      platforms.forEach((p) => {
        if (p.isBroken) return;
        
        ctx.save();
        ctx.translate(0, -cameraY);
        
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.1)';
        ctx.fillRect(p.x + 4, p.y + 4, p.width, p.height);

        // Platform body
        if (p.type === 'normal') ctx.fillStyle = '#f59e0b'; // amber-500
        else if (p.type === 'moving') ctx.fillStyle = '#3b82f6'; // blue-500
        else if (p.type === 'breaking') ctx.fillStyle = '#ef4444'; // red-500
        
        ctx.fillRect(p.x, p.y, p.width, p.height);
        
        // Top highlight
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.fillRect(p.x, p.y, p.width, 2);
        
        ctx.restore();
      });

      // Draw Particles
      particles.forEach((p) => {
        ctx.save();
        ctx.translate(0, -cameraY);
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Draw Frog
      ctx.save();
      ctx.translate(frog.x + FROG_SIZE / 2, frog.y + FROG_SIZE / 2 - cameraY);
      
      // Squash and stretch effect
      const scaleX = 1 + Math.abs(frog.dy) * 0.02;
      const scaleY = 1 - Math.abs(frog.dy) * 0.02;
      ctx.scale(scaleX, scaleY);

      // Frog Body
      ctx.fillStyle = '#10b981'; // emerald-500
      ctx.beginPath();
      ctx.arc(0, 0, FROG_SIZE / 2, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.arc(-6, -4, 4, 0, Math.PI * 2);
      ctx.arc(6, -4, 4, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.fillStyle = 'black';
      ctx.beginPath();
      ctx.arc(-6, -4, 2, 0, Math.PI * 2);
      ctx.arc(6, -4, 2, 0, Math.PI * 2);
      ctx.fill();

      // Blush
      ctx.fillStyle = 'rgba(255, 100, 100, 0.4)';
      ctx.beginPath();
      ctx.arc(-8, 2, 3, 0, Math.PI * 2);
      ctx.arc(8, 2, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const loop = () => {
      update();
      draw();
      animationId = requestAnimationFrame(loop);
    };

    loop();

    return () => cancelAnimationFrame(animationId);
  }, [gameState]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') gameRef.current.keys.left = true;
      if (e.key === 'ArrowRight') gameRef.current.keys.right = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') gameRef.current.keys.left = false;
      if (e.key === 'ArrowRight') gameRef.current.keys.right = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return (
    <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4 font-sans">
      <div className="relative bg-white rounded-3xl shadow-2xl overflow-hidden border-8 border-stone-800" style={{ width: CANVAS_WIDTH, height: CANVAS_HEIGHT }}>
        
        {/* Game Canvas */}
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="block"
        />

        {/* HUD */}
        {gameState === 'PLAYING' && (
          <div className="absolute top-6 left-0 right-0 px-6 flex justify-between items-center pointer-events-none">
            <div className="bg-white/80 backdrop-blur-sm px-4 py-2 rounded-2xl shadow-sm border border-stone-200">
              <span className="text-xs font-bold text-stone-400 uppercase tracking-wider block">Score</span>
              <span className="text-2xl font-black text-stone-800">{score}</span>
            </div>
            <div className="bg-white/80 backdrop-blur-sm px-4 py-2 rounded-2xl shadow-sm border border-stone-200 text-right">
              <span className="text-xs font-bold text-stone-400 uppercase tracking-wider block">Best</span>
              <span className="text-2xl font-black text-emerald-600">{highScore}</span>
            </div>
          </div>
        )}

        {/* Start Screen */}
        <AnimatePresence>
          {gameState === 'START' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-emerald-500/90 backdrop-blur-md flex flex-col items-center justify-center p-8 text-center"
            >
              <motion.div
                animate={{ y: [0, -20, 0] }}
                transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                className="w-32 h-32 bg-white rounded-full flex items-center justify-center mb-8 shadow-xl"
              >
                <div className="text-6xl">🐸</div>
              </motion.div>
              <h1 className="text-5xl font-black text-white mb-2 tracking-tighter">FROGGY JUMP</h1>
              <p className="text-emerald-100 mb-12 font-medium">How high can you leap?</p>
              
              <button
                onClick={initGame}
                className="group relative bg-white text-emerald-600 px-12 py-4 rounded-2xl font-black text-xl shadow-xl hover:scale-105 transition-transform active:scale-95 flex items-center gap-3"
              >
                <Play className="fill-current" size={24} />
                PLAY NOW
              </button>

              <div className="mt-12 grid grid-cols-2 gap-4 text-white/80 text-sm font-bold">
                <div className="flex items-center gap-2 bg-emerald-600/50 px-4 py-2 rounded-xl">
                  <ArrowLeft size={16} /> Left
                </div>
                <div className="flex items-center gap-2 bg-emerald-600/50 px-4 py-2 rounded-xl">
                  Right <ArrowRight size={16} />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Game Over Screen */}
        <AnimatePresence>
          {gameState === 'GAMEOVER' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="absolute inset-0 bg-stone-900/90 backdrop-blur-xl flex flex-col items-center justify-center p-8 text-center"
            >
              <div className="text-6xl mb-6">💀</div>
              <h2 className="text-4xl font-black text-white mb-8 tracking-tighter">GAME OVER</h2>
              
              <div className="w-full max-w-[240px] space-y-4 mb-12">
                <div className="bg-white/10 rounded-2xl p-4 border border-white/10">
                  <span className="text-xs font-bold text-stone-400 uppercase tracking-wider block mb-1">Final Score</span>
                  <span className="text-4xl font-black text-white">{score}</span>
                </div>
                <div className="bg-emerald-500/20 rounded-2xl p-4 border border-emerald-500/30">
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <Trophy size={14} className="text-emerald-400" />
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Best Score</span>
                  </div>
                  <span className="text-3xl font-black text-emerald-400">{highScore}</span>
                </div>
              </div>

              <button
                onClick={initGame}
                className="bg-emerald-500 text-white px-12 py-4 rounded-2xl font-black text-xl shadow-xl hover:bg-emerald-400 transition-colors active:scale-95 flex items-center gap-3"
              >
                <RotateCcw size={24} />
                TRY AGAIN
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Movement Controls */}
        {gameState === 'PLAYING' && (
          <div className="absolute bottom-8 left-0 right-0 px-8 flex justify-between items-center pointer-events-none">
            <button 
              className="w-20 h-20 bg-white/20 backdrop-blur-md rounded-full border-4 border-white/40 flex items-center justify-center pointer-events-auto active:scale-90 active:bg-white/40 transition-all shadow-lg select-none"
              onPointerDown={(e) => {
                e.preventDefault();
                gameRef.current.keys.left = true;
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                gameRef.current.keys.left = false;
              }}
              onPointerLeave={(e) => {
                e.preventDefault();
                gameRef.current.keys.left = false;
              }}
            >
              <ArrowLeft size={40} className="text-white" strokeWidth={3} />
            </button>
            <button 
              className="w-20 h-20 bg-white/20 backdrop-blur-md rounded-full border-4 border-white/40 flex items-center justify-center pointer-events-auto active:scale-90 active:bg-white/40 transition-all shadow-lg select-none"
              onPointerDown={(e) => {
                e.preventDefault();
                gameRef.current.keys.right = true;
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                gameRef.current.keys.right = false;
              }}
              onPointerLeave={(e) => {
                e.preventDefault();
                gameRef.current.keys.right = false;
              }}
            >
              <ArrowRight size={40} className="text-white" strokeWidth={3} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
