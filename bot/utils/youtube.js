const fs = require("node:fs");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { formatSeconds } = require("./format");

const VIDEO_ID_REGEX = /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|watch\?v=|watch\?.+&v=))([\w-]{11})/;
const MAX_BYTES = 25 * 1024 * 1024; // 25MB giới hạn upload Messenger

function getYtDlpPath() {
    const local = path.join(__dirname, "..", "bin", process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp");
    if (fs.existsSync(local)) return local;
    return "yt-dlp";
}

function getFfmpegPath() {
    const local = path.join(__dirname, "..", "bin", process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");
    if (fs.existsSync(local)) return local;
    return null;
}

function isDirectYouTubeUrl(query) {
    return VIDEO_ID_REGEX.test(String(query || ""));
}

function extractVideoId(query) {
    const m = String(query || "").match(VIDEO_ID_REGEX);
    return m ? m[1] : null;
}

/**
 * Tìm kiếm video/nhạc trên YouTube (mặc định 10 kết quả)
 */
async function searchYouTube(query, limit = 10) {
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

function runYtDlp(args, timeoutMs = 90000) {
    const bin = getYtDlpPath();
    return new Promise((resolve, reject) => {
        execFile(bin, args, { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
            if (err) {
                const msg = (stderr || err.message || "").split("\n").filter(Boolean).slice(-2).join(" | ");
                return reject(new Error(msg || "yt-dlp gặp lỗi."));
            }
            resolve(stdout);
        });
    });
}

function cleanupFile(filePath) {
    if (!filePath) return;
    try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {}
}

function findDownloadedFile(tempDir, prefix) {
    if (!fs.existsSync(tempDir)) return null;
    const files = fs.readdirSync(tempDir).filter((f) => f.startsWith(prefix) && !f.endsWith(".part") && !f.endsWith(".ytdl"));
    if (!files.length) return null;
    return path.join(tempDir, files[0]);
}

async function downloadWithYtDlp(urlOrId, mode = "audio") {
    const url = /^https?:\/\//i.test(urlOrId) ? urlOrId : `https://www.youtube.com/watch?v=${urlOrId}`;
    const tempDir = path.join(__dirname, "..", "temp");
    fs.mkdirSync(tempDir, { recursive: true });

    const prefix = `yt_${mode}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const outputTemplate = path.join(tempDir, `${prefix}.%(ext)s`);

    const ffmpegPath = getFfmpegPath();
    const format = mode === "audio"
        ? (ffmpegPath
            ? "234/233/bestaudio[protocol^=m3u8]/bestaudio[ext=m4a][filesize<=25M]/bestaudio[ext=m4a]/bestaudio"
            : "bestaudio[ext=m4a][filesize<=25M]/bestaudio[ext=m4a]/bestaudio[protocol^=m3u8]/bestaudio")
        : (ffmpegPath
            ? "230+234/bestvideo[protocol^=m3u8][height<=360]+bestaudio[protocol^=m3u8]/229+234/bestvideo[ext=mp4][vcodec^=avc1][height<=360]+bestaudio[ext=m4a]/bestvideo[height<=360]+bestaudio/best[ext=mp4]/18/best"
            : "best[ext=mp4][filesize<=25M]/best[ext=mp4]/18/best");

    const args = [
        "--no-playlist",
        "--no-warnings",
        "--force-ipv4",
        "--concurrent-fragments", "2",
        "--socket-timeout", "30",
        "--retries", "3",
        "--fragment-retries", "3",
        ...(ffmpegPath ? ["--ffmpeg-location", ffmpegPath] : []),
        ...(mode === "audio" && ffmpegPath ? ["-x", "--audio-format", "m4a"] : []),
        ...(mode === "video" && ffmpegPath ? ["--merge-output-format", "mp4"] : []),
        ...(mode === "video" && !ffmpegPath ? ["--extractor-args", "youtube:player_client=android_vr,default"] : []),
        "--max-filesize", "25m",
        "-f", format,
        "-o", outputTemplate,
        url
    ];

    try {
        await runYtDlp(args, 95000);
        const filePath = findDownloadedFile(tempDir, prefix);
        if (!filePath) {
            throw new Error("Không tải được tệp (có thể video vượt quá 25MB hoặc bị giới hạn).");
        }
        const stat = fs.statSync(filePath);
        if (stat.size === 0) {
            cleanupFile(filePath);
            throw new Error("Tệp tải về rỗng.");
        }
        if (stat.size > MAX_BYTES) {
            cleanupFile(filePath);
            throw new Error(`Tệp vượt quá giới hạn 25MB (${(stat.size / 1024 / 1024).toFixed(1)}MB).`);
        }
        return {
            filePath,
            fileName: path.basename(filePath),
            fileSize: stat.size
        };
    } catch (err) {
        const leftover = findDownloadedFile(tempDir, prefix);
        if (leftover) cleanupFile(leftover);
        throw err;
    }
}

module.exports = {
    searchYouTube,
    search5: (query) => searchYouTube(query, 5),
    search10: (query) => searchYouTube(query, 10),
    downloadAudio: (urlOrId) => downloadWithYtDlp(urlOrId, "audio"),
    downloadVideo: (urlOrId) => downloadWithYtDlp(urlOrId, "video"),
    cleanupFile,
    isDirectYouTubeUrl,
    extractVideoId,
    formatSeconds
};
