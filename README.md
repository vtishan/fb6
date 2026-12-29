# annie_dev — Messenger Bot (Lightspeed + E2EE)

Bot Facebook Messenger chạy trên nền **`fb6-main` / `Messenger Listener`** (Node.js ≥ 24), hỗ trợ cả **Lightspeed** (nhóm thường) lẫn **E2EE** (Mã hóa đầu cuối 1-1 / nhóm), kèm giao diện terminal **Neon Aurora Truecolor**, hệ thống **34 lệnh** chia rõ theo phân quyền, tải nhạc/video YouTube qua **`yt-dlp` + `ffmpeg`**, gửi video thật đính kèm, chào mừng thành viên mới và auto gỡ tin nhắn bằng cảm xúc.

---

## ✨ Tính năng nổi bật

- **Kết nối song song Lightspeed + E2EE:** tự động khôi phục đồng bộ khi cursor cũ cần resnapshot (`database: 1` & `95`), hỗ trợ redirect `/messages/...`.
- **Cơ chế dự phòng `groupWatcher`:** theo dõi tin nhắn mới, cảm xúc và sự kiện thêm thành viên (`ParticipantsAddedMessage`) trong nhóm thường khi WebSocket không đẩy delta (bật/tắt & chỉnh chu kỳ trong `bot/config.json`).
- **Tải nhạc & video YouTube trực tiếp (`sing`, `ytb`):** tìm **10 kết quả**, reply số `1`–`10` để tải qua luồng **HLS + `ffmpeg`** (tránh lỗi 403 CDN), tự gỡ tin danh sách & tin chờ tải, gửi kèm thông tin bài hát và tự xóa file tạm.
- **Gửi video thật đính kèm (`features/job/sendAttachment.js`):** upload video từ URL/file lên `upload.php` và gộp caption chung trong tin nhắn video (`send_type: 3`), hỗ trợ không cần prefix (`gai`, `ff`, `anime`, `sad`, `trai`).
- **Auto gỡ tin nhắn của bot:** thả cảm xúc **`😡` `😠` `😢` `👎`** (hoặc `❌` `🗑️`) vào tin nhắn bot để thu hồi ngay.
- **Tự động hóa nhóm:** chào mừng thành viên mới (tự đá nếu nằm trong danh sách `!ban`), tự chào lại khi nhắn `hi`/`hello`/`chào`, chào theo khung giờ `07:00`, `11:00`, `18:00`, `22:00` (giờ VN), auto thả icon `!troll`, chat AI Groq (`!bot`).
- **Giao diện terminal Neon Aurora (`run.js`):** Matrix rain, logo ASCII `ANNIE_DEV` gradient động, bảng telemetry, tiến trình từng bước, thẻ sự kiện phân biệt `GROUP` / `E2EE 1-1`, **supervisor tự khởi động lại trong cùng terminal** khi gõ `!rs`.
- **Bộ lệnh Developer (`bot/commands/Deverloper/`):** khóa chặt theo UID trong `dev.json` — quản lý box, đọc/sửa/xóa file, chỉnh sửa code lệnh trực tiếp + tự check cú pháp & reload, chạy shell/eval, xem log terminal từ xa (`!term`).

---

## 📦 Yêu cầu hệ thống

- **Node.js `>= 24`** (dùng `node:sqlite`, `AbortSignal.any`, `Promise.withResolvers`, `WebSocket`, `fetch`).
- **Cookie Facebook** hợp lệ (hỗ trợ cả dạng chuỗi `c_user=...; xs=...` và **JSON export** `{ "cookies": [...] }` hoặc `[...]`).
- *(Tùy chọn cho `!sing` & `!ytb`)*:
  - `bot/bin/yt-dlp.exe` ([tải bản mới nhất](https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe))
  - `bot/bin/ffmpeg.exe` ([tải FFmpeg Windows Essentials](https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip))

---

## 🚀 Cài đặt & chạy bot

### 1. Cài dependencies
```bash
npm install
```

### 2. Dán cookie Facebook
Tạo file **`cookie.txt`** ở thư mục gốc **hoặc** **`bot/cookie.txt`** (cả 2 đã được `.gitignore` bảo vệ). Bot tự ưu tiên file được sửa gần nhất và tự parse JSON export nếu có.

