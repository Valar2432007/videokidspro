const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = __dirname;

const files = {
  users: path.join(DATA_DIR, "users.json"),
  videos: path.join(DATA_DIR, "video.json"),
  comments: path.join(DATA_DIR, "comments.json"),
};

app.use(cors());
app.use(express.json());
app.use(express.static(DATA_DIR));

function readJson(file, fallback = []) {
  try {
    if (!fs.existsSync(file)) {
      fs.writeFileSync(file, JSON.stringify(fallback, null, 2));
      return fallback;
    }

    const content = fs.readFileSync(file, "utf8").trim();
    return content ? JSON.parse(content) : fallback;
  } catch (error) {
    console.error(`Could not read ${path.basename(file)}:`, error.message);
    return fallback;
  }
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function clean(value) {
  return String(value || "").trim();
}

app.get("/", (req, res) => {
  res.sendFile(path.join(DATA_DIR, "index.html"));
});

app.post("/register", async (req, res) => {
  const email = clean(req.body.email).toLowerCase();
  const password = clean(req.body.password);
  const phoneNumber = clean(req.body.phoneNumber);

  if (!email || !password || !phoneNumber) {
    return res.status(400).json({ message: "Email, password, and phone number are required" });
  }

  const users = readJson(files.users);
  const existingUser = users.find((user) => user.email === email);

  if (existingUser) {
    return res.status(409).json({ message: "Account already exists" });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  users.push({
    id: Date.now(),
    email,
    phoneNumber,
    passwordHash,
    createdAt: new Date().toISOString(),
  });

  writeJson(files.users, users);
  res.status(201).json({ message: "Account Created" });
});

app.post("/login", async (req, res) => {
  const email = clean(req.body.email).toLowerCase();
  const password = clean(req.body.password);
  const phoneNumber = clean(req.body.phoneNumber);

  if (!email || !password || !phoneNumber) {
    return res.status(400).json({ message: "Email, password, and phone number are required" });
  }

  const users = readJson(files.users);
  const user = users.find((item) => item.email === email && item.phoneNumber === phoneNumber);

  if (!user) {
    return res.status(401).json({ message: "Invalid email, password, or phone number" });
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash || "");

  if (!passwordMatches) {
    return res.status(401).json({ message: "Invalid email, password, or phone number" });
  }

  res.json({
    message: "Login Success",
    user: {
      id: user.id,
      email: user.email,
      phoneNumber: user.phoneNumber,
    },
  });
});

app.get("/videos", (req, res) => {
  res.json(readJson(files.videos));
});

app.post("/upload-video", (req, res) => {
  const title = clean(req.body.title);
  const videoUrl = clean(req.body.videoUrl);

  if (!title || !videoUrl) {
    return res.status(400).json({ message: "Video title and URL are required" });
  }

  const videos = readJson(files.videos);
  const nextId = videos.reduce((max, video) => Math.max(max, Number(video.id) || 0), 0) + 1;

  const newVideo = {
    id: nextId,
    title,
    videoUrl,
    views: 0,
    likes: 0,
    createdAt: new Date().toISOString(),
  };

  videos.push(newVideo);
  writeJson(files.videos, videos);

  res.status(201).json({ message: "Video Uploaded", video: newVideo });
});

app.post("/videos/:id/like", (req, res) => {
  const id = Number(req.params.id);
  const videos = readJson(files.videos);
  const video = videos.find((item) => Number(item.id) === id);

  if (!video) {
    return res.status(404).json({ message: "Video not found" });
  }

  video.likes = (Number(video.likes) || 0) + 1;
  writeJson(files.videos, videos);

  res.json({ message: "Video liked", likes: video.likes });
});

app.get("/comments", (req, res) => {
  res.json(readJson(files.comments));
});

app.post("/comments", (req, res) => {
  const videoId = Number(req.body.videoId);
  const text = clean(req.body.text);

  if (!videoId || !text) {
    return res.status(400).json({ message: "Video and comment text are required" });
  }

  const comments = readJson(files.comments);
  const newComment = {
    id: Date.now(),
    videoId,
    text,
    createdAt: new Date().toISOString(),
  };

  comments.push(newComment);
  writeJson(files.comments, comments);

  res.status(201).json({ message: "Comment added", comment: newComment });
});

app.get("/history", (req, res) => {
  const videos = readJson(files.videos);
  res.json(videos.map((video) => video.title));
});

app.get("/channel", (req, res) => {
  const videos = readJson(files.videos);
  res.json({
    channelName: "VideoStream Channel",
    subscribers: 100,
    totalVideos: videos.length,
  });
});

app.post("/save-video", (req, res) => {
  res.json({ message: "Video Saved" });
});

app.post("/download", (req, res) => {
  res.json({ message: "Download Started" });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
