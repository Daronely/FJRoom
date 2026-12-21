<h1 align="center">FJRoom</h1>
<p align="center"><a href="https://github.com/Daronely/FJRoom/releases/tag/android-1.0.1"><b>下载 Android 版 · APK</b></a> · <a href="https://github.com/Daronely/FJRoom/releases/tag/android-myket-1.0.2"><b>Android · Myket</b></a> · <a href="./android/README.md">Android 8+</a> · <a href="android/cert/FJRoom-signing.pem">Android 签名证书</a></p>
<p align="center"><a href="./desktop/README.md"><strong>Windows 10 / 11 桌面应用 · x64</strong></a> · <a href="https://github.com/Daronely/FJRoom/releases/download/desktop-1.1.1/FJRoom-Setup-x64.exe">Setup</a> · <a href="https://github.com/Daronely/FJRoom/releases/download/desktop-1.1.1/FJRoom-Portable-x64.zip">ZIP</a></p>

在 [9.6.3 版](./docs/releases/v9.6.3.md) 中，可以从[首页](https://fj.jx3.ir/)底部下载 Android 和 Windows 应用。可在 Alt+Space 菜单中设置麦克风权限。登录邮件中的六位验证码可以一次选中，粘贴时会自动去掉空格和连字符。

已安装的应用会隐藏下载按钮。新版改进了首页动画与音频设置面板。

<p align="center"><a href="https://github.com/Daronely/FJRoom/releases/latest"><b>下载 cPanel 安装包</b></a> · <a href="./INSTALL.md">安装指南</a> · <a href="./CONTRIBUTING.md">参与贡献</a> · <a href="https://github.com/Daronely/FJRoom/discussions">讨论区</a> · <a href="./LICENSE">MIT</a></p>

<p align="center" dir="ltr">
  <a href="./README.md" dir="ltr">English</a> &nbsp; · &nbsp;
  <a href="./README.fa.md" dir="rtl">فارسی</a> &nbsp; · &nbsp;
  <a href="./README.ru.md" dir="ltr">Русский</a> &nbsp; · &nbsp;
  <strong>简体中文</strong>
</p>

<p align="center"><strong>一个链接，开始通话</strong><br/>直接在浏览器中语音通话和聊天。界面支持英语和波斯语。无需注册，麦克风默认关闭。</p>
<p align="center">免费房间支持 2–4 人 · Pro 支持 5–6 人 · 1–4 小时</p>
<p align="center"><a href="https://fj.jx3.ir/"><b>打开 FJRoom</b></a> · <a href="./history.md">更新历史</a></p>
<p align="center"><a href="./docs/deployment.md">部署</a> &nbsp; · &nbsp; <a href="./docs/architecture.md">架构与隐私</a> &nbsp; · &nbsp; <a href="./docs/testing.md">测试</a></p>
<p align="center"><img width="100%" src="./docs/group.png" alt="四个浏览器使用模拟麦克风进行通话测试"/></p>
<details>
<summary>浅色与深色外观</summary>
<img width="49%" src="./docs/phase95-desktop.webp" alt="Graphite"/> <img width="49%" src="./docs/phase95-desktop-fa.webp" alt="Pearl"/>
</details>
<p align="center"><a href="./docs/editor.webp"><img width="100%" src="./docs/editor.webp" alt="FJRoom · 共享代码"/></a></p>

## FJRoom 9.4 新功能

在自己的成员卡片上可以分别调整麦克风增益（0–200%）、其他成员的音量和音乐音量。房主可从成员菜单中禁用麦克风、恢复发言权限、单独管理音效权限、允许多人控制播放或指定一人从自己的设备播放歌曲。恢复发言权限后，需要成员自行打开麦克风。

[收藏的音效](./docs/phase94-saved.webp)可以自定义名称、颜色、主题和快捷键，保存在当前浏览器中。清除网站数据会删除收藏。标志和轨道动画会遵循系统的减少动态效果设置。

使用房间模板、举手和实时表情，与同伴一起编辑支持公式和任务清单的 Markdown 笔记。会议 ZIP 包含代码、笔记、白板、投票结果和此设备上的消息，包括私聊。还可同步观看视频、使用音效板、查看专注统计、保存和比较本地代码快照、运行 JavaScript 和格式化 JSON。即使麦克风已关闭，所有成员默认也能听到主持人播放的音乐和房间音效。可在 More 中分别静音。旧版标签页仍需确认接收文件。请在个人资料中查看或清除最近通话。主持人可粘贴 HTTPS 视频直链。所有成员都能看到链接，加入观看后会同步播放、暂停和跳转。也可手动输入字幕并发送到房间。语音识别取决于浏览器和语言包。使用浏览器的在线语音服务需要单独同意。

[![FJRoom 9](./docs/phase9-toolbox.webp)](./docs/roadmap.md)

## 第一次通话

<ol>
  <li>输入昵称，按需设置房间密码，再点 <b dir="rtl">ساخت اتاق</b>（创建房间）。麦克风默认关闭。</li>
  <li>点 <b dir="rtl">دعوت</b>（邀请），私下把链接或邀请码发给朋友。密码请另外发送。</li>
  <li>访客可以直接打开链接，或点 <b dir="rtl">ورود به اتاق</b>（进入房间）粘贴邀请码，再换一个昵称加入。自己测试时，请用另一个浏览器配置文件扮演访客。</li>
  <li>打开麦克风即可说话。即使拒绝麦克风权限，也可以听对方讲话、发送文字消息。耳机按钮会同时暂停收音和放音。</li>
</ol>

<p>通过成员菜单可立即转交主持权，也可以指定在主持人退出或掉线时接任的成员。已保存房间的所有权仍属于创建者。连续 24 小时无人通话后，房间将被删除。</p>
<p>在 More 中使用支持双指缩放和 PNG 导出的共享白板、代码编辑器、投票、专注计时、同步音乐、游戏和通话诊断。点击 Screen 共享屏幕。通过 Files 直接发送文件，接收方需先确认。每个文件上限为 5 MiB，Pro 用户为 10 MiB。应用内文件一小时后失效，接收方可保留已下载的副本。</p>
<p>在通话期间刷新同一标签页可恢复最近 150 条消息、白板和代码。退出时清除本地记录。根据扩展名运行 Python、HTML 或 PHP。静态预览链接包含预览内容，任何收到链接的人都能读取。可将所有文件导出为 ZIP。支持私信、回复、表情、在线好友邀请、本地屏蔽和举报。</p>
<h2>房间、外观和账户</h2>
<ul>
  <li>默认仅限邀请加入。房主可以公开房间或只允许已确认的好友加入。目录优先显示好友的房间。设有密码的房间仍须输入密码。</li>
  <li>在 Theme 中可选择四种配色和浅色或深色模式。自定义照片仅保存在本地浏览器中。默认语言为英语。浏览器使用波斯语或 IP 地址属于伊朗时会建议波斯语。手动选择优先。</li>
  <li>可以实时预览增益和滤镜，保存后下次继续使用。测试麦克风时，通话双向静音。停止后会在本地回放最多 15 秒的录音。按住 V 可以按键说话。手机上的音量按钮可在 15% 和 100% 之间切换。音频输出设备由系统控制。</li>
  <li>通过电子邮件验证码登录后，可以查看好友、最近十次通话、订阅状态和估算的累计上传与下载流量。</li>
  <li>打开 Shared code 即可协同编辑代码。离开前请下载需要的文件。按 Run Python 或 Ctrl + Enter，使用 MicroPython 在浏览器中运行当前标签页。每次调用 input() 时，从 Input 中读取一行。输入和输出仅自己可见。运行时限为 5 秒，支持的库有限。</li>
  <li>在游戏面板掷骰子或抛硬币，在线成员会看到相同的结果。</li>
  <li>Pro 支持个人封面和最多三个可重复使用的房间。房主可在通话中修改名称、人数上限、时长、访问范围、锁定状态和密码。</li>
  <li>可选 1、3、6、12 个月或永久订阅，每月 30 天。使用优惠码后，请核对 Telegram 草稿中的总价和用户 ID，再自行发送给管理员手动开通。管理员可调整价格、汇率、折扣和作者资料。</li>
</ul>

## 本地运行

<p>请使用仍受支持的 <b>PHP 8.4</b> 版本，启用 <code>pdo_sqlite</code>、<code>mbstring</code>、<code>intl</code> 并安装 SQLite 3.24 或更高版本。JavaScript 无需构建。首次在 Linux 或 macOS 上运行时，请执行以下命令。</p>

```sh
git clone https://github.com/Daronely/FJRoom.git
cd FJRoom
if [ ! -e config/local.php ]; then
  sed 's|https://voice.example.com|http://127.0.0.1:3011|' \
    config/example.php > config/local.php
fi
php -S 127.0.0.1:3011 -t public
```

<p>请按原样打开 <code dir="ltr">http://127.0.0.1:3011</code>。首次请求 API 时会自动创建数据库。PHP 需要对 <code>var/</code> 有写入权限，该目录必须位于 <code>public/</code> 之外。已有本地配置时，只需修改其中的 <code>origin</code>，请勿覆盖文件。</p>

<p>如果要在两台设备之间通话，请先<a href="./docs/deployment.md">通过 HTTPS 部署</a>，仅将 <code>public/</code> 设为站点根目录。上面的开发服务器只适合在同一台电脑上测试。</p>

## 通话数据流向哪里？

<ul>
  <li><b>PHP 和 SQLite</b> 管理房间准入、在线状态和建立连接所需的信令。服务器可能保留连接元数据，但不会接收通话音频或聊天消息。</li>
  <li><b>WebRTC</b> 会加密浏览器之间传输的音频与文字。如果网络阻止直连，语音和聊天都可能无法使用。此版本默认使用 Google STUN，未附带 TURN 中继服务。</li>
  <li><b>隐私。</b> 对方和 STUN 服务商可能看到你的 IP 地址。任何一方都可以录音。请勿公开邀请链接。本实验版本尚未接受独立安全审计。</li>
</ul>

<details>
<summary><b>实验版的限制与测试</b></summary>

<p>不同网络之间的通话质量和手机音频输出仍需真机测试。 <a href="./docs/testing.md">测试指南</a></p>

</details>

## 致谢与许可

<p>由 <a href="https://github.com/Daronely" dir="ltr">Daronely.Dev</a> 开发。字体 <a href="./public/assets/fonts/vazirmatn-LICENSE.txt">Vazirmatn</a>、<a href="./public/assets/fonts/manrope-LICENSE.txt">Manrope</a> 和图标 <a href="./public/assets/lucide-LICENSE.txt">Lucide</a> 均由应用服务器提供，仓库内附各自的许可文件。背景波形由数学公式绘制。</p>

[Plus Jakarta Sans](./public/assets/fonts/jakarta-LICENSE.txt) · [RNNoise](./public/assets/voice/rnnoise-LICENSE.txt) · [QR](./public/assets/qr-LICENSE.txt) · [RIPE NCC](https://ftp.ripe.net/pub/stats/ripencc/)

## 一起改进 FJRoom

欢迎分享手机通话体验、改进翻译或提交代码。FJRoom 原创代码采用 MIT 许可证。

[参与贡献](./CONTRIBUTING.md) · [讨论区](https://github.com/Daronely/FJRoom/discussions) · [MIT](./LICENSE) · [Third-party notices](./THIRD_PARTY.md) · [Security](./SECURITY.md)
