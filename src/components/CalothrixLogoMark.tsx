interface CalothrixLogoMarkProps {
  className?: string;
}

export function CalothrixLogoMark({ className = 'w-full h-full' }: CalothrixLogoMarkProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="100" height="100" fill="#0E1116" />
      <path
        d="M 70.48 64.34 A 25.0 25.0 0 1 1 70.48 35.66"
        stroke="#C6F24E"
        strokeWidth="4.9"
        strokeLinecap="round"
      />
      <path
        d="M 55.26 67.21 A 18.0 18.0 0 1 1 65.10 40.20"
        stroke="#FF7A66"
        strokeWidth="4.9"
        strokeLinecap="round"
      />
      <path
        d="M 46.54 60.65 A 11.2 11.2 0 1 1 59.89 44.74"
        stroke="#5BC0FF"
        strokeWidth="4.9"
        strokeLinecap="round"
      />
    </svg>
  );
}
