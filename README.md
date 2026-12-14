<h1 align="center">FJRoom</h1>

<p align="center" dir="ltr">
  <strong>English</strong> &nbsp; · &nbsp;
  <a href="./README.fa.md" dir="rtl">فارسی</a> &nbsp; · &nbsp;
  <a href="./README.ru.md" dir="ltr">Русский</a> &nbsp; · &nbsp;
  <a href="./README.zh-CN.md" dir="ltr">简体中文</a>
</p>

<p align="center"><b>A voice room for two</b><br />Open a private link to talk and type in a Persian, right-to-left interface. Your microphone starts muted.</p>

<p align="center"><b>Experimental release</b> &nbsp; · &nbsp; 1 host + 1 guest &nbsp; · &nbsp; Up to 4 hours</p>

<p align="center"><a href="./docs/deployment.md">Deployment</a> &nbsp; · &nbsp; <a href="./docs/architecture.md">Architecture &amp; privacy</a> &nbsp; · &nbsp; <a href="./docs/testing.md">Testing</a></p>

<p align="center"><a href="docs/images/room.png"><img src="docs/images/room.png" width="100%" alt="A voice room for two" /></a><br /><sub>Two browser profiles in a local WebRTC test with simulated microphone input.</sub></p>

<details>
<summary><b>See the lobby and mobile chat</b></summary>

<a href="./docs/call.jpg"><img src="./docs/call.jpg" alt="The Persian lobby on desktop and a connected two-person call with text chat in a mobile viewport." width="100%" /></a>

</details>

## Your first call

<ol>
  <li>Enter a display name, add a password if you like, then choose <b dir="rtl">ساخت اتاق</b> (Create room). The microphone is off by default.</li>
  <li>Choose <b dir="rtl">دعوت</b> (Invite). Send the link or code privately. Share the password separately.</li>
  <li>Your guest opens the link or pastes the code under <b dir="rtl">ورود به اتاق</b> (Join room), enters a different name and joins. Testing alone? Use a separate browser profile for the guest.</li>
  <li>Turn on the microphone to speak. You can still listen and type if you deny microphone access. The headphones button mutes both your mic and the other person’s voice.</li>
</ol>

Refreshing the page clears your local chat. The room closes for both people when the host leaves explicitly, when the server stops hearing from the host for 90 seconds, or when the four-hour limit is reached.

## Run locally

<p>Use a supported <b>PHP 8.4</b> release with <code>pdo_sqlite</code>, <code>mbstring</code>, <code>intl</code> and SQLite 3.24 or newer. There’s no JavaScript build step. In a fresh checkout on Linux or macOS, run the following commands.</p>

```sh
git clone https://github.com/Daronely/FJRoom.git
cd FJRoom
if [ ! -e config/local.php ]; then
  sed 's|https://voice.example.com|http://127.0.0.1:3011|' \
    config/example.php > config/local.php
fi
php -S 127.0.0.1:3011 -t public
```

<p>Open <code dir="ltr">http://127.0.0.1:3011</code> exactly as written. The first API request creates the database. PHP needs write access to <code>var/</code>, which must stay outside <code>public/</code>. If you already have a local configuration, edit its <code>origin</code> instead of overwriting the file.</p>

<p><b>Calling from two devices?</b> First, <a href="./docs/deployment.md">deploy over HTTPS</a>. Serve only <code>public/</code>. The development server above is for testing on one computer.</p>

## Where your call goes

<ul>
  <li><b>PHP and SQLite</b> handle admission, presence and the setup messages that help the browsers connect. The server can retain connection metadata. It does not receive the voice stream or chat messages.</li>
  <li><b>WebRTC</b> encrypts audio and text in transit between browsers. A network that blocks direct connections can prevent both from working. This release uses Google STUN by default and ships without a TURN relay.</li>
  <li><b>Privacy.</b> The other participant and the STUN provider may see your IP address. Participants can record calls. Keep invite links private. This pilot has not had an independent security audit.</li>
</ul>

<details>
<summary><b>Pilot limits and testing</b></summary>

<p>This version supports two people. Group rooms, file transfers, push-to-talk, individual volume controls and advanced moderation are outside its scope. Capacity, background audio on mobile and calls across different networks still need real-device testing. <a href="./docs/testing.md">Test guide</a></p>

</details>

## Credits

<p>Built by <a href="https://github.com/Daronely" dir="ltr">Daronely.Dev</a>. The <a href="./public/assets/fonts/vazirmatn-LICENSE.txt">Vazirmatn</a> and <a href="./public/assets/fonts/manrope-LICENSE.txt">Manrope</a> fonts and <a href="./public/assets/lucide-LICENSE.txt">Lucide</a> icons are served locally under their respective licenses. The wave background is a custom mathematical rendering.</p>
