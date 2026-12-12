const nodemailer = require("nodemailer");

function buildOtpMail(toEmail, code) {
  const subject = "Sumiger 讨论区验证码：" + code;
  const text =
    `你好，\n\n` +
    `你正在验证 Sumiger 个人网站（sumiger.me）讨论区的发言身份。\n` +
    `本次 6 位验证码为：${code}\n\n` +
    `验证码 10 分钟内有效。验证通过后，你在讨论区前台将以匿名身份展示。\n` +
    `如果这不是你的操作，请忽略此邮件。\n\n` +
    `— Sumiger (MAXscheduleMAX@gmail.com)`;

  const html = `
    <div style="background:#dce6f3;color:#22253a;padding:32px 20px;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;line-height:1.8;">
      <div style="max-width:460px;margin:0 auto;border:1px dashed rgba(62,72,114,0.3);border-radius:12px;background:#fafbff;padding:26px;">
        <p style="margin:0 0 10px;font-size:12px;color:#6c7391;">sumiger.me · 讨论区树洞信箱</p>
        <h2 style="margin:0 0 14px;font-size:19px;color:#15182b;font-weight:600;">这是你的邮箱验证码</h2>
        <p style="margin:0 0 16px;color:#525874;font-size:14px;">验证通过后，你在前台会以匿名代号显示（只有我后台能看到邮箱）。留言会在我审核完再放上去。</p>
        <div style="margin:18px 0;padding:16px;text-align:center;border:1px dashed rgba(76,100,184,0.35);border-radius:8px;background:#f1f5fc;">
          <span style="font-family:Consolas,monospace;font-size:30px;letter-spacing:0.32em;color:#3951a6;font-weight:700;">${code}</span>
        </div>
        <p style="margin:0;color:#79809c;font-size:12px;">10 分钟内有效。如果不是你点的，直接无视这封信就行。</p>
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
  const user = process.env.SMTP_USER || process.env.MAIL_FROM || "MAXscheduleMAX@gmail.com";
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
