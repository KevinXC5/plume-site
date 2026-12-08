# Plume Official Website

开源原生桌面邮件客户端 [Plume](https://github.com/KevinXC5/plume) 的官方网站静态源码，零构建依赖，可直接部署至 GitHub Pages 或任意静态托管服务。

## 目录结构

```text
.
├── index.html                    # 主页面结构
├── styles.css                    # 浅/深双主题样式与响应式布局
├── app.js                        # 主题联动、平台识别、GitHub Releases 同步与交互
├── assets/                       # 应用双形态图标与真实界面截图
├── .nojekyll                     # 跳过 Jekyll 处理
└── .github/workflows/deploy.yml  # GitHub Pages 自动部署工作流
```

## 本地预览

在项目根目录启动任意静态文件服务器即可预览：

```bash
python3 -m http.server 4173
```

随后在浏览器打开 `http://127.0.0.1:4173`。

## 部署至 GitHub Pages

1. 将本仓库推送至 GitHub。
2. 在仓库 **Settings → Pages** 中，将 **Source** 设置为 **GitHub Actions**。
3. 每次推送到 `main` 分支或手动触发工作流，页面将自动构建并发布。

全部静态资源均使用相对路径引用，同时兼容 `https://<user>.github.io/plume-site/` 子路径与自定义根域名。
