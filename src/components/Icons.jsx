const Icon = ({ children, ...p }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{children}</svg>
);
export const Cross = () => <Icon><path d="M6 6l12 12M18 6L6 18" /></Icon>;
export const Heart = () => <Icon fill="currentColor" strokeWidth="2"><path d="M12 20S3.5 14.8 3.5 8.9A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.5 2.3C20.5 14.8 12 20 12 20z" /></Icon>;
export const Back = () => <Icon><path d="M9 6L4 11l5 5" /><path d="M5 11h9a5 5 0 0 1 0 10h-2" /></Icon>;
