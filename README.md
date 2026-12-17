# Messenger Listener

Thư viện Node.js giúp kết nối với Facebook Messenger thông qua Cookie đăng nhập và theo dõi các hoạt động trên tài khoản theo thời gian thực.

Thay vì phải tự xây dựng toàn bộ hệ thống kết nối, nhận tin nhắn, quản lý phiên và xử lý các sự kiện phức tạp, bạn chỉ cần cung cấp Cookie Facebook và một hàm xử lý dữ liệu nhận được. Những công việc còn lại sẽ do thư viện đảm nhiệm.

Thư viện được xây dựng theo hướng chia nhỏ chức năng thành nhiều module riêng biệt, giúp dễ dàng quản lý, mở rộng và phát triển thêm các tính năng mới mà không cần thay đổi quá nhiều ở phần code chính.

## 📌 Giới thiệu

Messenger Listener là một thư viện hỗ trợ làm việc với Facebook Messenger thông qua các kết nối và cơ chế xử lý sự kiện của Messenger.

Thư viện tập trung vào những công việc chính:

- Kết nối và duy trì phiên làm việc với tài khoản Facebook.
- Theo dõi và nhận các sự kiện mới từ Messenger.
- Xử lý tin nhắn thông thường và tin nhắn được mã hóa đầu cuối (E2EE).
- Đồng bộ và quản lý dữ liệu hộp thư.
- Kết hợp các sự kiện nhận được từ nhiều nguồn.
- Tự động khôi phục kết nối khi xảy ra sự cố.
- Hỗ trợ nhiều tài khoản hoạt động đồng thời.
- Cho phép bổ sung chức năng thông qua các module bên ngoài.

Mục tiêu là cung cấp một giao diện sử dụng đơn giản, trong khi vẫn giữ được khả năng tùy chỉnh và mở rộng ở bên trong.

## ✨ Tính năng

### 1. Kết nối Facebook Messenger

Sử dụng Cookie đăng nhập để tạo phiên kết nối với tài khoản Facebook.

Thư viện tự thực hiện các bước cần thiết để chuẩn bị kết nối, tải thông tin trang Messenger và khởi tạo những thành phần phục vụ việc nhận dữ liệu.

Người dùng không cần tự xử lý từng bước kết nối này.

### 2. Nhận sự kiện theo thời gian thực

Sau khi kết nối thành công, thư viện bắt đầu theo dõi các sự kiện từ Messenger.

Khi có sự kiện mới, dữ liệu sẽ được chuyển đến hàm callback mà bạn đã đăng ký.

Bạn có thể sử dụng callback để:

- Theo dõi tin nhắn mới.
- Ghi lại dữ liệu nhận được.
- Xây dựng chức năng tự động phản hồi.
- Kết nối với các hệ thống xử lý bên ngoài.
- Thực hiện những công việc khác dựa trên dữ liệu sự kiện.

### 3. Hỗ trợ E2EE

Thư viện có tích hợp hệ thống xử lý E2EE (End-to-End Encryption), hỗ trợ làm việc với các phiên trò chuyện sử dụng mã hóa đầu cuối.

Các thành phần liên quan đến E2EE được khởi tạo và quản lý riêng, đồng thời kết hợp với hệ thống nhận sự kiện chung.

Ngoài ra, thư viện còn duy trì dữ liệu phục vụ việc tra cứu thông tin cuộc trò chuyện và tin nhắn E2EE.

### 4. Tự động kết nối lại

Trong quá trình hoạt động, kết nối Internet hoặc máy chủ có thể gặp sự cố khiến phiên Messenger bị ngắt.

Thư viện có cơ chế tự động thử kết nối lại để hạn chế việc phải khởi động lại toàn bộ chương trình.

Thời gian chờ giữa các lần thử sẽ tăng dần, giúp tránh việc liên tục gửi yêu cầu kết nối trong thời gian ngắn.

Bạn có thể tùy chỉnh:

- Bật hoặc tắt tính năng tự động kết nối lại.
- Thời gian chờ trước lần thử đầu tiên.
- Số lần thử kết nối lại trong mỗi đợt.

### 5. Hỗ trợ nhiều tài khoản

Có thể tạo nhiều kết nối Messenger trong cùng một chương trình.

Mỗi tài khoản được quản lý bằng một phiên riêng, bao gồm kết nối, dữ liệu hộp thư và các thành phần xử lý tương ứng.

Điều này giúp các tài khoản hoạt động độc lập, hạn chế việc dữ liệu hoặc sự kiện của tài khoản này bị nhầm lẫn với tài khoản khác.

### 6. Quản lý dữ liệu hộp thư

