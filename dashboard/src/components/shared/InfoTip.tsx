'use client';

import { Info } from 'lucide-react';
import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';

interface InfoTipProps {
  text: string;
  size?: number;
}

export function InfoTip({ text, size = 13 }: InfoTipProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    setPos({
      top: rect.bottom + 8,
      left: rect.left + rect.width / 2,
    });
  }, []);

  const handleClickOutside = useCallback((e: MouseEvent) => {
    if (
      btnRef.current && !btnRef.current.contains(e.target as Node) &&
      tipRef.current && !tipRef.current.contains(e.target as Node)
    ) {
      setOpen(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      updatePosition();
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('scroll', () => setOpen(false), true);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
        window.removeEventListener('scroll', () => setOpen(false), true);
      };
    }
  }, [open, handleClickOutside, updatePosition]);

  return (
    <>
      <button
        ref={btnRef}
        onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
        onMouseEnter={() => { updatePosition(); setOpen(true); }}
        onMouseLeave={() => setOpen(false)}
        className="inline-flex items-center justify-center rounded-full transition-colors"
        style={{
          color: 'var(--text-tertiary)',
          width: size + 4,
          height: size + 4,
        }}
        aria-label="More info"
      >
        <Info size={size} />
      </button>
      {open && typeof document !== 'undefined' && createPortal(
        <div
          ref={tipRef}
          className="fixed z-[9999] px-3.5 py-2.5 text-[11px] leading-relaxed rounded-xl"
          style={{
            background: 'var(--bg-white)',
            color: 'var(--text-secondary)',
            border: '1px solid var(--border-soft)',
            boxShadow: 'var(--shadow-lg)',
            width: 260,
            top: pos.top,
            left: pos.left,
            transform: 'translateX(-50%)',
          }}
          onMouseEnter={() => setOpen(true)}
          onMouseLeave={() => setOpen(false)}
        >
          <div
            className="absolute"
            style={{
              width: 8,
              height: 8,
              background: 'var(--bg-white)',
              border: '1px solid var(--border-soft)',
              borderBottom: 'none',
              borderRight: 'none',
              transform: 'rotate(45deg)',
              top: -5,
              left: '50%',
              marginLeft: -4,
            }}
          />
          {text}
        </div>,
        document.body
      )}
    </>
  );
}
