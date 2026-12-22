import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { z } from "zod";

export const CONTACT_CATEGORIES = [
  "general",
  "beta",
  "clubs",
  "bug",
  "press",
] as const;
export type ContactCategory = (typeof CONTACT_CATEGORIES)[number];

export const CONTACT_STATUSES = ["new", "replied", "archived"] as const;
export type ContactStatus = (typeof CONTACT_STATUSES)[number];

export interface ContactMessageRecord {
  id: string;
  name: string;
  email: string;
  category: ContactCategory;
  subject: string;
  message: string;
  status: ContactStatus;
  consentAcceptedAt: string;
  createdAt: string;
  updatedAt: string;
}

export const ContactCreateSchema = z.object({
  name: z.string().trim().min(2, "Nombre mínimo 2 caracteres").max(60),
  email: z.string().trim().email("Correo electrónico no válido").max(160),
  category: z.enum(CONTACT_CATEGORIES).default("general"),
  subject: z.string().trim().min(3, "Asunto mínimo 3 caracteres").max(100),
  message: z.string().trim().min(8, "Mensaje mínimo 8 caracteres").max(2000),
  consentAccepted: z.literal(true, {
    errorMap: () => ({
      message: "Debes aceptar la política de privacidad (RGPD).",
    }),
  }),
});

export class ContactStore {
  private readonly filePath: string;

  constructor(filePath?: string) {
    this.filePath =
      filePath ?? path.join(process.cwd(), "data", "hub-contacts.json");
  }

  private readAll(): ContactMessageRecord[] {
    if (!fs.existsSync(this.filePath)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf8"));
      return Array.isArray(parsed) ? (parsed as ContactMessageRecord[]) : [];
    } catch {
      return [];
    }
  }

  private writeAll(items: ContactMessageRecord[]): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(items, null, 2), "utf8");
    fs.renameSync(tmp, this.filePath);
  }

  public create(
    input: z.input<typeof ContactCreateSchema>
  ): ContactMessageRecord {
    const parsed = ContactCreateSchema.parse(input);
    const all = this.readAll();
    const now = new Date().toISOString();
    const record: ContactMessageRecord = {
      id: `msg_${crypto.randomBytes(6).toString("hex")}`,
      name: parsed.name,
      email: parsed.email.toLowerCase(),
      category: parsed.category,
      subject: parsed.subject,
      message: parsed.message,
      status: "new",
      consentAcceptedAt: now,
      createdAt: now,
      updatedAt: now,
    };
    all.unshift(record);
    this.writeAll(all);
    return record;
  }

  public list(statusFilter?: ContactStatus): ContactMessageRecord[] {
    const all = this.readAll();
    if (!statusFilter) return all;
    return all.filter((m) => m.status === statusFilter);
  }

  public summary(): Record<ContactStatus | "total", number> {
    const all = this.readAll();
    const counts: Record<ContactStatus | "total", number> = {
      total: all.length,
      new: 0,
      replied: 0,
      archived: 0,
    };
    for (const item of all) counts[item.status] += 1;
    return counts;
  }

  public updateStatus(id: string, status: ContactStatus): ContactMessageRecord {
    const all = this.readAll();
    const idx = all.findIndex((m) => m.id === id);
    if (idx === -1) throw new Error("Mensaje no encontrado.");
    all[idx] = {
      ...all[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    this.writeAll(all);
    return all[idx];
  }
}

const CONTACT_WINDOW_MS = 15 * 60 * 1000;
const CONTACT_MAX = 5;
const contactHits = new Map<string, number[]>();

export function checkContactRateLimit(ipKey: string, now = Date.now()): boolean {
  const prev = contactHits.get(ipKey) ?? [];
  const fresh = prev.filter((ts) => now - ts < CONTACT_WINDOW_MS);
  if (fresh.length >= CONTACT_MAX) {
    contactHits.set(ipKey, fresh);
    return false;
  }
  fresh.push(now);
  contactHits.set(ipKey, fresh);
  return true;
}

export const defaultContactStore = new ContactStore();
