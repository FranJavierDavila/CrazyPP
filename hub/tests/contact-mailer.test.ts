import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ContactCreateSchema, ContactStore } from "../src/lib/contact-store";
import {
  getHubContactEmail,
  getHubNotifyEmail,
  isSmtpConfigured,
  sendMail,
} from "../src/lib/mailer";

test("mailer defaults official contact & notify email to crazypp2026@gmail.com", () => {
  const prevContact = process.env.HUB_CONTACT_EMAIL;
  const prevNotify = process.env.HUB_NOTIFY_EMAIL;
  delete process.env.HUB_CONTACT_EMAIL;
  delete process.env.HUB_NOTIFY_EMAIL;

  assert.equal(getHubContactEmail(), "crazypp2026@gmail.com");
  assert.equal(getHubNotifyEmail(), "crazypp2026@gmail.com");

  if (prevContact !== undefined) process.env.HUB_CONTACT_EMAIL = prevContact;
  if (prevNotify !== undefined) process.env.HUB_NOTIFY_EMAIL = prevNotify;
});

test("mailer degrades gracefully when SMTP env vars are not set", async () => {
  const prevHost = process.env.SMTP_HOST;
  const prevUser = process.env.SMTP_USER;
  const prevPass = process.env.SMTP_PASS;
  delete process.env.SMTP_HOST;
  delete process.env.SMTP_USER;
  delete process.env.SMTP_PASS;

  assert.equal(isSmtpConfigured(), false);
  const res = await sendMail({
    subject: "Test sin SMTP",
    text: "Cuerpo de prueba",
  });
  assert.equal(res.sent, false);
  assert.ok(res.reason);

  if (prevHost !== undefined) process.env.SMTP_HOST = prevHost;
  if (prevUser !== undefined) process.env.SMTP_USER = prevUser;
  if (prevPass !== undefined) process.env.SMTP_PASS = prevPass;
});

test("ContactStore validates, persists, lists and updates status", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "crazypp-contact-"));
  const filePath = path.join(tmpDir, "hub-contacts.json");
  try {
    const store = new ContactStore(filePath);
    const parsed = ContactCreateSchema.parse({
      name: "Carlos VR",
      email: "carlos@example.com",
      category: "clubs",
      subject: "Crear club oficial en Madrid",
      message: "Hola equipo, queremos organizar una liga semanal con 12 jugadores Quest.",
      consentAccepted: true,
    });

    const created = store.create(parsed);
    assert.ok(created.id);
    assert.equal(created.status, "new");
    assert.equal(created.email, "carlos@example.com");

    const list = store.list();
    assert.equal(list.length, 1);
    assert.equal(store.summary().new, 1);

    const updated = store.updateStatus(created.id, "replied");
    assert.equal(updated.status, "replied");
    assert.equal(store.summary().replied, 1);
    assert.equal(store.summary().new, 0);

    // Reload from disk to confirm atomic persistence
    const reloaded = new ContactStore(filePath);
    assert.equal(reloaded.list().length, 1);
    assert.equal(reloaded.list()[0].status, "replied");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
