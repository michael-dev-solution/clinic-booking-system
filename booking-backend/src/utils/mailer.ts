import nodemailer from "nodemailer";

export type MailerOptions = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
};

export function createTransportFromEnv() {
  const host = process.env.SMTP_HOST || "";
  const user = process.env.SMTP_USER || "";
  const pass = process.env.SMTP_PASS || "";
  const from = process.env.MAIL_FROM || user;
  if (!host || !user || !pass || !from) {
    return null;
  }
  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    socketTimeout: 1000,
    auth: { user, pass },
    logger: true,
    debug: true,
  });
  return { transporter, from };
}

export async function sendBookingConfirmation(opts: {
  to: string;
  from: string;
  transporter: nodemailer.Transporter;
  subject: string;
  text: string;
  html?: string;
}) {
  const { transporter, from, to, subject, text, html } = opts;
  await transporter.sendMail({ from, to, subject, text, html });
}
