# 🤖 YouTube AI Monitoring Agent

A production-ready Node.js automation agent that daily monitors, filters, scores, and delivers the top AI-related YouTube videos from India directly to your inbox.

Designed to run completely serverless via GitHub Actions at **6:00 AM IST** daily.

---

## 🎯 Features

- **India-Focused Search:** Targets videos matching `regionCode: "IN"`.
- **Smart Semantic Filtering:** Evaluates title and description relevance against multiple keyword clusters (AI Terms, Dev/Build Intent, Tutorial Intent, and Junk Penalty filter).
- **Duration Verification:** Filters out short clips and YouTube Shorts (requires duration $\ge 8$ minutes).
- **Premium Email Digest:** Delivers a beautifully structured, dark-themed HTML email complete with channel badges, thumbnails, view counts, duration, and AI score rankings.
- **Deduplication:** Aggregates multi-topic results and guarantees 10 unique, top-viewed long-form videos.

---

## 📂 Project Structure

```
youtube-ai-agent/
├── 📄 index.js             # Main orchestrator / entry point
├── 📄 .env                 # Local secrets (gitignored)
├── 📄 .env.example         # Template for environment variables
├── 📄 .gitignore           # Excludes node_modules and .env
├── 📄 package.json         # NPM manifest & dependencies
└── 📁 services/
      ├── 📄 youtube.js     # Video fetching, semantic scoring, & filters
      └── 📄 mail.js        # Email formatting (HTML) & Nodemailer SMTP
```

---

## 🚀 Setup & Local Execution

### 1. Install Dependencies
Ensure you have [Node.js](https://nodejs.org/) installed, then run:
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to a new `.env` file:
```bash
cp .env.example .env
```
Fill in the following credentials:
- `YOUTUBE_API_KEY`: A YouTube Data API v3 key from the [Google Cloud Console](https://console.cloud.google.com/).
- `GMAIL_USER`: The sender's Gmail address.
- `GMAIL_PASS`: A 16-character **Gmail App Password** (enable 2-Step Verification $\rightarrow$ search for "App Passwords" in Google Account settings).
- `EMAIL_TO`: The destination email address where you want to receive the digest.

### 3. Run Locally
Execute the orchestrator:
```bash
node index.js
```

---

## 🛠️ Customization & Fine-Tuning

All code configuration resides in [services/youtube.js](file:///E:/youtube%20ai%20agent/services/youtube.js):

### 1. Add or Change Search Topics
Modify the `SEARCH_TOPICS` array to add/remove search phrases:
```javascript
const SEARCH_TOPICS = [
  "AI agent tutorial",
  "AI app development",
  "AI game development",
  // Add new search phrases here...
];
```

### 2. Tweak Semantic Scoring
Adjust the keyword weights or threshold in `scoreVideo()`:
- **`AI_TERMS`**: Target technology words (e.g. `gpt`, `claude`, `gemini`, `llm`).
- **`DEV_TERMS`**: Target build and development intent words (e.g. `build`, `tutorial`, `coding`).
- **`TUTORIAL_TERMS`**: Bonus points for educational intent.
- **`JUNK_TERMS`**: Automatic penalties for unrelated/clickbait content (e.g., `crypto`, `stock market`, `news`).
- **`MIN_RELEVANCE`**: Change this constant to make the relevance filter stricter or more relaxed.

### 3. Change Duration Limits
Change `MIN_DURATION_MINS` to filter videos of a specific minimum length:
```javascript
const MIN_DURATION_MINS = 8; // Change as needed (e.g., 5 or 10 mins)
```

---

## ☁️ Deployment (GitHub Actions)

Automation runs daily on GitHub's free runners using the workflow configured in `.github/workflows/daily.yml`.

### 1. Add Secrets to GitHub
Go to your repository on GitHub:
1. Navigate to **Settings** $\rightarrow$ **Secrets and variables** $\rightarrow$ **Actions**.
2. Click **New repository secret** and add the following four secrets matching your `.env` values:
   - `YOUTUBE_API_KEY`
   - `GMAIL_USER`
   - `GMAIL_PASS`
   - `EMAIL_TO`

### 2. Daily Cron Automation
The action executes automatically at **6:00 AM IST (00:30 UTC)** daily.

### 3. Manual Execution
To manually run the workflow at any time:
1. Go to the **Actions** tab of your repository.
2. Select **YouTube AI Daily Digest** on the left.
3. Click **Run workflow** $\rightarrow$ click the green **Run workflow** button.