Thư viện tích hợp thành phần quản lý hộp thư để lưu trữ và sử dụng dữ liệu trong quá trình hoạt động.

Dữ liệu hộp thư được quản lý theo tài khoản, giúp duy trì thông tin cần thiết giữa các thành phần xử lý sự kiện.

Bạn cũng có thể tùy chỉnh đường dẫn lưu trữ dữ liệu thông qua cấu hình.

### 7. Tự động tải chức năng mở rộng

Thư viện hỗ trợ tải các module chức năng từ thư mục `features/job`.

Mỗi file JavaScript trong thư mục này có thể chứa một chức năng riêng. Khi khởi tạo, thư viện sẽ tự động tìm, tải và đăng ký các chức năng hợp lệ.

Nhờ đó, bạn có thể bổ sung tính năng mới mà không cần chỉnh sửa trực tiếp file chính.

### 8. Quản lý và đóng kết nối

Mỗi lần kết nối đều trả về các phương thức để quản lý vòng đời hoạt động.

Bạn có thể chủ động yêu cầu dừng listener và chờ quá trình giải phóng tài nguyên hoàn tất.

Thư viện cũng hỗ trợ tín hiệu dừng chương trình `SIGINT` để xử lý việc đóng kết nối khi người dùng dừng tiến trình.

---

## 📦 Yêu cầu hệ thống

Trước khi sử dụng, hãy đảm bảo môi trường đáp ứng các yêu cầu sau:

- Node.js có hỗ trợ những API đang được sử dụng trong source.
- Có Cookie Facebook hợp lệ.
- Có kết nối Internet ổn định.
- Đã cài đặt đầy đủ các package cần thiết.
- Node.js phiên bản 24 trở lên.

Các API Node.js được sử dụng bao gồm:

- `AsyncLocalStorage`
- `AbortController`
- `AbortSignal.any()`
- `Promise.withResolvers()`
- `WebSocket`
- `node:timers/promises`

Nên sử dụng phiên bản Node.js mới để tránh thiếu các API cần thiết.

## 🚀 Cài đặt

### Bước 1: Tải source code

```bash
git clone <repository-url>
```

Di chuyển vào thư mục dự án:

```bash
cd <project-directory>
```

### Bước 2: Cài đặt thư viện

```bash
npm install
```

Lệnh trên sẽ cài đặt những package được khai báo trong dự án.

### Bước 3: Kiểm tra môi trường

Kiểm tra phiên bản Node.js:

```bash
node -v
```

Nếu môi trường đã đáp ứng yêu cầu, bạn có thể bắt đầu sử dụng thư viện.

## 📖 Hướng dẫn sử dụng

### 1. Import thư viện

Thư viện cung cấp hai thành phần chính là `listen` và `api`.

```js
const { listen, api } = require("./index");
```

Trong đó:

| Thành phần | Chức năng |
|---|---|
| `listen` | Khởi tạo và quản lý kết nối Messenger. |
| `api` | Chứa các chức năng được tải từ thư mục `features/job`. |

### 2. Kết nối Messenger

Để bắt đầu, bạn cần chuẩn bị Cookie của tài khoản Facebook.

```js
const { listen } = require("./index");

const cookie = "YOUR_FACEBOOK_COOKIE";

const listener = await listen(cookie);
```

Khi kết nối thành công, listener sẽ bắt đầu hoạt động và theo dõi các sự kiện từ Messenger.

### 3. Nhận sự kiện từ Messenger

Bạn có thể truyền một hàm callback vào `listen()` để nhận dữ liệu mỗi khi có sự kiện mới.

```js
const { listen } = require("./index");

const cookie = "YOUR_FACEBOOK_COOKIE";

const listener = await listen(cookie, (message) => {
  console.log("Nhận được sự kiện:");
  console.dir(message, { depth: null });
});
```

Hàm callback sẽ nhận một đối số chứa dữ liệu sự kiện.

Bạn có thể sử dụng dữ liệu này để xây dựng những chức năng phù hợp với mục đích của mình.

Lưu ý: Đoạn code trên chỉ minh họa cách nhận và hiển thị dữ liệu. Cấu trúc cụ thể của từng loại sự kiện phụ thuộc vào nội dung mà Messenger gửi về.

### 4. Sử dụng callback theo kiểu Node.js

Ngoài cách nhận dữ liệu bằng một tham số, thư viện còn hỗ trợ callback theo kiểu `(error, data)`.

```js
const listener = await listen(
  cookie,
  (error, message) => {
    if (error) {
      console.error("Có lỗi xảy ra:", error);
      return;
    }

    console.log("Dữ liệu nhận được:", message);
  }
);
```

