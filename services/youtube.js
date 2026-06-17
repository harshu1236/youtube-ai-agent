// ============================================================
// services/youtube.js
// YouTube Data API v3 — Search, Deduplicate & Rank Videos
// ============================================================

const axios = require("axios");

const API_KEY = process.env.YOUTUBE_API_KEY;
const YOUTUBE_SEARCH_URL = "https://www.googleapis.com/youtube/v3/search";
const YOUTUBE_VIDEOS_URL = "https://www.googleapis.com/youtube/v3/videos";

// ------------------------------------------------------------
// The 6 AI-focused topics we monitor daily
// ------------------------------------------------------------
const SEARCH_TOPICS = [
  "AI agent tutorial",
  "AI app development",
  "AI game development",
  "AI automation tools",
  "build app using AI",
  "no code AI agent",
];

// ------------------------------------------------------------
// Helper: Get ISO 8601 timestamp for exactly 48 hours ago
// ------------------------------------------------------------
function get48HoursAgoTimestamp() {
  const date = new Date();
  date.setHours(date.getHours() - 48);
  return date.toISOString();
}

// ------------------------------------------------------------
// Step 1: Search YouTube for videos matching a single query
// Returns array of { videoId, title, channelTitle, publishedAt, thumbnail }
// ------------------------------------------------------------
async function searchVideos(query) {
  try {
    const response = await axios.get(YOUTUBE_SEARCH_URL, {
      params: {
        key: API_KEY,
        q: query,
        part: "snippet",
        type: "video",
        order: "date",
        maxResults: 50,
        publishedAfter: get48HoursAgoTimestamp(),
        relevanceLanguage: "en",
      },
    });

    const items = response.data.items || [];

    return items.map((item) => ({
      videoId: item.id.videoId,
      title: item.snippet.title,
      channelTitle: item.snippet.channelTitle,
      publishedAt: item.snippet.publishedAt,
      thumbnail:
        item.snippet.thumbnails?.high?.url ||
        item.snippet.thumbnails?.medium?.url ||
        item.snippet.thumbnails?.default?.url ||
        "",
    }));
  } catch (error) {
    console.error(`❌ Search failed for query "${query}":`, error.message);
    return [];
  }
}

// ------------------------------------------------------------
// Step 2: Fetch real view counts for a batch of video IDs
// YouTube "videos" endpoint accepts up to 50 IDs at once
// Returns a map: { videoId -> viewCount }
// ------------------------------------------------------------
async function getVideoStats(videoIds) {
  try {
    const response = await axios.get(YOUTUBE_VIDEOS_URL, {
      params: {
        key: API_KEY,
        id: videoIds.join(","),
        part: "statistics",
        maxResults: 50,
      },
    });

    const statsMap = {};
    const items = response.data.items || [];

    items.forEach((item) => {
      statsMap[item.id] = parseInt(item.statistics?.viewCount || "0", 10);
    });

    return statsMap;
  } catch (error) {
    console.error("❌ Failed to fetch video statistics:", error.message);
    return {};
  }
}

// ------------------------------------------------------------
// Step 3: Master function — orchestrates the full pipeline
// Searches all topics → deduplicates → enriches → sorts → top 10
// ------------------------------------------------------------
async function getTopVideos() {
  console.log("🔍 Searching YouTube across all topics...\n");

  // --- Search all 6 topics in parallel for speed ---
  const searchPromises = SEARCH_TOPICS.map((topic) => {
    console.log(`   → Querying: "${topic}"`);
    return searchVideos(topic);
  });

  const resultsPerTopic = await Promise.all(searchPromises);

  // --- Merge all results into one flat array ---
  const allVideos = resultsPerTopic.flat();
  console.log(`\n📦 Total raw results fetched: ${allVideos.length}`);

  // --- Deduplicate by videoId (same video may appear in multiple topics) ---
  const seen = new Set();
  const uniqueVideos = allVideos.filter((video) => {
    if (seen.has(video.videoId)) return false;
    seen.add(video.videoId);
    return true;
  });
  console.log(`🧹 After deduplication: ${uniqueVideos.length} unique videos`);

  if (uniqueVideos.length === 0) {
    console.warn("⚠️  No videos found. Check your API key or search topics.");
    return [];
  }

  // --- Fetch real view counts (batch in groups of 50) ---
  const videoIds = uniqueVideos.map((v) => v.videoId);
  const batches = [];

  for (let i = 0; i < videoIds.length; i += 50) {
    batches.push(videoIds.slice(i, i + 50));
  }

  const statsMapArray = await Promise.all(
    batches.map((batch) => getVideoStats(batch))
  );

  // Merge all stats maps into one
  const statsMap = Object.assign({}, ...statsMapArray);

  // --- Attach view counts to each video ---
  const enrichedVideos = uniqueVideos.map((video) => ({
    ...video,
    viewCount: statsMap[video.videoId] || 0,
  }));

  // --- Sort by viewCount descending ---
  enrichedVideos.sort((a, b) => b.viewCount - a.viewCount);

  // --- Return top 10 ---
  const top10 = enrichedVideos.slice(0, 10);

  console.log("\n🏆 Top 10 Videos by View Count:");
  top10.forEach((video, index) => {
    console.log(
      `   ${index + 1}. [${video.viewCount.toLocaleString()} views] ${video.title}`
    );
  });

  return top10;
}

module.exports = { getTopVideos };
