import React, { useId } from "react";

interface Props {
  className?: string;
}

/**
 * Emblema oficial de Lixta: cinta geométrica L + Checkmark con ondas de voz
 * integradas (evocando lista de la compra inteligente + Alexa).
 */
export function LixtaLogo({ className = "w-9 h-9" }: Props) {
  const uid = useId().replace(/:/g, "");
  const bgId = `lixta-bg-${uid}`;
  const glowId = `lixta-glow-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      className={className}
      aria-label="Lixta"
      role="img"
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#047857" />
          <stop offset="50%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
        <radialGradient id={glowId} cx="30" cy="22" r="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="128" height="128" rx="30" fill={`url(#${bgId})`} />
      <rect width="128" height="128" rx="30" fill={`url(#${glowId})`} />
      <rect
        x="2"
        y="2"
        width="124"
        height="124"
        rx="28"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.22"
        strokeWidth="2"
      />

      <g transform="translate(0, -1)">
        <path
          d="M32 34 L32 76 C32 88 43 94 53 87 L97 51"
          fill="none"
          stroke="#ffffff"
          strokeWidth="13"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="49" y="42" width="9.5" height="25" rx="4.75" fill="#d1fae5" />
        <rect x="63.5" y="28" width="9.5" height="29" rx="4.75" fill="#ffffff" />
        <rect x="78" y="34" width="9.5" height="14" rx="4.75" fill="#a5f3fc" />
      </g>
    </svg>
  );
}
