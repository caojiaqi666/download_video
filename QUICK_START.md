# ⚡ 快速开始指南

## 🖥️ 服务器部署（3 分钟）

### 方法 1: 一键部署（推荐）

```bash
# 1. 上传项目到服务器
scp -r download_node/ root@your-server:/var/www/

# 2. SSH 连接到服务器
ssh root@your-server

# 3. 进入项目目录
cd /var/www/download_node

# 4. 运行一键部署脚本
chmod +x deploy.sh
./deploy.sh
```

### 方法 2: Docker 快速部署

```bash
# 1. 上传项目到服务器
cd /var/www/download_node

# 2. 启动容器
docker-compose up -d

# 3. 查看日志
docker-compose logs -f
```

---
