// Small line icons for the app screens. A picture next to a word helps people who read slowly.
// They inherit color and size from the surrounding text (currentColor, 1em).

type IconProps = { className?: string };

function Icon({ className, children }: IconProps & { children: React.ReactNode }) {
  return <svg className={`icon ${className ?? ""}`} width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}

export const CameraIcon = (props: IconProps) => <Icon {...props}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></Icon>;
export const CheckIcon = (props: IconProps) => <Icon {...props}><path d="m5 12.5 4.5 4.5L19 7.5" /></Icon>;
export const AlertIcon = (props: IconProps) => <Icon {...props}><path d="M12 4 2.5 20h19z" /><path d="M12 10v4.5M12 17.5v.01" /></Icon>;
export const ClockIcon = (props: IconProps) => <Icon {...props}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Icon>;
export const BankIcon = (props: IconProps) => <Icon {...props}><path d="M3 9.5 12 4l9 5.5M5 10v7M9.5 10v7M14.5 10v7M19 10v7M3 20h18" /></Icon>;
export const PinIcon = (props: IconProps) => <Icon {...props}><path d="M12 21s6.5-6 6.5-11a6.5 6.5 0 0 0-13 0c0 5 6.5 11 6.5 11z" /><circle cx="12" cy="10" r="2.3" /></Icon>;
export const ChatIcon = (props: IconProps) => <Icon {...props}><path d="M4 5h16v11H9l-5 4z" /></Icon>;
export const BackIcon = (props: IconProps) => <Icon {...props}><path d="M15 5 8 12l7 7" /></Icon>;
export const ThumbUpIcon = (props: IconProps) => <Icon {...props}><path d="M7 11v9H4v-9zM7 11l4-7c1.5 0 2.5 1 2.5 2.5V10H19a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 20H7" /></Icon>;
export const HandIcon = (props: IconProps) => <Icon {...props}><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4a1.5 1.5 0 0 1 3 0v7M14 10.5V5.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 7-6.5 7S5 18.5 4 16l-1.3-3.2a1.4 1.4 0 0 1 2.5-1.3L8 15" /></Icon>;
export const HomeIcon = (props: IconProps) => <Icon {...props}><path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z" /></Icon>;
