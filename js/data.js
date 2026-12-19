export const GITHUB_USERNAME = 'Nurmuhammad-Xusanov';

export const PROFILE = {
  name: 'Nurmukhammad Khusanov',
  handle: 'nurmuhammad@arch',
  role: 'Embedded & Linux Systems Developer',
  age: '17 y/o (Fall 2027 CS/CE Aspirant)',
  location: 'Gulistan, Syrdarya, Uzbekistan',
  experience: '4+ Years Low-Level & Full-Stack',
  githubUrl: 'https://github.com/Nurmuhammad-Xusanov',
  english: 'IELTS Academic 7.0 (L: 8.5 | R: 7.0)',
  stack: 'C, C++, Python, Lua, Bash, TypeScript, Laravel 12',
  hardware: 'STM32, ESP32, AVR/Arduino, nRF24L01 RF, CAN/OBD-II',
  env: 'Arch Linux (Omarchy) + Hyprland',
  status: 'Open for CS/CE 2027 & Engineering Collabs',
  achievements: [
    '3rd Place (Bronze) — Uzbekistan National Robotics Competition',
    '5x Regional Champion — Syrdarya Robotics & Tech Championship',
    'IELTS Academic 7.0 (CEFR C1 — Listening 8.5, Reading 7.0)',
    'Certified AI Competency — Five Million AI Leaders Initiative'
  ],
  contacts: [
    { key: 'github',   label: 'github.com/Nurmuhammad-Xusanov', href: 'https://github.com/Nurmuhammad-Xusanov', copy: 'https://github.com/Nurmuhammad-Xusanov' },
    { key: 'telegram', label: '@nismo_xn',                      href: 'https://t.me/nismo_xn',                  copy: '@nismo_xn' },
    { key: 'email',    label: 'nursherzil@gmail.com',           href: 'mailto:nursherzil@gmail.com',            copy: 'nursherzil@gmail.com' },
    { key: 'linkedin', label: 'linkedin.com/in/nurmuhammad',    href: 'https://www.linkedin.com/in/nurmuhammad-xusanov-11165a377/', copy: 'https://www.linkedin.com/in/nurmuhammad-xusanov-11165a377/' },
    { key: 'x',        label: '@NurmuhammadXus1',               href: 'https://x.com/NurmuhammadXus1',          copy: '@NurmuhammadXus1' },
    { key: 'discord',  label: 'discord/nismo',                  href: 'https://discord.com/users/957277731782012968', copy: '957277731782012968' }
  ]
};

export const ARCH_ASCII = `                   -\`
                  .o+\`
                 \`ooo/
                \`+oooo:
               \`+oooooo:
               -+oooooo+:
             \`/:-:++oooo+:
            \`/++++/+++++++:
           \`/++++++++++++++:
          \`/+++ooooooooooooo/\`
         ./ooosssso++osssssso+\`
        .oossssso-\`\`\`\`/ossssss+\`
       -osssssso.      :ssssssso.
      :osssssss/        osssso+++.
     /ossssssss/        +ssssooo/-
   \`/ossssso+/:-        -:/+osssso+-
  \`+sso+:-\`                 \`.-/+oso:
 \`++:.                           \`-/+/
 .\`                                 \`/`;

/**
 * Curated metadata for featured repositories.
 * Merged live with GitHub REST API data (stars, language, pushed_at, new repos).
 */
