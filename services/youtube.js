// ============================================================
// services/youtube.js  (v2 — Smart Semantic Filtering)
// YouTube Data API v3 — India-focused, semantically scored
// ============================================================

const axios = require("axios");

const API_KEY = process.env.YOUTUBE_API_KEY;
const YOUTUBE_SEARCH_URL = "https://www.googleapis.com/youtube/v3/search";
const YOUTUBE_VIDEOS_URL  = "https://www.googleapis.com/youtube/v3/videos";

// ── Config ────────────────────────────────────────────────────
const REGION_CODE       = "IN";          // India only
const MAX_RESULTS_PAGE  = 50;            // Max per API page
const MAX_PAGES         = 3;             // Pages to fetch per query
const MIN_DURATION_MINS = 8;             // Exclude Shorts / clips
const MIN_RELEVANCE     = 3;             // Minimum score to keep a video
const TOP_N             = 10;            // Final digest size

// ── Search topics ─────────────────────────────────────────────
const SEARCH_TOPICS = [
  "AI agent tutorial",
  "AI app development",
  "AI game development",
  "AI automation tools",
  "build app using AI",
  "no code AI agent",
  "GPT app tutorial",
  "Gemini API tutorial",
  "build AI chatbot",
  "AI SaaS tutorial",
];

// ============================================================
// SEMANTIC SCORING SYSTEM
// ============================================================

// Cluster A — AI / Technology terms  (+2 each, max +2 total)
const AI_TERMS = [
  "ai", "gpt", "gemini", "claude", "llm", "chatgpt",
  "openai", "langchain", "ai agent", "automation",
  "machine learning", "deep learning", "generative ai",
  "copilot", "cursor", "bolt", "v0", "lovable",
];

// Cluster B — Development / Build intent  (+2 each, max +2 total)
const DEV_TERMS = [
  "build", "create", "tutorial", "step by step", "full guide",
  "coding", "development", "android", "app", "game", "saas",
  "workflow", "api", "bot", "software", "project", "course",
  "how to", "make", "develop", "deploy", "integrate", "launch",
  "automate", "no code", "low code", "vibe code", "vibecoding",
];

// Cluster C — Tutorial / Guide intent bonus  (+1)
const TUTORIAL_TERMS = [
  "tutorial", "guide", "step by step", "full course",
  "beginners", "explained", "walkthrough", "demo", "learn",
];

// Junk — penalise unrelated content  (−3)
const JUNK_TERMS = [
  "stock market", "investment", "finance", "crypto",
  "news", "prediction", "future of ai", "motivation",
  "reaction", "podcast", "celebrity", "review", "unboxing",
  "lego", "minecraft", "roblox", "fortnite",
  "entertainment", "drama", "vlog",
];

/**
 * Score a video against the semantic clusters.
 * Checks BOTH title and description.
 * @returns {number} relevance score
 */
function scoreVideo(title = "", description = "") {
  const text = `${title} ${description}`.toLowerCase();
  let score = 0;

  // AI term match → +2 (cap at one cluster bonus)
  const hasAI = AI_TERMS.some((t) => text.includes(t));
  if (hasAI) score += 2;

  // Dev term match → +2
  const hasDev = DEV_TERMS.some((t) => text.includes(t));
  if (hasDev) score += 2;

  // Tutorial bonus → +1
  const hasTutorial = TUTORIAL_TERMS.some((t) => text.includes(t));
  if (hasTutorial) score += 1;

  // Junk penalty → −3
  const isJunk = JUNK_TERMS.some((t) => text.includes(t));
  if (isJunk) score -= 3;

  return score;
}

// ============================================================
// HELPERS
// ============================================================

/** ISO 8601 timestamp for exactly 48 hours ago */
function get48HoursAgoTimestamp() {
  const date = new Date();
  date.setHours(date.getHours() - 48);
  return date.toISOString();
}

/** Parse ISO 8601 duration (PT1H23M45S) → total minutes */
function parseDurationMinutes(iso) {
  if (!iso) return 0;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const h = parseInt(match[1] || "0", 10);
  const m = parseInt(match[2] || "0", 10);
  const s = parseInt(match[3] || "0", 10);
  return h * 60 + m + s / 60;
}

