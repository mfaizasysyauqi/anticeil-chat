import type { AiSystemContext, AiToolCall } from '../types';
export function parseIntentLocally(
  userPrompt: string,
  context: AiSystemContext,
): { replyText: string; toolCalls: AiToolCall[] } {
  const prompt = userPrompt.toLowerCase().trim();
  const toolCalls: AiToolCall[] = [];

  // 0. Check Artifact Generation Requests (LibreChat / Claude style)
  if (prompt.includes('kalkulator') || prompt.includes('calculator')) {
    return {
      replyText: `Berikut adalah aplikasi **Kalkulator Modern Interaktif** yang telah saya buatkan khusus untuk Anda dalam bentuk **Artifact**:

<antArtifact identifier="interactive-calculator" type="text/html" title="Kalkulator Modern Interaktif">
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-[var(--background)] text-[var(--foreground)] min-h-screen flex items-center justify-center p-4">
  <div class="w-full max-w-xs bg-[var(--card)] border border-[var(--border)] rounded-3xl p-5 shadow-2xl">
    <div class="text-xs text-[var(--muted-foreground)] font-semibold mb-1 flex items-center justify-between">
      <span>ANTICEIL CALC</span>
      <span class="w-2 h-2 rounded-full bg-[var(--success-solid)]"></span>
    </div>
    <div id="display" class="w-full bg-[var(--surface-elevated)] border border-[var(--border)] rounded-2xl px-4 py-3 text-right text-3xl font-mono text-[var(--foreground)] mb-5 overflow-hidden text-ellipsis select-all">
      0
    </div>
    <div class="grid grid-cols-4 gap-2.5 font-medium text-sm">
      <button onclick="clearDisplay()" class="col-span-2 p-3 bg-[color-mix(in_srgb,var(--destructive-solid)_18%,transparent)] text-[var(--destructive-solid)] hover:opacity-85 rounded-xl transition">AC</button>
      <button onclick="deleteLast()" class="p-3 bg-[var(--secondary)] hover:bg-[var(--accent)] rounded-xl transition">DEL</button>
      <button onclick="appendOp('/')" class="p-3 bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 rounded-xl transition">/</button>

      <button onclick="appendNum('7')" class="p-3 bg-[var(--muted)] hover:bg-[var(--accent)] rounded-xl transition">7</button>
      <button onclick="appendNum('8')" class="p-3 bg-[var(--muted)] hover:bg-[var(--accent)] rounded-xl transition">8</button>
      <button onclick="appendNum('9')" class="p-3 bg-[var(--muted)] hover:bg-[var(--accent)] rounded-xl transition">9</button>
      <button onclick="appendOp('*')" class="p-3 bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 rounded-xl transition">×</button>

      <button onclick="appendNum('4')" class="p-3 bg-[var(--muted)] hover:bg-[var(--accent)] rounded-xl transition">4</button>
      <button onclick="appendNum('5')" class="p-3 bg-[var(--muted)] hover:bg-[var(--accent)] rounded-xl transition">5</button>
      <button onclick="appendNum('6')" class="p-3 bg-[var(--muted)] hover:bg-[var(--accent)] rounded-xl transition">6</button>
      <button onclick="appendOp('-')" class="p-3 bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 rounded-xl transition">-</button>

      <button onclick="appendNum('1')" class="p-3 bg-[var(--muted)] hover:bg-[var(--accent)] rounded-xl transition">1</button>
      <button onclick="appendNum('2')" class="p-3 bg-[var(--muted)] hover:bg-[var(--accent)] rounded-xl transition">2</button>
      <button onclick="appendNum('3')" class="p-3 bg-[var(--muted)] hover:bg-[var(--accent)] rounded-xl transition">3</button>
      <button onclick="appendOp('+')" class="p-3 bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 rounded-xl transition">+</button>

      <button onclick="appendNum('0')" class="col-span-2 p-3 bg-[var(--muted)] hover:bg-[var(--accent)] rounded-xl transition">0</button>
      <button onclick="appendNum('.')" class="p-3 bg-[var(--muted)] hover:bg-[var(--accent)] rounded-xl transition">.</button>
      <button onclick="calculate()" class="p-3 bg-[var(--success-solid)] text-[var(--success-foreground)] hover:opacity-90 rounded-xl transition font-bold">=</button>
    </div>
  </div>

  <script>
    let expr = '';
    const display = document.getElementById('display');

    function appendNum(num) {
      if (expr === '0' && num !== '.') expr = '';
      expr += num;
      display.innerText = expr;
    }

    function appendOp(op) {
      if (!expr && op !== '-') return;
      if (['+', '-', '*', '/'].includes(expr.slice(-1))) {
        expr = expr.slice(0, -1);
      }
      expr += op;
      display.innerText = expr;
    }

    function clearDisplay() {
      expr = '0';
      display.innerText = expr;
    }

    function deleteLast() {
      expr = expr.slice(0, -1) || '0';
      display.innerText = expr;
    }

    function calculate() {
      try {
        const res = eval(expr);
        expr = String(res);
        display.innerText = expr;
      } catch (e) {
        display.innerText = 'Error';
        expr = '';
      }
    }
  </script>
</body>
</html>
</antArtifact>

Klik kartu di atas untuk membuka dan mencoba aplikasi di panel Artifacts!`,
      toolCalls: [],
    };
  }

  if (prompt.includes('game') || prompt.includes('pong') || prompt.includes('arcade')) {
    return {
      replyText: `Berikut adalah mini game **Retro Pong Arcade** yang saya rancang menggunakan HTML5 Canvas dalam bentuk **Artifact**:

<antArtifact identifier="retro-pong-game" type="text/html" title="Retro Pong Arcade Game">
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-[var(--background)] text-[var(--foreground)] flex flex-col items-center justify-center min-h-screen p-4 font-mono select-none">
  <div class="flex items-center justify-between w-full max-w-md mb-3 px-2">
    <div class="text-xs text-[var(--muted-foreground)]">PONG ARCADE</div>
    <div class="text-sm font-bold text-[var(--primary)]" id="score">PLAYER: 0 | CPU: 0</div>
  </div>
  <canvas id="gameCanvas" width="480" height="320" class="border-2 border-[var(--primary)] rounded-xl bg-[var(--scrim)] shadow-2xl"></canvas>
  <div class="text-xs text-[var(--muted-foreground)] mt-3">Gerakkan mouse atau sentuh layar ke atas/bawah untuk mengontrol paddle.</div>

  <script>
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const scoreEl = document.getElementById('score');
    const css = getComputedStyle(document.documentElement);
    const themeColor = (name) => css.getPropertyValue(name).trim() || 'currentColor';

    let playerScore = 0, cpuScore = 0;
    const paddleH = 60, paddleW = 8;
    let playerY = (canvas.height - paddleH) / 2;
    let cpuY = (canvas.height - paddleH) / 2;

    let ballX = canvas.width / 2, ballY = canvas.height / 2;
    let ballSpeedX = 4, ballSpeedY = 3;

    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      playerY = e.clientY - rect.top - paddleH / 2;
    });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      playerY = e.touches[0].clientY - rect.top - paddleH / 2;
    });

    function update() {
      ballX += ballSpeedX;
      ballY += ballSpeedY;

      if (ballY <= 0 || ballY >= canvas.height - 8) ballSpeedY = -ballSpeedY;

      // CPU AI
      if (cpuY + paddleH / 2 < ballY - 10) cpuY += 3.5;
      else if (cpuY + paddleH / 2 > ballY + 10) cpuY -= 3.5;

      // Player paddle collision
      if (ballX <= 18 && ballY >= playerY && ballY <= playerY + paddleH) {
        ballSpeedX = -ballSpeedX * 1.05;
      }

      // CPU paddle collision
      if (ballX >= canvas.width - 26 && ballY >= cpuY && ballY <= cpuY + paddleH) {
        ballSpeedX = -ballSpeedX * 1.05;
      }

      // Out of bounds
      if (ballX < 0) {
        cpuScore++;
        resetBall();
      } else if (ballX > canvas.width) {
        playerScore++;
        resetBall();
      }

      scoreEl.innerText = 'PLAYER: ' + playerScore + ' | CPU: ' + cpuScore;
    }

    function resetBall() {
      ballX = canvas.width / 2;
      ballY = canvas.height / 2;
      ballSpeedX = ballSpeedX > 0 ? -4 : 4;
      ballSpeedY = (Math.random() - 0.5) * 6;
    }

    function draw() {
      ctx.fillStyle = themeColor('--scrim');
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Center dashed line
      ctx.strokeStyle = themeColor('--border');
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2, 0);
      ctx.lineTo(canvas.width / 2, canvas.height);
      ctx.stroke();

      // Paddles
      ctx.fillStyle = themeColor('--accent-indigo');
      ctx.fillRect(10, Math.max(0, Math.min(canvas.height - paddleH, playerY)), paddleW, paddleH);
      ctx.fillStyle = themeColor('--destructive-solid');
      ctx.fillRect(canvas.width - 18, Math.max(0, Math.min(canvas.height - paddleH, cpuY)), paddleW, paddleH);

      // Ball
      ctx.fillStyle = themeColor('--scrim-foreground');
      ctx.beginPath();
      ctx.arc(ballX, ballY, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    function loop() {
      update();
      draw();
      requestAnimationFrame(loop);
    }
    loop();
  </script>
</body>
</html>
</antArtifact>

Klik kartu di atas untuk memainkan game ini secara langsung di panel Artifacts!`,
      toolCalls: [],
    };
  }

  if (prompt.includes('artifact') || prompt.includes('artefak') || prompt.includes('svg')) {
    return {
      replyText: `Tentu! Berikut adalah contoh **Vector Art Badge** yang dibuat dalam format SVG sebagai **Artifact**:

<antArtifact identifier="anticeil-neon-emblem" type="image/svg+xml" title="Anticeil Neon Cyber Emblem">
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="100%" height="100%">
  <defs>
    <radialGradient id="bgGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="var(--accent-indigo)" stop-opacity="0.3"/>
      <stop offset="100%" stop-color="var(--surface-elevated)" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="neonGradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="var(--accent-cyan)"/>
      <stop offset="50%" stop-color="var(--accent-indigo)"/>
      <stop offset="100%" stop-color="var(--tier-nectar)"/>
    </linearGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="8" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>

  <rect width="400" height="400" fill="var(--surface-elevated)"/>
  <circle cx="200" cy="200" r="180" fill="url(#bgGlow)"/>

  <!-- Outer Cyber Rings -->
  <circle cx="200" cy="200" r="150" fill="none" stroke="var(--border)" stroke-width="2" stroke-dasharray="10, 8"/>
  <circle cx="200" cy="200" r="130" fill="none" stroke="url(#neonGradient)" stroke-width="3" filter="url(#glow)"/>

  <!-- Geometric Polygon Hexagon -->
  <polygon points="200,90 295,145 295,255 200,310 105,255 105,145" fill="none" stroke="var(--accent-indigo)" stroke-width="2"/>

  <!-- Glowing Emblem Core -->
  <path d="M 200 130 L 250 220 L 200 270 L 150 220 Z" fill="none" stroke="url(#neonGradient)" stroke-width="4" filter="url(#glow)"/>
  <circle cx="200" cy="200" r="14" fill="var(--accent-cyan)" filter="url(#glow)"/>

  <!-- Emblem Text -->
  <text x="200" y="350" font-family="monospace" font-size="14" fill="var(--muted-foreground)" font-weight="bold" text-anchor="middle" letter-spacing="4">
    ANTICEIL • ARTIFACT
  </text>
</svg>
</antArtifact>

Artifacts mendukung preview interaktif, inspeksi kode, serta unduh langsung.`,
      toolCalls: [],
    };
  }

  // 0. Check Aplikasi view navigation
  if (
    prompt.includes('applications') ||
    prompt.includes('activities') ||
    prompt.includes('aktivitas') ||
    prompt.includes('buka apps') ||
    prompt.includes('buka aplikasi') ||
    prompt === 'apps' ||
    prompt === 'aplikasi'
  ) {
    toolCalls.push({
      id: `call_${Date.now()}_apps`,
      type: 'function',
      function: {
        name: 'launch_application',
        arguments: JSON.stringify({
          appId: 'apps-view',
          appName: 'Aplikasi',
          mode: 'navigation',
        }),
      },
      parsedArgs: {
        appId: 'apps-view',
        appName: 'Aplikasi',
        mode: 'navigation',
      },
      status: 'pending',
    });
    return {
      replyText: 'Siap! Membuka halaman **Aplikasi** untuk Anda.',
      toolCalls,
    };
  }

  // 1. Check Launch Application intent
  if (
    prompt.includes('whiteboard') ||
    prompt.includes('jamspace') ||
    prompt.includes('papan tulis') ||
    prompt.includes('coret')
  ) {
    toolCalls.push({
      id: `call_${Date.now()}_app`,
      type: 'function',
      function: {
        name: 'launch_application',
        arguments: JSON.stringify({
          appId: 'jamspace-whiteboard',
          appName: 'Jamspace Whiteboard',
          mode: 'standalone',
        }),
      },
      parsedArgs: {
        appId: 'jamspace-whiteboard',
        appName: 'Jamspace Whiteboard',
        mode: 'standalone',
      },
      status: 'pending',
    });
    return {
      replyText: 'Baik, saya siapkan papan tulis **Jamspace Whiteboard** untuk Anda dalam mode standalone.',
      toolCalls,
    };
  }

  if (
    prompt.includes('youtube') ||
    prompt.includes('watch together') ||
    prompt.includes('nonton') ||
    prompt.includes('video')
  ) {
    toolCalls.push({
      id: `call_${Date.now()}_app`,
      type: 'function',
      function: {
        name: 'launch_application',
        arguments: JSON.stringify({
          appId: 'watch-together',
          appName: 'YouTube Watch Together',
          mode: 'standalone',
        }),
      },
      parsedArgs: {
        appId: 'watch-together',
        appName: 'YouTube Watch Together',
        mode: 'standalone',
      },
      status: 'pending',
    });
    return {
      replyText: 'Siap! Meluncurkan **YouTube Watch Together** untuk menonton video bersama.',
      toolCalls,
    };
  }

  if (prompt.includes('chess') || prompt.includes('catur')) {
    toolCalls.push({
      id: `call_${Date.now()}_app`,
      type: 'function',
      function: {
        name: 'launch_application',
        arguments: JSON.stringify({
          appId: 'anticeil-chess',
          appName: 'Anticeil Chess',
          mode: 'standalone',
        }),
      },
      parsedArgs: {
        appId: 'anticeil-chess',
        appName: 'Anticeil Chess',
        mode: 'standalone',
      },
      status: 'pending',
    });
    return {
      replyText: 'Membuka papan permainan **Anticeil Chess** sekarang.',
      toolCalls,
    };
  }

  if (
    prompt.includes('share screen') ||
    prompt.includes('berbagi layar') ||
    prompt.includes('bagi layar')
  ) {
    toolCalls.push({
      id: `call_${Date.now()}_app`,
      type: 'function',
      function: {
        name: 'launch_application',
        arguments: JSON.stringify({
          appId: 'share-screen',
          appName: 'Share Screen',
          mode: 'standalone',
        }),
      },
      parsedArgs: {
        appId: 'share-screen',
        appName: 'Share Screen',
        mode: 'standalone',
      },
      status: 'pending',
    });
    return {
      replyText: 'Menyiapkan modul **Share Screen** untuk berbagi layar.',
      toolCalls,
    };
  }

  if (
    prompt.includes('tradingview') ||
    prompt.includes('trading') ||
    prompt.includes('chart') ||
    prompt.includes('crypto')
  ) {
    toolCalls.push({
      id: `call_${Date.now()}_app`,
      type: 'function',
      function: {
        name: 'launch_application',
        arguments: JSON.stringify({
          appId: 'tradingview',
          appName: 'TradingView Charts',
          mode: 'standalone',
        }),
      },
      parsedArgs: {
        appId: 'tradingview',
        appName: 'TradingView Charts',
        mode: 'standalone',
      },
      status: 'pending',
    });
    return {
      replyText: 'Siap! Meluncurkan **TradingView Charts** dalam mode standalone.',
      toolCalls,
    };
  }

  if (
    prompt.includes('anticeil flow') ||
    prompt.includes('anticeil platform') ||
    prompt.includes('platform') ||
    prompt.includes('flow') ||
    prompt.includes('otomasi') ||
    prompt.includes('dashboard')
  ) {
    toolCalls.push({
      id: `call_${Date.now()}_app`,
      type: 'function',
      function: {
        name: 'launch_application',
        arguments: JSON.stringify({
          appId: 'anticeil-flow',
          appName: 'Anticeil Flow',
          mode: 'standalone',
        }),
      },
      parsedArgs: {
        appId: 'anticeil-flow',
        appName: 'Anticeil Flow',
        mode: 'standalone',
      },
      status: 'pending',
    });
    return {
      replyText: 'Siap! Membuka **Anticeil Flow** dengan autentikasi SSO dalam mode standalone.',
      toolCalls,
    };
  }

  // 2. Check Send Channel Message intent (e.g. "kirim pesan ke channel general di colony as: halo")
  const channelMatch =
    prompt.match(/(?:kirim|post|balas|pesan)\s+(?:ke\s+)?(?:channel|saluran\s+)?#?([a-zA-Z0-9_-]+)\s+(?:di|pada|colony\s+)?([a-zA-Z0-9_-]+)?(?:\s*:\s*|\s+bilang\s+|\s+isi\s+)(.+)/i) ||
    prompt.match(/(?:kirim|post)\s+(?:ke\s+colony\s+)?([a-zA-Z0-9_-]+)\s+(?:channel|saluran\s+)?#?([a-zA-Z0-9_-]+)(?:\s*:\s*|\s+bilang\s+|\s+isi\s+)(.+)/i);

  if (channelMatch) {
    const rawColony = channelMatch[2] || context.colonies[0]?.name || 'default';
    const rawChannel = channelMatch[1] || 'general';
    const content = channelMatch[3]?.trim() || '';

    // match against real colonies
    const matchedColony = context.colonies.find(
      (c) => c.name.toLowerCase().includes(rawColony.toLowerCase()) || rawColony.toLowerCase().includes(c.name.toLowerCase()),
    ) || context.colonies[0];

    const matchedChannel = context.channels.find(
      (ch) => ch.name.toLowerCase().includes(rawChannel.toLowerCase()) || rawChannel.toLowerCase().includes(ch.name.toLowerCase()),
    ) || { name: rawChannel };

    toolCalls.push({
      id: `call_${Date.now()}_ch`,
      type: 'function',
      function: {
        name: 'send_colony_channel_message',
        arguments: JSON.stringify({
          colonyName: matchedColony?.name || rawColony,
          channelName: matchedChannel?.name || rawChannel,
          content,
        }),
      },
      parsedArgs: {
        colonyName: matchedColony?.name || rawColony,
        channelName: matchedChannel?.name || rawChannel,
        content,
      },
      status: 'pending',
    });

    return {
      replyText: `Saya telah menyiapkan pengiriman pesan ke saluran **#${matchedChannel?.name || rawChannel}** di colony **${matchedColony?.name || rawColony}**. Silakan konfirmasi kartu di bawah ini:`,
      toolCalls,
    };
  }

  // 3. Check Send Direct Message intent (e.g. "kirim dm ke faiz halo bro", "balas pesan budi bilang lagi otw")
  const dmMatch =
    prompt.match(/(?:kirim|balas)\s+(?:dm|pesan\s+langsung|pesan)?\s*(?:ke|kepada)?\s*@?([a-zA-Z0-9_.-]+)(?:\s*:\s*|\s+bilang\s+|\s+isi\s+|\s+)(.+)/i);

  if (dmMatch) {
    const rawRecipient = dmMatch[1];
    const content = dmMatch[2]?.trim() || '';

    const matchedFriend = context.friends.find(
      (f) =>
        f.name.toLowerCase().includes(rawRecipient.toLowerCase()) ||
        f.username?.toLowerCase().includes(rawRecipient.toLowerCase()),
    );

    const recipientName = matchedFriend?.name || rawRecipient;

    toolCalls.push({
      id: `call_${Date.now()}_dm`,
      type: 'function',
      function: {
        name: 'send_direct_message',
        arguments: JSON.stringify({
          recipient: recipientName,
          content,
        }),
      },
      parsedArgs: {
        recipient: recipientName,
        content,
      },
      status: 'pending',
    });

    return {
      replyText: `Siap! Saya telah menyiapkan pesan langsung (DM) untuk **${recipientName}**. Periksa detail di bawah sebelum mengirim:`,
      toolCalls,
    };
  }

  // General conversational response
  return {
    replyText: `Halo! Saya adalah **Anticeil AI Command Center**. Anda dapat meminta saya untuk:
1. 🚀 **Membuka aplikasi**: *"Buka Jamspace Whiteboard"*, *"Nonton YouTube Watch Together"*, atau *"Main catur"*.
2. 💬 **Kirim pesan ke channel**: *"Kirim pesan ke #general di colony ${context.colonies[0]?.name || 'as'}: Halo semua!"*
3. ✉️ **Balas Direct Message**: *"Kirim DM ke ${context.friends[0]?.name || 'teman'}: Aku lagi di jalan ya"*.

Apa yang ingin Anda lakukan sekarang?`,
    toolCalls: [],
  };
}
