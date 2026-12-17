const { createReadStream } = require("node:fs");
const { createServer } = require("node:http");

function taoMayChuMedia(cacTep) {
  return createServer((request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    const tep = cacTep.get(request.url);
    if (!tep) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      "Content-Type": tep.mimeType,
      "Content-Length": tep.size,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    if (request.method === "HEAD") response.end();
    else {
      const stream = createReadStream(tep.path);
      stream.on("error", (loi) => response.destroy(loi));
      response.on("close", () => stream.destroy());
      stream.pipe(response);
    }
  });
}

module.exports = { taoMayChuMedia };
