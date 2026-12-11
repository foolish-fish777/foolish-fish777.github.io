const nodemailer = require("nodemailer");

function buildOtpMail(toEmail, code) {
  const subject = "Sumiger 讨论区验证码：" + code;
  const text =
    `你好，\n\n` +
    `你正在验证 Sumiger 个人网站（sumiger.me）讨论区的发言身份。\n` +
    `本次 6 位验证码为：${code}\n\n` +
    `验证码 10 分钟内有效。验证通过后，你在讨论区前台将以匿名身份展示。\n` +
    `如果这不是你的操作，请忽略此邮件。\n\n` +
    `— Sumiger (MAXschedule@outlook.com)`;

  const html = `
    <div style="background:#08070d;color:#efeae1;padding:32px 24px;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;line-height:1.8;">
      <div style="max-width:480px;margin:0 auto;border:1px solid rgba(216,188,138,0.28);background:#12101d;padding:28px;">
        <p style="margin:0 0 12px;font-size:12px;letter-spacing:0.22em;color:#d8bc8a;">SUMIGER &middot; NOCTURNE AGORA</p>
        <h2 style="margin:0 0 16px;font-size:20px;color:#faf6ee;font-weight:600;">讨论区邮箱验证码</h2>
        <p style="margin:0 0 18px;color:#b4abbf;font-size:14px;">你正在验证 <strong>sumiger.me</strong> 讨论区发言身份。验证后前台将以匿名代号展示，仅作者后台可见邮箱。</p>
        <div style="margin:20px 0;padding:18px;text-align:center;border:1px solid rgba(216,188,138,0.38);background:#090810;">
          <span style="font-family:Consolas,monospace;font-size:32px;letter-spacing:0.35em;color:#ecd4a7;font-weight:700;">${code}</span>
        </div>
        <p style="margin:0;color:#8e86a0;font-size:12px;">验证码 10 分钟内有效。如非本人操作，请直接忽略。</p>
      </div>
    </div>
  `;
  return { subject, text, html };
}

async function getOutlookAccessToken() {
  const clientId = process.env.OUTLOOK_CLIENT_ID || "";
  const clientSecret = process.env.OUTLOOK_CLIENT_SECRET || "";
  const refreshToken = process.env.OUTLOOK_REFRESH_TOKEN || "";
  if (!clientId || !refreshToken) {
    throw new Error("OUTLOOK_CLIENT_ID or OUTLOOK_REFRESH_TOKEN is not configured");
  }

  const params = new URLSearchParams({
    client_id: clientId,
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    scope: "https://graph.microsoft.com/Mail.Send offline_access",
  });
  if (clientSecret) params.set("client_secret", clientSecret);

  const res = await fetch("https://login.microsoftonline.com/consumers/oauth2/v2.0/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error("Failed to refresh Outlook OAuth token: " + (data.error_description || data.error || res.status));
  }
  return data.access_token;
}

async function sendViaMicrosoftGraph(toEmail, code) {
  const accessToken = await getOutlookAccessToken();
  const { subject, html } = buildOtpMail(toEmail, code);

  const res = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + accessToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: {
        subject,
        body: { contentType: "HTML", content: html },
        toRecipients: [{ emailAddress: { address: toEmail } }],
      },
      saveToSentItems: false,
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error("Microsoft Graph sendMail failed: " + res.status + " " + errText);
  }
}

async function sendViaSmtp(toEmail, code) {
  const host = process.env.SMTP_HOST || "smtp-mail.outlook.com";
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER || process.env.MAIL_FROM || "MAXschedule@outlook.com";
  const pass = process.env.SMTP_PASS || "";
  const from = process.env.MAIL_FROM || user;
  if (!pass) throw new Error("SMTP_PASS is not configured");

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    requireTLS: port === 587,
  });

  const { subject, text, html } = buildOtpMail(toEmail, code);
  await transporter.sendMail({
    from: `Sumiger <${from}>`,
    to: toEmail,
    subject,
    text,
    html,
  });
}

async function sendVerificationCode(toEmail, code) {
  const provider = (process.env.MAIL_PROVIDER || "graph").toLowerCase();
  if (provider === "smtp") {
    return sendViaSmtp(toEmail, code);
  }
  return sendViaMicrosoftGraph(toEmail, code);
}

module.exports = {
  sendVerificationCode,
};
