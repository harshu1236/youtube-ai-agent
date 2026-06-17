// ============================================================
// index.js
// YouTube AI Monitoring Agent — Main Entry Point
// ============================================================
// Loads environment variables → Fetches top YouTube videos
// → Sends HTML email digest
// ============================================================

require("dotenv").config();

const { getTopVideos } = require("./services/youtube");
const { sendEmail } = require("./services/mail");

// ------------------------------------------------------------
// Validate that all required environment variables are present
// ------------------------------------------------------------
function validateEnv() {
  const required = ["YOUTUBE_API_KEY", "GMAIL_USER", "GMAIL_PASS", "EMAIL_TO"];
  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    console.error("❌ Missing required environment variables:");
    missing.forEach((key) => console.error(`   - ${key}`));
    console.error("\n💡 Please check your .env file and try again.");
    process.exit(1);
  }
}

// ------------------------------------------------------------
// Main function — orchestrates the full pipeline
// ------------------------------------------------------------
async function main() {
  console.log("============================================================");
  console.log("  🤖 YouTube AI Monitoring Agent — Starting...");
  console.log("============================================================");
  console.log(`  🕐 Run time: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`);
  console.log("============================================================\n");

  try {
    // Step 1: Validate environment variables
    console.log("🔐 Step 1: Validating environment variables...");
    validateEnv();
    console.log("   ✅ All environment variables are set.\n");

    // Step 2: Fetch top 10 YouTube videos
    console.log("📺 Step 2: Fetching top AI videos from YouTube...");
    const topVideos = await getTopVideos();

    if (!topVideos || topVideos.length === 0) {
      console.warn("\n⚠️  No videos found. Email will not be sent.");
      console.warn("   Possible reasons:");
      console.warn("   - YouTube API quota exceeded");
      console.warn("   - No videos published in the last 48 hours for these topics");
      console.warn("   - Invalid API key");
      process.exit(0);
    }

    console.log(`\n   ✅ Found ${topVideos.length} top videos.\n`);

    // Step 3: Send the email digest
    console.log("📧 Step 3: Sending email digest...");
    await sendEmail(topVideos);

    console.log("\n============================================================");
    console.log("  ✅ YouTube AI Agent completed successfully!");
    console.log("============================================================\n");

  } catch (error) {
    console.error("\n============================================================");
    console.error("  ❌ Agent failed with an error:");
    console.error(`  ${error.message}`);
    console.error("============================================================\n");
    process.exit(1);
  }
}

// Run the agent
main();
