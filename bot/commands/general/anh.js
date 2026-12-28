const botCommand = require("./bot");

module.exports = {
    ...botCommand,
    name: "anh",
    description: "Trò chuyện cùng Bot AI (alias của !bot)",
    aliases: ["beanh", "chatbot"]
};
