# 📦 Universal Video Downloader - 服务器部署指南

## 🎯 部署概述

本项目是一个支持 Bilibili 和 YouTube 的视频下载工具，基于 Node.js + Express + Socket.io 构建。

---

## 🖥️ 服务器环境要求

### 基础要求
- **操作系统**: Linux (推荐 Ubuntu 20.04+ / CentOS 8+)
- **内存**: 至少 2GB RAM (推荐 4GB+)
- **存储**: 至少 20GB 可用空间 (建议 100GB+ 用于视频存储)
- **网络**: 稳定的网络连接，YouTube 下载可能需要代理

### 必需软件
1. **Node.js** >= 16.x (推荐 18.x 或 20.x LTS)
2. **npm** >= 8.x
3. **Python 3** >= 3.8
4. **yt-dlp** (最新版本)
5. **ffmpeg** (用于视频合并和转码)

---

## 📋 部署步骤

### 步骤 1: 安装系统依赖

#### Ubuntu/Debian
```bash
# 更新包管理器
sudo apt update && sudo apt upgrade -y

# 安装 Node.js (使用 NodeSource PPA)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# 安装 Python 3 和 pip
sudo apt install -y python3 python3-pip

# 安装 ffmpeg
sudo apt install -y ffmpeg

# 安装 yt-dlp
sudo pip3 install -U yt-dlp

# 验证安装
node --version
npm --version
python3 --version
yt-dlp --version
ffmpeg -version
```

#### CentOS/RHEL
```bash
# 安装 Node.js
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo yum install -y nodejs

# 安装 Python 3
sudo yum install -y python3 python3-pip

# 安装 ffmpeg (需要 EPEL 仓库)
sudo yum install -y epel-release
sudo yum install -y ffmpeg

# 安装 yt-dlp
sudo pip3 install -U yt-dlp
```

---

### 步骤 2: 上传项目文件

```bash
# 创建项目目录
mkdir -p /var/www/video-downloader
cd /var/www/video-downloader

# 方式 1: 使用 git 克隆（如果有 git 仓库）
git clone <你的仓库地址> .

# 方式 2: 使用 scp 上传文件
# 在本地执行：
scp -r /Users/jiaqi.cao/Documents/study2/download_node/* root@your-server-ip:/var/www/video-downloader/
```

---

### 步骤 3: 安装 Node.js 依赖

```bash
cd /var/www/video-downloader

# 安装依赖
npm install

# 或者使用淘宝镜像加速（中国大陆推荐）
npm install --registry=https://registry.npmmirror.com
```

---

### 步骤 4: 配置环境变量（可选）

创建 `.env` 文件（如需要）：

```bash
# 编辑配置
nano .env
```

添加以下内容：
```
PORT=3000
DOWNLOAD_DIR=/var/www/video-downloader/video
CONCURRENCY_LIMIT=3
```

---

### 步骤 5: 创建下载目录

```bash
# 确保下载目录存在并有写入权限
mkdir -p video
chmod 755 video
```

---

### 步骤 6: 测试运行

```bash
# 前台运行测试
node server.js

# 看到以下输出表示成功：
# ✅ Server running on http://localhost:3000
# 📂 Download directory: /var/www/video-downloader/video
```

在浏览器访问: `http://your-server-ip:3000`

---

### 步骤 7: 使用 PM2 守护进程（推荐）

PM2 可以让应用在后台运行，并在崩溃时自动重启。

```bash
# 安装 PM2
sudo npm install -g pm2

# 启动应用
pm2 start server.js --name video-downloader

# 查看状态
pm2 status

# 查看日志
pm2 logs video-downloader

# 设置开机自启
pm2 startup
pm2 save

# 其他常用命令
pm2 restart video-downloader   # 重启
pm2 stop video-downloader      # 停止
pm2 delete video-downloader    # 删除
```

---

### 步骤 8: 配置反向代理（可选，推荐）

使用 Nginx 反向代理可以提供域名访问和 HTTPS 支持。

#### 安装 Nginx
```bash
sudo apt install -y nginx  # Ubuntu
# 或
sudo yum install -y nginx  # CentOS
```

#### 配置 Nginx

创建配置文件：
```bash
sudo nano /etc/nginx/sites-available/video-downloader
```

添加以下内容：
```nginx
server {
    listen 80;
    server_name your-domain.com;  # 替换为你的域名或 IP

    client_max_body_size 100M;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Socket.io WebSocket 支持
    location /socket.io/ {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

启用配置并重启 Nginx：
```bash
sudo ln -s /etc/nginx/sites-available/video-downloader /etc/nginx/sites-enabled/
sudo nginx -t  # 测试配置
sudo systemctl restart nginx
```

---

### 步骤 9: 配置防火墙

```bash
# 如果使用 ufw (Ubuntu)
sudo ufw allow 3000/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp  # HTTPS
sudo ufw enable