export const FEATURED_PROJECTS = {
  'steerduino': {
    featured: true,
    category: 'embedded',
    tagline: 'Force-feedback & steering telemetry controller (PXN V10 Ultra)',
    telemetryMode: 'ffb',
    telemetryLabel: 'PXN-V10 TELEMETRY // 500Hz SERIAL BUS',
    stack: ['C++', 'Python', 'Arduino', 'UART', 'uinput'],
    highlights: [
      'Interfaced Arduino microcontroller with PXN V10 Ultra wheel for low-latency steering telemetry.',
      'Implemented real-time serial protocol decoding and Linux/host input event mapping.',
      'Closed-loop force-feedback telemetry pipeline with deterministic packet framing.'
    ],
    diagram: `[PXN V10 Wheel] ──► [Arduino MCU] ──UART 115200──► [Python Decoder]
                          │                               │
                     [Hall/Torque]                  [uinput / Sim]
                     [ADC 10-bit ]                  [Telemetry UI]`
  },
  'M86-tool': {
    featured: true,
    category: 'embedded',
    tagline: 'Automotive ECU diagnostics & UDS flashing utility',
    telemetryMode: 'uds',
    telemetryLabel: 'CAN-BUS 500kbps // OBD-II & UDS 0x7E0',
    stack: ['Python', 'OBD-II', 'UDS', 'CAN-Bus', 'ECU'],
    highlights: [
      'Automotive diagnostic and flashing tool targeting M86 vehicle control units.',
      'Implements UDS diagnostic session control, memory read/write & security access flows.',
      'Built for deterministic frame timing and checksum validation over automotive buses.'
    ],
    diagram: `[Host CLI (Python)] ──► [OBD-II / J2534] ──CAN 500k──► [M86 ECU]
         │                                                 │
   [UDS Dispatcher]                                [Flash / EEPROM]`
  },
  'automotive-ecu-binary-analysis-notes': {
    featured: true,
    category: 'embedded',
    tagline: 'Bare-metal firmware static analysis & TriCore ISA research',
    telemetryMode: 'hex',
    telemetryLabel: 'TRICORE FLASH // VECTOR TABLE SCAN',
    stack: ['TriCore ISA', 'Reverse Engineering', 'UDS', 'Binary Analysis'],
    highlights: [
      'Technical methodology for bare-metal automotive firmware static analysis and memory mapping.',
      'Documented vector table heuristics, flash segmentation, and calibration axis descriptors.',
      'Detailed UDS dispatcher tables and CRC/integrity checksum verification routines.'
    ],
    diagram: `0x80000000 ┌─[ Boot / Vector Table ]─┐
0x80040000 ├─[ UDS Service Dispatch ]┤──► Calibration Maps
0x80100000 └─[ Checksum / Integrity ]┘`
  },
  'dotfiles': {
    featured: true,
    category: 'linux',
    tagline: 'Arch Linux + Hyprland architecture, WMI hooks & Vantablack/White themes',
    telemetryMode: 'hypr',
    telemetryLabel: 'WAYLAND COMPOSITOR // 120Hz FRAME TIME',
    stack: ['Lua', 'Python', 'GTK3', 'QML', 'Hyprland', 'Wayland'],
    highlights: [
      'Built native Python/GTK3 display utilities supporting multi-monitor negotiation & OLED 10-bit pipelines.',
      'Integrated Linux kernel WMI event listeners (hp_wmi) for automatic convertible tablet/stylus switching.',
      'Designed synchronized Vantablack (#000000) & White (#FFFFFF) monochrome themes with PAM Face ID.'
    ],
    diagram: `[Linux Kernel hp_wmi] ──► [Event Daemon] ──► [Hyprland IPC]
                                                   │
  [Vantablack / White] ◄── [GTK3 Display Mgr] ◄────┘`
  },
  'esp32-multitool': {
    featured: true,
    category: 'embedded',
    tagline: 'ESP32-WROOM-32 2.4GHz RF MultiTool & spectrum analyzer on OLED',
    telemetryMode: 'rf',
    telemetryLabel: '2.400–2.483 GHz // SPECTRUM ANALYZER',
    stack: ['C++', 'ESP32', 'nRF24L01', 'SPI', 'SSD1306 OLED'],
    highlights: [
      'Compact 2.4 GHz RF analysis toolkit running on ESP32-WROOM-32 with SSD1306 OLED UI.',
      'Real-time 2.4 GHz channel energy scanner and nRF24 transceiver diagnostics over SPI.',
      'Hardware button-driven monochrome interface optimized for low-power field testing.'
    ],
    diagram: `[nRF24L01+ PA/LNA] ──SPI──► [ESP32-WROOM-32] ──I2C──► [SSD1306 OLED]
                                   │
                            [2.4GHz WiFi/RF]`
  },
  'nrf24l01_remote': {
    featured: true,
    category: 'embedded',
    tagline: 'Low-latency 2.4 GHz RF transceiver firmware',
    telemetryMode: 'rf',
    telemetryLabel: 'nRF24L01+ 2Mbps // PACKET RTT < 2ms',
    stack: ['C++', 'AVR', 'nRF24L01', 'SPI', 'PlatformIO'],
    highlights: [
      'Deterministic 2.4 GHz wireless control link using nRF24L01+ hardware auto-ack packets.',
      'Compact binary payload packing for minimal air-time and resilient failsafe recovery.'
    ],
    diagram: `[Joystick / ADC] ──► [MCU TX] ──2.4GHz RF──► [MCU RX] ──► [PWM/Servo]`
  },
  'oled-scuba-cat': {
    featured: true,
    category: 'embedded',
    tagline: 'ESP32-S3 + SSD1306 OLED frame-buffered animation & NTP clock',
    telemetryMode: 'oled',
    telemetryLabel: 'SSD1306 128x64 I2C // 60FPS BITMAP',
    stack: ['C', 'ESP32-S3', 'SSD1306', 'I2C', 'NTP'],
    highlights: [
      'Pure C firmware driving 128x64 monochrome OLED animations synchronized with Wi-Fi NTP time.',
      'Zero-flicker framebuffer blitting over high-speed I2C bus.'
    ],
    diagram: `[Wi-Fi NTP] ──► [ESP32-S3 (C)] ──I2C 400kHz──► [128x64 OLED]`
  },
  'UstaTop': {
    featured: true,
    category: 'fullstack',
    tagline: 'Full-stack on-demand craftsman marketplace (Laravel 12, PostgreSQL)',
    telemetryMode: 'net',
    telemetryLabel: 'LARAVEL 12 + POSTGRES // API LATENCY',
    stack: ['Laravel 12', 'PHP', 'PostgreSQL', 'Blade', 'Tailwind CSS'],
    highlights: [
      'End-to-end service marketplace connecting homeowners with verified local technicians.',
      'Relational PostgreSQL schema for service matching, scheduling, reviews, and order tracking.'
    ],
    diagram: `[Blade + Tailwind] ──HTTPS──► [Laravel 12 Core] ──SQL──► [PostgreSQL]`
  },
  'desk-buddy-upgraded': {
    featured: true,
    category: 'embedded',
    tagline: 'ESP32 OLED desk companion with expressive state machine',
    telemetryMode: 'oled',
    telemetryLabel: 'ESP32 STATE MACHINE // OLED UI',
    stack: ['C++', 'ESP32', 'OLED', 'Sensors'],
    highlights: [
      'Interactive ESP32 hardware desk companion with animated monochrome expressions and sensor triggers.',
      'Modular non-blocking loop architecture for smooth animations and peripheral polling.'
    ],
    diagram: `[Touch / Sensors] ──► [ESP32 FSM] ──I2C──► [OLED Display]`
  },
  'pdfreader': {
    featured: true,
    category: 'linux',
    tagline: 'Fast native desktop PDF reader optimized for touch & Hyprland',
    telemetryMode: 'hypr',
    telemetryLabel: 'GTK/QT RENDERER // TOUCH GESTURES',
    stack: ['Python', 'GTK/Qt', 'Linux', 'Wayland'],
    highlights: [
      'Lightweight document reader built for fast cold-start and minimalist reading modes.',
      'Optimized for 2-in-1 convertible touchscreen gestures on Arch Linux.'
    ],
    diagram: `[PDF Stream] ──► [Page Tile Cache] ──► [Touch Gesture Viewport]`
  },
  'focus-timer-cli': {
    featured: false,
    category: 'linux',
    tagline: 'Minimalist Pomodoro & deep-work timer written in pure C',
    telemetryMode: 'hypr',
    telemetryLabel: 'POSIX C BINARY // < 1MB RSS',
    stack: ['C', 'POSIX', 'CLI'],
    highlights: [
      'Zero-dependency terminal focus timer written in C for Arch Linux workflows.'
    ],
    diagram: `[POSIX Clock] ──► [C Event Loop] ──► [ANSI TTY Render]`
  }
};

