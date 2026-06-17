// ============================================================
// services/mail.js
// Nodemailer — Generate & Send Beautiful HTML Email Digest
// ============================================================

const nodemailer = require("nodemailer");

// ------------------------------------------------------------
// Helper: Format view count nicely (e.g. 1200000 → "1.2M")
// ------------------------------------------------------------
function formatViews(count) {
  if (count >= 1_000_000) return (count / 1_000_000).toFixed(1) + "M";
  if (count >= 1_000) return (count / 1_000).toFixed(1) + "K";
  return count.toString();
}

// ------------------------------------------------------------
// Helper: Format date nicely (e.g. "June 17, 2026")
// ------------------------------------------------------------
function formatDate(isoString) {
  const date = new Date(isoString);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

// ------------------------------------------------------------
// Helper: Parse ISO 8601 duration → "1h 23m" display
// ------------------------------------------------------------
function formatDurationDisplay(iso) {
  if (!iso) return null;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return null;
  const h = match[1] ? `${match[1]}h ` : "";
  const m = match[2] ? `${match[2]}m` : "";
  return `${h}${m}`.trim() || null;
}

// ------------------------------------------------------------
// Generate the full HTML email body
// ------------------------------------------------------------
function generateHTML(videos) {
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const videoCards = videos
    .map(
      (video, index) => `
      <tr>
        <td style="padding: 16px 0; border-bottom: 1px solid #2a2a3d;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <!-- Rank Badge -->
              <td width="48" valign="top" style="padding-right: 14px;">
                <div style="
                  background: linear-gradient(135deg, #7c3aed, #4f46e5);
                  color: #ffffff;
                  font-size: 15px;
                  font-weight: 700;
                  width: 40px;
                  height: 40px;
                  border-radius: 50%;
                  text-align: center;
                  line-height: 40px;
                  font-family: Arial, sans-serif;
                ">#${index + 1}</div>
              </td>

              <!-- Thumbnail -->
              <td width="180" valign="top" style="padding-right: 18px;">
                <a href="https://www.youtube.com/watch?v=${video.videoId}" target="_blank">
                  <img
                    src="${video.thumbnail}"
                    alt="${video.title}"
                    width="180"
                    style="
                      border-radius: 10px;
                      display: block;
                      width: 180px;
                      height: 101px;
                      object-fit: cover;
                      border: 2px solid #3a3a5c;
                    "
                  />
                </a>
              </td>

              <!-- Video Info -->
              <td valign="top">
                <!-- Title -->
                <a
                  href="https://www.youtube.com/watch?v=${video.videoId}"
                  target="_blank"
                  style="
                    font-family: Arial, sans-serif;
                    font-size: 15px;
                    font-weight: 700;
                    color: #e0d7ff;
                    text-decoration: none;
                    line-height: 1.4;
                    display: block;
                    margin-bottom: 8px;
                  "
                >${video.title}</a>

                <!-- Channel Name -->
                <p style="
                  font-family: Arial, sans-serif;
                  font-size: 13px;
                  color: #a78bfa;
                  margin: 0 0 6px 0;
                ">📺 ${video.channelTitle}</p>

                <!-- Stats Row -->
                <table cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <!-- View Count -->
                    <td style="padding-right: 8px; padding-bottom: 6px;">
                      <span style="
                        background: #1e1b4b;
                        color: #7c3aed;
                        font-family: Arial, sans-serif;
                        font-size: 12px;
                        font-weight: 700;
                        padding: 4px 10px;
                        border-radius: 20px;
                        border: 1px solid #3730a3;
                      ">👁️ ${formatViews(video.viewCount)} views</span>
                    </td>
                    <!-- Duration -->
                    ${video.duration ? `
                    <td style="padding-right: 8px; padding-bottom: 6px;">
                      <span style="
                        background: #052e16;
                        color: #4ade80;
                        font-family: Arial, sans-serif;
                        font-size: 12px;
                        font-weight: 600;
                        padding: 4px 10px;
                        border-radius: 20px;
                        border: 1px solid #166534;
                      ">⏱️ ${formatDurationDisplay(video.duration)}</span>
                    </td>` : ""}
                    <!-- Upload Date -->
                    <td style="padding-bottom: 6px;">
                      <span style="
                        background: #0f172a;
                        color: #64748b;
                        font-family: Arial, sans-serif;
                        font-size: 12px;
                        padding: 4px 10px;
                        border-radius: 20px;
                        border: 1px solid #1e293b;
                      ">📅 ${formatDate(video.publishedAt)}</span>
                    </td>
                  </tr>
                  <!-- India Badge -->
                  <tr>
                    <td colspan="3" style="padding-top: 2px;">
                      <span style="
                        background: #1c1917;
                        color: #f97316;
                        font-family: Arial, sans-serif;
                        font-size: 11px;
                        padding: 3px 8px;
                        border-radius: 20px;
                        border: 1px solid #431407;
                      ">🇮🇳 India · AI Score: ${video.relevanceScore || ""}</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    `
    )
    .join("");

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>YouTube AI Digest — ${today}</title>
</head>
<body style="margin:0; padding:0; background-color:#0d0d1a;">

  <!-- Outer wrapper -->
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#0d0d1a; padding: 30px 0;">
    <tr>
      <td align="center">

        <!-- Card Container -->
        <table width="680" cellpadding="0" cellspacing="0" border="0" style="
          background-color: #13132b;
          border-radius: 20px;
          overflow: hidden;
          border: 1px solid #2a2a4d;
          max-width: 680px;
          width: 100%;
        ">

          <!-- ===== HEADER ===== -->
          <tr>
            <td style="
              background: linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4c1d95 100%);
              padding: 40px 40px 30px 40px;
              text-align: center;
            ">
              <!-- Icon -->
              <div style="font-size: 48px; margin-bottom: 12px;">🤖</div>

              <!-- Title -->
              <h1 style="
                font-family: Arial, sans-serif;
                font-size: 28px;
                font-weight: 800;
                color: #ffffff;
                margin: 0 0 8px 0;
                letter-spacing: -0.5px;
              ">YouTube AI Digest</h1>

              <!-- Subtitle -->
              <p style="
                font-family: Arial, sans-serif;
                font-size: 15px;
                color: #c4b5fd;
                margin: 0 0 20px 0;
              ">${today}</p>

              <!-- Divider pill -->
              <div style="
                display: inline-block;
                background: rgba(255,255,255,0.1);
                color: #e9d5ff;
                font-family: Arial, sans-serif;
                font-size: 13px;
                font-weight: 600;
                padding: 6px 18px;
                border-radius: 30px;
                border: 1px solid rgba(255,255,255,0.15);
              ">🏆 Top 10 Most-Viewed AI Videos · Last 48 Hours</div>
            </td>
          </tr>

          <!-- ===== TOPICS COVERED ===== -->
          <tr>
            <td style="padding: 20px 40px; background-color: #0f0f24; border-bottom: 1px solid #2a2a3d;">
              <p style="
                font-family: Arial, sans-serif;
                font-size: 12px;
                color: #6366f1;
                font-weight: 700;
                margin: 0 0 10px 0;
                text-transform: uppercase;
                letter-spacing: 1px;
              ">Topics Monitored</p>
              <p style="
                font-family: Arial, sans-serif;
                font-size: 13px;
                color: #64748b;
                margin: 0;
                line-height: 1.8;
              ">
                🔹 AI agent tutorial &nbsp;·&nbsp;
                🔹 AI app development &nbsp;·&nbsp;
                🔹 AI game development<br/>
                🔹 AI automation tools &nbsp;·&nbsp;
                🔹 Build app using AI &nbsp;·&nbsp;
                🔹 No code AI agent
              </p>
            </td>
          </tr>

          <!-- ===== VIDEO LIST ===== -->
          <tr>
            <td style="padding: 10px 40px 20px 40px;">
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                ${videoCards}
              </table>
            </td>
          </tr>

          <!-- ===== FOOTER ===== -->
          <tr>
            <td style="
              background: linear-gradient(135deg, #0f0f24, #1e1b4b);
              padding: 24px 40px;
              text-align: center;
              border-top: 1px solid #2a2a3d;
            ">
              <p style="
                font-family: Arial, sans-serif;
                font-size: 13px;
                color: #4b5563;
                margin: 0 0 6px 0;
              ">Powered by <strong style="color: #7c3aed;">YouTube AI Monitoring Agent</strong></p>
              <p style="
                font-family: Arial, sans-serif;
                font-size: 12px;
                color: #374151;
                margin: 0;
              ">Delivered automatically every day at 6:00 AM IST • Built with Node.js + GitHub Actions</p>
            </td>
          </tr>

        </table>
        <!-- End Card -->

      </td>
    </tr>
  </table>

</body>
</html>
  `;
}

// ------------------------------------------------------------
// Send the email using Nodemailer + Gmail SMTP
// ------------------------------------------------------------
async function sendEmail(videos) {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_PASS,
    },
  });

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const mailOptions = {
    from: `"YouTube AI Agent 🤖" <${process.env.GMAIL_USER}>`,
    to: process.env.EMAIL_TO,
    subject: `🏆 Top 10 AI YouTube Videos — ${today}`,
    html: generateHTML(videos),
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`\n✅ Email sent successfully!`);
    console.log(`   📧 To: ${process.env.EMAIL_TO}`);
    console.log(`   🆔 Message ID: ${info.messageId}`);
  } catch (error) {
    console.error("❌ Failed to send email:", error.message);
    throw error;
  }
}

module.exports = { sendEmail };