### 3. Cấu hình quyền & tùy chọn
Mở **`bot/config.json`**:
```json
{
  "BOTNAME": "An Thuyên",
  "PREFIX": "!",
  "ADMINBOT": [],
  "NDH": [],
  "GROQ_API_KEY": "YOUR_GROQ_API_KEY_HERE",
  "adminOnly": false,
  "qtvOnly": false,
  "allowDirectMessage": true,
  "reactDislikeToUnsend": true,
  "groupWatcherEnabled": true,
  "groupWatcherIntervalMs": 3000,
  "mediaPrewarmEnabled": true,
  "mediaPrewarmPerCategory": 10,
  "mediaPrewarmIntervalMs": 45000
}
```
Và thêm UID Facebook được phép dùng lệnh **Developer** vào **`bot/commands/Deverloper/dev.json`**:
```json
{
  "DEVELOPERS": [
    "UID_CUA_BAN"
  ]
}
```

### 4. Khởi chạy
```bash
node run.js
```
- Nhấn **`Ctrl+C`** để dừng gọn gàng.
- Gõ **`!rs`** trong chat (bằng nick Developer) để tự khởi động lại ngay trong cùng cửa sổ terminal.

---

## 🔐 Hệ thống phân quyền

| Cấp độ | Vai trò | Nguồn cấu hình |
|---|---|---|
| `0` | Mọi người | Mặc định |
| `1` | Quản trị viên nhóm (QTV) | Tự kiểm tra qua `api.getThreadInfo` (kèm `forceRefresh`) |
| `2` | Người hỗ trợ (NDH) | `NDH` trong `bot/config.json` / `bot/data/settings.json` |
| `3` | ADMIN BOT | `ADMINBOT` trong `bot/config.json` / `bot/data/settings.json` |
| `4` | **DEVELOPER** | `DEVELOPERS` trong `bot/commands/Deverloper/dev.json` |

---

## 📋 Danh sách 34 lệnh

### 💻 Developer (`9` lệnh — quyền `4`)
| Lệnh | Aliases | Mô tả |
|---|---|---|
| `box` | `server`, `sever`, `guilds`, `groups` | Xem danh sách box, xem info, thêm thành viên, rời box |
| `cmd` | `command`, `editcmd` | Xem, đọc code, sửa (tự check cú pháp & reload), tạo, xóa lệnh |
| `dev` | `developer`, `devs` | Xem/thêm/gỡ UID Developer trong `dev.json`, gọi `dev term` |
| `eval` | `js`, `runjs` | Thực thi nhanh JavaScript async để debug nóng |
| `file` | `fs`, `tep` | `ls`, `read`, `write`, `append`, `replace`, `del` tệp trong dự án |
| `rs` | `restart`, `reboot` | Khởi động lại bot sạch trong cùng cửa sổ terminal |
| `rscm` | `reload`, `reloadcmd`, `reloadcommands` | Tải lại toàn bộ lệnh & utils |
| `shell` | `sh`, `terminal` | Chạy lệnh terminal từ xa (timeout 15s) |
| `term` | `logs`, `console`, `log` | Xem các dòng log đang chạy gần nhất trên terminal |

### 👑 Quản trị (`6` lệnh)
| Lệnh | Quyền | Mô tả |
|---|---|---|
| `admin` | `2` | Quản lý ADMIN BOT, NDH, chế độ `only` / `qtvonly` |
| `ban` | `1` | Cấm thành viên (mời ra + lưu `banned.json` tự đá khi vào lại) |
| `clean` | `1` | Thu hồi hàng loạt tin nhắn gần đây của bot |
| `kick` | `1` | Đá thành viên ra khỏi nhóm |
| `setprefix` | `1` | Đổi tiền tố lệnh riêng cho từng nhóm |
| `welcome` | `1` | Bật/tắt & tùy chỉnh lời chào thành viên mới, autogreet, chào theo giờ |