/**
 * Fallback repository snapshot so first paint is 0ms even offline or rate-limited.
 */
export const FALLBACK_USER = {
  login: GITHUB_USERNAME,
  name: 'Nurmukhammad Khusanov',
  public_repos: 29,
  followers: 3,
  following: 1,
  location: 'Syrdarya, Gulistan',
  updated_at: '2026-12-19T18:27:36Z'
};

export const FALLBACK_REPOS = [
  { name: 'steerduino', language: 'Python', stargazers_count: 1, pushed_at: '2026-06-25T00:00:00Z', description: 'Python and arduino based pxn v10 ultra steering wheel using project', html_url: 'https://github.com/Nurmuhammad-Xusanov/steerduino', homepage: '' },
  { name: 'M86-tool', language: 'Python', stargazers_count: 0, pushed_at: '2026-10-17T00:00:00Z', description: 'Automotive ECU diagnostic and flashing utility supporting OBD-II and UDS', html_url: 'https://github.com/Nurmuhammad-Xusanov/M86-tool', homepage: '' },
  { name: 'automotive-ecu-binary-analysis-notes', language: 'Markdown', stargazers_count: 0, pushed_at: '2026-11-21T00:00:00Z', description: 'Technical notes and methodology on automotive ECU firmware static analysis, memory mapping, and embedded protocol reverse engineering', html_url: 'https://github.com/Nurmuhammad-Xusanov/automotive-ecu-binary-analysis-notes', homepage: '' },
  { name: 'dotfiles', language: 'QML', stargazers_count: 0, pushed_at: '2026-11-21T00:00:00Z', description: 'Arch Linux + Hyprland environment: Lua architecture, Howdy Face ID PAM biometric integration, convertible hardware hooks & Vantablack/White themes', html_url: 'https://github.com/Nurmuhammad-Xusanov/dotfiles', homepage: '' },
  { name: 'esp32-multitool', language: 'C++', stargazers_count: 0, pushed_at: '2026-12-08T00:00:00Z', description: 'ESP32-WROOM-32 2.4GHz MultiTool — RF spectrum analyzer & nRF24 on an OLED.', html_url: 'https://github.com/Nurmuhammad-Xusanov/esp32-multitool', homepage: '' },
  { name: 'oled-scuba-cat', language: 'C', stargazers_count: 0, pushed_at: '2026-12-13T00:00:00Z', description: 'ESP32-S3 + SSD1306 OLED: scuba cat animation and NTP clock', html_url: 'https://github.com/Nurmuhammad-Xusanov/oled-scuba-cat', homepage: '' },
  { name: 'nrf24l01_remote', language: 'C++', stargazers_count: 0, pushed_at: '2026-06-07T00:00:00Z', description: 'Low-latency 2.4 GHz RF transceiver firmware', html_url: 'https://github.com/Nurmuhammad-Xusanov/nrf24l01_remote', homepage: '' },
  { name: 'UstaTop', language: 'Blade', stargazers_count: 0, pushed_at: '2026-11-22T00:00:00Z', description: 'Full-stack on-demand craftsman & technician service marketplace built with Laravel 12, Blade, Tailwind CSS & PostgreSQL', html_url: 'https://github.com/Nurmuhammad-Xusanov/UstaTop', homepage: '' },
  { name: 'desk-buddy-upgraded', language: 'C++', stargazers_count: 0, pushed_at: '2026-05-25T00:00:00Z', description: 'ESP32 OLED desk companion', html_url: 'https://github.com/Nurmuhammad-Xusanov/desk-buddy-upgraded', homepage: '' },
  { name: 'pdfreader', language: 'Python', stargazers_count: 0, pushed_at: '2026-10-20T00:00:00Z', description: 'Fast native desktop document utility optimized for touchscreen gestures', html_url: 'https://github.com/Nurmuhammad-Xusanov/pdfreader', homepage: '' },
  { name: 'focus-timer-cli', language: 'C', stargazers_count: 0, pushed_at: '2026-02-05T00:00:00Z', description: 'Minimalist C CLI focus timer', html_url: 'https://github.com/Nurmuhammad-Xusanov/focus-timer-cli', homepage: '' },
  { name: 'eclipse-core', language: 'Python', stargazers_count: 1, pushed_at: '2026-02-09T00:00:00Z', description: 'Telegram bot for downloading media without ads', html_url: 'https://github.com/Nurmuhammad-Xusanov/eclipse-core', homepage: '' },
  { name: 'Twitter-clone-x', language: 'TypeScript', stargazers_count: 0, pushed_at: '2026-02-11T00:00:00Z', description: 'Twitter clone using Next.js', html_url: 'https://github.com/Nurmuhammad-Xusanov/Twitter-clone-x', homepage: 'https://twitter-clone-x-three.vercel.app' },
  { name: 'hyprland-conf', language: 'Shell', stargazers_count: 0, pushed_at: '2026-06-20T00:00:00Z', description: 'Custom Omarchy & Hyprland configuration files', html_url: 'https://github.com/Nurmuhammad-Xusanov/hyprland-conf', homepage: '' }
];