/** Human-readable duration string */
function formatDuration(iso) {
  if (!iso) return "Unknown";
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return iso;
  const h = match[1] ? `${match[1]}h ` : "";
  const m = match[2] ? `${match[2]}m ` : "";
  const s = match[3] ? `${match[3]}s` : "";
  return `${h}${m}${s}`.trim();
}

// ============================================================
// STEP 1 — SEARCH  (multi-page, India-only)
// ============================================================

/**
 * Search YouTube for one query, fetching up to MAX_PAGES pages.
 * Returns raw items with videoId, snippet basics.
 */
async function searchVideos(query, publishedAfter) {
  const results = [];
  let pageToken = null;
  let pagesFetched = 0;

  while (pagesFetched < MAX_PAGES) {
    try {
      const params = {
        key:            API_KEY,
        q:              query,
        part:           "snippet",
        type:           "video",
        order:          "viewCount",
        regionCode:     REGION_CODE,
        maxResults:     MAX_RESULTS_PAGE,
        publishedAfter: publishedAfter,
      };
      if (pageToken) params.pageToken = pageToken;

      const res = await axios.get(YOUTUBE_SEARCH_URL, { params });
      const items = res.data.items || [];

      items.forEach((item) => {
        results.push({
          videoId:      item.id.videoId,
          title:        item.snippet.title,
          description:  item.snippet.description || "",
          channelTitle: item.snippet.channelTitle,
          publishedAt:  item.snippet.publishedAt,
          thumbnail:
            item.snippet.thumbnails?.high?.url ||
            item.snippet.thumbnails?.medium?.url ||
            item.snippet.thumbnails?.default?.url || "",
        });
      });

      pageToken = res.data.nextPageToken || null;
      pagesFetched++;
      if (!pageToken) break; // no more pages
    } catch (err) {
      console.error(`   ⚠️  Search error for "${query}" (page ${pagesFetched + 1}): ${err.message}`);
      break;
    }
  }

  return results;
}

// ============================================================
// STEP 2 — ENRICH  (statistics + contentDetails)
// ============================================================

/**
 * Fetch statistics AND contentDetails for a batch of video IDs.
 * Returns map: videoId → { viewCount, duration, durationMinutes }
 */
async function getVideoDetails(videoIds) {
  const detailsMap = {};
  // Batch in chunks of 50 (API limit)
  for (let i = 0; i < videoIds.length; i += 50) {
    const batch = videoIds.slice(i, i + 50);
    try {
      const res = await axios.get(YOUTUBE_VIDEOS_URL, {
        params: {
          key:  API_KEY,
          id:   batch.join(","),
          part: "statistics,contentDetails",
        },
      });
      (res.data.items || []).forEach((item) => {
        const dur = item.contentDetails?.duration || "";
        detailsMap[item.id] = {
          viewCount:       parseInt(item.statistics?.viewCount || "0", 10),
          duration:        dur,
          durationMinutes: parseDurationMinutes(dur),
        };
      });
    } catch (err) {
      console.error(`   ⚠️  Stats fetch error (batch ${i / 50 + 1}): ${err.message}`);
    }
  }
  return detailsMap;
}

// ============================================================
// MASTER FUNCTION — Full pipeline
// ============================================================