# 如果使用 firewalld (CentOS)
sudo firewall-cmd --permanent --add-port=3000/tcp
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload
```

---

## 🔐 获取 Bilibili Cookie (SESSDATA)

下载 1080P+ 画质的 Bilibili 视频需要登录 Cookie：

### 方法 1: 浏览器开发者工具
1. 在浏览器登录 Bilibili (www.bilibili.com)
2. 按 F12 打开开发者工具
3. 切换到 **Application** (或 Storage) 标签
4. 展开 **Cookies** > `https://www.bilibili.com`
5. 找到名为 `SESSDATA` 的 Cookie
6. 复制其 **Value** 值（不包含双引号）
7. 粘贴到应用的 Cookie 设置框中

### 方法 2: EditThisCookie 插件
1. 安装 Chrome 插件 "EditThisCookie"
2. 访问 Bilibili 并登录
3. 点击插件图标
4. 找到 `SESSDATA` 并复制其值

---

## 🚀 Docker 部署（可选）

### 构建 Docker 镜像

项目已包含 `Dockerfile`：

```bash
# 构建镜像
docker build -t video-downloader .

# 运行容器
docker run -d \
  --name video-downloader \
  -p 3000:3000 \
  -v $(pwd)/video:/app/video \
  --restart unless-stopped \
  video-downloader

# 查看日志
docker logs -f video-downloader
```

### 使用 Docker Compose

创建 `docker-compose.yml`:

```yaml
version: '3.8'

services:
  video-downloader:
    build: .
    container_name: video-downloader
    ports:
      - "3000:3000"
    volumes:
      - ./video:/app/video
    restart: unless-stopped
    environment:
      - PORT=3000
      - CONCURRENCY_LIMIT=3
```

运行：
```bash
docker-compose up -d
```

---

## 📊 监控和维护

### 查看 PM2 监控
```bash
# 实时监控
pm2 monit

# 查看详细信息
pm2 show video-downloader

# 查看日志
pm2 logs video-downloader --lines 100
```

### 磁盘空间管理
```bash
# 查看下载目录大小
du -sh /var/www/video-downloader/video

# 定期清理旧文件（可选）
find /var/www/video-downloader/video -type f -mtime +30 -delete
```

### 更新 yt-dlp
```bash
# yt-dlp 需要定期更新以支持最新的视频平台
sudo pip3 install -U yt-dlp

# 重启应用
pm2 restart video-downloader
```

---

## ⚙️ 性能优化建议

### 1. 调整并发数量
编辑 `server.js`，修改并发限制：
```javascript
const CONCURRENCY_LIMIT = 5; // 根据服务器性能调整
```

### 2. 使用 Redis 队列（可选，高级）
对于高并发场景，可以考虑使用 Redis 实现分布式任务队列。

### 3. CDN 加速（可选）
将下载的视频文件托管到 CDN，加速用户访问。

---

## 🔧 故障排查

### 问题 1: 端口被占用
```bash
# 查找占用 3000 端口的进程
lsof -i :3000
# 或
netstat -tulpn | grep 3000

# 杀死进程
kill -9 <PID>
```

### 问题 2: yt-dlp 下载失败
```bash
# 更新 yt-dlp 到最新版本
sudo pip3 install -U yt-dlp

# 测试 yt-dlp 是否正常工作
yt-dlp --version
yt-dlp "https://www.bilibili.com/video/BV1xx411c7mD" --skip-download
```

### 问题 3: 权限问题
```bash
# 给予下载目录完整权限
sudo chown -R $(whoami):$(whoami) /var/www/video-downloader
chmod -R 755 /var/www/video-downloader
```

### 问题 4: YouTube 下载缓慢或失败
```bash
# 可能需要配置代理
export HTTP_PROXY=http://your-proxy:port
export HTTPS_PROXY=http://your-proxy:port

# 或在 yt-dlp 命令中添加代理参数（需修改 server.js）
args.push('--proxy', 'http://your-proxy:port');
```

### 问题 5: Cookie 失效
- Bilibili Cookie 有效期通常为 1-3 个月
- 定期更新 Cookie，或使用子账号 Cookie
- 检查是否被限流（412 错误）

---

## 🌐 YouTube 下载注意事项

### 1. 网络环境
- 部分地区可能无法直接访问 YouTube
- 建议配置 HTTP 代理或 VPN

### 2. 画质说明
- **8K (4320P)**: 需要原视频支持，文件非常大
- **4K (2160P)**: 需要原视频支持，文件较大
- **1080P**: 最常用的高清画质
- **720P**: 标清，适合网络较慢的场景
- **480P/360P**: 低画质，节省流量

### 3. 代理配置（如需要）

编辑 `server.js`，在 `startDownload` 函数中添加：

```javascript
// 在 args 数组中添加
if (task.platform === "youtube") {
  args.push("--proxy", "http://your-proxy-server:port");
}
```

---

## 📝 配置文件说明

### server.js 关键配置

```javascript
const PORT = 3000;                    // 服务端口
const DOWNLOAD_DIR = path.join(__dirname, "video");  // 下载目录
const CONCURRENCY_LIMIT = 3;          // 最大并发下载数
```

