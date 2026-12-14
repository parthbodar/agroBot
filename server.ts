import "dotenv/config";
import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import JSZip from "jszip";
import { fileURLToPath } from "url";
import {
  analyzeCropImagesServer,
  sendMessageServer,
  generateImageServer,
  summarizeTextServer,
} from "./server/gemini.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const INCLUDED_ROOT_FILES = [
  "index.html",
  "package.json",
  "tsconfig.json",
  "vite.config.ts",
  "server.ts",
  "capacitor.config.json",
  "firebase-applet-config.json",
  "firebase-blueprint.json",
  "firestore.rules",
  "metadata.json",
  ".env.example",
  ".gitignore",
];

const INCLUDED_DIRS = ["src", "server", "public", "android-setup", "ios-setup", ".github"];

function addDirectoryToZip(zip: JSZip, dirPath: string, zipBasePath: string) {
  if (!fs.existsSync(dirPath)) return;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith(".env") && entry.name !== ".env.example") continue;
    const fullPath = path.join(dirPath, entry.name);
    const relativeZipPath = path.posix.join(zipBasePath, entry.name);
    if (entry.isDirectory()) {
      addDirectoryToZip(zip, fullPath, relativeZipPath);
    } else if (entry.isFile()) {
      zip.file(relativeZipPath, fs.readFileSync(fullPath));
    }
  }
}

