const fs = require("node:fs");
const path = require("node:path");

const MEDIA_DIR = path.join(__dirname, "..", "data", "media");

// Lưu các URL đã phát trong lượt hiện tại theo từng danh sách (tránh lặp video khi đã cache)
const playedHistory = new WeakMap();
const playedByKey = new Map();

/**
 * Chọn video 100% ưu tiên các video đã có trong media_cache.json (gửi tức thì).
 * Chạy hết 1 lượt không trùng trong nhóm đã cache rồi mới reset xáo lại lượt mới.
 * Khi chủ đề chưa có video nào trong cache thì chọn ngẫu nhiên để tải & cache video đầu tiên.
 */
function pickMediaVideo(list, mediaCache = {}, preferCachedRatio = 1.0) {
    if (!Array.isArray(list) || list.length === 0) return null;

    const cached = list.filter((url) => Boolean(mediaCache?.[url]));
    const pool = (cached.length > 0 && (cached.length === list.length || Math.random() < preferCachedRatio))
        ? cached
        : list;

    // Tạo khóa nhận diện danh sách dựa trên phần tử đầu + độ dài (không lặp trong 1 lượt)
    const key = `${pool.length}:${list[0]}`;
    let used = playedByKey.get(key);
    if (!used) {
        used = new Set();
        playedByKey.set(key, used);
    }

    let remaining = pool.filter((url) => !used.has(url));
    if (remaining.length === 0) {
        used.clear();
        remaining = pool;
    }

    const chosen = remaining[Math.floor(Math.random() * remaining.length)];
    used.add(chosen);
    return chosen;
}

/**
 * Lấy danh sách URL chưa được cache cần pre-warm theo kiểu xen kẽ vòng tròn (round-robin):
 * anime #1 → ff #1 → gai #1 → sad #1 → trai #1 → anime #2 → ...
 * giúp mọi chủ đề đều có sẵn video cache sớm nhất có thể.
 */
function buildPrewarmQueue(mediaCache = {}, perCategory = 0) {
    const buckets = [];
    if (!fs.existsSync(MEDIA_DIR)) return [];
    const cap = Number.isFinite(Number(perCategory)) && Number(perCategory) > 0 ? Number(perCategory) : 0;
    const files = fs.readdirSync(MEDIA_DIR).filter((f) => f.endsWith(".json")).sort();
    for (const file of files) {
        try {
            const list = JSON.parse(fs.readFileSync(path.join(MEDIA_DIR, file), "utf8"));
            if (!Array.isArray(list) || !list.length) continue;
            const category = path.basename(file, ".json");
            const already = list.filter((url) => Boolean(mediaCache?.[url])).length;
            const uncached = list.filter((url) => !mediaCache?.[url]);
            const slice = cap > 0
                ? uncached.slice(0, Math.max(0, cap - already))
                : uncached;
            if (slice.length) {
                buckets.push(slice.map((url) => ({ category, url })));
            }
        } catch {}
    }

    const queue = [];
    let index = 0;
    while (true) {
        let added = false;
        for (const bucket of buckets) {
            if (index < bucket.length) {
                queue.push(bucket[index]);
                added = true;
            }
        }
        if (!added) break;
        index++;
    }
    return queue;
}

module.exports = {
    pickMediaVideo,
    buildPrewarmQueue
};
