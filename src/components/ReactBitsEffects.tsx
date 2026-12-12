import React, { useRef } from 'react';

interface ShinyTextProps {
  text: string;
  className?: string;
  speedSeconds?: number;
}

/** React Bits 风格金属扫光文字（支持 prefers-reduced-motion） */
export const ShinyText: React.FC<ShinyTextProps> = ({
  text,
  className = '',
  speedSeconds = 3.2,
}) => {
  return (
    <span
      className={`rb-shiny-text ${className}`}
      style={{ animationDuration: `${speedSeconds}s` }}
    >
      {text}
    </span>
  );
};

interface SpotlightDockProps {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
}

/** React Bits 风格指针追光金属控制条（仅更新 CSS 变量，零重排） */
export const SpotlightDock: React.FC<SpotlightDockProps> = ({
  children,
  className = '',
  spotlightColor = 'rgba(56, 189, 248, 0.28)',
}) => {
  const ref = useRef<HTMLDivElement>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--rb-spot-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--rb-spot-y', `${e.clientY - rect.top}px`);
  };

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      style={{ '--rb-spot-color': spotlightColor } as React.CSSProperties}
      className={`rb-spotlight-surface ${className}`}
    >
      {children}
    </div>
  );
};
