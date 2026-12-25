// Thin-line icons (24px grid, 1.5 stroke) drawn for this project.
import React from 'react';

type IconProps = React.SVGProps<SVGSVGElement>;

const make = (paths: React.ReactNode) => {
  const Icon: React.FC<IconProps> = ({ className = 'h-5 w-5', ...rest }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className} {...rest}>
      {paths}
    </svg>
  );
  return Icon;
};

export const IconDashboard = make(<><rect x="3.5" y="3.5" width="7" height="8" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="5" rx="1.5" /><rect x="13.5" y="11.5" width="7" height="9" rx="1.5" /><rect x="3.5" y="14.5" width="7" height="6" rx="1.5" /></>);
export const IconCalendar = make(<><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 9.5h17M8 3v4M16 3v4" /></>);
export const IconBed = make(<><path d="M3 18.5v-11M3 14h18v4.5M21 14v-2.5a3 3 0 0 0-3-3h-7V14" /><circle cx="7" cy="11" r="1.8" /></>);
export const IconUsers = make(<><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19.5c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><path d="M15.5 5.2a3 3 0 0 1 0 5.6M17.5 14.8c1.6.6 2.7 2.2 3 4.7" /></>);
export const IconSparkle = make(<><path d="M12 3.5l1.6 4.9 4.9 1.6-4.9 1.6L12 16.5l-1.6-4.9L5.5 10l4.9-1.6z" /><path d="M18.5 15.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" /></>);
export const IconBroom = make(<><path d="M14.5 3.5l-4 8M7 12.5h7l1.5 8h-10z" /><path d="M9 16.5v4M12 16.5v4" /></>);
export const IconChart = make(<><path d="M4 20V4M4 20h16" /><path d="M8 16v-4M12 16V8M16 16v-6" /></>);
export const IconBriefcase = make(<><rect x="3.5" y="7.5" width="17" height="12" rx="2" /><path d="M9 7.5V5.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5.5v2M3.5 13h17" /></>);
export const IconClock = make(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>);
export const IconBox = make(<><path d="M3.5 7.5L12 3.5l8.5 4v9L12 20.5l-8.5-4z" /><path d="M3.5 7.5L12 11.5l8.5-4M12 11.5v9" /></>);
export const IconBell = make(<><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>);
export const IconFeather = make(<><path d="M19.5 4.5c-6 0-11 4-11 10.5V19.5" /><path d="M8.5 15h6.5c3 0 4.5-4 4.5-10.5" /><path d="M4.5 19.5l4-4" /></>);
export const IconChat = make(<><path d="M4 5.5h16v11H9l-5 4z" /><path d="M8 10h8M8 13h5" /></>);
export const IconLogout = make(<><path d="M14.5 4.5h-8a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8" /><path d="M10.5 12h10M17 8.5l3.5 3.5-3.5 3.5" /></>);
export const IconMenu = make(<path d="M4 7h16M4 12h16M4 17h16" />);
export const IconClose = make(<path d="M6 6l12 12M18 6L6 18" />);
export const IconPlus = make(<path d="M12 5v14M5 12h14" />);
export const IconSearch = make(<><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></>);
export const IconCheck = make(<path d="M5 12.5l4.5 4.5L19 7.5" />);
export const IconArrowRight = make(<path d="M4.5 12h15M14 6.5l5.5 5.5-5.5 5.5" />);
export const IconArrowLeft = make(<path d="M19.5 12h-15M10 6.5L4.5 12l5.5 5.5" />);
export const IconChevronDown = make(<path d="M6 9.5l6 6 6-6" />);
export const IconStar = make(<path d="M12 3.8l2.5 5.1 5.6.8-4 3.9 1 5.6-5.1-2.7-5 2.7.9-5.6-4-3.9 5.6-.8z" />);
export const IconPrinter = make(<><path d="M7 8.5v-5h10v5" /><rect x="3.5" y="8.5" width="17" height="8" rx="2" /><path d="M7 14h10v6.5H7z" /></>);
export const IconWrench = make(<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 1-2-2zM14.5 6.5l2-2" />);
export const IconTrash = make(<><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" /></>);
export const IconEdit = make(<><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>);
export const IconDownload = make(<><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5" /><path d="M4.5 19.5h15" /></>);
export const IconRefresh = make(<><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" /><path d="M19.5 4.5v4h-4" /></>);
export const IconUser = make(<><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" /></>);
export const IconMapPin = make(<><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>);
export const IconPhone = make(<path d="M5 4.5h3.5l1.5 4-2 1.5a10.5 10.5 0 0 0 6 6l1.5-2 4 1.5V19a1.5 1.5 0 0 1-1.5 1.5A15.5 15.5 0 0 1 3.5 6 1.5 1.5 0 0 1 5 4.5z" />);
export const IconMail = make(<><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="M4 7l8 6 8-6" /></>);
export const IconInfo = make(<><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8h.01" /></>);
export const IconAlert = make(<><path d="M12 4l9 15.5H3z" /><path d="M12 10v4M12 17h.01" /></>);
export const IconCard = make(<><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h3" /></>);
export const IconDoorIn = make(<><path d="M13.5 4.5h5v15h-5" /><path d="M3.5 12h10M10 8.5l3.5 3.5-3.5 3.5" /></>);
export const IconDoorOut = make(<><path d="M10.5 4.5h-5v15h5" /><path d="M10 12h10.5M17 8.5l3.5 3.5-3.5 3.5" /></>);
