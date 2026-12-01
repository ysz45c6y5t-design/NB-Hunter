
const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const port = process.env.PORT || 3000;

async function inspect(username) {
  if (!/^[a-zA-Z0-9._]{2,24}$/.test(username)) {
    return { status: "unknown", reason: "Invalid username" };
  }

  try {
    const response = await fetch(
      `https://www.tiktok.com/@${encodeURIComponent(username)}`,
      {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
          "Accept": "text/html"
        },
        signal: AbortSignal.timeout(12000)
      }
    );

    const html = await response.text();

    const escaped = username.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const profileFound = new RegExp(
      `"uniqueId"\\s*:\\s*"${escaped}"`,
      "i"
    ).test(html);

    let status = "unknown";
    let reason = "Response does not prove account status";

    if (response.ok && profileFound) {
      status = "taken";
      reason = "Matching profile identifier found";
    }

    return {
      username,
      httpStatus: response.status,
      profileFound,
      status,
      reason,
      pageLength: html.length
    };

  } catch (error) {
    return {
      username,
      status: "unknown",
      reason: error.name === "TimeoutError"
        ? "Request timeout"
        : error.message
    };
  }
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (url.pathname === "/api/inspect") {
    const username = url.searchParams.get("username") || "";
    const result = await inspect(username);

    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    });

    return res.end(JSON.stringify(result));
  }

  const file = path.resolve(
    root,
    url.pathname === "/" ? "index.html" : "." + decodeURIComponent(url.pathname)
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
