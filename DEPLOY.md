# PlayChess 3D 阿里云 ECS 容器化部署与域名配置指南

本指南专为你的阿里云 ECS 环境定制，可直接通过 **`playchess.makeagent.cn`** 对公网用户开放访问。

---

## 一、目标服务器环境信息

| 项目 | 配置 |
| --- | --- |
| 实例规格 | `ecs.e-c1m1.large`（2 vCPU / 2 GiB 内存） |
| 公网 IP | `120.77.236.236` |
| 操作系统 | CentOS 7.9 64位 |
| 目标域名 | `playchess.makeagent.cn`（主域名 `makeagent.cn`） |
| 代码仓库 | `https://github.com/whw1st/playchess` |
| 容器架构 | Multi-stage Docker（Node 20 构建 → Nginx 1.27 Alpine 静态托管，镜像约 45MB，运行时内存 < 30MB） |

---

## 二、第 1 步：配置阿里云 DNS 解析

1. 登录 **阿里云控制台** → 进入 **云解析 DNS** → 找到域名 `makeagent.cn` → 点击 **解析设置**。
2. 点击 **添加记录**，按如下填写：
   - **记录类型**：`A`
   - **主机记录**：`playchess`
   - **解析请求来源**：默认
   - **记录值**：`120.77.236.236`
   - **TTL**：`10 分钟`（或默认）
3. 保存后，在本地终端验证解析是否生效：
   ```bash
   ping -c 2 playchess.makeagent.cn
   # 返回 120.77.236.236 即表示解析生效
   ```

> **合规提示**：由于服务器位于中国大陆阿里云节点，使用域名访问 80/443 端口前，请确保主域名 `makeagent.cn` 已在阿里云完成 ICP 备案（主域名完成备案后，二级域名 `playchess.makeagent.cn` 无需重复备案）。

---

## 三、第 2 步：检查阿里云 ECS 安全组端口

1. 登录 **阿里云 ECS 控制台** → 进入实例详情 → **安全组** → **配置规则** → **入方向**。
2. 确认已放行以下端口（授权对象 `0.0.0.0/0`）：
   - **TCP `80`**（HTTP，用于访问及免费 SSL 证书验证）
   - **TCP `443`**（HTTPS）
3. 无需对外暴露容器内部端口 `5174`（`docker-compose.yml` 默认仅绑定 `127.0.0.1:5174`，由反向代理统一对外转发，更安全）。

---

## 四、第 3 步：SSH 登录 ECS 一键安装部署

使用 SSH 登录到 ECS：
```bash
ssh root@120.77.236.236
```

### 方式 A：全自动一键部署（推荐）

执行下面一条命令即可自动完成：**CentOS 7.9 阿里云 yum 源修复 → 2C2G 1GB Swap 保护 → Docker & Compose 安装 → 镜像加速配置 → 拉取 GitHub 仓库 → 构建启动容器 → 自动配置 `playchess.makeagent.cn` 反向代理**：

```bash
curl -fsSL https://raw.githubusercontent.com/whw1st/playchess/main/deploy.sh -o /tmp/deploy.sh && sudo bash /tmp/deploy.sh
```

> 若服务器访问 `raw.githubusercontent.com` 较慢，可先克隆仓库再执行：
> ```bash
> git clone https://github.com/whw1st/playchess.git /opt/playchess
> cd /opt/playchess && sudo bash deploy.sh
> ```

### 反向代理模式自动判断逻辑（`--proxy=auto`）

`deploy.sh` 会自动适配你的 ECS 现状，**不会破坏 `makeagent.cn` 上原有的站点**：

1. **情况 1：ECS 宿主机已经安装了 Nginx（常见于已部署 `makeagent.cn`）**
   - 脚本会自动将 `nginx/playchess.makeagent.cn.conf` 写入 `/etc/nginx/conf.d/playchess.makeagent.cn.conf` 并执行 `nginx -t && systemctl reload nginx`。
   - 如需为 `playchess.makeagent.cn` 开启 HTTPS：
     ```bash
     # 如未安装 certbot，可安装后一键签发免费 Let's Encrypt 证书
     yum install -y epel-release && yum install -y certbot python2-certbot-nginx
     certbot --nginx -d playchess.makeagent.cn
     ```
2. **情况 2：ECS 的 80 / 443 端口当前空闲**
   - 脚本会自动启用 `docker-compose.caddy.yml` 中的 **Caddy** 容器，**零配置自动申请并续期 `https://playchess.makeagent.cn` 的免费 HTTPS 证书**。
3. **手动指定代理模式**（可选）：
   ```bash
   sudo bash deploy.sh --proxy=nginx   # 强制使用宿主机 Nginx
   sudo bash deploy.sh --proxy=caddy   # 强制使用 Caddy 自动 HTTPS
   sudo bash deploy.sh --proxy=none    # 仅启动容器 (127.0.0.1:5174)，自行配置反代
   ```

> 若使用宝塔面板 / 1Panel / 自定义反向代理：运行 `sudo bash deploy.sh --proxy=none`，然后在面板中新建站点 `playchess.makeagent.cn`，添加反向代理目标地址 `http://127.0.0.1:5174` 即可。

---

## 五、第 4 步：验证访问与日常运维

### 1. 检查运行状态
```bash
docker ps
curl -i http://127.0.0.1:5174/healthz   # 应返回 200 OK -> ok
```
在浏览器打开：
- **`https://playchess.makeagent.cn`**（若已配置 HTTPS / Caddy）
- 或 **`http://playchess.makeagent.cn`**

### 2. 后续代码更新（一键升级）
本地修改代码推送到 GitHub 后，在 ECS 上只需执行：
```bash
cd /opt/playchess && git pull && docker compose up -d --build
```

### 3. 常用排查命令
```bash
# 查看游戏容器日志
docker logs -f playchess-web

# 查看 Caddy HTTPS 证书签发日志（如使用 Caddy 模式）
docker logs -f playchess-caddy

# 查看 2C2G 内存与容器资源占用
docker stats --no-stream
free -h
```

### 4. CentOS 7.9 与 2C2G 特别优化说明
- **CentOS 7 EOL 源失效**：脚本已内置自动切换阿里云 `Centos-7.repo` 与 `docker-ce.repo`，避免 `mirrorlist.centos.org` 报错。
- **2 GiB 内存防 OOM**：`Dockerfile` 中设置了 `NODE_OPTIONS="--max-old-space-size=1024"`，`docker-compose.yml` 限制运行态容器内存上限 `128m`，且 `deploy.sh` 会在未开启 Swap 时自动创建 1GB Swap，确保构建与长期运行零压力。