Thư viện xác định kiểu callback dựa trên số lượng tham số được khai báo trong hàm.

- Hàm có một tham số: nhận trực tiếp dữ liệu sự kiện.
- Hàm có từ hai tham số trở lên: sử dụng dạng `(error, message)`.

Trong chế độ callback hai tham số, dữ liệu sự kiện được truyền với tham số lỗi là `null`.

### 5. Theo dõi lỗi

Bạn có thể truyền thêm tùy chọn `onError` để nhận thông báo lỗi trong quá trình kết nối và hoạt động.

```js
const listener = await listen(cookie, (message) => {
  console.log(message);
}, {
  onError: (error) => {
    console.error("[Messenger Error]", error.message);
  }
});
```

Điều này giúp dễ dàng theo dõi những sự cố phát sinh mà không cần chỉnh sửa code bên trong thư viện.

### 6. Đóng kết nối

Khi không còn nhu cầu nhận sự kiện, bạn có thể đóng listener:

```js
const listener = await listen(cookie, (message) => {
  console.log(message);
});

// Yêu cầu dừng kết nối
listener.close();

// Chờ quá trình dọn dẹp hoàn tất
await listener.closed;
```

Hai thành phần cần lưu ý:

- `close()`: Yêu cầu dừng hoạt động của listener.
- `closed`: Promise hoàn thành sau khi các kết nối được đóng và tài nguyên được giải phóng.

Nên chờ `listener.closed` khi muốn đảm bảo quá trình đóng kết nối đã hoàn tất.

---

## ⚙️ Cấu hình

Hàm `listen()` cho phép truyền các tùy chọn để điều chỉnh cách thư viện hoạt động.

Cú pháp:

```js
listen(cookie, callback, options);
```

Trong đó:

- `cookie`: Cookie Facebook dùng để đăng nhập.
- `callback`: Hàm nhận sự kiện từ Messenger.
- `options`: Các tùy chọn bổ sung.

### Danh sách tùy chọn

| Tùy chọn | Kiểu dữ liệu | Giá trị mặc định | Mô tả |
|---|---|---|---|
| `reconnect` | Boolean | `true` | Bật hoặc tắt tự động kết nối lại. |
| `reconnectDelayMs` | Number | `1000` | Thời gian chờ trước lần thử kết nối lại đầu tiên. |
| `maxReconnectAttempts` | Number | `5` | Số lần thử kết nối lại trong mỗi đợt. |
| `onError` | Function | `console.error` | Hàm xử lý lỗi. |
| `signal` | AbortSignal | Không có | Cho phép dừng listener từ bên ngoài. |
| `userInfoTtlMs` | Number | Không có | Thời gian lưu thông tin người dùng trong bộ nhớ đệm. |
| `mailboxDbPath` | String | Theo cấu hình nội bộ | Đường dẫn cơ sở dữ liệu hộp thư. |
| `WebSocket` | Class | `globalThis.WebSocket` | WebSocket được sử dụng để tạo kết nối. |

### Ví dụ cấu hình đầy đủ

```js
const { listen } = require("./index");

const listener = await listen(cookie, (message) => {
  console.log("New event:", message);
}, {
  reconnect: true,

  reconnectDelayMs: 1000,

  maxReconnectAttempts: 5,

  onError(error) {
    console.error("[Error]", error.message);
  },

  userInfoTtlMs: 60_000,

  mailboxDbPath: "./data/mailbox.db"
});
```

### Giải thích cơ chế kết nối lại

Khi một kết nối bị lỗi, thư viện sẽ thực hiện các bước:

1. Ghi nhận lỗi vừa xảy ra.
2. Gọi hàm `onError` để thông báo lỗi.
3. Đóng phiên kết nối cũ.
4. Chờ một khoảng thời gian trước khi thử kết nối lại.
5. Nếu kết nối thành công, tiếp tục hoạt động bình thường.
6. Nếu thất bại, tiếp tục thử lại cho đến khi hết số lần cho phép.

Thời gian chờ giữa các lần thử tăng dần theo công thức:

```js
Math.min(30_000, reconnectDelayMs * 2 ** attempt);
```

Thời gian chờ tối đa là 30 giây.

Ví dụ, nếu sử dụng cấu hình mặc định, thời gian chờ sẽ lần lượt tăng lên:

- Lần thử thứ nhất: 1 giây.
- Lần thử thứ hai: 2 giây.
- Lần thử thứ ba: 4 giây.
- Lần thử thứ tư: 8 giây.
- Lần thử thứ năm: 16 giây.