### 🛠️ Hệ thống & Tiện ích (`11` lệnh)
| Lệnh | Aliases | Mô tả |
|---|---|---|
| `help` | `menu` | Danh sách toàn bộ lệnh hoặc chi tiết 1 lệnh |
| `ping` | `p` | Kiểm tra độ trễ phản hồi |
| `uptime` | `upt` | Xem thời gian chạy, RAM, hệ thống, số lệnh |
| `info` | `userinfo`, `whois` | Xem thông tin Facebook theo reply/tag/UID |
| `unsend` | `gỡ`, `go`, `uns`, `thuhoi`, `xoa` | Thu hồi tin nhắn bot (khi reply hoặc tin gần nhất) |
| `sailenh` | `uptvid`, `vd` | Phản hồi uptime kèm video khi chỉ gõ mỗi prefix (`!`) |
| `troll` | `trollicon`, `autofake`, `thaicon` | Tự động thả cảm xúc vào mọi tin nhắn của 1 người |
| `bot` | `ai`, `chat` | Chat AI (Groq) và bật/tắt tự trả lời khi gọi `"bot"` |
| `anh` | `beanh`, `chatbot` | Alias của `bot` |
| `annie` | `support`, `callad`, `lienhe`, `trogiup` | Gửi yêu cầu hỗ trợ đến các ADMIN BOT |
| `chao` | `chaotime`, `timegreet` | Bật/tắt/test lời chào tự động theo giờ (7h, 11h, 18h, 22h) |

### 🎵 Nhạc (`2` lệnh)
| Lệnh | Aliases | Mô tả |
|---|---|---|
| `sing` | `play`, `nhac`, `music`, `baihat`, `audio` | Tìm 10 bài trên YouTube → reply `1`–`10` tải **âm thanh `.m4a`** gửi lên |
| `ytdl` | `playaudio`, `mp3`, `playsong` | Alias của `sing` |

### 🎬 Phương tiện (`6` lệnh — video media không cần prefix)
| Lệnh | Aliases | Mô tả |
|---|---|---|
| `ytb` | `video`, `yt`, `youtube` | Tìm 10 video YouTube → reply `1`–`10` tải **video MP4** gửi lên |
| `anime` | `vdanime`, `wibu` | Gửi video Anime ngẫu nhiên (`bot/data/media/anime.json`) |
| `ff` | `freefire`, `vdff` | Gửi video Free Fire ngẫu nhiên (`bot/data/media/ff.json`) |
| `gai` | `gái`, `girl`, `vdgai`, `vdgái` | Gửi video gái xinh ngẫu nhiên (`bot/data/media/gai.json`) |
| `sad` | `mood`, `tamtrang`, `vdsad` | Gửi video tâm trạng ngẫu nhiên (`bot/data/media/sad.json`) |
| `trai` | `boy`, `vdtrai`, `traidep` | Gửi video trai đẹp ngẫu nhiên (`bot/data/media/trai.json`) |

---

## 📂 Cấu trúc thư mục

```text
.
├── run.js                    # Entry point + Neon Aurora UI + auto-restart supervisor
├── connect.js                # Khởi tạo kết nối Messenger Listener & nạp features/job
├── package.json
├── bot/
│   ├── index.js              # Bộ nạp lệnh, dispatch sự kiện, reply, media, prewarm
│   ├── config.json           # Cấu hình prefix, admin, AI, watcher, prewarm
│   ├── commands/
│   │   ├── Deverloper/       # Bộ lệnh Developer + dev.json
│   │   ├── admin/            # Lệnh quản trị nhóm
│   │   ├── general/          # Tiện ích, hệ thống, sing, ytb
│   │   └── media/            # Video media không cần prefix
│   ├── utils/                # groupWatcher, youtube, mediaPicker, logBuffer, settings...
│   ├── data/                 # settings.json, troll.json, banned.json, media/*.json
│   └── bin/                  # (local, .gitignore) yt-dlp.exe, ffmpeg.exe
├── features/                 # Core Lightspeed, E2EE, models & API jobs (gồm sendAttachment.js)
└── shared/                   # HTTP client, WebSocket, DGW framing, event merge
```

---

## 🔐 Bảo mật & lưu ý

- **Không bao giờ commit** `cookie.txt`, `bot/cookie.txt`, `GROQ_API_KEY`, `/data/` (khóa E2EE & `mailbox.sqlite`), `bot/bin/`, `bot/temp/` hay `bot/data/media_cache.json` (tất cả đã được thêm vào `.gitignore`).
- **Chỉ nên chạy bằng tài khoản phụ**, vì mọi công cụ dùng cookie/API không chính thức đều có rủi ro bị Facebook checkpoint hoặc hạn chế tính năng.
- **Lưu ý E2EE:** đoạn chat mã hóa đầu cuối hiện hỗ trợ gửi/nhận **văn bản**; các lệnh media/nhạc/video trong E2EE sẽ tự fallback về gửi kèm link.
- **Lưu ý `upload.php`:** `mediaID` trả về từ Facebook chỉ dùng được 1 lần / hết hạn nhanh, bot đã tự xử lý fallback khi gặp lỗi `mediaID` hết hạn.
