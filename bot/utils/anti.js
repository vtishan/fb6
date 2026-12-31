const { getSettings, saveSettings } = require("./settings");

function getAntiConfig(threadID) {
    const settings = getSettings();
    const anti = settings.threads?.[String(threadID)]?.anti || {};
    return {
        antijoin: Boolean(anti.antijoin),
        antiout: Boolean(anti.antiout)
    };
}

function setAntiConfig(threadID, key, value) {
    const settings = getSettings();
    const tKey = String(threadID);
    if (!settings.threads) settings.threads = {};
    if (!settings.threads[tKey]) settings.threads[tKey] = {};
    if (!settings.threads[tKey].anti) settings.threads[tKey].anti = {};
    settings.threads[tKey].anti[key] = Boolean(value);
    saveSettings(settings);
    return settings.threads[tKey].anti;
}

module.exports = { getAntiConfig, setAntiConfig };
