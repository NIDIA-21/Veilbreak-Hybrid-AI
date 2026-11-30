// src/pages/Home.tsx
// VEILBREAK Landing Screen

import React, { useEffect, useRef, useState } from 'react';
import { Swords, Settings, LogIn, Zap, X } from 'lucide-react';
import { isFirebaseConfigured } from '../firebase/config';
import styles from './Home.module.css';

interface HomeProps {
  onEnter: () => void;
  onCreateGame: () => void;
  onJoinGame: () => void;
}

const Home: React.FC<HomeProps> = ({ onEnter, onCreateGame, onJoinGame }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Draw procedural background
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      drawBackground(ctx, canvas.width, canvas.height);
    };

    const drawBackground = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      ctx.clearRect(0, 0, w, h);

      // Stars
      for (let i = 0; i < 200; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const size = Math.random() * 1.5;
        const alpha = Math.random() * 0.6 + 0.1;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.fill();
      }

      // Violet nebula blobs
      const nebulaPoints = [
        { x: w * 0.2, y: h * 0.3, r: 200, color: 'rgba(123,47,255,0.04)' },
        { x: w * 0.8, y: h * 0.6, r: 180, color: 'rgba(220,20,60,0.03)' },
        { x: w * 0.5, y: h * 0.8, r: 150, color: 'rgba(192,38,211,0.03)' },
      ];

      nebulaPoints.forEach(({ x, y, r, color }) => {
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Rift fracture lines
      ctx.strokeStyle = 'rgba(123,47,255,0.08)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 8; i++) {
        const sx = Math.random() * w;
        const sy = Math.random() * h;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (Math.random() - 0.5) * 400, sy + (Math.random() - 0.5) * 200);
        ctx.stroke();
      }

      // Ground silhouette — distant settlement
      ctx.fillStyle = 'rgba(10,8,20,0.9)';
      ctx.beginPath();
      ctx.moveTo(0, h);

      // Castle/tower silhouettes
      const silhouettes = [
        { x: 0, h: h * 0.4 },
        { x: w * 0.1, h: h * 0.5 },
        { x: w * 0.15, h: h * 0.35 }, // tower
        { x: w * 0.25, h: h * 0.5 },
        { x: w * 0.4, h: h * 0.55 },
        { x: w * 0.5, h: h * 0.4 },  // central tower
        { x: w * 0.6, h: h * 0.5 },
        { x: w * 0.75, h: h * 0.6 },
        { x: w * 0.85, h: h * 0.4 }, // tower
        { x: w * 0.95, h: h * 0.5 },
        { x: w, h: h * 0.4 },
      ];

      silhouettes.forEach(({ x, h: bh }) => {
        ctx.lineTo(x, bh);
      });
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    };

    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  return (
    <div className={styles.root}>
      {/* Procedural background */}
      <canvas ref={canvasRef} className={styles.bgCanvas} />

      {/* Scan line animation */}
      <div className={styles.scanLine} />

      {/* Corner decorations */}
      <div className={styles.cornerTL} />
      <div className={styles.cornerTR} />
      <div className={styles.cornerBL} />
      <div className={styles.cornerBR} />

      {/* Logo */}
      <div className={styles.logoArea}>
        <div className={styles.logoGlow} />
        <h1 className={styles.logoTitle}>VEILBREAK</h1>
        <div className={styles.logoRiftLine} />
        <p className={styles.logoSubtitle}>Echoes Beyond the Rift</p>
      </div>

      {/* Main Menu */}
      <nav className={styles.menuContainer}>
        <button className={`${styles.menuBtn} ${styles.menuBtnPrimary}`} onClick={onEnter}>
          <span className={styles.menuBtnIcon}><Zap size={18} /></span>
          Enter the World
        </button>

        <button className={`${styles.menuBtn}`} onClick={onCreateGame}>
          <span className={styles.menuBtnIcon}><Swords size={16} /></span>
          Create Game
        </button>

        <button className={`${styles.menuBtn}`} onClick={onJoinGame}>
          <span className={styles.menuBtnIcon}><LogIn size={16} /></span>
          Join Game
        </button>

        <div className={styles.menuSeparator} />

        <button
          className={`${styles.menuBtn} ${styles.menuBtnDanger}`}
          onClick={() => setSettingsOpen(true)}
        >
          <span className={styles.menuBtnIcon}><Settings size={16} /></span>
          Settings
        </button>
      </nav>

      {settingsOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 50,
            backdropFilter: 'blur(4px)',
          }}
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className="panel"
            style={{ width: 'min(440px, 92vw)', padding: 22 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 className="font-display" style={{ fontSize: '1rem', letterSpacing: '0.1em' }}>
                SYSTEM SETTINGS
              </h2>
              <button
                className="btn btn-ghost"
                style={{ padding: '4px 8px' }}
                onClick={() => setSettingsOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.6, marginBottom: 12 }}>
              <strong>Firebase Status:</strong>{' '}
              {isFirebaseConfigured() ? 'Configured (.env.local detected)' : 'Not configured (Demo Mode)'}
            </p>
            <p style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', lineHeight: 1.6 }}>
              Controls: <strong>WASD</strong> Move · <strong>Shift</strong> Sprint · <strong>E / Right-Click</strong> Interact ·{' '}
              <strong>Q / Double Right-Click</strong> Special Ability
            </p>
          </div>
        </div>
      )}

      {/* Game intro */}
      <div className={styles.gameIntro}>
        <p>
          The <strong>Veil</strong> between worlds is fracturing. Dimensional rifts tear through
          ancient settlements, unleashing creatures that defy natural law. You are a{' '}
          <strong>Veilbreak Hunter</strong> — trained to seal the rifts before the barrier collapses
          entirely. Work with your team. Master the Veil. <strong>Or be consumed by it.</strong>
        </p>
      </div>

      {/* Hackathon badge */}
      <div className={styles.badge}>
        <span>Google #BuildHybridAI 2026</span>
        Firebase Hybrid AI — Real-Time Multiplayer RPG
      </div>
    </div>
  );
};

export default Home;