Khi vượt quá số lần thử trong một đợt mà vẫn không kết nối được, listener sẽ kết thúc với lỗi tương ứng.

Lưu ý: Các kết nối bị đóng bình thường (`closeCode === 1000`) sẽ không được tự động kết nối lại.

---

## 👥 Sử dụng nhiều tài khoản Messenger

Thư viện cho phép kết nối nhiều tài khoản trong cùng một chương trình.

Mỗi tài khoản sẽ có listener riêng và có thể nhận sự kiện độc lập.

Ví dụ:

```js
const { listen } = require("./index");

async function main() {
  const listenerA = await listen(cookieA, (message) => {
    console.log("[Account A]", message);
  });

  const listenerB = await listen(cookieB, (message) => {
    console.log("[Account B]", message);
  });

  return { listenerA, listenerB };
}

main().catch(console.error);
```

### Quản lý API theo từng tài khoản

Khi sử dụng nhiều tài khoản, nên gọi API thông qua listener tương ứng.

```js
const listenerA = await listen(cookieA);
const listenerB = await listen(cookieB);

await listenerA.api.example();
await listenerB.api.example();
```

Điều này giúp xác định đúng tài khoản đang được sử dụng khi thực hiện chức năng.

Nếu sử dụng API chung `api` trong khi có nhiều phiên Messenger đang hoạt động, thư viện có thể không xác định được phiên phù hợp và sẽ báo lỗi.

---

## 🧩 Mở rộng chức năng

Một trong những điểm quan trọng của thư viện là khả năng tự động tải các chức năng mở rộng từ thư mục:

```text
features/job/
```

Bạn không cần thêm từng module vào file chính. Chỉ cần tạo file JavaScript mới và export đúng cấu trúc là thư viện có thể tự động tải.

### Cách tạo một chức năng mới

Ví dụ, tạo file:

```text
features/job/example.js
```

Nội dung:

```js
module.exports = (context) => {
  return async function example() {
    const phien = context.layPhien();

    console.log("User ID:", phien.userID);
  };
};
```

Có hai yêu cầu:

1. File phải export một hàm nhận `context`.
2. Hàm đó phải trả về một hàm xử lý.

Khi thư viện khởi động, module sẽ được tự động tải và đăng ký vào API.

### Sử dụng chức năng đã tạo

```js
const { listen } = require("./index");

const listener = await listen(cookie);

await listener.api.example();
```

Trong ví dụ này:

- `example.js` là tên file.
- `example` là tên chức năng được đăng ký.
- `context` chứa những thông tin và chức năng được cung cấp cho module.

Tên chức năng được lấy từ tên file, không bao gồm phần mở rộng `.js`.

Ví dụ:

| Tên file | Tên API |
|---|---|
| `example.js` | `api.example()` |
| `sendMessage.js` | `api.sendMessage()` |
| `getThreads.js` | `api.getThreads()` |

Mỗi file được tải theo thứ tự tên file để đảm bảo thứ tự khởi tạo ổn định.

Nếu file không export đúng định dạng hoặc không trả về một hàm, quá trình khởi tạo sẽ báo lỗi.

---

## 🛑 Dừng listener bằng AbortSignal

Ngoài phương thức `close()`, bạn cũng có thể sử dụng `AbortController` để chủ động quản lý thời gian hoạt động của listener.

Ví dụ:

```js
const { listen } = require("./index");

const controller = new AbortController();

const listener = await listen(cookie, (message) => {
  console.log(message);
}, {
  signal: controller.signal
});

// Khi muốn dừng listener
controller.abort();

await listener.closed;
```

Khi tín hiệu bị hủy, listener sẽ tiến hành đóng các kết nối liên quan và giải phóng tài nguyên.

Cách này hữu ích khi bạn muốn quản lý nhiều listener theo vòng đời của một tác vụ hoặc một chương trình lớn hơn.

---

## 📂 Cấu trúc thư mục

```text
project/
│
├── index.js
│
├── shared/
│   ├── page.js
│   ├── socket.js
│   │
│   └── events/
│       └── merge/
│           └── queue.js
│
├── features/
│   │
│   ├── job/
│   │   └── *.js
│   │
│   ├── lightspeed/
│   │   └── connection/
│   │       └── connect.js
│   │
│   ├── e2ee/
│   │   └── connection/
│   │       ├── ignition/
│   │       └── session/
│   │
│   └── models/
│       ├── e2ee/
│       │   └── session/
│       │       └── messages.js
│       │
│       └── mailbox.js
│
└── README.md
```

### Vai trò của từng thư mục

