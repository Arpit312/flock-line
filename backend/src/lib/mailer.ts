import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.js';

export const isEmailOtpConfigured = Boolean(env.SMTP_USER && env.SMTP_PASS);

let cachedTransport: Transporter | null = null;

function getTransporter(): Transporter {
  if (!cachedTransport) {
    cachedTransport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return cachedTransport;
}

export function maskEmail(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  if (local.length <= 2) return `${local[0] ?? '*'}***@${domain}`;
  return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
}

/** Sends a crisp FlockLine-branded 6-digit OTP email (bilingual EN + हिंदी) */
export async function sendOtpEmail(toEmail: string, otp: string, language: 'hi' | 'en' = 'en'): Promise<boolean> {
  if (!isEmailOtpConfigured) {
    if (env.OTP_DEV_CONSOLE) {
      console.log('\n==========================================');
      console.log(`  DEV EMAIL OTP for ${maskEmail(toEmail)} :  ${otp}`);
      console.log('  (Set SMTP_USER & SMTP_PASS in .env to send real emails)');
      console.log('==========================================\n');
    }
    return false;
  }

  const from = env.SMTP_FROM || `FlockLine <${env.SMTP_USER}>`;
  const subject =
    language === 'hi'
      ? `आपका FlockLine लॉगिन OTP: ${otp}`
      : `Your FlockLine Login OTP: ${otp}`;

  const text =
    language === 'hi'
      ? `आपका FlockLine 6-अंकों का लॉगिन OTP है: ${otp}\nयह कोड 5 मिनट में समाप्त हो जाएगा। इसे किसी के साथ साझा न करें।`
      : `Your FlockLine 6-digit login OTP is: ${otp}\nThis code expires in 5 minutes. Do not share it with anyone.`;

  const html = `
  <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; background:#F5F3F1; padding:32px 16px;">
    <div style="max-width:460px; margin:0 auto; background:#FFFFFF; border:1px solid #EAEAEA; border-radius:18px; overflow:hidden;">
      <div style="background:#3C2046; padding:22px 28px; color:#FFF2FC;">
        <div style="font-size:20px; font-weight:600; letter-spacing:-0.02em;">FlockLine</div>
        <div style="font-size:12px; color:#FFDBBA; margin-top:2px;">Smart Poultry Climate &amp; FCR Platform</div>
      </div>
      <div style="padding:28px;">
        <div style="display:inline-block; background:#FFDBBA; color:#5B3212; font-size:11px; font-weight:600; letter-spacing:0.1em; padding:4px 10px; border-radius:5px; text-transform:uppercase;">
          ${language === 'hi' ? 'सुरक्षित लॉगिन कोड' : 'SECURE LOGIN CODE'}
        </div>
        <p style="color:#484349; font-size:14px; line-height:1.6; margin:16px 0 20px;">
          ${
            language === 'hi'
              ? 'अपने FlockLine अकाउंट में साइन इन करने के लिए नीचे दिया गया 6-अंकों का OTP दर्ज करें:'
              : 'Enter this 6-digit verification code to sign in to your FlockLine workspace:'
          }
        </p>
        <div style="background:#F5F3F1; border:1px solid #EAEAEA; border-radius:12px; padding:18px; text-align:center; font-family:monospace; font-size:32px; font-weight:700; letter-spacing:0.28em; color:#241026;">
          ${otp}
        </div>
        <p style="color:#6E6872; font-size:12px; margin:18px 0 0; line-height:1.5;">
          ${
            language === 'hi'
              ? 'यह OTP 5 मिनट के लिए मान्य है। इसे किसी के साथ साझा न करें।'
              : 'This code expires in 5 minutes. Never share this OTP with anyone.'
          }
        </p>
      </div>
    </div>
  </div>`;

  await getTransporter().sendMail({ from, to: toEmail, subject, text, html });
  return true;
}
