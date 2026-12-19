import React from 'react';

interface VoltLogoProps {
  size?: number;
  lightText?: boolean;
  showWordmark?: boolean;
}

/**
 * Crisp geometric triple-lightning emblem for headers and footers.
 */
export const VoltLogo: React.FC<VoltLogoProps> = ({
  size = 30,
  lightText = false,
  showWordmark = true,
}) => {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect
          x="4"
          y="4"
          width="56"
          height="56"
          rx="16"
          fill={lightText ? 'rgba(255,255,255,0.14)' : '#1025A8'}
          stroke={lightText ? 'rgba(255,255,255,0.32)' : '#0C1C7A'}
          strokeWidth="1.5"
        />
        {/* Left secondary bolt */}
        <path
          d="M21 17L12 34H18.5L15 47L25.5 29H19L21 17Z"
          fill={lightText ? '#A5B4FC' : '#93C5FD'}
        />
        {/* Right secondary bolt */}
        <path
          d="M47.5 18L39 34H45L42 46L52 28H46L47.5 18Z"
          fill={lightText ? '#A5B4FC' : '#93C5FD'}
        />
        {/* Center primary lightning bolt */}
        <path
          d="M35.5 11L21 35H30.5L26.5 53L43 27.5H33.5L35.5 11Z"
          fill="#FFFFFF"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span
          className={`font-display text-[15px] sm:text-lg font-bold tracking-tight whitespace-nowrap shrink-0 ${
            lightText ? 'text-white' : 'text-[#0B1230]'
          }`}
        >
          ВольтМастер
        </span>
      )}
    </span>
  );
};
