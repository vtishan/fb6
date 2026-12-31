const fs = require("node:fs");
const path = require("node:path");
const { isAdmin, isNDH } = require("./settings");

const devConfigPath = path.join(__dirname, "..", "commands", "Deverloper", "dev.json");

function getDevelopers() {
    try {
        if (fs.existsSync(devConfigPath)) {
            const raw = fs.readFileSync(devConfigPath, "utf8");
            const data = raw.trim() ? JSON.parse(raw) : {};
            const list = Array.isArray(data) ? data : (Array.isArray(data.DEVELOPERS) ? data.DEVELOPERS : []);
            return Array.from(new Set(list.map((id) => String(id).trim()).filter(Boolean)));
        }
    } catch (err) {
        console.error("[DEV CONFIG] Lỗi đọc dev.json:", err.message);
    }
    return [];
}

function isDeveloper(userID) {
    if (!userID) return false;
    return getDevelopers().includes(String(userID));
}

function hasAdminInInfo(info, uid) {
    if (!info || !Array.isArray(info.adminIDs)) return false;
    return info.adminIDs.some((a) => String(typeof a === "object" ? a.id ?? a.userID : a) === uid);
}

/**
 * Kiểm tra xem userID có phải QTV nhóm Messenger hay không
 */
async function isThreadAdmin(api, threadID, userID, threadInfoCache = null) {
    if (!threadID || !userID) return false;
    const uid = String(userID);
    try {
        const info = threadInfoCache || (await api.getThreadInfo(threadID));
        if (hasAdminInInfo(info, uid)) return true;
        // Nếu cache không thấy, thử làm mới trực tiếp từ Facebook
        if (!threadInfoCache) {
            const fresh = await api.getThreadInfo(threadID, { forceRefresh: true }).catch(() => null);
            return hasAdminInInfo(fresh, uid);
        }
        return false;
    } catch {
        return false;
    }
}

/**
 * Kiểm tra cấp độ quyền:
 * 0 = Mọi người
 * 1 = QTV nhóm (hoặc NDH / Admin Bot / Developer)
 * 2 = Người hỗ trợ (NDH) / Admin Bot / Developer
 * 3 = Admin Bot / Developer
 * 4 = Developer (chỉ theo UID trong bot/commands/Deverloper/dev.json)
 */
async function checkPermission(api, threadID, userID, requiredLevel = 0, threadInfoCache = null) {
    if (requiredLevel <= 0) return true;
    const uid = String(userID || "");
    if (!uid) return false;

    if (requiredLevel >= 4) return isDeveloper(uid);
    if (isDeveloper(uid)) return true;
    if (requiredLevel === 3) return isAdmin(uid);
    if (requiredLevel === 2) return isNDH(uid);

    // Level 1: Admin Bot, NDH, Developer hoặc QTV nhóm
    if (isNDH(uid)) return true;
    return await isThreadAdmin(api, threadID, uid, threadInfoCache);
}

const ROLE_NAMES = [
    "Mọi người",
    "Quản trị viên nhóm (QTV)",
    "Người hỗ trợ (NDH)",
    "ADMIN BOT",
    "👑 VUA (DEVELOPER)"
];

module.exports = {
    getDevelopers,
    isDeveloper,
    isThreadAdmin,
    checkPermission,
    ROLE_NAMES
};
