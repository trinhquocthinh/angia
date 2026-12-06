export function TabUnderline({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <span
      aria-hidden="true"
      className="angia-tab-indicator pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-accent"
    />
  );
}
