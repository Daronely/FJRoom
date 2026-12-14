<h1 align="center">FJRoom</h1>

<p align="center" dir="ltr">
  <a href="./README.md" dir="ltr">English</a> &nbsp; · &nbsp;
  <a href="./README.fa.md" dir="rtl">فارسی</a> &nbsp; · &nbsp;
  <a href="./README.ru.md" dir="ltr">Русский</a> &nbsp; · &nbsp;
  <strong>简体中文</strong>
</p>

<p align="center"><b>两个人的语音房</b><br />打开链接即可在浏览器里语音或打字。界面使用波斯语，从右到左排版。麦克风默认关闭。</p>

<p align="center"><b>实验版</b> &nbsp; · &nbsp; 1 位房主和 1 位访客 &nbsp; · &nbsp; 最长 4 小时</p>

<p align="center"><a href="./docs/deployment.md">部署</a> &nbsp; · &nbsp; <a href="./docs/architecture.md">架构与隐私</a> &nbsp; · &nbsp; <a href="./docs/testing.md">测试</a></p>

<p align="center"><a href="docs/images/room.png"><img src="docs/images/room.png" width="100%" alt="两个人的语音房" /></a><br /><sub>在两个浏览器配置文件中用模拟麦克风进行的本地 WebRTC 测试。</sub></p>

<details>
<summary><b>查看大厅和手机聊天界面</b></summary>

<a href="./docs/call.jpg"><img src="./docs/call.jpg" alt="桌面视图中的波斯语大厅，以及移动视图中已接通的双人通话和聊天记录。" width="100%" /></a>

</details>

## 第一次通话

<ol>
  <li>输入昵称，按需设置房间密码，再点 <b dir="rtl">ساخت اتاق</b>（创建房间）。麦克风默认关闭。</li>
  <li>点 <b dir="rtl">دعوت</b>（邀请），私下把链接或邀请码发给朋友。密码请另外发送。</li>
  <li>访客可以直接打开链接，或点 <b dir="rtl">ورود به اتاق</b>（进入房间）粘贴邀请码，再换一个昵称加入。自己测试时，请用另一个浏览器配置文件扮演访客。</li>
  <li>打开麦克风即可说话。即使拒绝麦克风权限，也可以听对方讲话、发送文字消息。耳机按钮会同时暂停收音和放音。</li>
</ol>

刷新页面会清空当前页面的聊天记录。房主主动退出、服务器连续 90 秒未收到房主的在线信号，或房间已创建 4 小时，都会使房间对双方关闭。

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

<p>此版本仅支持两人，暂不支持群聊、文件传输、按键说话、单独调节音量和高级管理功能。服务器容量、移动设备后台音频及跨网络通话仍需在真机上测试。 <a href="./docs/testing.md">测试指南</a></p>

</details>

## 致谢与许可

<p>由 <a href="https://github.com/Daronely" dir="ltr">Daronely.Dev</a> 开发。字体 <a href="./public/assets/fonts/vazirmatn-LICENSE.txt">Vazirmatn</a>、<a href="./public/assets/fonts/manrope-LICENSE.txt">Manrope</a> 和图标 <a href="./public/assets/lucide-LICENSE.txt">Lucide</a> 均由应用服务器提供，仓库内附各自的许可文件。背景波形由数学公式绘制。</p>
