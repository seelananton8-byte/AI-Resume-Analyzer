const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

function isMailConfigured() {
  return Boolean(process.env.BREVO_API_KEY && process.env.MAIL_FROM_EMAIL);
}

// User-supplied text (like a name) must never be inserted into HTML unescaped
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return map[char];
  });
}

// Sends one transactional email through the Brevo API.
// The sender address must be verified in the Brevo dashboard.
async function sendEmail({ to, subject, html, text }) {
  const res = await fetch(BREVO_URL, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": process.env.BREVO_API_KEY,
    },
    body: JSON.stringify({
      sender: {
        name: process.env.MAIL_FROM_NAME || "ResumeAI",
        email: process.env.MAIL_FROM_EMAIL,
      },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    let detail = "";
    try {
      detail = (await res.text()).slice(0, 200);
    } catch {
      // ignore unreadable error bodies
    }
    throw new Error(`Brevo responded ${res.status} ${detail}`);
  }
}

module.exports = { isMailConfigured, sendEmail, escapeHtml };