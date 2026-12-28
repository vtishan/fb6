const { formatSeconds } = require("./format");

const VIDEO_ID_REGEX = /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|watch\?v=|watch\?.+&v=))([\w-]{11})/;

/**
 * Tìm kiếm video/nhạc trên YouTube bằng fetch thuần (không cần cài package ngoài)
 */
async function searchYouTube(query, limit = 5) {
    const cleanQuery = String(query || "").trim();
    if (!cleanQuery) return [];

    // Nếu người dùng dán trực tiếp link YouTube
    const idMatch = cleanQuery.match(VIDEO_ID_REGEX);
    if (idMatch) {
        const videoId = idMatch[1];
        const url = `https://www.youtube.com/watch?v=${videoId}`;
        try {
            const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
            const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(8000) });
            if (res.ok) {
                const data = await res.json();
                return [{
                    id: videoId,
                    title: data.title || "YouTube Video",
                    channel: data.author_name || "YouTube",
                    duration: "N/A",
                    url,
                    thumbnail: data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
                }];
            }
        } catch {}
        return [{
            id: videoId,
            title: "YouTube Video",
            channel: "YouTube",
            duration: "N/A",
            url,
            thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
        }];
    }

    // Tìm kiếm qua trang kết quả YouTube (ytInitialData)
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(cleanQuery)}&hl=vi&gl=VN`;
    const res = await fetch(searchUrl, {
        headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8"
        },
        signal: AbortSignal.timeout(10000)
    });

    if (!res.ok) {
        throw new Error(`YouTube phản hồi HTTP ${res.status}`);
    }

    const html = await res.text();
    const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/s) ||
                  html.match(/ytInitialData\s*=\s*(\{.*?\});/s);
    if (!match) return [];

    let data;
    try {
        data = JSON.parse(match[1]);
    } catch {
        return [];
    }

    const sections =
        data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];

    const videos = [];
    for (const section of sections) {
        const items = section?.itemSectionRenderer?.contents || [];
        for (const item of items) {
            const v = item?.videoRenderer;
            if (!v || !v.videoId) continue;

            const title = v.title?.runs?.map((r) => r.text).join("") || v.title?.simpleText || "Không rõ tiêu đề";
            const channel = v.ownerText?.runs?.map((r) => r.text).join("") || "YouTube";
            const duration = v.lengthText?.simpleText || (v.lengthText?.runs?.[0]?.text) || "Live/N/A";
            const views = v.shortViewCountText?.simpleText || "";

            videos.push({
                id: v.videoId,
                title,
                channel,
                duration,
                views,
                url: `https://www.youtube.com/watch?v=${v.videoId}`,
                thumbnail: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`
            });

            if (videos.length >= limit) return videos;
        }
    }

    return videos;
}

module.exports = {
    searchYouTube,
    search5: (query) => searchYouTube(query, 5),
    formatSeconds
};
