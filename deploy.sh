#!/bin/bash

# Universal Video Downloader - 自动部署脚本
# 适用于 Ubuntu/Debian 系统

set -e

echo "======================================"
echo "🚀 Universal Video Downloader 部署脚本"
echo "======================================"
echo ""

# 检测操作系统
if [ -f /etc/os-release ]; then
    . /etc/os-release
    OS=$ID
else
    echo "❌ 无法检测操作系统"
    exit 1
fi

echo "📋 检测到操作系统: $OS"
echo ""

# 1. 更新系统
echo "📦 步骤 1/7: 更新系统包管理器..."
if [ "$OS" = "ubuntu" ] || [ "$OS" = "debian" ]; then
    sudo apt update
elif [ "$OS" = "centos" ] || [ "$OS" = "rhel" ]; then
    sudo yum update -y
fi

# 2. 安装 Node.js
echo ""
echo "📦 步骤 2/7: 检查 Node.js..."
if ! command -v node &> /dev/null; then
    echo "正在安装 Node.js 20.x..."
    if [ "$OS" = "ubuntu" ] || [ "$OS" = "debian" ]; then
        curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
        sudo apt install -y nodejs
    elif [ "$OS" = "centos" ] || [ "$OS" = "rhel" ]; then
        curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
        sudo yum install -y nodejs
    fi
else
    echo "✅ Node.js 已安装: $(node --version)"
fi

# 3. 安装 Python 3
echo ""
echo "📦 步骤 3/7: 检查 Python 3..."
if ! command -v python3 &> /dev/null; then
    echo "正在安装 Python 3..."
    if [ "$OS" = "ubuntu" ] || [ "$OS" = "debian" ]; then
        sudo apt install -y python3 python3-pip
    elif [ "$OS" = "centos" ] || [ "$OS" = "rhel" ]; then
        sudo yum install -y python3 python3-pip
    fi
else
    echo "✅ Python 3 已安装: $(python3 --version)"
fi

# 4. 安装 ffmpeg
echo ""
echo "📦 步骤 4/7: 检查 ffmpeg..."
if ! command -v ffmpeg &> /dev/null; then
    echo "正在安装 ffmpeg..."
    if [ "$OS" = "ubuntu" ] || [ "$OS" = "debian" ]; then
        sudo apt install -y ffmpeg
    elif [ "$OS" = "centos" ] || [ "$OS" = "rhel" ]; then
        sudo yum install -y epel-release
        sudo yum install -y ffmpeg
    fi
else
    echo "✅ ffmpeg 已安装: $(ffmpeg -version | head -n 1)"
fi

# 5. 安装 yt-dlp
echo ""
echo "📦 步骤 5/7: 安装/更新 yt-dlp..."
sudo pip3 install -U yt-dlp
echo "✅ yt-dlp 版本: $(yt-dlp --version)"

# 6. 安装 Node.js 依赖
echo ""
echo "📦 步骤 6/7: 安装 Node.js 依赖..."
npm install
echo "✅ 依赖安装完成"

# 7. 创建下载目录
echo ""
echo "📦 步骤 7/7: 创建下载目录..."
mkdir -p video
chmod 755 video
echo "✅ 下载目录已创建"

# 8. 安装 PM2（如果需要）
echo ""
echo "📦 可选: 安装 PM2 进程管理器..."
read -p "是否安装 PM2？(y/n) " -n 1 -r
echo ""
if [[ $REPLY =~ ^[Yy]$ ]]; then
    sudo npm install -g pm2
    echo "✅ PM2 已安装"
    
    echo ""
    echo "🚀 启动应用..."
    pm2 start server.js --name video-downloader
    pm2 save
    
    echo ""
    echo "📋 设置开机自启..."
    sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u $USER --hp $HOME
    
    echo ""
    echo "✅ 应用已启动！"
    echo "📊 查看状态: pm2 status"
    echo "📄 查看日志: pm2 logs video-downloader"
else
    echo ""
    echo "⚠️  未安装 PM2，你可以手动运行: node server.js"
fi

echo ""
echo "======================================"
echo "✅ 部署完成！"
echo "======================================"
echo ""
echo "🌐 访问地址: http://$(hostname -I | awk '{print $1}'):3000"
echo ""
echo "📚 更多信息请查看 DEPLOY.md"
echo ""

