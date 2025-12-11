const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const axios = require("axios");
const path = require("path");
const fs = require("fs-extra");
const { spawn } = require("child_process");
const crypto = require("crypto");
const cors = require("cors");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.static("public"));
app.use(cors());

// --- 配置区域 ---
const DOWNLOAD_DIR = path.join(__dirname, "video");
fs.ensureDirSync(DOWNLOAD_DIR); // 确保目录存在

// 内存队列状态
const queue = [];
const activeDownloads = new Set();
const CONCURRENCY_LIMIT = 3; // 并发限制

// 全局设置 (从前端接收)
let globalSettings = {
  cookie:
    "buvid3=364427D2-8551-F160-9F40-4B9F7E5AE8A021576infoc; b_nut=1751292721; _uuid=68C5D568-2BF2-E767-EC27-CDDEFE78FB10122066infoc; buvid4=1758D52F-E63C-FC84-C7B7-9B1C57CAC48022561-025063022-320oDl4LsBtzDIbGOhbUng%3D%3D; enable_web_push=DISABLE; rpdid=|(u|JRuY)k|k0J'u~lukmk~J~; CURRENT_FNVAL=4048; header_theme_version=OPEN; theme-tip-show=SHOWED; CURRENT_QUALITY=0; fingerprint=7ba493d15b9e7115607ab99f6582271b; buvid_fp_plain=undefined; SESSDATA=400857e1%2C1774527431%2C8a4f0%2A91CjDK6vMTeT-2M9gWKjl5-cMOPT3szFi1qrS2YvcmM6iXRhdIbD-z4Xx1QR8wyCtaRhESVlBRWjdwamhGaC04V0lKOGQ2anJlQmpKdV9pcUxQVU1rUkl1bDNreFg4dk5NeXpPZ3lwMDBiYjNvNHdERTRpeDNsZ2hob1FDSG9xSHdRWFZmcEVZblZBIIEC; bili_jct=03d517098fa01d37001861c910c851a3; DedeUserID=377687892; DedeUserID__ckMd5=cfaa46673833571f; sid=8fygsbhu; buvid_fp=c316ef7f1bd6dc71cc82d847aaf0d4b7; PVID=3; hit-dyn-v2=1; b_lsid=10469D8BF_19B077F0F4E; theme-avatar-tip-show=SHOWED; home_feed_column=4; browser_resolution=1062-2303; bili_ticket=eyJhbGciOiJIUzI1NiIsImtpZCI6InMwMyIsInR5cCI6IkpXVCJ9.eyJleHAiOjE3NjU2MTY1NDksImlhdCI6MTc2NTM1NzI4OSwicGx0IjotMX0.zHzb1Ot4FkUxlkOrfg4k98heRzTOw6szKqgpJCAuk6Y; bili_ticket_expires=1765616489", // SESSDATA
  quality: "1080", // 默认画质
};

// --- 1. 搜索 API (目前适配 Bilibili) ---
app.get("/api/search", async (req, res) => {
  const { keyword, limit = 50 } = req.query;
  try {
    // 调用 Bilibili Web 接口
    const response = await axios.get(
      "https://api.bilibili.com/x/web-interface/search/type",
      {
        params: {
          search_type: "video",
          keyword: keyword,
          order: "click", // 按点击量(播放)排序
          page: 1,
          page_size: limit,
        },
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Referer: "https://www.bilibili.com/",
          Origin: "https://www.bilibili.com",
          Accept: "application/json, text/plain, */*",
          "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
          "Accept-Encoding": "gzip, deflate, br",
          Connection: "keep-alive",
          "Sec-Fetch-Dest": "empty",
          "Sec-Fetch-Mode": "cors",
          "Sec-Fetch-Site": "same-site",
          Cookie: globalSettings.cookie
            ? `SESSDATA=${globalSettings.cookie}`
            : "",
        },
      }
    );

    if (response.data.code !== 0) throw new Error("Bilibili API Error");

    const list = response.data.data.result.map((item) => ({
      id: item.bvid,
      title: item.title.replace(/<em class="keyword">|<\/em>/g, ""), // 去除高亮标签
      author: item.author,
      pic: "https:" + item.pic, // B站图片通常缺协议头
      duration: item.duration,
      url: item.arcurl,
      play: item.play,
    }));

    res.json({ success: true, data: list });
  } catch (error) {
    console.error("Bilibili API Error:", error.response?.data || error.message);
    const msg =
      error.response?.status === 412
        ? "请求被 Bilibili 拦截，可能需要更新 Cookie 或稍后重试"
        : "搜索失败，请检查网络或Cookie";
    res.json({ success: false, msg });
  }
});

// --- 2. 设置保存 API ---
app.post("/api/settings", (req, res) => {
  const { cookie, quality } = req.body;
  globalSettings.cookie = cookie;
  globalSettings.quality = quality;
  res.json({ success: true });
});

