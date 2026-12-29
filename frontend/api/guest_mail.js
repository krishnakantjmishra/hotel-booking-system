const { timingSafeEqual } = require("node:crypto");
const nodemailer = require("nodemailer");

module.exports = async function guestMail(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const reply = status => res.status(status).json({ accepted: status === 200 });
  if (req.method !== "POST") return reply(405);
  const secret = (process.env.MAIL_RELAY_SECRET || "").trim();
  if (secret.length < 32) return reply(503);
  const expected = Buffer.from("Bearer " + secret);
  const supplied = Buffer.from(req.headers.authorization || "");
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return reply(401);

  const sender = process.env.EMAIL_HOST_USER?.trim();
  const pass = process.env.EMAIL_HOST_PASSWORD?.replace(/\s/g, "");
  if (!sender || !pass) return reply(503);
  const { recipient, subject, message } = req.body || {};
  if (![recipient, subject, message].every(value => typeof value === "string") ||
      !/^[^\s@,;<>]+@[^\s@,;<>]+$/.test(recipient) || /[\r\n]/.test(subject) ||
      subject.length > 320 || message.length > 4096) return reply(400);
  const login = subject === "Your Roamwell login code" &&
    /^Your Roamwell login code is [0-9]{6}\. It expires in 10 minutes\. Do not share it\.$/.test(message);
  const booking = subject.startsWith("Booking confirmation - ") && message.includes("Your booking (id: ");
  if (!login && !booking) return reply(400);

  try {
    const smtp = nodemailer.createTransport({
      host: "smtp.gmail.com", port: 587, secure: false, requireTLS: true,
      auth: { user: sender, pass }, connectionTimeout: 5000, greetingTimeout: 5000,
      socketTimeout: 8000, disableFileAccess: true, disableUrlAccess: true
    });
    const result = await smtp.sendMail({
      from: { name: "Roamwell", address: sender }, to: { address: recipient },
      subject, text: message
    });
    return reply(result.accepted?.length === 1 ? 200 : 502);
  } catch (error) {
    console.error("SMTP delivery failed", error.code, error.responseCode);
    return reply(502);
  }
};
