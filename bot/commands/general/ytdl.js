const singCommand = require("./sing");

module.exports = {
    ...singCommand,
    name: "ytdl",
    description: "Tìm và gửi link bài hát YouTube đầu tiên (alias của !sing)",
    aliases: ["playaudio", "mp3", "playsong"]
};