| Thư mục / File | Chức năng |
|---|---|
| `index.js` | Điểm khởi đầu, quản lý kết nối và cung cấp API cho người dùng. |
| `shared/` | Chứa các chức năng được sử dụng chung trong dự án. |
| `shared/page.js` | Xử lý Cookie, tải trang Messenger và tạo HTTP client. |
| `shared/socket.js` | Quản lý kết nối WebSocket. |
| `shared/events/` | Xử lý và kết hợp các sự kiện nhận được. |
| `features/job/` | Chứa các chức năng mở rộng do người dùng hoặc dự án bổ sung. |
| `features/lightspeed/` | Chứa các thành phần phục vụ kết nối Lightspeed. |
| `features/e2ee/` | Chứa các thành phần xử lý kết nối và sự kiện E2EE. |
| `features/models/` | Chứa các thành phần quản lý dữ liệu tin nhắn và hộp thư. |

---

## ❗ Xử lý một số lỗi thường gặp

### Không thể kết nối Messenger

Một số nguyên nhân có thể xảy ra:

- Cookie không hợp lệ.
- Cookie đã hết hạn.
- Tài khoản cần xác minh lại.
- Kết nối Internet không ổn định.
- Messenger thay đổi cách hoạt động khiến quá trình kết nối không còn tương thích.

Hãy kiểm tra lại Cookie và đảm bảo tài khoản vẫn có thể truy cập Messenger bình thường.

### Liên tục bị mất kết nối

Nếu listener thường xuyên bị ngắt kết nối, hãy kiểm tra:

- Chất lượng kết nối Internet.
- Trạng thái hoạt động của Facebook.
- Những lỗi được ghi nhận thông qua `onError`.

Bạn cũng có thể điều chỉnh `reconnectDelayMs` và `maxReconnectAttempts` để phù hợp với môi trường sử dụng.

### Không nhận được sự kiện

Hãy kiểm tra:

- Listener đã khởi tạo thành công chưa.
- Callback đã được truyền đúng cách chưa.
- Kết nối Messenger có đang hoạt động không.
- Sự kiện có thuộc loại được các module hiện tại xử lý hay không.

### Không sử dụng được API mở rộng

Nếu không tìm thấy một chức năng trong `listener.api`, hãy kiểm tra:

- File có nằm trực tiếp trong `features/job` không.
- File có phần mở rộng `.js` không.
- File có export đúng định dạng không.
- Hàm khởi tạo có trả về một hàm xử lý không.

---

## 🔐 Bảo mật và lưu ý khi sử dụng

Cookie Facebook có thể được sử dụng để truy cập tài khoản của bạn. Vì vậy, hãy bảo quản Cookie cẩn thận.

Một số lưu ý:

- Không công khai Cookie trên GitHub.
- Không gửi Cookie cho người không đáng tin cậy.
- Không lưu Cookie trực tiếp trong source code nếu dự án được chia sẻ công khai.
- Nên sử dụng biến môi trường hoặc phương pháp lưu trữ thông tin bí mật phù hợp.
- Không ghi toàn bộ Cookie ra console hoặc file log.
- Chỉ sử dụng thư viện với tài khoản mà bạn có quyền truy cập.

Ngoài ra, việc sử dụng các kết nối không chính thức với Messenger có thể bị ảnh hưởng khi Facebook thay đổi hệ thống. Thư viện không đảm bảo hoạt động liên tục nếu nền tảng thay đổi cách xác thực hoặc truyền dữ liệu.

Người sử dụng cần tự chịu trách nhiệm đối với việc bảo mật tài khoản và tuân thủ các điều khoản áp dụng của nền tảng.

## 📄 License

Dự án hiện chưa xác định giấy phép sử dụng.

Nếu muốn công khai hoặc cho phép người khác sử dụng source code, hãy bổ sung file `LICENSE` để quy định rõ quyền sử dụng, chỉnh sửa và phân phối.

---

## 💬 Tổng kết

Messenger Listener được xây dựng nhằm đơn giản hóa việc kết nối và làm việc với Facebook Messenger trong môi trường Node.js.

Thư viện đảm nhiệm những công việc quan trọng như kết nối, nhận sự kiện, quản lý phiên, đồng bộ dữ liệu và xử lý kết nối lại. Đồng thời, hệ thống module mở rộng cho phép bổ sung chức năng mà không cần thay đổi cấu trúc chính.

Bạn có thể sử dụng thư viện làm nền tảng để phát triển những ứng dụng cần tương tác với Messenger, xử lý tin nhắn hoặc quản lý nhiều tài khoản trong cùng một chương trình.

**Messenger Listener – Kết nối đơn giản, xử lý linh hoạt, dễ dàng mở rộng.**