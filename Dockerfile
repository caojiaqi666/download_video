# 使用 Node 18 (Debian based)
FROM node:18-bullseye

# 1. 安装系统依赖：FFmpeg、Python3 和 yt-dlp
RUN apt-get update && apt-get install -y \
    ffmpeg \
    python3 \
    python3-pip \
    && pip3 install -U yt-dlp \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# 2. 验证安装
RUN yt-dlp --version && ffmpeg -version

# 3. 设置工作目录
WORKDIR /app

# 4. 复制依赖文件并安装 Node.js 包
COPY package*.json ./
RUN npm install --production

# 5. 复制源代码
COPY . .

# 6. 创建下载目录
RUN mkdir -p video && chmod 755 video

# 7. 暴露端口
EXPOSE 3000

# 8. 健康检查
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# 9. 启动应用
CMD ["node", "server.js"]