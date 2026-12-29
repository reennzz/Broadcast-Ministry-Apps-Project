export type Location = "BARAT" | "UTARA" | "BOTH";
export type Site = "BARAT" | "UTARA";
export type AuthRole = "ADMIN" | "PIC Barat" | "PIC Utara";

export function canManageSite(
  role: string | null | undefined,
  site: Site,
): boolean {
  if (role === "ADMIN") return true;
  if (role === "PIC Barat") return site === "BARAT";
  if (role === "PIC Utara") return site === "UTARA";
  return false;
}

export function canAccessTickets(role: string | null | undefined): boolean {
  return role === "ADMIN" || role === "PIC Barat" || role === "PIC Utara";
}

export function allowedTicketSiteForRole(
  role: string | null | undefined,
): Site | null {
  if (role === "PIC Barat") return "BARAT";
  if (role === "PIC Utara") return "UTARA";
  return null;
}

export type TicketStatus = "UNSOLVED" | "SOLVED";

export type TicketAssignee = {
  id: string;
  username: string;
  role: string;
};

export type TicketComment = {
  id: string;
  ticketId: string;
  author: string;
  authorRole: string;
  body: string;
  createdAt: string;
};

export type TicketItem = {
  id: string;
  number: number;
  code: string;
  title: string;
  description: string;
  status: TicketStatus;
  site: Site;
  assigneeId: string | null;
  assignee: TicketAssignee | null;
  createdBy: string;
  solvedAt: string | null;
  commentCount?: number;
  comments?: TicketComment[];
  createdAt: string;
  updatedAt: string;
};

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  UNSOLVED: "Unsolved",
  SOLVED: "Solved",
};

export function allowedLocationsForRole(
  role: string | null | undefined,
): Location[] | null {
  if (role === "PIC Barat") return ["BARAT", "BOTH"];
  if (role === "PIC Utara") return ["UTARA", "BOTH"];
  return null;
}
export type Role =
  | "PIC"
  | "MOVING_CAM"
  | "RIGHT_CAM"
  | "WIDE_CAM"
  | "CENTRE_CAM"
  | "SWITCHER";

export type Member = {
  id: string;
  fullName: string;
  nickname: string;
  location: Location;
  canCamper: boolean;
  canSwitcher: boolean;
  isPic: boolean;
  active: boolean;
  yearCount: number;
  monthCount?: number;
  monthDates?: string[];
};

export type Assignee = {
  id: string;
  nickname: string;
  fullName: string;
} | null;

export type SlotAssignees = [Assignee, Assignee];

export type ServiceDay = {
  id: string;
  date: string;
  lit?: Record<Site, boolean>;
  slots: Record<Site, Partial<Record<Role, SlotAssignees | Assignee>>>;
  links: Record<Site, string>;
};

export function normalizeSlotAssignees(
  raw: SlotAssignees | Assignee | undefined,
): SlotAssignees {
  if (Array.isArray(raw)) {
    return [raw[0] ?? null, raw[1] ?? null];
  }
  return [raw ?? null, null];
}

export type GearItem = {
  id: string;
  name: string;
  description: string;
  serialNumber: string;
  imagePath: string | null;
};

export type DashboardData = {
  year: number;
  month: number;
  feastDates?: string[];
  summary: {
    serviceCount: number;
    yearServiceCount: number;
    filledSlots: number;
    totalSlots: number;
    belumMelayaniBulanIni: number;
    belumPernah: number;
    sampaiLima: number;
    lebihDariLima: number;
  };
  members: Member[];
};

export type SyncSpreadsheetResult = {
  syncedAt: string;
  stats: {
    membersAdded: number;
    membersUpdated: number;
    totalMembers: number;
    scheduleDatesSynced: number;
    slotsSynced: number;
    historicalDutiesSynced: number;
    gearAdded: number;
    gearUpdated: number;
  };
  dashboard: DashboardData;
};

export const ROLES_BY_SITE: Record<Site, Role[]> = {
  BARAT: ["PIC", "MOVING_CAM", "RIGHT_CAM", "CENTRE_CAM", "SWITCHER"],
  UTARA: ["PIC", "MOVING_CAM", "WIDE_CAM", "CENTRE_CAM", "SWITCHER"],
};

export const ROLE_LABELS: Record<Role, string> = {
  PIC: "PIC",
  MOVING_CAM: "Moving Cam",
  RIGHT_CAM: "Right Cam",
  WIDE_CAM: "Wide Cam",
  CENTRE_CAM: "Centre Cam",
  SWITCHER: "Switcher",
};

export const LOCATION_LABELS: Record<Location, string> = {
  BARAT: "Barat",
  UTARA: "Utara",
  BOTH: "Keduanya",
};

export const SITE_LABELS: Record<Site, string> = {
  BARAT: "Barat",
  UTARA: "Utara",
};

export const CAPABILITY_BADGE_CLASSES: Record<string, string> = {
  PIC: "border-green-300 bg-green-100 text-green-900",
  Switcher: "border-yellow-300 bg-yellow-100 text-yellow-900",
  Camper: "border-blue-300 bg-blue-100 text-blue-900",
};

export function yearGroup(count: number) {
  if (count <= 0) return "Belum pernah";
  if (count <= 5) return "Sampai 5 kali";
  return "Lebih dari 5";
}

export function formatLongDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

export function monthBounds(year: number, month: number) {
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = `${year}-${String(month).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
  return { start, end };
}
