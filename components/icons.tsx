type P = { className?: string };
const base = { fill: "none", stroke: "currentColor", strokeWidth: 2, viewBox: "0 0 24 24" } as const;

export const HomeIcon = (p: P) => <svg {...base} {...p}><path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /></svg>;
export const GoalIcon = (p: P) => <svg {...base} {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" /></svg>;
export const HabitIcon = (p: P) => <svg {...base} {...p}><path d="M4 12l5 5L20 6" /></svg>;
export const MoneyIcon = (p: P) => <svg {...base} {...p}><path d="M4 18l5-6 4 3 7-9" /><path d="M15 6h5v5" /></svg>;
export const SettingsIcon = (p: P) => <svg {...base} {...p}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></svg>;
export const CloseIcon = (p: P) => <svg {...base} {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>;
export const CheckIcon = (p: P) => <svg {...base} strokeWidth={3} {...p}><path d="M5 12l5 5L19 7" /></svg>;
export const MenuIcon = (p: P) => <svg {...base} {...p}><path d="M4 6h16M4 12h10M4 18h16M20 9l-3 3 3 3" /></svg>;
export const MoonIcon = (p: P) => <svg {...base} {...p}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></svg>;
export const SunIcon = (p: P) => <svg {...base} {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;
export const BellIcon = (p: P) => <svg {...base} {...p}><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 21h4" /></svg>;
export const LogoutIcon = (p: P) => <svg {...base} {...p}><path d="M14 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h9" /><path d="M10 12h11M17 8l4 4-4 4" /></svg>;
export const ArrowIcon =(p: P) => <svg {...base} strokeWidth={2.5} {...p}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
