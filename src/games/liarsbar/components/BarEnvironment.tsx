import type React from 'react';
import { useId } from 'react';

export interface BarEnvironmentProps {
  intense?: boolean; // Revealing veya Roulette anında ışık kısılır
  shake?: boolean; // Yumruk veya silah patlamasında sarsıntı
  children: React.ReactNode;
}

export const BarEnvironment: React.FC<BarEnvironmentProps> = ({
  intense = false,
  shake = false,
  children,
}) => {
  const uid = useId().replace(/:/g, '');
  const brickPatternId = `lb-brick-${uid}`;
  const woodPatternId = `lb-wood-${uid}`;
  const beamGradId = `lb-beam-${uid}`;
  const bulbGlowId = `lb-bulb-glow-${uid}`;
  const whiskeyGradId = `lb-whiskey-${uid}`;
  const smokeGradId = `lb-smoke-${uid}`;

  return (
    <div
      data-intense={intense ? 'true' : 'false'}
      className="relative w-full overflow-hidden rounded-2xl border border-amber-900/40 bg-[#080403] text-amber-50 shadow-[0_24px_60px_rgba(0,0,0,0.92)]"
    >
      <div
        className={`relative flex min-h-full w-full flex-col ${
          shake ? 'lb-screen-shake' : ''
        }`}
      >
        {/* Katman 1: Yeraltı barı arka plan duvar dokusu, ahşap lambri ve raflar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 select-none overflow-hidden"
        >
          {/* Koyu tuğla duvar SVG dokusu */}
          <svg
            className="absolute inset-0 h-full w-full opacity-90"
            preserveAspectRatio="none"
          >
            <defs>
              <pattern
                id={brickPatternId}
                width="64"
                height="32"
                patternUnits="userSpaceOnUse"
              >
                <rect width="64" height="32" fill="#120907" />
                <rect
                  x="1"
                  y="1"
                  width="30"
                  height="14"
                  rx="1"
                  fill="#21100c"
                />
                <rect
                  x="33"
                  y="1"
                  width="30"
                  height="14"
                  rx="1"
                  fill="#1c0d0a"
                />
                <rect
                  x="-15"
                  y="17"
                  width="30"
                  height="14"
                  rx="1"
                  fill="#1e0e0b"
                />
                <rect
                  x="17"
                  y="17"
                  width="30"
                  height="14"
                  rx="1"
                  fill="#25120d"
                />
                <rect
                  x="49"
                  y="17"
                  width="30"
                  height="14"
                  rx="1"
                  fill="#1a0c09"
                />
                <path
                  d="M0 16H64M32 0V16M16 16V32M48 16V32"
                  stroke="#090403"
                  strokeWidth="1.5"
                />
              </pattern>

              <pattern
                id={woodPatternId}
                width="48"
                height="120"
                patternUnits="userSpaceOnUse"
              >
                <rect width="48" height="120" fill="#170b07" />
                <rect x="1" y="0" width="22" height="120" fill="#21110b" />
                <rect x="25" y="0" width="22" height="120" fill="#1c0e09" />
                <path
                  d="M6 0C8 32 4 72 7 120M16 0C14 44 18 82 15 120M31 0C33 38 29 78 32 120M41 0C39 48 43 86 40 120"
                  stroke="#2e180f"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                  fill="none"
                />
              </pattern>
            </defs>

            <rect width="100%" height="68%" fill={`url(#${brickPatternId})`} />
            <rect
              y="68%"
              width="100%"
              height="32%"
              fill={`url(#${woodPatternId})`}
            />
            {/* Lambri üst pervazı */}
            <rect y="67.2%" width="100%" height="4" fill="#0d0604" />
            <rect y="67.8%" width="100%" height="2" fill="#462617" opacity="0.7" />
          </svg>

          {/* Duvar derinlik ve rutubet gölgesi */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 85% 65% at 50% 35%, rgba(25, 13, 8, 0.15) 0%, rgba(10, 5, 4, 0.72) 68%, rgba(4, 2, 2, 0.94) 100%)',
            }}
          />

          {/* Silüet içki rafları ve viski şişeleri (Sol ve Sağ arka bar) */}
          <div
            className={`transition-opacity duration-500 ${
              intense ? 'opacity-25' : 'opacity-65 sm:opacity-80'
            }`}
          >
            {/* Sol raf */}
            <svg
              viewBox="0 0 220 190"
              className="absolute left-2 top-16 h-28 w-32 sm:left-6 sm:top-20 sm:h-40 sm:w-48"
              fill="none"
            >
              {/* Raf tahtaları */}
              <rect x="6" y="78" width="204" height="6" rx="1.5" fill="#130906" />
              <rect x="6" y="83" width="204" height="2" fill="#5c331c" opacity="0.45" />
              <rect x="6" y="156" width="204" height="7" rx="1.5" fill="#130906" />
              <rect x="6" y="162" width="204" height="2" fill="#5c331c" opacity="0.45" />

              {/* Üst raf şişeleri */}
              <path
                d="M28 78V48L33 41V27H41V41L46 48V78H28Z"
                fill="#0b0605"
                stroke="#78350f"
                strokeOpacity="0.45"
              />
              <rect x="31" y="54" width="12" height="14" rx="1" fill="#451a03" opacity="0.6" />
              <path
                d="M62 78V40L67 34V22H75V34L80 40V78H62Z"
                fill="#090504"
                stroke="#92400e"
                strokeOpacity="0.35"
              />
              <rect x="94" y="45" width="24" height="33" rx="3" fill="#0d0605" stroke="#b45309" strokeOpacity="0.4" />
              <rect x="102" y="34" width="8" height="11" fill="#0d0605" />
              <rect x="98" y="55" width="16" height="13" rx="1" fill="#78350f" opacity="0.45" />
              <path
                d="M136 78V49C136 42 142 38 145 35V24H153V35C156 38 162 42 162 49V78H136Z"
                fill="#0b0605"
                stroke="#78350f"
                strokeOpacity="0.4"
              />
              <path
                d="M174 78V44H194V78H174Z"
                fill="#0a0504"
                stroke="#b45309"
                strokeOpacity="0.3"
              />
              <rect x="180" y="32" width="8" height="12" fill="#0a0504" />

              {/* Alt raf şişeleri */}
              <rect x="24" y="114" width="22" height="42" rx="2" fill="#0b0504" stroke="#92400e" strokeOpacity="0.35" />
              <rect x="31" y="102" width="8" height="12" fill="#0b0504" />
              <path
                d="M64 156V122L70 112V98H78V112L84 122V156H64Z"
                fill="#0a0504"
                stroke="#b45309"
                strokeOpacity="0.4"
              />
              <rect x="68" y="130" width="12" height="15" fill="#78350f" opacity="0.4" />
              <path
                d="M106 156V124C106 116 116 112 120 112C124 112 134 116 134 124V156H106Z"
                fill="#0c0605"
                stroke="#92400e"
                strokeOpacity="0.35"
              />
              <rect x="116" y="101" width="8" height="11" fill="#0c0605" />
              <rect x="154" y="118" width="20" height="38" rx="2" fill="#090504" stroke="#78350f" strokeOpacity="0.35" />
              <rect x="160" y="106" width="8" height="12" fill="#090504" />
            </svg>

            {/* Sağ raf */}
            <svg
              viewBox="0 0 220 190"
              className="absolute right-2 top-16 h-28 w-32 sm:right-6 sm:top-20 sm:h-40 sm:w-48"
              fill="none"
            >
              <rect x="10" y="78" width="204" height="6" rx="1.5" fill="#130906" />
              <rect x="10" y="83" width="204" height="2" fill="#5c331c" opacity="0.45" />
              <rect x="10" y="156" width="204" height="7" rx="1.5" fill="#130906" />
              <rect x="10" y="162" width="204" height="2" fill="#5c331c" opacity="0.45" />

              <path
                d="M26 78V42L32 34V22H40V34L46 42V78H26Z"
                fill="#0b0605"
                stroke="#b45309"
                strokeOpacity="0.38"
              />
              <rect x="64" y="42" width="24" height="36" rx="3" fill="#0c0605" stroke="#78350f" strokeOpacity="0.4" />
              <rect x="72" y="30" width="8" height="12" fill="#0c0605" />
              <rect x="69" y="53" width="14" height="13" fill="#92400e" opacity="0.42" />
              <path
                d="M108 78V48C108 42 115 38 118 35V24H126V35C129 38 136 42 136 48V78H108Z"
                fill="#090504"
                stroke="#92400e"
                strokeOpacity="0.35"
              />
              <path
                d="M154 78V45H176V78H154Z"
                fill="#0d0605"
                stroke="#b45309"
                strokeOpacity="0.38"
              />
              <rect x="161" y="33" width="8" height="12" fill="#0d0605" />

              <rect x="34" y="116" width="22" height="40" rx="2" fill="#0a0504" stroke="#78350f" strokeOpacity="0.35" />
              <rect x="41" y="104" width="8" height="12" fill="#0a0504" />
              <path
                d="M78 156V124L84 114V100H92V114L98 124V156H78Z"
                fill="#0b0605"
                stroke="#92400e"
                strokeOpacity="0.4"
              />
              <rect x="122" y="118" width="24" height="38" rx="3" fill="#0c0605" stroke="#b45309" strokeOpacity="0.38" />
              <rect x="130" y="106" width="8" height="12" fill="#0c0605" />
              <path
                d="M164 156V126C164 119 170 115 174 114V102H182V114C186 115 192 119 192 126V156H164Z"
                fill="#0a0504"
                stroke="#78350f"
                strokeOpacity="0.35"
              />
            </svg>
          </div>

          {/* Arka duvarda hafif titreyen "LIAR'S BAR" neon tabelası */}
          <div
            className={`absolute left-1/2 top-11 -translate-x-1/2 transition-opacity duration-500 sm:top-12 ${
              intense ? 'opacity-35' : 'opacity-90'
            }`}
          >
            <div className="lb-neon-flicker relative rounded-lg border border-rose-500/45 bg-[#120507]/80 px-4 py-1.5 shadow-[0_0_24px_rgba(244,63,94,0.32),inset_0_0_14px_rgba(244,63,94,0.18)] backdrop-blur-[1px] sm:px-6 sm:py-2">
              <div className="pointer-events-none absolute -top-3 left-1/2 h-3 w-0.5 -translate-x-1/2 bg-stone-800" />
              <span
                className="block whitespace-nowrap font-serif text-xs font-black tracking-[0.28em] text-rose-300 sm:text-sm sm:tracking-[0.34em]"
                style={{
                  textShadow:
                    '0 0 6px rgba(251, 113, 133, 0.95), 0 0 16px rgba(225, 29, 72, 0.8), 0 0 28px rgba(245, 158, 11, 0.45)',
                }}
              >
                LIAR&apos;S BAR
              </span>
            </div>
          </div>

          {/* Üstten sarkan sıcak Edison ampul + dramatik konik ışık huzmesi */}
          <svg
            viewBox="0 0 800 560"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            <defs>
              <linearGradient id={beamGradId} x1="0.5" y1="0" x2="0.5" y2="1">
                <stop
                  offset="0%"
                  stopColor="#fde68a"
                  stopOpacity={intense ? 0.34 : 0.24}
                />
                <stop
                  offset="38%"
                  stopColor="#f59e0b"
                  stopOpacity={intense ? 0.16 : 0.11}
                />
                <stop
                  offset="78%"
                  stopColor="#b45309"
                  stopOpacity={intense ? 0.06 : 0.04}
                />
                <stop offset="100%" stopColor="#080403" stopOpacity="0" />
              </linearGradient>

              <radialGradient id={bulbGlowId} cx="0.5" cy="0.5" r="0.5">
                <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.95" />
                <stop offset="30%" stopColor="#f59e0b" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Konik ışık huzmesi */}
            <polygon
              points={
                intense
                  ? '386,54 414,54 620,560 180,560'
                  : '384,54 416,54 710,560 90,560'
              }
              fill={`url(#${beamGradId})`}
              className="transition-all duration-500"
            />

            {/* Ampul etrafındaki sıcak halo */}
            <circle cx="400" cy="48" r="78" fill={`url(#${bulbGlowId})`} />
          </svg>

          {/* Keskin ölçekli Edison ampul ve duy */}
          <svg
            viewBox="0 0 80 96"
            className="absolute left-1/2 top-0 h-14 w-12 -translate-x-1/2 sm:h-16 sm:w-14"
            fill="none"
          >
            {/* Kablo */}
            <line
              x1="40"
              y1="0"
              x2="40"
              y2="24"
              stroke="#1c1917"
              strokeWidth="3"
            />
            {/* Pirinç duy */}
            <rect x="33" y="22" width="14" height="12" rx="2" fill="#451a03" />
            <rect x="34" y="24" width="12" height="3" fill="#b45309" opacity="0.7" />
            <rect x="34" y="29" width="12" height="2" fill="#92400e" opacity="0.75" />
            {/* Cam ampul */}
            <path
              d="M34 34C27 38 25 46 28 54C30 60 33 65 40 65C47 65 50 60 52 54C55 46 53 38 46 34H34Z"
              fill="#fbbf24"
              fillOpacity="0.22"
              stroke="#fde68a"
              strokeOpacity="0.75"
              strokeWidth="1.2"
            />
            {/* Parlayan flaman */}
            <path
              d="M36 39V48L38 45L40 49L42 45L44 48V39"
              stroke="#fef3c7"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="40" cy="48" r="5" fill="#fde047" fillOpacity="0.4" />
          </svg>

          {/* Masa köşesi: Sol alt kehribar viski bardağı (buz küplü) */}
          <svg
            viewBox="0 0 110 110"
            className={`absolute bottom-1 left-1 h-16 w-16 origin-bottom-left transition-opacity duration-500 sm:bottom-3 sm:left-4 sm:h-24 sm:w-24 ${
              intense ? 'opacity-40' : 'opacity-75 sm:opacity-95'
            }`}
            fill="none"
          >
            <defs>
              <linearGradient id={whiskeyGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.88" />
                <stop offset="65%" stopColor="#b45309" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#78350f" stopOpacity="0.96" />
              </linearGradient>
            </defs>

            {/* Yıpranmış deri bardak altlığı */}
            <ellipse
              cx="55"
              cy="91"
              rx="38"
              ry="10"
              fill="#1c0d07"
              stroke="#5c331c"
              strokeOpacity="0.65"
              strokeWidth="1.2"
            />
            {/* Bardak gövdesi */}
            <path
              d="M30 34L35 84C35 89 44 92 55 92C66 92 75 89 75 84L80 34H30Z"
              fill="#fef3c7"
              fillOpacity="0.08"
              stroke="#fde68a"
              strokeOpacity="0.42"
              strokeWidth="1.5"
            />
            {/* Kehribar viski */}
            <path
              d="M33 54L36 82C36 86 44 89 55 89C66 89 74 86 74 82L77 54H33Z"
              fill={`url(#${whiskeyGradId})`}
            />
            {/* Buz küpleri */}
            <rect
              x="40"
              y="47"
              width="14"
              height="13"
              rx="2"
              transform="rotate(-12 40 47)"
              fill="#fef9c3"
              fillOpacity="0.42"
              stroke="#fffbeb"
              strokeOpacity="0.55"
            />
            <rect
              x="54"
              y="50"
              width="13"
              height="12"
              rx="2"
              transform="rotate(14 54 50)"
              fill="#fde68a"
              fillOpacity="0.35"
              stroke="#fffbeb"
              strokeOpacity="0.5"
            />
            {/* Sıvı yüzeyi ve cam ağzı parıltısı */}
            <ellipse
              cx="55"
              cy="54"
              rx="22"
              ry="4.5"
              fill="#fbbf24"
              fillOpacity="0.36"
            />
            <ellipse
              cx="55"
              cy="34"
              rx="25"
              ry="5"
              fill="none"
              stroke="#fef3c7"
              strokeOpacity="0.55"
              strokeWidth="1.4"
            />
            {/* Kalın cam taban yansıması */}
            <path
              d="M37 82C42 86 68 86 73 82"
              stroke="#fde68a"
              strokeOpacity="0.35"
              strokeWidth="2"
            />
          </svg>

          {/* Masa köşesi: Sağ alt tüten puro/sigara küllüğü */}
          <svg
            viewBox="0 0 130 120"
            className={`absolute bottom-1 right-1 h-16 w-20 origin-bottom-right transition-opacity duration-500 sm:bottom-3 sm:right-4 sm:h-24 sm:w-28 ${
              intense ? 'opacity-45' : 'opacity-75 sm:opacity-95'
            }`}
            fill="none"
          >
            <defs>
              <linearGradient id={smokeGradId} x1="0.5" y1="1" x2="0.5" y2="0">
                <stop offset="0%" stopColor="#d6d3d1" stopOpacity="0.45" />
                <stop offset="55%" stopColor="#a8a29e" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#78716c" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Yükselen duman kıvrımları */}
            <path
              d="M41 68C34 55 48 45 40 31C35 22 44 12 38 4"
              stroke={`url(#${smokeGradId})`}
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M45 67C52 54 41 44 49 30C53 22 47 13 52 5"
              stroke={`url(#${smokeGradId})`}
              strokeWidth="2"
              strokeLinecap="round"
            />

            {/* Ağır pirinç/demir küllük */}
            <ellipse cx="74" cy="96" rx="34" ry="12" fill="#090504" opacity="0.7" />
            <path
              d="M42 82C42 75 56 70 74 70C92 70 106 75 106 82V90C106 97 92 102 74 102C56 102 42 97 42 90V82Z"
              fill="#292524"
              stroke="#78350f"
              strokeOpacity="0.6"
              strokeWidth="1.3"
            />
            <ellipse
              cx="74"
              cy="82"
              rx="28"
              ry="8"
              fill="#141110"
              stroke="#a16207"
              strokeOpacity="0.45"
              strokeWidth="1"
            />
            {/* Kül birikintisi */}
            <ellipse cx="66" cy="84" rx="10" ry="3" fill="#57534e" opacity="0.55" />

            {/* Puro / sigara gövdesi */}
            <g transform="rotate(-18 68 78)">
              <rect
                x="39"
                y="72"
                width="42"
                height="7"
                rx="2"
                fill="#5c3317"
                stroke="#271206"
                strokeWidth="0.8"
              />
              {/* Altın puro bandı */}
              <rect x="64" y="72" width="6" height="7" fill="#d97706" opacity="0.85" />
              {/* Kül ucu ve yanan köz */}
              <rect x="34" y="72" width="6" height="7" rx="1.5" fill="#78716c" />
              <circle cx="35" cy="75.5" r="2.6" fill="#f97316" />
              <circle cx="35" cy="75.5" r="1.3" fill="#fef08a" />
            </g>
          </svg>

          {/* Intense (Revealing / Roulette) anında kenarları karartan odak spot ışığı */}
          <div
            className={`absolute inset-0 transition-opacity duration-500 ${
              intense ? 'opacity-100' : 'opacity-45'
            }`}
            style={{
              background: intense
                ? 'radial-gradient(circle at 50% 52%, rgba(0, 0, 0, 0) 24%, rgba(6, 3, 2, 0.58) 58%, rgba(2, 1, 1, 0.94) 100%)'
                : 'radial-gradient(circle at 50% 50%, rgba(0, 0, 0, 0) 44%, rgba(5, 2, 2, 0.55) 82%, rgba(3, 1, 1, 0.82) 100%)',
            }}
          />
        </div>

        {/* Katman 2: Masa oyun içeriği (Temiz ve taşmasız taşıyıcı) */}
        <div className="relative z-10 flex w-full flex-1 flex-col">
          {children}
        </div>
      </div>
    </div>
  );
};

export default BarEnvironment;