// --- 3. 下载提交 API ---
app.post("/api/download", (req, res) => {
  const { videos } = req.body; // array of video objects

  videos.forEach((video) => {
    // 防止重复添加
    const exists =
      queue.find((q) => q.id === video.id) ||
      [...activeDownloads].find((q) => q.id === video.id);
    if (!exists) {
      queue.push({
        ...video,
        platform: video.platform || "bilibili", // 默认为 bilibili
        status: "pending",
        progress: 0,
      });
    }
  });

  processQueue();
  res.json({ success: true, msg: "已加入下载队列" });
});

// --- 4. 链接下载 API ---
app.post("/api/download-url", (req, res) => {
  const { url, platform, quality } = req.body;

  // 生成唯一ID
  const id = crypto.createHash("md5").update(url).digest("hex").substring(0, 12);

  // 检查是否已存在
  const exists =
    queue.find((q) => q.url === url) ||
    [...activeDownloads].find((q) => q.url === url);

  if (exists) {
    return res.json({ success: false, msg: "该链接已在下载队列中" });
  }

  // 确保 quality 是数字类型
  const qualityNum = quality ? parseInt(quality) : (platform === "youtube" ? 1080 : parseInt(globalSettings.quality));

  const task = {
    id,
    title: `${platform === "youtube" ? "YouTube" : "Bilibili"} - ${url.substring(0, 40)}...`,
    url,
    platform: platform || "bilibili",
    quality: qualityNum,
    status: "pending",
    progress: 0,
  };

  queue.push(task);
  processQueue();

  res.json({ success: true, taskId: id, msg: "已加入下载队列" });
});

// --- 核心：队列处理逻辑 ---
function processQueue() {
  if (activeDownloads.size >= CONCURRENCY_LIMIT || queue.length === 0) return;

  const task = queue.shift();
  activeDownloads.add(task);

  // 通知前端：任务开始
  io.emit("task_update", { id: task.id, status: "downloading", progress: 0 });

  startDownload(task)
    .then(() => {
      activeDownloads.delete(task);
      io.emit("task_update", {
        id: task.id,
        status: "completed",
        progress: 100,
      });
      processQueue(); // 递归处理下一个
    })
    .catch((err) => {
      console.error(`Download failed for ${task.title}:`, err);
      activeDownloads.delete(task);
      io.emit("task_update", { id: task.id, status: "failed", progress: 0 });
      processQueue();
    });
}

// --- 核心：调用 yt-dlp ---
async function startDownload(task) {
  return new Promise((resolve, reject) => {
    const outputPath = path.join(DOWNLOAD_DIR, "%(title)s.%(ext)s");
    
    // 根据平台选择画质格式
    const quality = parseInt(task.quality || globalSettings.quality);
    
    // Bilibili: 使用精确的格式选择器
    // YouTube: 使用简单的高度限制
    let formatStr;
    if (task.platform === "bilibili") {
      // Bilibili 格式选择：优先选择指定画质，然后合并音视频
      formatStr = `bestvideo[height<=${quality}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=${quality}]+bestaudio/best[height<=${quality}]/best`;
    } else {
      // YouTube 格式选择
      formatStr = `bestvideo[height<=${quality}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=${quality}]+bestaudio/best[height<=${quality}]/best`;
    }

    const args = [
      task.url,
      "-o",
      outputPath,
      "--format",
      formatStr,
      "--no-playlist",
      "--merge-output-format",
      "mp4",
      "--newline", // 让进度输出在独立行
    ];

    // Bilibili 需要添加 Cookie
    if (task.platform === "bilibili" && globalSettings.cookie) {
      args.push("--add-header", `Cookie:SESSDATA=${globalSettings.cookie}`);
    }

    console.log(`Starting download: ${task.title || task.url}`);
    console.log(`Quality: ${quality}p, Platform: ${task.platform}`);
    console.log(`Format: ${formatStr}`);

    const ytdlpProcess = spawn("yt-dlp", args);

    // 监听标准输出解析进度
    ytdlpProcess.stdout.on("data", (data) => {
      const str = data.toString();
      // 解析 yt-dlp 的输出: "[download]  45.0% of 100.00MiB at 2.00MiB/s"
      const match = str.match(/\[download\]\s+(\d+\.\d+)%/);
      if (match) {
        const percent = parseFloat(match[1]);
        io.emit("task_update", {
          id: task.id,
          status: "downloading",
          progress: percent,
        });
      }
    });

    // 监听错误输出
    ytdlpProcess.stderr.on("data", (data) => {
      console.error(`yt-dlp stderr: ${data}`);
    });

    // 监听进程结束
    ytdlpProcess.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`yt-dlp exited with code ${code}`));
      }
    });

    // 监听进程错误
    ytdlpProcess.on("error", (err) => {
      reject(err);
    });
  });
}

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`Download folder: ${DOWNLOAD_DIR}`);
});
