const { isAdmin, isNDH } = require("./settings");

/**
 * Kiểm tra xem userID có phải QTV nhóm Messenger hay không
 */
async function isThreadAdmin(api, threadID, userID, threadInfoCache = null) {
    if (!threadID || !userID) return false;
    try {
        const info = threadInfoCache || (await api.getThreadInfo(threadID));
        if (!info || !Array.isArray(info.adminIDs)) return false;
        const uid = String(userID);
        return info.adminIDs.some((a) => String(typeof a === "object" ? a.id ?? a.userID : a) === uid);
    } catch {
        return false;
    }
}

/**
 * Kiểm tra cấp độ quyền:
 * 0 = Mọi người
 * 1 = QTV nhóm (hoặc NDH / Admin Bot)
 * 2 = Người hỗ trợ (NDH) hoặc Admin Bot
 * 3 = Admin Bot
 */
async function checkPermission(api, threadID, userID, requiredLevel = 0, threadInfoCache = null) {
    if (requiredLevel <= 0) return true;
    const uid = String(userID || "");
    if (!uid) return false;

    if (requiredLevel >= 3) return isAdmin(uid);
    if (requiredLevel === 2) return isNDH(uid);

    // Level 1: Admin Bot, NDH, hoặc QTV nhóm
    if (isNDH(uid)) return true;
    return await isThreadAdmin(api, threadID, uid, threadInfoCache);
}

const ROLE_NAMES = [
    "Mọi người",
    "Quản trị viên nhóm (QTV)",
    "Người hỗ trợ (NDH)",
    "ADMIN BOT"
];

module.exports = {
    isThreadAdmin,
    checkPermission,
    ROLE_NAMES
};
