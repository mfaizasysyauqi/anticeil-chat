export function ActivityMonitorGraphic() {
  return (
    <svg
      viewBox="0 0 240 140"
      className="w-48 h-28 drop-shadow-md select-none pointer-events-none"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Background Cloud */}
      <path
        d="M50 85 C30 85 20 70 30 55 C35 40 55 35 70 45 C80 25 110 20 130 35 C145 25 170 30 180 50 C200 55 205 75 190 90 C180 100 150 100 50 100 Z"
        fill="hsl(var(--accent-indigo))"
        opacity="0.35"
      />

      {/* Little Stars / Sparkles */}
      <path d="M40 32 L42 37 L47 39 L42 41 L40 46 L38 41 L33 39 L38 37 Z" fill="hsl(var(--primary))" opacity="0.85" />
      <path d="M190 40 L191.5 43.5 L195 45 L191.5 46.5 L190 50 L188.5 46.5 L185 45 L188.5 43.5 Z" fill="hsl(var(--primary))" opacity="0.85" />
      <path d="M72 15 L73 17.5 L75.5 18.5 L73 19.5 L72 22 L71 19.5 L68.5 18.5 L71 17.5 Z" fill="hsl(var(--primary))" opacity="0.85" />

      {/* Monitor Tower / Stand Behind */}
      <rect x="156" y="42" width="22" height="60" rx="3" fill="var(--secondary)" stroke="var(--border)" strokeWidth="1" />
      <rect x="160" y="48" width="14" height="2" fill="var(--muted-foreground)" />
      <rect x="160" y="53" width="14" height="2" fill="var(--muted-foreground)" />
      <rect x="160" y="58" width="14" height="2" fill="var(--muted-foreground)" />

      {/* Monitor Outer Casing */}
      <rect x="68" y="38" width="86" height="64" rx="4" fill="var(--card)" stroke="var(--border)" strokeWidth="2" />
      {/* Monitor Screen Inset */}
      <rect x="74" y="44" width="74" height="48" rx="2" fill="var(--qr-bg)" />
      {/* YouTube Play Icon on Screen */}
      <rect x="97" y="58" width="28" height="20" rx="4" fill="var(--brand-youtube)" />
      <polygon points="108,63 118,68 108,73" fill="var(--qr-bg)" />

      {/* Monitor Base Stand */}
      <rect x="99" y="102" width="24" height="6" fill="var(--muted)" />
      <rect x="91" y="108" width="40" height="4" rx="1" fill="var(--muted-foreground)" />

      {/* Cactus Plant on top of Monitor */}
      <rect x="105" y="26" width="12" height="12" rx="2" fill="hsl(var(--warning-solid))" />
      <ellipse cx="111" cy="22" rx="4" ry="7" fill="hsl(var(--success-solid))" />
      <circle cx="107" cy="20" r="1.5" fill="hsl(var(--success))" />
      <circle cx="115" cy="22" r="1.5" fill="hsl(var(--success))" />
      <polygon points="111,13 113,16 109,16" fill="hsl(var(--accent-pink))" />

      {/* Red Coffee Mug */}
      <rect x="170" y="78" width="16" height="22" rx="2" fill="hsl(var(--destructive-solid))" />
      <path d="M186 83 C191 83 191 95 186 95" stroke="hsl(var(--destructive-solid))" strokeWidth="2.5" fill="none" />

      {/* Keyboard */}
      <rect x="52" y="112" width="80" height="12" rx="2" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="56" y="115" width="72" height="6" rx="1" fill="var(--muted)" />

      {/* Mouse */}
      <rect x="142" y="114" width="10" height="12" rx="4" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <line x1="147" y1="114" x2="147" y2="119" stroke="var(--muted-foreground)" strokeWidth="1" />
    </svg>
  );
}
