# 潮汐音乐

一款中文移动优先音乐 Web 应用，基于 React 和 Vite。可部署为 HTTPS 静态网站，在支持 PWA 的手机上添加到主屏幕。无需账户或密钥。

<p align="center">
  <img src="design/mobile.png" alt="潮汐音乐手机界面设计稿" width="24%" />
  <img src="design/desktop.png" alt="潮汐音乐桌面界面设计稿" width="73%" />
</p>

[在线打开播放器](https://impulseeee.github.io/TideMusic/) · [下载单文件版](https://raw.githubusercontent.com/impulseeee/TideMusic/downloads/v1.0.0/TideMusic-portable.zip) · [查看版本说明](https://github.com/impulseeee/TideMusic/releases/latest)

手机推荐使用在线版。先用 Safari 或 Chrome 打开，添加到主屏幕后再导入歌曲。

## 下载

| 版本 | 使用方式 |
| --- | --- |
| [单文件版 ZIP · 约 27 MB](https://raw.githubusercontent.com/impulseeee/TideMusic/downloads/v1.0.0/TideMusic-portable.zip) | 解压后用支持本地 HTML 的浏览器打开 TideMusic.html，包含 12 首内置音乐。[校验值](https://raw.githubusercontent.com/impulseeee/TideMusic/downloads/v1.0.0/SHA256SUMS.txt) |
| [静态网站 ZIP](https://github.com/impulseeee/TideMusic/archive/refs/heads/gh-pages.zip) | 解压后将含 index.html 的目录内容部署到 HTTPS 网站，支持 PWA |
| [项目源码 ZIP](https://github.com/impulseeee/TideMusic/archive/refs/heads/main.zip) | React 和 Vite 项目、设计稿、内置素材与构建脚本 |

部分手机系统限制本地 HTML 文件中的脚本和存储。单文件版适合电脑浏览器，手机可用在线版并在完成缓存后离线播放。

## 开始听歌

- 点「立即播放」或歌单右下角的播放按钮。点击底栏的封面进入完整播放器，切换歌词、播放模式、队列、定时和倍速。
- 手机浏览器中，在 Safari 分享菜单或 Chrome 菜单中选择「添加到主屏幕」或「安装应用」。建议安装后再导入歌曲，部分系统会把独立应用和浏览器的数据分开。
- 点击「导入音乐」，可多选音频，也可以在电脑上拖入文件。同时选中与歌曲同名的 LRC 文件可配对歌词。例如，选择《海边》时同时导入 海边.mp3 和 海边.lrc。嵌入式封面和歌词优先从文件元数据读取，同名 LRC 可覆盖内嵌歌词。已导入的文件会被去重。
- 在「我的 → 本地音乐」里查找、排序或移除副本。点击歌曲右侧的更多按钮，可以添加到歌单或选择下一首。
- 支持 MP3、WAV、FLAC、M4A 等常见格式。设备上的解码器、系统后台播放和存储限制因浏览器而异。部分手机需要用硬件音量键调节。
- 快捷键支持空格播放或暂停、Alt 配合左右方向键切歌、Esc 关闭弹层。

## 数据与授权

本地音频、封面和歌词保存在当前站点的 IndexedDB。收藏、歌单、播放记录等保存在本地存储中。不会上传导入的音乐。切换浏览器、域名、端口或清除站点数据会影响访问，请保留原文件。正式版首次联网加载并完成缓存后，离线时可播放本地歌曲和已缓存的内置音乐。第三方的音频不由播放器离线保存。

提交搜索词后将并行查询 iTunes Search API（台湾地区商店）及 Internet Archive 的开放授权音乐。前者仅播放平台提供的试听片段，可点击 Apple Music 链接访问原页。后者按元数据筛选 Creative Commons 或公有领域曲目，授权链接位于「歌曲信息」中。各平台的收录、区域、配额、链接有效性和使用条款会影响可用性。开放曲目也可能有署名、非商业等限制。请在发布前核对平台及曲目许可。本项目不提供全网曲库、商业平台账号接入或付费歌曲解锁。

内置 12 首程序编曲的原创器乐曲，使用虚拟艺名。部分乐器采样经剪裁、调整音高、效果处理及混音。署名与来源也嵌入各 MP3 注释中。

- [Salamander Grand Piano](https://tonejs.github.io/audio/salamander/) 由 Alexander Holm 录制。
- [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) 由 Nicholaus P. Brosowsky 提供。
- 采样使用 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 许可。

## 本地启动和部署

建议使用 Node.js 22.12+ 或 24 及 npm。解压后在含 package.json 的目录运行以下命令。

```sh
npm ci
npm run build
npm run preview
```

浏览器访问 http://localhost:3000/ 。开发模式可用 `npm run dev`，开发时不启用离线缓存。预览服务器绑定所有网卡，请仅在可信网络中使用。正式部署时把 dist 的内容放到 HTTPS 站点根路径或子目录（如 GitHub Pages 的项目路径），保持静态资源路径和响应类型正确。生产版支持离线缓存，普通局域网 HTTP 页面无法注册服务工作线程。新版本发布后，关闭旧标签再重开即可更新。

运行 `npm run portable` 会在 dist 下生成单文件版 TideMusic.html。普通构建不会附带源码下载。运行 `npm run delivery` 会额外在 dist 中生成 TideMusic.zip，并在设置页提供下载入口。该压缩包仅包含项目文件、设计稿和内置素材。

## 项目结构

- src/main.jsx 管理导航和曲库状态。src/Player.jsx 和 src/usePlayer.js 实现播放界面、播放队列和系统媒体控制。
- src/local.js 负责读取音乐标签、去重和 IndexedDB 持久化。src/online.js 实现远端搜索。
- src/Shell.jsx、src/Pages.jsx、src/parts.jsx、src/Sheets.jsx 和 src/style.css 提供界面与交互。
- public/music 和 public/art 含内置音频和原创插画。sw-build.mjs 负责版本化离线缓存。
- design/mobile.png 与 design/desktop.png 为原始界面设计稿。时长按实际音频显示。
