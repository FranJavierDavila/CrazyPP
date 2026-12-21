import net from "node:net";
import tls from "node:tls";

export const DEFAULT_HUB_EMAIL = "crazypp2026@gmail.com";

export function getHubContactEmail(): string {
  return process.env.HUB_CONTACT_EMAIL?.trim() || DEFAULT_HUB_EMAIL;
}

export function getHubNotifyEmail(): string {
  return process.env.HUB_NOTIFY_EMAIL?.trim() || getHubContactEmail();
}

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

function encodeMimeHeader(value: string): string {
  const clean = value.replace(/[\r\n]+/g, " ").trim();
  if (/^[\x20-\x7E]*$/.test(clean)) return clean;
  return `=?UTF-8?B?${Buffer.from(clean, "utf8").toString("base64")}?=`;
}

export function buildRfc2822Message(opts: {
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
}): string {
  const headers = [
    `From: ${opts.from}`,
    `To: ${opts.to}`,
    ...(opts.replyTo ? [`Reply-To: ${opts.replyTo}`] : []),
    `Subject: ${encodeMimeHeader(opts.subject)}`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
  ];
  const safeBody = opts.text
    .replace(/\r?\n/g, "\r\n")
    .replace(/^\./gm, "..");
  return `${headers.join("\r\n")}\r\n\r\n${safeBody}\r\n`;
}

function smtpSessionSend(params: {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromAddr: string;
  toAddr: string;
  rawMessage: string;
}): Promise<void> {
  return new Promise((resolve, reject) => {
    let socket: net.Socket | tls.TLSSocket = params.secure
      ? tls.connect({ host: params.host, port: params.port, servername: params.host })
      : net.connect({ host: params.host, port: params.port });

    const timeout = setTimeout(() => {
      socket.destroy();
      reject(new Error("SMTP timeout"));
    }, 8000);

    let buffer = "";
    let step = 0;

    const cleanup = () => {
      clearTimeout(timeout);
    };

    const fail = (err: Error) => {
      cleanup();
      socket.destroy();
      reject(err);
    };

    const writeCmd = (cmd: string) => {
      socket.write(`${cmd}\r\n`);
    };

    const handleLine = (line: string) => {
      if (line.length < 3 || line[3] === "-") return; // Esperar línea final del código SMTP
      const code = Number(line.slice(0, 3));
      if (code >= 400) {
        fail(new Error(`SMTP error ${code}: ${line}`));
        return;
      }

      if (step === 0) {
        step = 1;
        writeCmd("EHLO crazypp.kendra.es");
      } else if (step === 1 && !params.secure && params.port === 587) {
        step = 2;
        writeCmd("STARTTLS");
      } else if (step === 2) {
        step = 3;
        const upgraded = tls.connect({
          socket,
          servername: params.host,
        });
        socket = upgraded;
        attachListeners(upgraded);
        writeCmd("EHLO crazypp.kendra.es");
      } else if (step === 1 || step === 3) {
        step = 4;
        const token = Buffer.from(`\0${params.user}\0${params.pass}`, "utf8").toString(
          "base64"
        );
        writeCmd(`AUTH PLAIN ${token}`);
      } else if (step === 4) {
        step = 5;
        writeCmd(`MAIL FROM:<${params.fromAddr}>`);
      } else if (step === 5) {
        step = 6;
        writeCmd(`RCPT TO:<${params.toAddr}>`);
      } else if (step === 6) {
        step = 7;
        writeCmd("DATA");
      } else if (step === 7) {
        step = 8;
        socket.write(`${params.rawMessage}\r\n.\r\n`);
      } else if (step === 8) {
        step = 9;
        writeCmd("QUIT");
        cleanup();
        socket.end();
        resolve();
      }
    };

    const attachListeners = (sock: net.Socket | tls.TLSSocket) => {
      sock.removeAllListeners("data");
      sock.removeAllListeners("error");
      sock.on("data", (chunk: Buffer) => {
        buffer += chunk.toString("utf8");
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";
        for (const l of lines) {
          if (l.trim()) handleLine(l);
        }
      });
      sock.on("error", (err) => fail(err instanceof Error ? err : new Error(String(err))));
    };

    attachListeners(socket);
  });
}

