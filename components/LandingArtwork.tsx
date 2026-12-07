import React, { useRef, useState, useCallback } from 'react';

const DEFAULT_OFFSET = { x: 0, y: 0, hovered: false };

function useParallaxTilt() {
  const ref = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(DEFAULT_OFFSET);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    setOffset({
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
      hovered: true,
    });
  }, []);

  const handleMouseEnter = useCallback(() => {
    setOffset((prev) => ({ ...prev, hovered: true }));
  }, []);

  const handleMouseLeave = useCallback(() => {
    setOffset(DEFAULT_OFFSET);
  }, []);

  return { ref, offset, handleMouseMove, handleMouseEnter, handleMouseLeave };
}

export const PaintbrushIllustration: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { ref, offset, handleMouseMove, handleMouseEnter, handleMouseLeave } = useParallaxTilt();
  const [popped, setPopped] = useState(false);

  const rotZ = offset.hovered ? -offset.y * 7 + offset.x * 4 : 0;
  const rotX = offset.hovered ? -offset.y * 12 : 0;
  const rotY = offset.hovered ? offset.x * 14 : 0;
  const transX = offset.hovered ? offset.x * 12 + 8 : 0;
  const transY = offset.hovered ? offset.y * 10 : 0;
  const scale = popped ? 1.08 : offset.hovered ? 1.04 : 1;
  const tipRot = offset.hovered ? offset.x * 6 - offset.y * 5 : 0;

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={() => {
        setPopped(true);
        setTimeout(() => setPopped(false), 260);
      }}
      className={`cursor-pointer select-none ${className}`}
      style={{ perspective: '900px', transformStyle: 'preserve-3d' }}
      aria-hidden="true"
    >
      <div
        className="transition-transform duration-200 ease-out will-change-transform origin-top-left"
        style={{
          transform: `translate3d(${transX}px, ${transY}px, 0) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${rotZ}deg) scale(${scale})`,
        }}
      >
        <svg
          viewBox="0 0 320 340"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-auto overflow-visible drop-shadow-[0_24px_26px_rgba(0,0,0,0.18)]"
        >
          <defs>
            <linearGradient id="brushHandleGrad" x1="20" y1="65" x2="88" y2="12" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#006A31" />
              <stop offset="35%" stopColor="#009E49" />
              <stop offset="68%" stopColor="#12C462" />
              <stop offset="88%" stopColor="#00A64E" />
              <stop offset="100%" stopColor="#007A39" />
            </linearGradient>
            <linearGradient id="brushHighlight" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#8BFFB8" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#8BFFB8" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="brushCollarGrad" x1="125" y1="185" x2="178" y2="138" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#005B29" />
              <stop offset="45%" stopColor="#048E46" />
              <stop offset="80%" stopColor="#17B861" />
              <stop offset="100%" stopColor="#006E34" />
            </linearGradient>
            <radialGradient id="bristleGrad" cx="42%" cy="32%" r="68%" fx="38%" fy="28%">
              <stop offset="0%" stopColor="#FFFBE4" />
              <stop offset="48%" stopColor="#F3E6B4" />
              <stop offset="82%" stopColor="#DFCE8F" />
              <stop offset="100%" stopColor="#C4B06C" />
            </radialGradient>
            <filter id="brushTipShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="4" dy="10" stdDeviation="8" floodColor="#000000" floodOpacity="0.16" />
            </filter>
          </defs>

          <g transform="rotate(42 60 60)">
            <rect x="-90" y="26" width="265" height="48" rx="24" fill="url(#brushHandleGrad)" />
            <rect x="-80" y="33" width="240" height="10" rx="5" fill="url(#brushHighlight)" />
            <rect x="148" y="23" width="34" height="54" rx="14" fill="url(#brushCollarGrad)" />
            <rect x="153" y="30" width="18" height="8" rx="4" fill="#8BFFB8" fillOpacity="0.32" />
          </g>

          <g
            filter="url(#brushTipShadow)"
            style={{
              transformOrigin: '160px 175px',
              transform: `rotate(${tipRot}deg)`,
              transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <path
              d="M150 176
                 C142 192, 144 218, 162 238
                 C182 260, 218 273, 254 275
                 C262 276, 266 271, 259 266
                 C243 255, 232 236, 224 214
                 C216 191, 200 175, 179 166
                 C166 161, 155 166, 150 176 Z"
              fill="url(#bristleGrad)"
            />
            <path
              d="M166 177 C176 177, 193 189, 202 209 C207 220, 213 231, 220 240 C205 227, 191 215, 176 203 C165 194, 161 184, 166 177 Z"
              fill="#FFFFFF"
              fillOpacity="0.45"
            />
          </g>
        </svg>
      </div>
    </div>
  );
};

