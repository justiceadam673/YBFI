export interface SiteLink {
  name: string;
  path: string;
}

export const WHATSAPP_GROUP = "https://chat.whatsapp.com/DzxsuHOQQpo6II0RK22VN0";

/** Open to everyone, signed in or not. */
export const visionLink: SiteLink = { name: "Our Vision", path: "/vision" };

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
      { name: "Messages", path: "/messages" },
      { name: "Books", path: "/books" },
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
      { name: "Support", path: "/partner" },
      { name: "Install App", path: "/install" },
      { name: "Profile", path: "/profile" },
    ],
  },
];

/** Only shown to the media team and admins. */
export const mediaLink: SiteLink = { name: "Media team", path: "/media" };

export const adminLinks: SiteLink[] = [
  { name: "Programmes", path: "/admin-programs" },
  { name: "Participants", path: "/admin-participants" },
  { name: "Answer Q&A", path: "/admin-qa" },
  { name: "Announcements", path: "/admin-announcements" },
  { name: "Email and WhatsApp", path: "/admin-outreach" },
  { name: "Letters", path: "/admin-letters" },
  { name: "Manage users", path: "/admin-users" },
];
