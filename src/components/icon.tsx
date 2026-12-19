/** Line icons drawn on a 24-unit grid, in the current text colour. */
export const ICONS = {
  home: "M5 3h14v17H5zM12 3v17M9.5 11v2M14.5 11v2M7 20v1.5M17 20v1.5",
  shelf: "M3 18h18M5 18V9h5v9M13 18V6h5v12",
  bills: "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4",
  money: "M7 5h10M7 9h10M9 5c6 0 6 8 0 8H7l8 7",
  locker: "M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3M12 15v2",
  diary: "M6 3h12v18H6zM6 3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2M10 8h5",
  auto: "M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  image: "M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9.5h.01",
  question:
    "M4 5h16v11H9l-5 4zM10 9a2 2 0 1 1 2.5 2c-.3.2-.5.4-.5.8v.2M12 14h.01",
  keep: "M12 4v10M8 10l4 4 4-4M4 15v4h16v-4",
  check: "M5 12l4 4 10-10",
  chevron: "M7 10l5 5 5-5",
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  className = "size-5",
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={`shrink-0 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round] ${className}`}
    >
      <path d={ICONS[name]} />
    </svg>
  );
}