export async function sendMail(opts: {
  to?: string;
  replyTo?: string;
  subject: string;
  text: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const toAddr = (opts.to?.trim() || getHubNotifyEmail()).toLowerCase();
  if (!isSmtpConfigured()) {
    console.info(
      `[CrazyPP Mailer] SMTP no configurado; aviso registrado solo en panel admin (destino=${toAddr}, asunto="${opts.subject}")`
    );
    return { sent: false, reason: "smtp_not_configured" };
  }

  const host = process.env.SMTP_HOST!.trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER!.trim();
  const pass = process.env.SMTP_PASS!.trim();
  const fromAddr = process.env.SMTP_FROM?.trim() || user;
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === "true"
    : port === 465;

  const rawMessage = buildRfc2822Message({
    from: `CrazyPP Hub <${fromAddr}>`,
    to: toAddr,
    replyTo: opts.replyTo,
    subject: opts.subject,
    text: opts.text,
  });

  try {
    await smtpSessionSend({
      host,
      port,
      secure,
      user,
      pass,
      fromAddr,
      toAddr,
      rawMessage,
    });
    return { sent: true };
  } catch (err) {
    console.error("[CrazyPP Mailer] Error enviando correo SMTP:", err);
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "smtp_error",
    };
  }
}

export async function notifyBetaApplication(record: {
  id: string;
  email: string;
  alias?: string;
  hasVrHeadset: boolean;
  deviceModel?: string;
  interest: string;
  createdAt: string;
}): Promise<void> {
  await sendMail({
    replyTo: record.email,
    subject: `[CrazyPP Beta] Nueva solicitud: ${record.alias || record.email}`,
    text: [
      "Nueva solicitud en el Programa de Betatesters de CrazyPP Hub:",
      "",
      `ID: ${record.id}`,
      `Email: ${record.email}`,
      `Alias: ${record.alias || "—"}`,
      `Visor VR: ${record.hasVrHeadset ? record.deviceModel || "Sí" : "No (Web/Móvil)"}`,
      `Interés: ${record.interest}`,
      `Fecha: ${record.createdAt}`,
      "",
      "Gestionar en: https://crazypp.kendra.es/admin/beta",
    ].join("\n"),
  });
}

export async function notifyContactMessage(record: {
  id: string;
  name: string;
  email: string;
  category: string;
  subject: string;
  message: string;
  createdAt: string;
}): Promise<void> {
  await sendMail({
    replyTo: record.email,
    subject: `[CrazyPP Contacto · ${record.category.toUpperCase()}] ${record.subject}`,
    text: [
      "Nuevo comunicado recibido desde CrazyPP Hub:",
      "",
      `Nombre: ${record.name}`,
      `Email: ${record.email}`,
      `Categoría: ${record.category}`,
      `Asunto: ${record.subject}`,
      `Fecha: ${record.createdAt}`,
      "",
      "Mensaje:",
      record.message,
      "",
      "Gestionar en: https://crazypp.kendra.es/admin/beta",
    ].join("\n"),
  });
}

export async function notifyModerationReport(info: {
  clubName: string;
  reporterHandle: string;
  reason: string;
  excerpt: string;
}): Promise<void> {
  await sendMail({
    subject: `[CrazyPP Moderación] Reporte en club ${info.clubName}`,
    text: [
      `Club: ${info.clubName}`,
      `Reportado por: @${info.reporterHandle}`,
      `Motivo: ${info.reason}`,
      `Extracto: "${info.excerpt}"`,
      "",
      "Revisar en: https://crazypp.kendra.es/admin/clubs",
    ].join("\n"),
  });
}
