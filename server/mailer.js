const nodemailer = require('nodemailer');

// Եթե SMTP_HOST-ը նշված չէ (լոկալ աշխատանք), նամակը չի ուղարկվում, այլ տպվում է console-ում։
const transport = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      // որ SMTP-ի անհասանելիության դեպքում հարցումը երկար չկախվի
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 10000,
    })
  : null;

async function sendMail({ to, subject, text }) {
  if (!transport) {
    console.log(`\n[mail] SMTP-ն կարգավորված չէ, նամակը չի ուղարկվել։\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`);
    return;
  }
  await transport.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text });
}

module.exports = { sendMail };