export const EaselIllustration: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { ref, offset, handleMouseMove, handleMouseEnter, handleMouseLeave } = useParallaxTilt();
  const [popped, setPopped] = useState(false);

  const rotX = offset.hovered ? -offset.y * 11 : 0;
  const rotY = offset.hovered ? offset.x * 14 : 0;
  const transX = offset.hovered ? offset.x * 8 : 0;
  const transY = offset.hovered ? offset.y * 6 - 7 : 0;
  const scale = popped ? 1.07 : offset.hovered ? 1.035 : 1;
  const blobX = offset.hovered ? offset.x * 5 : 0;
  const blobY = offset.hovered ? offset.y * 4 : 0;

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={() => {
        setPopped(true);
        setTimeout(() => setPopped(false), 260);
      }}
      className={`cursor-pointer select-none ${className}`}
      style={{ perspective: '950px', transformStyle: 'preserve-3d' }}
      aria-hidden="true"
    >
      <div
        className="transition-transform duration-200 ease-out will-change-transform origin-bottom"
        style={{
          transform: `translate3d(${transX}px, ${transY}px, 0) rotateX(${rotX}deg) rotateY(${rotY}deg) scale(${scale})`,
        }}
      >
        <svg
          viewBox="0 0 320 360"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-auto overflow-visible"
        >
          <defs>
            <linearGradient id="woodFrontGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E18E67" />
              <stop offset="55%" stopColor="#CE744E" />
              <stop offset="100%" stopColor="#B55B37" />
            </linearGradient>
            <linearGradient id="woodDarkGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C16741" />
              <stop offset="100%" stopColor="#9D4A29" />
            </linearGradient>
            <linearGradient id="canvasFrontGrad" x1="40" y1="55" x2="240" y2="250" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="65%" stopColor="#F4F3F1" />
              <stop offset="100%" stopColor="#E7E5E2" />
            </linearGradient>
            <linearGradient id="canvasDepthGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#DCDAD7" />
              <stop offset="100%" stopColor="#C5C2BE" />
            </linearGradient>
            <radialGradient id="blobYellowGrad" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFE17D" />
              <stop offset="60%" stopColor="#F3C346" />
              <stop offset="100%" stopColor="#D69E1F" />
            </radialGradient>
            <radialGradient id="blobCoralGrad" cx="35%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#FF9D7D" />
              <stop offset="58%" stopColor="#F37752" />
              <stop offset="100%" stopColor="#D6512D" />
            </radialGradient>
            <radialGradient id="blobBlueGrad" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#85BEFF" />
              <stop offset="60%" stopColor="#5697E6" />
              <stop offset="100%" stopColor="#3470C0" />
            </radialGradient>
            <radialGradient id="blobGreenGrad" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#8CE27C" />
              <stop offset="60%" stopColor="#60BE51" />
              <stop offset="100%" stopColor="#3B9330" />
            </radialGradient>
            <filter id="easelDropShadow" x="-20%" y="-15%" width="145%" height="145%">
              <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#191513" floodOpacity="0.16" />
            </filter>
            <filter id="blobShadow" x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="1" dy="4" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.22" />
            </filter>
          </defs>

          <ellipse
            cx="166"
            cy="342"
            rx="72"
            ry="12"
            fill="#000000"
            fillOpacity={offset.hovered ? 0.14 : 0.19}
            style={{
              transform: `translate(${-offset.x * 5}px, ${offset.hovered ? 3 : 0}px) scale(${offset.hovered ? 0.94 : 1})`,
              transformOrigin: '166px 342px',
              transition: 'transform 200ms ease-out, fill-opacity 200ms ease-out',
            }}
          />

          <g filter="url(#easelDropShadow)">
            <rect x="183" y="246" width="22" height="94" rx="10" transform="rotate(-14 183 246)" fill="url(#woodDarkGrad)" />
            <rect x="84" y="256" width="22" height="86" rx="10" transform="rotate(4 84 256)" fill="url(#woodFrontGrad)" />
            <rect x="166" y="252" width="24" height="94" rx="10" transform="rotate(-8 166 252)" fill="url(#woodFrontGrad)" />

            <path
              d="M66 254 L224 238 C231 237 236 242 236 249 L236 258 C236 264 231 269 224 270 L66 284 C59 284 54 279 54 273 L54 265 C54 259 59 254 66 254 Z"
              fill="url(#woodDarkGrad)"
            />
            <path
              d="M112 52 L176 34 C182 32 187 35 188 41 L191 54 C192 60 189 65 183 67 L119 85 C113 87 108 83 107 77 L104 64 C103 58 106 53 112 52 Z"
              fill="url(#woodFrontGrad)"
            />

            <path
              d="M52 88 L236 56 C248 54 258 62 259 74 L263 230 C264 242 255 251 243 252 L59 256 C47 256 38 247 38 235 L39 104 C39 95 44 90 52 88 Z"
              fill="url(#canvasDepthGrad)"
            />
            <path
              d="M46 90 L216 61 C226 59 235 66 235 77 L235 232 C235 242 227 250 216 250 L48 250 C38 250 32 242 32 232 L34 106 C34 97 39 91 46 90 Z"
              fill="url(#canvasFrontGrad)"
            />
            <path
              d="M40 246 L232 241 C240 241 245 246 245 253 L245 259 C245 265 240 270 232 270 L40 272 C33 272 28 267 28 260 L28 256 C28 250 33 246 40 246 Z"
              fill="url(#woodFrontGrad)"
            />

            <g
              filter="url(#blobShadow)"
              style={{
                transform: `translate(${blobX}px, ${blobY}px)`,
                transition: 'transform 180ms ease-out',
              }}
            >
              <path
                d="M62 123 C62 114, 72 108, 82 111 C91 114, 93 123, 89 131 C86 138, 79 144, 71 146 C62 148, 57 141, 61 135 C64 130, 62 127, 62 123 Z"
                fill="url(#blobYellowGrad)"
              />
              <path
                d="M124 127 C135 123, 146 111, 162 110 C179 109, 193 118, 192 134 C191 146, 179 156, 172 167 C164 179, 152 184, 134 182 C116 180, 99 175, 97 161 C95 148, 108 133, 124 127 Z"
                fill="url(#blobCoralGrad)"
                style={{
                  transform: `translate(${blobX * 0.45}px, ${blobY * 0.45}px)`,
                  transition: 'transform 180ms ease-out',
                }}
              />
              <path
                d="M55 198 C59 190, 69 187, 78 190 C87 193, 98 196, 99 207 C100 218, 91 224, 79 224 C68 224, 57 224, 53 215 C50 208, 51 203, 55 198 Z"
                fill="url(#blobBlueGrad)"
              />
              <circle cx="177" cy="203" r="14.5" fill="url(#blobGreenGrad)" />
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
};
