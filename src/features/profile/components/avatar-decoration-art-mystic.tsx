interface AvatarDecorationArtMysticProps {
  decorationId?: string | null;
}

export function AvatarDecorationArtMystic({ decorationId }: AvatarDecorationArtMysticProps) {
  return (
    <>
        {/* CELESTIAL WINGS */}
        {decorationId === 'angel_wings' && (
          <g filter="drop-shadow(0 0 8px #38bdf8)">
            {/* Left Wing */}
            <path
              d="M 30 54 C 10 40, 2 24, 6 12 C 14 18, 16 30, 24 38 C 18 28, 16 16, 26 18 C 28 26, 30 38, 34 46 Z"
              fill="#e0f2fe"
              stroke="#38bdf8"
              strokeWidth="1.5"
            />
            {/* Right Wing */}
            <path
              d="M 90 54 C 110 40, 118 24, 114 12 C 106 18, 104 30, 96 38 C 102 28, 104 16, 94 18 C 92 26, 90 38, 86 46 Z"
              fill="#e0f2fe"
              stroke="#38bdf8"
              strokeWidth="1.5"
            />
            {/* Divine halo circle above */}
            <ellipse cx="60" cy="16" rx="20" ry="5" stroke="#facc15" strokeWidth="2.5" fill="none" filter="drop-shadow(0 0 6px #facc15)" />
          </g>
        )}

        {/* GHOSTLY SMOKE */}
        {decorationId === 'ghost_smoke' && (
          <g className="animate-pulse duration-1000">
            <circle
              cx="60"
              cy="60"
              r="47"
              stroke="#e2e8f0"
              strokeWidth="3"
              strokeDasharray="16 10 24 8"
              strokeLinecap="round"
              filter="drop-shadow(0 0 10px #ffffff)"
              className="animate-spin"
              style={{ animationDuration: '14s', transformOrigin: '60px 60px' }}
            />
            <path
              d="M 28 88 Q 14 60 30 40 Q 20 20 46 22 Q 80 12 92 34 Q 108 58 88 84 Q 60 102 28 88 Z"
              stroke="#cbd5e1"
              strokeWidth="2"
              fill="none"
              opacity="0.6"
              filter="drop-shadow(0 0 6px #ffffff)"
            />
          </g>
        )}

        {/* PLASMA ELECTRIC RING */}
        {decorationId === 'electric_ring' && (
          <g>
            <circle
              cx="60"
              cy="60"
              r="46"
              stroke="#00ffff"
              strokeWidth="2.5"
              filter="drop-shadow(0 0 8px #00ffff)"
            />
            {/* Jagged Lightning bolts */}
            <path
              d="M 60 12 L 64 22 L 58 24 L 62 34"
              stroke="#38bdf8"
              strokeWidth="2.5"
              strokeLinecap="round"
              filter="drop-shadow(0 0 6px #38bdf8)"
            />
            <path
              d="M 106 58 L 96 62 L 98 68 L 88 70"
              stroke="#38bdf8"
              strokeWidth="2.5"
              strokeLinecap="round"
              filter="drop-shadow(0 0 6px #38bdf8)"
            />
            <path
              d="M 14 62 L 24 58 L 22 52 L 32 50"
              stroke="#38bdf8"
              strokeWidth="2.5"
              strokeLinecap="round"
              filter="drop-shadow(0 0 6px #38bdf8)"
            />
            <circle cx="60" cy="106" r="2.5" fill="#00ffff" filter="drop-shadow(0 0 4px #00ffff)" />
          </g>
        )}

        {/* GALAXY VORTEX */}
        {decorationId === 'galaxy_vortex' && (
          <g>
            <circle
              cx="60"
              cy="60"
              r="47"
              stroke="#a855f7"
              strokeWidth="3.5"
              strokeDasharray="22 12 8 10"
              strokeLinecap="round"
              filter="drop-shadow(0 0 10px #c084fc)"
              className="animate-spin"
              style={{ animationDuration: '10s', transformOrigin: '60px 60px' }}
            />
            <circle
              cx="60"
              cy="60"
              r="44"
              stroke="#6366f1"
              strokeWidth="1.5"
              strokeDasharray="12 6"
              opacity="0.8"
            />
            {/* Stars */}
            <circle cx="86" cy="30" r="2" fill="#ffffff" filter="drop-shadow(0 0 4px #ffffff)" />
            <circle cx="34" cy="84" r="2.5" fill="#f472b6" filter="drop-shadow(0 0 4px #f472b6)" />
            <circle cx="98" cy="74" r="1.5" fill="#c084fc" />
          </g>
        )}

        {/* CRIMSON ANGER */}
        {decorationId === 'rage_veins' && (
          <g>
            {/* Top right anger mark 💢 */}
            <g transform="translate(80, 16) scale(0.9)" filter="drop-shadow(0 0 8px #ef4444)">
              <path
                d="M 4 8 C 10 4 14 4 20 8 M 4 16 C 10 20 14 20 20 16 M 8 4 C 4 10 4 14 8 20 M 16 4 C 20 10 20 14 16 20"
                stroke="#ef4444"
                strokeWidth="3"
                strokeLinecap="round"
                fill="none"
              />
            </g>
            {/* Crimson pulse circle */}
            <circle
              cx="60"
              cy="60"
              r="47"
              stroke="#dc2626"
              strokeWidth="2"
              strokeDasharray="4 8 16 6"
              strokeLinecap="round"
              filter="drop-shadow(0 0 8px #dc2626)"
            />
            {/* Bottom left stress mark */}
            <g transform="translate(18, 78) scale(0.7)" filter="drop-shadow(0 0 6px #ef4444)">
              <path
                d="M 4 8 C 10 4 14 4 20 8 M 4 16 C 10 20 14 20 20 16 M 8 4 C 4 10 4 14 8 20 M 16 4 C 20 10 20 14 16 20"
                stroke="#f87171"
                strokeWidth="3"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          </g>
        )}

        {/* MYSTICAL CYAN FIRE */}
        {decorationId === 'mystic_fire' && (
          <g>
            <path
              d="M 24 88 Q 36 64 48 80 Q 56 46 64 78 Q 74 58 84 84 Q 96 68 100 88 Q 60 110 24 88 Z"
              fill="url(#cyanFlameGradient)"
              opacity="0.85"
              filter="drop-shadow(0 0 10px #06b6d4)"
            />
            <defs>
              <linearGradient id="cyanFlameGradient" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#0891b2" />
                <stop offset="60%" stopColor="#06b6d4" />
                <stop offset="100%" stopColor="#67e8f9" />
              </linearGradient>
            </defs>
            <circle cx="34" cy="54" r="2" fill="#67e8f9" />
            <circle cx="88" cy="50" r="2" fill="#22d3ee" />
          </g>
        )}

        {/* SILVER BLADE RING */}
        {decorationId === 'silver_blade' && (
          <g filter="drop-shadow(0 0 6px #94a3b8)">
            <circle
              cx="60"
              cy="60"
              r="47"
              stroke="#cbd5e1"
              strokeWidth="3.5"
              strokeDasharray="2 6"
              strokeLinecap="round"
            />
            {/* Spiked blades on perimeter */}
            <polygon points="60,8 64,16 56,16" fill="#f1f5f9" stroke="#64748b" strokeWidth="1" />
            <polygon points="60,112 64,104 56,104" fill="#f1f5f9" stroke="#64748b" strokeWidth="1" />
            <polygon points="8,60 16,64 16,56" fill="#f1f5f9" stroke="#64748b" strokeWidth="1" />
            <polygon points="112,60 104,64 104,56" fill="#f1f5f9" stroke="#64748b" strokeWidth="1" />
          </g>
        )}
    </>
  );
}
