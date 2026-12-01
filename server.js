
const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const port = process.env.PORT || 3000;

async function checkUsername(username) {
  if (!/^[a-zA-Z0-9._]{2,24}$/.test(username)) {
    return { status: "unknown", message: "صيغة غير صالحة" };
  }

  try {
    const response = await fetch(
      `https://www.tiktok.com/@${encodeURIComponent(username)}`,
      {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
          "Accept": "text/html"
        },
        signal: AbortSignal.timeout(10000)
      }
    );

    const html = await response.text();

    if (response.status === 404 ||
        /Couldn't find this account|Couldn't find this user/i.test(html)) {
      return { status: "available", message: "متاح مبدئياً" };
    }

    const escaped = username.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const profileFound = new RegExp(
      `"uniqueId"\\s*:\\s*"${escaped}"`,
      "i"
    ).test(html);

    if (response.ok && profileFound) {
      return { status: "taken", message: "محجوز" };
    }

    return { status: "unknown", message: "تعذر التأكد" };

  } catch {
    return { status: "unknown", message: "تعذر الاتصال" };
  }
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (url.pathname === "/api/check") {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");

    const username = url.searchParams.get("username") || "";
    const result = await checkUsername(username);

    res.writeHead(200);
    return res.end(JSON.stringify(result));
  }

  const pathname = decodeURIComponent(url.pathname);
  const file = path.resolve(
    root,
    pathname === "/" ? "index.html" : "." + pathname
  );

  if (!file.startsWith(root + path.sep) &&
      file !== path.join(root, "index.html")) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end("Not found");
    }

    res.writeHead(200, {
      "Content-Type": file.endsWith(".html")
        ? "text/html; charset=utf-8"
        : "application/octet-stream"
    });

    res.end(data);
  });

}).listen(port, "0.0.0.0", () => {
  console.log(`NB-Hunter running on ${port}`);
});