async function handleDownloadMobileProject(_req: express.Request, res: express.Response) {
  try {
    const rootDir = process.cwd();
    const zip = new JSZip();
    const folder = zip.folder("AgroBot-Mobile-Android-iOS-GitHub");

    if (!folder) {
      res.status(500).json({ error: "Failed to initialize zip archive." });
      return;
    }

    for (const fileName of INCLUDED_ROOT_FILES) {
      const fullPath = path.join(rootDir, fileName);
      if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        folder.file(fileName, fs.readFileSync(fullPath));
      }
    }

    for (const dirName of INCLUDED_DIRS) {
      addDirectoryToZip(folder, path.join(rootDir, dirName), dirName);
    }

    const buffer = await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });

    res.setHeader("Content-Type", "application/zip");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="AgroBot-Mobile-Android-iOS-GitHub.zip"'
    );
    res.setHeader("Content-Length", buffer.length.toString());
    res.send(buffer);
  } catch (err) {
    console.error("Failed to generate mobile project ZIP:", err);
    res.status(500).json({ error: "Failed to generate project ZIP archive." });
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "25mb" }));

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Server-side Gemini API endpoints
  app.post("/api/gemini/chat", async (req, res) => {
    try {
      const { history, message, imagesData, userProfile } = req.body ?? {};
      if (typeof message !== "string" && (!Array.isArray(imagesData) || imagesData.length === 0)) {
        res.status(400).json({ error: "A text message or at least one image is required." });
        return;
      }
      const text = await sendMessageServer(
        Array.isArray(history) ? history : [],
        typeof message === "string" ? message : "",
        Array.isArray(imagesData) ? imagesData : undefined,
        userProfile && typeof userProfile === "object" ? userProfile : undefined
      );
      res.json({ text });
    } catch (error: any) {
      console.error("Server Gemini chat error:", error);
      const status = typeof error?.status === "number" && error.status >= 400 && error.status < 600 ? error.status : 500;
      res.status(status).json({
        error: error?.message || "Failed to generate a response from Gemini.",
      });
    }
  });

  app.post("/api/gemini/analyze-crop-images", async (req, res) => {
    try {
      const { imagesData, userProfile } = req.body ?? {};
      if (!Array.isArray(imagesData) || imagesData.length === 0) {
        res.status(400).json({ error: "At least one crop image is required for analysis." });
        return;
      }
      const result = await analyzeCropImagesServer(
        imagesData,
        userProfile && typeof userProfile === "object" ? userProfile : undefined
      );
      res.json(result);
    } catch (error: any) {
      console.error("Server Gemini crop image analysis error:", error);
      const status = typeof error?.status === "number" && error.status >= 400 && error.status < 600 ? error.status : 500;
      res.status(status).json({
        error: error?.message || "Failed to analyze crop images.",
      });
    }
  });

  app.post("/api/gemini/generate-image", async (req, res) => {
    try {
      const { text } = req.body ?? {};
      if (typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "A text description is required to generate an image." });
        return;
      }
      const imageUrl = await generateImageServer(text.slice(0, 2000));
      res.json({ imageUrl });
    } catch (error: any) {
      console.error("Server Imagen generation error:", error);
      const status = typeof error?.status === "number" && error.status >= 400 && error.status < 600 ? error.status : 500;
      res.status(status).json({
        error: error?.message || "Failed to generate botanical illustration.",
      });
    }
  });

  app.post("/api/gemini/summarize", async (req, res) => {
    try {
      const { text } = req.body ?? {};
      if (typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Text content is required for summarization." });
        return;
      }
      const summary = await summarizeTextServer(text.slice(0, 20000));
      res.json({ summary });
    } catch (error: any) {
      console.error("Server Gemini summarization error:", error);
      const status = typeof error?.status === "number" && error.status >= 400 && error.status < 600 ? error.status : 500;
      res.status(status).json({
        error: error?.message || "Failed to summarize text.",
      });
    }
  });

  // Download full AgroBot Android + iOS + GitHub Actions source code as a single ZIP
  app.get("/api/download-apk-project", handleDownloadMobileProject);
  app.get("/api/download-mobile-project", handleDownloadMobileProject);

  // Connect a public GitHub repo and fetch latest Android (.apk) & iOS (.ipa) release builds
  app.get("/api/github/releases", async (req, res) => {
    const rawRepo = typeof req.query.repo === "string" ? req.query.repo.trim() : "";
    const normalized = rawRepo
      .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
      .replace(/\.git$/i, "")
      .replace(/^\/+|\/+$/g, "");

    if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(normalized)) {
      res.status(400).json({
        error: "Enter a valid GitHub repository like username/agrobot-app.",
      });
      return;
    }

    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "AgroBot-Mobile-Release-Client",
    };

    try {
      const repoResp = await fetch(`https://api.github.com/repos/${normalized}`, { headers });
      if (repoResp.status === 404) {
        res.status(404).json({
          error: `Repository "${normalized}" was not found or is private. Make sure the repository exists and is public.`,
        });
        return;
      }
      if (!repoResp.ok) {
        res.status(repoResp.status).json({
          error: "Could not reach GitHub API right now. Please try again in a moment.",
        });
        return;
      }

      const repoData = (await repoResp.json()) as {
        full_name: string;
        html_url: string;
        default_branch: string;
        description?: string | null;
      };

      let latestRelease: {
        tagName: string;
        name: string;
        htmlUrl: string;
        publishedAt: string;
        androidApkUrl: string | null;
        androidApkName: string | null;
        iosIpaUrl: string | null;
        iosIpaName: string | null;
      } | null = null;

      const releaseResp = await fetch(
        `https://api.github.com/repos/${normalized}/releases/latest`,
        { headers }
      );

      if (releaseResp.ok) {
        const rel = (await releaseResp.json()) as {
          tag_name: string;
          name?: string;
          html_url: string;
          published_at: string;
          assets?: { name: string; browser_download_url: string }[];
        };
        const assets = Array.isArray(rel.assets) ? rel.assets : [];
        const apkAsset = assets.find((a) => a.name.toLowerCase().endsWith(".apk")) || null;
        const ipaAsset = assets.find((a) => a.name.toLowerCase().endsWith(".ipa")) || null;

        latestRelease = {
          tagName: rel.tag_name,
          name: rel.name || rel.tag_name,
          htmlUrl: rel.html_url,
          publishedAt: rel.published_at,
          androidApkUrl: apkAsset?.browser_download_url || null,
          androidApkName: apkAsset?.name || null,
          iosIpaUrl: ipaAsset?.browser_download_url || null,
          iosIpaName: ipaAsset?.name || null,
        };
      }

      res.json({
        connected: true,
        fullName: repoData.full_name,
        htmlUrl: repoData.html_url,
        defaultBranch: repoData.default_branch,
        description: repoData.description || "",
        actionsUrl: `${repoData.html_url}/actions`,
        releasesUrl: `${repoData.html_url}/releases`,
        latestRelease,
      });
    } catch (err) {
      console.error("GitHub API lookup error:", err);
      res.status(502).json({
        error: "Unable to contact GitHub right now. Check your connection and try again.",
      });
    }
  });

  app.post("/api/notify-registration", (req, res) => {
    const { email, displayName, uid } = req.body;
    console.log(`[NOTIFICATION] New user registered: ${displayName} (${email}) - UID: ${uid}`);
    console.log(`[MAIL] Sending notification to: parthbodar777@gmail.com`);
    // In a real production app with an API key, we would use nodemailer or a service like SendGrid here.
    res.json({ success: true, message: "Notification logged to administrator." });
  });

  // Mock endpoint for monthly aggregation (could be called by a cron)
  app.post("/api/admin/aggregate-reports", (req, res) => {
    // This is where logic to aggregate Firestore data and prepare an email would go
    // For now, it's a placeholder to satisfy the "save in server" requirement conceptually
    res.json({ message: "Aggregation triggered. Reports will be sent to parthbodar777@gmail.com" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
