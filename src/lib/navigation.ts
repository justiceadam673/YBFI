export interface SiteLink {
  name: string;
  path: string;
}

export const WHATSAPP_GROUP = "https://chat.whatsapp.com/DzxsuHOQQpo6II0RK22VN0";

/** Open to everyone, signed in or not. */
export const visionLink: SiteLink = { name: "Our Vision", path: "/vision" };

export const supportLink: SiteLink = { name: "Support", path: "/partner" };

export const privacyLink: SiteLink = { name: "Privacy and terms", path: "/privacy" };

export const mainLinks: SiteLink[] = [
  { name: "Home", path: "/" },
  { name: "Daily Walk", path: "/daily" },
  { name: "Prayer", path: "/prayer-requests" },
  { name: "Messages", path: "/messages" },
];

export const menuGroups: { title: string; links: SiteLink[] }[] = [
  {
    title: "Grow",
    links: [
      { name: "Daily Walk", path: "/daily" },
      { name: "Billionaire's Corner", path: "/billionaires-corner" },
      { name: "Messages", path: "/messages" },
      { name: "Blog", path: "/blog" },
      { name: "GospelBuddy", path: "/gospel-buddy" },
    ],
  },
  {
    title: "Together",
    links: [
      visionLink,
      { name: "Prayer", path: "/prayer-requests" },
      { name: "Testimonies", path: "/testimonies" },
      { name: "Visions & Dreams", path: "/visions-dreams" },
      { name: "Q&A", path: "/qa" },
      { name: "Gallery", path: "/gallery" },
    ],
  },
  {
    title: "Take part",
    links: [
      { name: "Registration", path: "/registration" },
      supportLink,
      { name: "Install App", path: "/install" },
      { name: "Profile", path: "/profile" },
    ],
  },
];

export const cornerMessagesLink: SiteLink = { name: "From your leaders", path: "/billionaires-corner/from-your-leaders" };

/** The parts of Billionaire's Corner. All reading and tracking lives here. */
export const cornerLinks: SiteLink[] = [
  { name: "Today", path: "/billionaires-corner" },
  { name: "My progress", path: "/billionaires-corner/progress" },
  cornerMessagesLink,
  { name: "Reading plans", path: "/billionaires-corner/reading" },
  { name: "Learning manual", path: "/billionaires-corner/manual" },
  { name: "Wealth", path: "/billionaires-corner/wealth" },
  { name: "Book of the day", path: "/billionaires-corner/book-of-the-day" },
  { name: "Library", path: "/books" },
];

/** Both are only shown to the super admin and the admins of the Corner. */
export const cornerReportsLink: SiteLink = { name: "Reports", path: "/billionaires-corner/reports" };
export const cornerMembersLink: SiteLink = { name: "Billionaires", path: "/billionaires-corner/members" };

/** Only shown to the media team and admins. */
export const mediaLink: SiteLink = { name: "Media team", path: "/media" };

export const adminLinks: SiteLink[] = [
  { name: "Programmes", path: "/admin-programs" },
  { name: "Participants", path: "/admin-participants" },
  { name: "Inbox", path: "/admin-inbox" },
  { name: "Answer Q&A", path: "/admin-qa" },
  { name: "Announcements", path: "/admin-announcements" },
  { name: "Email and WhatsApp", path: "/admin-outreach" },
  { name: "Letters", path: "/admin-letters" },
  { name: "Learning manual", path: "/admin-manual" },
  { name: "Manage users", path: "/admin-users" },
];
