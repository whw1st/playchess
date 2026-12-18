#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# PlayChess 3D - Alibaba Cloud ECS (CentOS 7.9 / Ubuntu) One-Click Deploy Script
# Target Domain : playchess.makeagent.cn
# Repository    : https://github.com/whw1st/playchess.git
# ==============================================================================

REPO_URL="${REPO_URL:-https://github.com/whw1st/playchess.git}"
APP_DIR="${APP_DIR:-/opt/playchess}"
DOMAIN="${DOMAIN:-playchess.makeagent.cn}"
HOST_PORT="${HOST_PORT:-5174}"
PROXY_MODE="${PROXY_MODE:-auto}" # auto | nginx | caddy | none

for arg in "$@"; do
  case "$arg" in
    --proxy=*) PROXY_MODE="${arg#*=}" ;;
    --domain=*) DOMAIN="${arg#*=}" ;;
    --port=*) HOST_PORT="${arg#*=}" ;;
    --dir=*) APP_DIR="${arg#*=}" ;;
    --help|-h)
      echo "Usage: sudo bash deploy.sh [--proxy=auto|nginx|caddy|none] [--domain=playchess.makeagent.cn] [--port=5174]"
      exit 0
      ;;
  esac
done

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

log()  { echo -e "${CYAN}[PlayChess]${NC} $*"; }
ok()   { echo -e "${GREEN}[OK]${NC} $*"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }
err()  { echo -e "${RED}[ERROR]${NC} $*"; exit 1; }

if [[ "${EUID}" -ne 0 ]]; then
  err "请使用 root 权限运行: sudo bash deploy.sh"
fi

# 1. Detect OS & Fix CentOS 7 EOL yum mirror to Aliyun
fix_centos7_repo() {
  if [[ -f /etc/centos-release ]] && grep -q "release 7" /etc/centos-release; then
    if grep -q "mirrorlist.centos.org" /etc/yum.repos.d/CentOS-Base.repo 2>/dev/null; then
      log "检测到 CentOS 7.9，自动切换 yum 源至阿里云镜像..."
      cp /etc/yum.repos.d/CentOS-Base.repo /etc/yum.repos.d/CentOS-Base.repo.bak || true
      curl -fsSL https://mirrors.aliyun.com/repo/Centos-7.repo -o /etc/yum.repos.d/CentOS-Base.repo
      yum clean all >/dev/null 2>&1 || true
      yum makecache fast >/dev/null 2>&1 || true
      ok "CentOS 7 阿里云 yum 源配置完成"
    fi
  fi
}

# 2. Ensure at least 1GB swap on 2C2G ECS to avoid OOM during Vite build
ensure_swap() {
  local mem_mb swap_mb
  mem_mb=$(free -m | awk '/^Mem:/{print $2}')
  swap_mb=$(free -m | awk '/^Swap:/{print $2}')
  if [[ "${mem_mb}" -le 2200 && "${swap_mb}" -lt 512 ]]; then
    log "检测到 2GiB 内存且未配置 Swap，正在创建 1GB 临时交换空间以保证构建稳定..."
    if [[ ! -f /swapfile ]]; then
      dd if=/dev/zero of=/swapfile bs=1M count=1024 status=none
      chmod 600 /swapfile
      mkswap /swapfile >/dev/null
      swapon /swapfile
      grep -q "/swapfile" /etc/fstab || echo "/swapfile swap swap defaults 0 0" >> /etc/fstab
      ok "1GB Swap 创建并启用成功"
    fi
  fi
}

