const http = require("node:http");
const path = require("node:path");
const fs = require("node:fs");
const { once } = require("node:events");
const video = require("../skills/product-demo-video/scripts/film.cjs");
const audit = require("../skills/website-ux-audit/scripts/audit.cjs");
async function main() {
  const dir = path.resolve(process.argv[2] || "out/example");
  if (fs.existsSync(dir)) throw Error("Choose a new output directory.");
  const page = fs.readFileSync(path.join(__dirname, "split.html"));
  const server = http.createServer((req, res) => {
    if (req.url !== "/") {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(page);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/";
  try {
    await audit.run(
      { ...require("./audit.json"), url },
      path.join(dir, "audit"),
    );
    await video.run(
      { ...require("./film.json"), url },
      __dirname,
      path.join(dir, "film"),
    );
  } finally {
    server.close();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
