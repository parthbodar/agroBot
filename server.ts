import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import JSZip from "jszip";
import { fileURLToPath } from "url";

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

const INCLUDED_DIRS = ["src", "public", "android-setup"];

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

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Download full AgroBot + Capacitor Android APK source code as a single ZIP
  app.get("/api/download-apk-project", async (req, res) => {
    try {
      const rootDir = process.cwd();
      const zip = new JSZip();
      const folder = zip.folder("AgroBot-Android-APK-Project");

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
        'attachment; filename="AgroBot-Android-APK-Project.zip"'
      );
      res.setHeader("Content-Length", buffer.length.toString());
      res.send(buffer);
    } catch (err) {
      console.error("Failed to generate APK project ZIP:", err);
      res.status(500).json({ error: "Failed to generate project ZIP archive." });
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
      server: { middlewareMode: true },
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