# 3. Install Git & Docker + Docker Compose plugin
install_dependencies() {
  fix_centos7_repo

  if ! command -v git >/dev/null 2>&1 || ! command -v curl >/dev/null 2>&1; then
    log "安装基础工具 (git, curl)..."
    if command -v yum >/dev/null 2>&1; then
      yum install -y git curl yum-utils >/dev/null
    elif command -v apt-get >/dev/null 2>&1; then
      apt-get update -y >/dev/null && apt-get install -y git curl ca-certificates >/dev/null
    fi
  fi

  if ! command -v docker >/dev/null 2>&1; then
    log "未检测到 Docker，正在通过阿里云镜像源安装 Docker CE & Compose 插件..."
    if command -v yum >/dev/null 2>&1; then
      yum install -y yum-utils device-mapper-persistent-data lvm2 >/dev/null
      yum-config-manager --add-repo https://mirrors.aliyun.com/docker-ce/linux/centos/docker-ce.repo >/dev/null
      yum install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin >/dev/null
    elif command -v apt-get >/dev/null 2>&1; then
      curl -fsSL https://get.docker.com | sh -s -- --mirror Aliyun
    else
      err "不支持的包管理器，请手动安装 Docker。"
    fi
    ok "Docker 安装完成"
  fi

  # Configure Docker Hub mirror accelerators if daemon.json not present
  if [[ ! -f /etc/docker/daemon.json ]]; then
    log "配置 Docker 镜像加速与日志限制 (/etc/docker/daemon.json)..."
    mkdir -p /etc/docker
    cat >/etc/docker/daemon.json <<'EOF'
{
  "registry-mirrors": [
    "https://docker.m.daocloud.io",
    "https://docker.1panel.live",
    "https://hub.rat.dev"
  ],
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
EOF
  fi

  systemctl enable docker >/dev/null 2>&1 || true
  systemctl restart docker
  ok "Docker 服务已就绪: $(docker --version)"

  if docker compose version >/dev/null 2>&1; then
    COMPOSE_CMD="docker compose"
  elif command -v docker-compose >/dev/null 2>&1; then
    COMPOSE_CMD="docker-compose"
  else
    err "未检测到 docker compose 插件，请安装 docker-compose-plugin。"
  fi
}

# 4. Sync source code
sync_repo() {
  # If script is already inside the cloned repo, deploy directly from current directory
  if [[ -f "./Dockerfile" && -f "./docker-compose.yml" ]]; then
    APP_DIR="$(pwd)"
    log "检测到当前目录已是项目目录: ${APP_DIR}"
    if [[ -d ".git" ]]; then
      git pull --ff-only || warn "git pull 跳过，使用当前本地代码继续构建"
    fi
    return
  fi

  if [[ -d "${APP_DIR}/.git" ]]; then
    log "更新已有仓库: ${APP_DIR}"
    git -C "${APP_DIR}" pull --ff-only
  else
    log "克隆项目仓库到 ${APP_DIR}..."
    git clone "${REPO_URL}" "${APP_DIR}"
  fi
  cd "${APP_DIR}"
}

# 5. Build and start app container
start_container() {
  log "构建并启动 playchess 容器 (绑定 127.0.0.1:${HOST_PORT})..."
  HOST_PORT="${HOST_PORT}" ${COMPOSE_CMD} -f docker-compose.yml up -d --build

  sleep 2
  if curl -fsS "http://127.0.0.1:${HOST_PORT}/healthz" >/dev/null 2>&1; then
    ok "容器健康检查通过: http://127.0.0.1:${HOST_PORT}"
  else
    warn "容器启动中或健康检查暂未通过，请查看日志: docker logs playchess-web"
  fi
}

# 6. Configure Reverse Proxy for playchess.makeagent.cn
port_in_use() {
  local port="$1"
  ss -tln 2>/dev/null | grep -qE ":${port}\b" || netstat -tln 2>/dev/null | grep -qE ":${port}\b"
}

setup_nginx_vhost() {
  local conf_target="/etc/nginx/conf.d/${DOMAIN}.conf"
  log "写入宿主机 Nginx 反向代理配置: ${conf_target}"
  sed -e "s/playchess.makeagent.cn/${DOMAIN}/g" \
      -e "s/127.0.0.1:5174/127.0.0.1:${HOST_PORT}/g" \
      "${APP_DIR}/nginx/playchess.makeagent.cn.conf" > "${conf_target}"
  nginx -t
  systemctl reload nginx
  ok "宿主机 Nginx 反向代理已生效: http://${DOMAIN}"
  echo -e "${YELLOW}提示：如需启用 HTTPS，可执行: certbot --nginx -d ${DOMAIN}${NC}"
}

setup_caddy_proxy() {
  log "启动 Caddy 容器提供 ${DOMAIN} 全自动 HTTPS 反向代理 (80/443)..."
  sed -e "s/playchess.makeagent.cn/${DOMAIN}/g" "${APP_DIR}/Caddyfile" > "${APP_DIR}/Caddyfile.active"
  mv "${APP_DIR}/Caddyfile.active" "${APP_DIR}/Caddyfile"
  HOST_PORT="${HOST_PORT}" ${COMPOSE_CMD} -f docker-compose.yml -f docker-compose.caddy.yml up -d
  ok "Caddy 自动 HTTPS 代理已启动: https://${DOMAIN}"
}

configure_proxy() {
  case "${PROXY_MODE}" in
    none)
      log "已跳过反向代理配置 (--proxy=none)，应用监听 127.0.0.1:${HOST_PORT}"
      ;;
    nginx)
      command -v nginx >/dev/null 2>&1 || err "宿主机未安装 nginx"
      setup_nginx_vhost
      ;;
    caddy)
      setup_caddy_proxy
      ;;
    auto)
      if command -v nginx >/dev/null 2>&1 && [[ -d /etc/nginx/conf.d ]]; then
        log "检测到宿主机已安装 Nginx，自动配置虚拟主机反代（不影响 makeagent.cn 现有站点）..."
        setup_nginx_vhost
      elif ! port_in_use 80 && ! port_in_use 443; then
        log "检测到 80/443 端口空闲，自动启用 Caddy 容器并签发免费 HTTPS 证书..."
        setup_caddy_proxy
      else
        warn "检测到 80/443 端口已被其他服务占用，请手动在现有反代中将 ${DOMAIN} 转发至 http://127.0.0.1:${HOST_PORT}"
      fi
      ;;
    *)
      err "未知的 --proxy 参数: ${PROXY_MODE} (可选: auto|nginx|caddy|none)"
      ;;
  esac
}

# Main execution
log "开始部署 PlayChess 3D 到阿里云 ECS..."
ensure_swap
install_dependencies
sync_repo
start_container
configure_proxy

echo ""
echo -e "${GREEN}============================================================${NC}"
echo -e "${GREEN}  PlayChess 3D 部署完成！${NC}"
echo -e "${GREEN}  公网访问地址 : http(s)://${DOMAIN}${NC}"
echo -e "${GREEN}  本机容器端口 : http://127.0.0.1:${HOST_PORT}${NC}"
echo -e "${GREEN}  查看容器状态 : docker ps${NC}"
echo -e "${GREEN}  查看运行日志 : docker logs -f playchess-web${NC}"
echo -e "${GREEN}============================================================${NC}"