async function getTopVideos() {
  const publishedAfter = get48HoursAgoTimestamp();
  const cutoffDate     = new Date(publishedAfter);

  console.log("============================================================");
  console.log(" 🔍 YouTube AI Agent v2 — Smart Semantic Pipeline");
  console.log(`    Region     : ${REGION_CODE} (India)`);
  console.log(`    Published ≥: ${publishedAfter}`);
  console.log(`    Min length : ${MIN_DURATION_MINS} minutes`);
  console.log(`    Min score  : ${MIN_RELEVANCE}`);
  console.log("============================================================\n");

  // ── 1. Search all topics (parallel) ─────────────────────────
  console.log(`📡 Searching ${SEARCH_TOPICS.length} topics (up to ${MAX_PAGES} pages each)...`);
  const searchPromises = SEARCH_TOPICS.map((topic) => {
    process.stdout.write(`   → "${topic}" `);
    return searchVideos(topic, publishedAfter).then((r) => {
      process.stdout.write(`(${r.length} results)\n`);
      return r;
    });
  });
  const perTopicResults = await Promise.all(searchPromises);
  const allRaw = perTopicResults.flat();
  console.log(`\n📦 [FILTER 1] Total raw collected : ${allRaw.length}`);

  // ── 2. Deduplicate by videoId ────────────────────────────────
  const seen = new Set();
  const unique = allRaw.filter((v) => {
    if (seen.has(v.videoId)) return false;
    seen.add(v.videoId);
    return true;
  });
  console.log(`🧹 [FILTER 2] After deduplication : ${unique.length}`);

  // ── 3. Strict 48-hour date verification ─────────────────────
  const within48h = unique.filter((v) => {
    const pub = new Date(v.publishedAt);
    return pub >= cutoffDate;
  });
  console.log(`📅 [FILTER 3] After 48h check     : ${within48h.length}`);

  // ── 4. Semantic relevance scoring ───────────────────────────
  const scored = within48h.map((v) => ({
    ...v,
    relevanceScore: scoreVideo(v.title, v.description),
  }));
  const relevant = scored.filter((v) => v.relevanceScore >= MIN_RELEVANCE);
  console.log(`🧠 [FILTER 4] After semantic score : ${relevant.length} (score ≥ ${MIN_RELEVANCE})`);

  if (relevant.length === 0) {
    console.warn("\n⚠️  No videos passed semantic filter. Lowering threshold and retrying...");
    // Fallback: relax threshold to 2
    const fallback = scored.filter((v) => v.relevanceScore >= 2);
    console.warn(`   Fallback pool: ${fallback.length} videos at score ≥ 2`);
    if (fallback.length === 0) {
      console.error("❌ No relevant videos found. Check topics or API quota.");
      return [];
    }
    relevant.push(...fallback);
  }

  // ── 5. Fetch details (stats + duration) ─────────────────────
  console.log(`\n📊 Fetching statistics + duration for ${relevant.length} videos...`);
  const videoIds  = relevant.map((v) => v.videoId);
  const detailsMap = await getVideoDetails(videoIds);

  // Attach details
  const enriched = relevant.map((v) => ({
    ...v,
    viewCount:       detailsMap[v.videoId]?.viewCount       || 0,
    duration:        detailsMap[v.videoId]?.duration        || "",
    durationMinutes: detailsMap[v.videoId]?.durationMinutes || 0,
  }));

  // ── 6. Duration filter — exclude Shorts / clips ─────────────
  const longForm = enriched.filter((v) => v.durationMinutes >= MIN_DURATION_MINS);
  console.log(`⏱️  [FILTER 5] After duration filter: ${longForm.length} (≥ ${MIN_DURATION_MINS} min)`);

  if (longForm.length === 0) {
    console.warn("⚠️  No long-form videos found. Relaxing duration to 2 min...");
    const relaxed = enriched.filter((v) => v.durationMinutes >= 2);
    console.warn(`   Fallback pool: ${relaxed.length} videos`);
    longForm.push(...relaxed);
  }

  // ── 7. Sort by viewCount descending ─────────────────────────
  longForm.sort((a, b) => b.viewCount - a.viewCount);

  // ── 8. Minimum quality check ────────────────────────────────
  const top = longForm.slice(0, TOP_N);
  if (top.length > 0 && top[0].viewCount < 5000) {
    console.warn(`\n⚠️  Quality check: top video has only ${top[0].viewCount} views.`);
    console.warn("   Consider expanding pagination or broadening topics.\n");
  }

  // ── 9. Final report ─────────────────────────────────────────
  console.log(`\n🏆 Final Top ${top.length} Videos (India, Last 48h, Sorted by Views):`);
  console.log("─".repeat(70));
  top.forEach((v, i) => {
    console.log(
      `${String(i + 1).padStart(2)}. [${v.viewCount.toLocaleString("en-IN")} views] ` +
      `[Score: ${v.relevanceScore}] [${formatDuration(v.duration)}]`
    );
    console.log(`    ${v.title}`);
    console.log(`    📺 ${v.channelTitle}`);
  });
  console.log("─".repeat(70));

  return top;
}

module.exports = { getTopVideos };