### 修改端口
如果需要使用其他端口（如 8080）：

1. 编辑 `server.js`:
```javascript
const PORT = process.env.PORT || 8080;
```

2. 重启应用:
```bash
pm2 restart video-downloader
```

---

## 🔒 安全建议

### 1. 限制访问（推荐）
在 Nginx 配置中添加 IP 白名单：

```nginx
location / {
    allow 192.168.1.0/24;  # 允许内网访问
    allow your-home-ip;     # 允许你的家庭 IP
    deny all;               # 拒绝其他所有 IP
    
    proxy_pass http://localhost:3000;
    # ... 其他配置
}
```

### 2. 添加 HTTPS
使用 Let's Encrypt 免费证书：

```bash
# 安装 certbot
sudo apt install -y certbot python3-certbot-nginx

# 自动配置 HTTPS
sudo certbot --nginx -d your-domain.com

# 自动续期
sudo certbot renew --dry-run
```

### 3. 添加认证（可选）
在 Nginx 中配置 Basic Auth：

```bash
# 安装 htpasswd 工具
sudo apt install -y apache2-utils

# 创建密码文件
sudo htpasswd -c /etc/nginx/.htpasswd username

# 在 Nginx 配置中添加
location / {
    auth_basic "Restricted Access";
    auth_basic_user_file /etc/nginx/.htpasswd;
    # ... 其他配置
}
```

---

## 📈 监控和日志

### PM2 日志
```bash
# 实时查看日志
pm2 logs video-downloader --lines 50

# 清空日志
pm2 flush
```

### Nginx 日志
```bash
# 访问日志
tail -f /var/log/nginx/access.log

# 错误日志
tail -f /var/log/nginx/error.log
```

### 设置日志轮转（可选）
编辑 `/etc/logrotate.d/video-downloader`:

```
/var/www/video-downloader/video/*.log {
    daily
    rotate 7
    compress
    delaycompress
    missingok
    notifempty
}
```

---

## 🔄 更新应用

```bash
cd /var/www/video-downloader

# 拉取最新代码（如使用 git）
git pull

# 重新安装依赖（如 package.json 有变化）
npm install

# 重启应用
pm2 restart video-downloader
```

---

## 🎬 使用说明

### Bilibili 搜索下载
1. 在 **设置区域** 填入 Cookie (SESSDATA)
2. 选择默认画质（1080P 推荐）
3. 点击 **保存设置**
4. 切换到 **Bilibili 搜索** Tab
5. 输入关键词，点击搜索
6. 勾选想要下载的视频
7. 点击 **批量下载**

### Bilibili 链接下载
1. 切换到 **Bilibili 链接** Tab
2. 粘贴视频链接（支持多个，每行一个）
3. 点击 **开始下载**

### YouTube 下载
1. 切换到 **YouTube 下载** Tab
2. 粘贴视频链接（支持多个，每行一个）
3. 选择画质（1080P 推荐）
4. 点击 **开始下载**

---

## 🐞 常见问题 FAQ

### Q1: Cookie 如何获取？
A: 参考上方 "获取 Bilibili Cookie (SESSDATA)" 章节。

### Q2: 下载速度很慢？
A: 
- 检查服务器网络带宽
- 降低并发数量（CONCURRENCY_LIMIT）
- YouTube 可能需要配置代理

### Q3: 下载失败显示 403/412？
A:
- Bilibili: 更新 Cookie，确保 Cookie 有效
- YouTube: 更新 yt-dlp 到最新版本
- 检查网络连接

### Q4: 磁盘空间不足？
A:
```bash
# 清理旧视频
cd /var/www/video-downloader/video
rm -rf *.mp4  # 谨慎操作！

# 或移动到其他位置
mv *.mp4 /backup/
```

### Q5: 如何限制下载目录大小？
A: 可以设置磁盘配额或使用定时任务清理：

```bash
# 创建清理脚本
nano /usr/local/bin/clean-old-videos.sh
```

内容：
```bash
#!/bin/bash
# 删除 7 天前的视频文件
find /var/www/video-downloader/video -type f -name "*.mp4" -mtime +7 -delete
```

设置定时任务：
```bash
chmod +x /usr/local/bin/clean-old-videos.sh
crontab -e
# 添加：每天凌晨 3 点清理
0 3 * * * /usr/local/bin/clean-old-videos.sh
```

---

## 📞 技术支持

- **Node.js 文档**: https://nodejs.org/docs
- **yt-dlp 文档**: https://github.com/yt-dlp/yt-dlp
- **PM2 文档**: https://pm2.keymetrics.io/docs

---

## ⚠️ 免责声明

- 本工具仅供学习和个人使用
- 请遵守视频平台的服务条款
- 不得用于商业用途或侵犯版权
- 下载内容的版权归原作者所有

---

## 📄 许可证

MIT License

---

**部署完成后，记得：**
- ✅ 更新系统定期更新
- ✅ 定期更新 yt-dlp
- ✅ 定期备份重要配置
- ✅ 监控磁盘空间使用

