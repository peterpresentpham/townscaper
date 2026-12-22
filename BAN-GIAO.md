# Vịnh Mây · Bàn giao kỹ thuật bản web

**Mốc bàn giao 22/12/2026** · Dành cho lập trình viên tiếp nhận game và người kiểm thử đồ hoạ.

Vịnh Mây là game xây thị trấn trên biển, chạy trực tiếp trong trình duyệt bằng TypeScript và Three.js. **Đã hoàn thành giai đoạn 1, 6A và 2. Công việc kế tiếp là 3.1, phân biệt vật liệu dưới cùng một nguồn sáng.** Giữ cách xây, điều khiển camera, hai kiểu lưới và khả năng mở phố cũ.

[Chạy thử](#1-khởi-động-và-kiểm-tra-nhanh) · [Tra cứu mã nguồn](#3-đọc-mã-nguồn-theo-tác-vụ) · [Kết quả đo](docs/KET-QUA-6A-2.md) · [Kế hoạch còn lại](docs/TRIEN-KHAI-DO-HOA-2-6.md)

![Dãy nhà nhiều tầng, sân trong và bến nước của bản bàn giao](docs/images/architecture/street.png)

## 1. Khởi động và kiểm tra nhanh

Nếu nhận file ZIP, giải nén toàn bộ rồi mở terminal tại thư mục có [package.json](package.json). Dự án chạy cục bộ, không cần máy chủ dữ liệu, tài khoản hay khoá API. Cần trình duyệt hỗ trợ WebGL 2. Các bài thử tự động dùng Google Chrome cài trên máy.

| Thành phần | Phiên bản đã dùng |
|---|---|
| Node.js và npm | 26.7.0 và 11.19.0 |
| Three.js | 0.188.0 |
| TypeScript và Vite | 7.1.2 và 8.4.5 |
| Playwright và Chrome | 1.63.0 và Chrome 159 |

Đây là cấu hình đã kiểm tra. Dùng [package-lock.json](package-lock.json) để cài đúng bộ phụ thuộc. Chạy `npm ci` khi cài mới hoặc cần cài lại theo lockfile.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Giữ terminal đang chạy. Mở [phố mẫu](http://127.0.0.1:5173/?sample) để thử mà không ghi đè phố riêng. [Trang chơi chính](http://127.0.0.1:5173/) sử dụng bản lưu của trình duyệt. Các liên kết localhost trong tài liệu trỏ tới máy đang mở tài liệu.

### Kiểm tra trong 5 phút

| Thao tác | Kết quả cần thấy |
|---|---|
| Mở [cửa sổ góc 45°](http://127.0.0.1:5173/?sample=detail&profile&pose=-0.7059,3.6,7.6064,-4.2069,3.6,4.9413#4.B_B0EACCCAB_BN), kéo xoay rồi thu nhỏ | Thấy cạnh trong hốc, kính nằm sau khung, ban công có tay vịn. Khi lùi xa, khung và bậu vẫn còn. |
| Mở [bậu hoa](http://127.0.0.1:5173/?sample=detail&profile&pose=-3.5023,3.6,10.4314,-1.7049,3.6,5.7656#4.B_B1EACDDAB_BM), chuyển sang đêm | Chậu nằm trên giá đỡ. Cửa, rèm và khung vẫn khớp vị trí. |
| Trở về phố mẫu, thêm một tầng, hoàn tác, làm lại | Mã sau dấu `#` trở về giá trị cũ khi hoàn tác. Làm lại khôi phục tầng vừa xây. |
| Đổi lưới trong Tuỳ chọn, thu phóng rồi nhấp vào một mặt nhà | Các nhà liền nhau vẫn khép kín và con trỏ chọn đúng tầng. |
| Nhấn G, chọn chim, cho đàn bay, nhấn Esc | Camera theo chim rồi trở về góc xây. Thao tác trên chim không làm thay đổi mã phố. |
| Nhấn B, F, Esc, Home lần lượt | Xem sát biển, di chuyển tự do, thoát chế độ tự do và về toàn cảnh. |

## 2. Sử dụng và bảo toàn bản lưu

| Thao tác | Điều khiển |
|---|---|
| Chọn công cụ | 1 xây nhà, 2 lát bến, 3 mở kênh, 4 dỡ bỏ |
| Xây và quan sát | Bấm trái để xây, bấm phải để dỡ. Khi chọn nhà, kéo trái xoay, kéo phải dịch và cuộn để zoom. Shift + bấm trái đổi tâm. |
| Lát bến hoặc mở kênh | Kéo trái để tô, kéo phải để xoay |
| Hoàn tác và làm lại | Ctrl hoặc Cmd + Z, thêm Shift để làm lại |
| Camera | B sát biển, Home toàn cảnh, F tự do, WASD di chuyển, Q/E hạ hoặc nâng, bấm sân để đến |
| Hải âu và giao diện | G ngắm chim, Esc thoát, H ẩn hoặc hiện giao diện. H chỉ ẩn giao diện, chưa phải chế độ khoá xây. |
| Cảm ứng | Chạm để xây, kéo để xoay khi chọn nhà, chụm hai ngón để zoom. Trong chế độ tự do, kéo để nhìn và dùng hai ngón để di chuyển. |

**Trước khi thử phố của người khác**, dùng Tuỳ chọn → Chép link và giữ URL đầy đủ của phố đang chơi. Khi mở một mã hợp lệ ở trang chính, game có thể ghi phố đó vào bản lưu hiện tại. Để xem một mã riêng mà giữ nguyên phố đang chơi, mở `http://127.0.0.1:5173/?sample#MÃ_PHỐ` và thay phần sau dấu `#` bằng mã thật.

- Khi khởi động, [main.ts](src/main.ts) thử mã trong URL, sau đó bản lưu `localStorage` với khoá `vinh-may`, cuối cùng là phố khởi tạo. `?sample` bỏ qua đọc và ghi khoá phố. Lựa chọn Ultra dùng khoá riêng `bay-ultra`.
- [town.ts](src/core/town.ts) ghi `3.` cho lưới cũ và `4.` cho lưới bất quy tắc. Bộ đọc vẫn xử lý mã `2.` và mã đời đầu. Lịch sử hoàn tác nằm trong bộ nhớ của phiên, không nằm trong mã phố.
- Để chuyển máy, giữ phần `#…` của URL và ghép vào địa chỉ máy chủ mới. Nếu thấy phố khác, kiểm tra đúng trình duyệt, hồ sơ, tên máy và cổng. `localhost` và `127.0.0.1` có vùng lưu trữ riêng.

## 3. Đọc mã nguồn theo tác vụ

```
src/
  main.ts, gallery.ts   điểm vào của game và trang xem mảnh ghép
  core/                 luật xây, lưới, mã phố, tính cột
  building/             tầng, mặt tiền, cửa, mái, cầu
  render/               hình học, vật liệu, bóng, hậu kỳ, bộ đo
  environment/          trời, biển, cây, bến thuyền
  birds/                hải âu và chế độ ngắm chim
  ui/                   giao diện, camera, âm thanh
tests/                  unit/, browser/, bench/ và scenes.cjs dùng chung
docs/                   kế hoạch, kết quả đo, images/
artifacts/              ảnh và số liệu do bài thử, bộ đo sinh ra
```

**Từ cú nhấp đến khung hình.** `pick()` xác định ô và tầng bằng khối dò chuột. `Town` xử lý quy tắc xây. `sync()` tìm ô cần cập nhật và gọi `buildView()`. `buildCell()` tạo kiến trúc, `Kit` biến dạng theo ô rồi gộp hình học. Khi kết thúc thao tác, `finish()` chốt lịch sử và lưu mã phố. Vòng vẽ cập nhật chuyển động, camera, độ chi tiết, bóng, phản chiếu, cảnh chính và hậu kỳ.

| Cần sửa | Điểm vào | Điều cần giữ |
|---|---|---|
| Luật xây, lưới, mã phố | [town.ts](src/core/town.ts), [main.ts](src/main.ts) | Lưới 14 × 14. Dùng `near()`, `hasAt()`, `warpOf()` cho ô méo. Không suy ra hàng xóm chỉ bằng cộng trừ chỉ số. |
| Tầng, sân, mái và phụ kiện | [cells.ts](src/building/cells.ts), [architecture.ts](src/building/architecture.ts), [facades.ts](src/building/facades.ts), [pieces.ts](src/building/pieces.ts) | Giữ điểm nối mái, điểm chim đậu và hình khối dò chuột riêng. |
| Hốc cửa và chi tiết khi zoom | [facadeLayout.ts](src/building/facadeLayout.ts), [openings.ts](src/building/openings.ts), [facadeDetail.ts](src/building/facadeDetail.ts) | Lỗ tường, khung và phụ kiện dùng chung bố cục. Độ sâu kính bằng 14% chiều rộng cửa. Rèm do shader mô phỏng, chưa có nội thất thật. |
| Cột, gầm nhà và cầu | [supports.ts](src/core/supports.ts), [piers.ts](src/building/piers.ts), [architecture.ts](src/building/architecture.ts) | Tính cột theo mặt sàn liên thông. Chạy lại [bài thử cột](tests/unit/supports.mjs) khi đổi quy tắc. |
| Hình học và vật liệu | [kit.ts](src/render/kit.ts), [surfaces.ts](src/render/surfaces.ts) | Giữ thuộc tính `pattern` qua bước gộp. Tính vân tường và ngói trước khi uốn ô. Mẫu dùng lại phải có khoá phân biệt mọi biến thể làm thay đổi hình. |
| Bóng, nét viền và ánh sáng | [shadowFocus.ts](src/render/shadowFocus.ts), [finish.ts](src/render/finish.ts), [bloom.ts](src/render/bloom.ts) | `applyNight()` và `placeLights()` ở main.ts. Đánh dấu cập nhật bóng khi nguồn sáng hoặc hình học thay đổi. |
| Mây, biển, cây, thuyền | [sky.ts](src/environment/sky.ts), [sea.ts](src/environment/sea.ts), [garden.ts](src/environment/garden.ts), [harbor.ts](src/environment/harbor.ts) | Kiểm tra tạm dừng. Thuyền hiện neo ở bến. Gương dùng lại khung cũ khi điều kiện cho phép. |
| Đàn hải âu | [gull.ts](src/birds/gull.ts), [flock.ts](src/birds/flock.ts), [birdwatch.ts](src/birds/birdwatch.ts) | 7 con, hai mức chi tiết, mỗi sống mái một con. Ra lệnh bay có thể bật lại chuyển động. |
| Camera, giao diện, âm thanh | [navigation.ts](src/ui/navigation.ts), [ui.ts](src/ui/ui.ts), [index.html](index.html), [sound.ts](src/ui/sound.ts) | Kiểm tra cả xử lý bàn phím và con trỏ trong main.ts. CSS của game nằm trong index.html. |
| Đo và so sánh | [profiler.ts](src/render/profiler.ts), [scenes.cjs](tests/scenes.cjs), [perf.cjs](tests/bench/perf.cjs), [compare.cjs](tests/bench/compare.cjs) | `window.pho.bench` chỉ khả dụng với `?sample&profile` ở bản phát triển hoặc bản đo. |

[Gallery](http://127.0.0.1:5173/gallery.html) dùng [gallery.ts](src/gallery.ts) để xem mảnh ghép riêng. Khi nghiệm thu mặt tiền, dùng cảnh trong game vì gallery dựng nhà bằng đường mã khác.

### Ba điểm dễ gây lỗi khi mở rộng

1. **Bóng còn sót sau khi dỡ nhà.** `sync()` hiện dựng lại các ô chung đỉnh. Nếu tính che sáng từ xa hơn, mở rộng tập ô bị ảnh hưởng và so kết quả với việc tải lại cùng mã phố.
2. **Chi tiết nhấp nháy khi zoom.** Mỗi ô bật nhóm chi tiết khi chiều rộng chiếu của một cửa vượt 90 px CSS. Ngưỡng tắt là 70 px. Giữ hai ngưỡng riêng, tái dùng tối đa 12 nhóm đã ẩn và giải phóng nhóm khi thay ô. Tránh gọi `sync()` mỗi lần zoom.
3. **Shader nhận sai vật liệu.** `Surface` được mã hoá trong `pattern.z`. Trong [surfaces.ts](src/render/surfaces.ts), điều kiện `kind > 5.5` hiện bao cả kính và mọi giá trị mới lớn hơn. Tách nhánh nhận diện trước khi bổ sung gỗ và sắt để tránh phát sáng sai vào ban đêm.

## 4. Kiểm thử, số đo và phát hành

Từ terminal thứ hai ở thư mục gốc, trong khi Vite đang chạy tại cổng 5173, thực hiện các lệnh sau.

```sh
npm test
npm run build
npm run test:browser
```

- `npm test` kiểm tra dữ liệu phố, cột và hình học trên hai lưới. `npm run build` kiểm tra TypeScript rồi tạo `dist/`. `npm run test:browser` chạy 7 bài trên Chrome, bao gồm camera, cây, trời, chim, mặt tiền và cảm ứng mô phỏng.
- Nếu cổng 5173 đang bận, kiểm tra trang tại cổng đó có đúng là Vịnh Mây. Các bài trình duyệt mặc định trỏ tới 5173. Nếu báo thiếu trình duyệt, kiểm tra Google Chrome vì các bài thử chọn `channel: 'chrome'`.
- **Phát hành web** bằng cách đưa nội dung `dist/` lên máy chủ tĩnh tại gốc tên miền. Giữ thư mục `assets/` và kiểm tra tải lại liên kết có mã phố. Nếu đặt trong thư mục con, cấu hình `base` của [Vite](vite.config.ts) theo đường dẫn đích trước khi build. Giữ bản phát hành trước để có thể khôi phục bằng cách thay lại toàn bộ nội dung đã build.

### Mốc đồ hoạ đã kiểm chứng

| Chỉ số | Trước giai đoạn 2 | Sau giai đoạn 2 |
|---|---:|---:|
| p95 khung hình cận cửa | 16,7 ms | 16,7 ms |
| Lượt vẽ chính ở góc cận cửa | 6 | 7 |
| Tam giác chính ở góc toàn vịnh | 137.085 | 135.316 |
| p95 GPU cảnh chính ở phố đông | 5,94 ms | 7,06 ms |
| p95 từ bắt đầu đồng bộ tới gửi lệnh vẽ, 600 thao tác gồm cả đổi lưới | 297,2 ms | 181,0 ms |

Máy đo dùng Apple M1 Pro, Chrome headless, Ultra, cửa sổ 1280 × 720, bộ đệm 2560 × 1440. Khoảng cách khung hình bám nhịp trình duyệt. **Chi phí GPU ở phố đông đã tăng** dù p95 khung hình gần như giữ nguyên. Thời gian gửi lệnh vẽ chưa bao gồm độ trễ hiển thị của màn hình.

[Xem 24 cặp ảnh tại máy đã giải nén](artifacts/after/report.html) · [Đọc kết quả chi tiết](docs/KET-QUA-6A-2.md) · [Quy trình đo lại](tests/README.md)

Thư mục `artifacts/` thuộc [.gitignore](.gitignore). Giữ `artifacts/before/` và `artifacts/after/` cạnh nhau để báo cáo đọc được ảnh. Bộ `before` là mốc 6A trước khi thay mặt tiền. Bộ `after` là bản giai đoạn 2. Nếu chỉ có mã nguồn, xem ảnh và video tại [docs/images/architecture](docs/images/architecture/), sau đó đo mốc mới trên máy tiếp nhận.

## 5. Bắt đầu giai đoạn 3

**Việc đầu tiên là lấy một mốc mới trên máy tiếp nhận trước khi đổi shader.** Giữ nguyên độ phân giải, thiết bị và điều kiện nguồn giữa hai lượt. Dùng tên lượt mới để giữ nguyên số liệu bàn giao.

1. Chạy `npm run bench:build` rồi `npm run bench:serve` ở cổng 4173. Tại terminal khác chạy `npm run bench -- truoc-3-1`. Lệnh `--quick` chỉ phù hợp để thử bộ đo.
2. Trong [surfaces.ts](src/render/surfaces.ts), tách các nhánh vật liệu rồi thử độ nhám riêng cho vôi, ngói, sắt sơn và kính. Gắn đúng loại bề mặt khi tạo chi tiết. Giữ các phần dùng chung vật liệu trong cùng nhóm vẽ.
3. Kiểm tra cửa ở 0°, 45°, 75°, mái dưới nắng xiên và đèn ban đêm. Xác nhận song cửa còn rõ, lá vẫn chuyển động đúng, sắt không tự phát sáng, số lượt vẽ không tăng theo số cửa. Bổ sung `tests/browser/lighting.cjs` cho các tình huống này.
4. Chạy lại các bài thử ở mục 4. Dừng máy chủ đo cũ, build lại bản đo, mở lại cổng 4173 rồi chạy `npm run bench -- sau-3-1` và `npm run bench:compare -- truoc-3-1 sau-3-1`. Nếu p95 tăng trên 10%, xem riêng chi phí cảnh chính, gương và hậu kỳ trước khi bật mặc định.

### Việc còn lại và giới hạn đã biết

| Ưu tiên | Việc cần làm | Cách xác nhận |
|---|---|---|
| 3 · Ánh sáng và vật liệu | Sau 3.1, xử lý đường ghép ngói, bóng tiếp xúc, bóng sân và ánh sáng đêm | So cùng góc trước và sau. Dỡ tháp không để lại bóng. Không có quầng đen trên nước. |
| 4 · Môi trường | Đồng bộ gió, mây, buồm, lá và phản chiếu. Chim hiện tránh nhà bằng hộp bao, có thể xuyên chi tiết mảnh. | Quay 360° ở góc B và F, theo đàn chim, tắt chuyển động và kiểm tra cảnh đứng yên. |
| 5 · Giao diện | Tách thao tác xây, khám phá và chụp ảnh. Ưu tiên tránh chạm nhầm trên điện thoại. | Đổi chế độ rồi hoàn tác. Kiểm tra mã phố và camera. |
| 6B · Hiệu năng | Đo riêng GPU cảnh đông, xử lý khựng khi đổi lưới khoảng 180–188 ms. Chưa đo trên điện thoại thật hay Retina ở độ phân giải gốc. | Thử trên thiết bị thật, kiểm tra mép mái khi lia và bóng ma sau cánh chim. |

Đọc [kế hoạch triển khai 2–6](docs/TRIEN-KHAI-DO-HOA-2-6.md) để lấy đầu việc cụ thể. [Kế hoạch đồ hoạ ban đầu](docs/KE-HOACH-DO-HOA.md) có cả ghi chép lịch sử. Khi có khác biệt, đối chiếu mã nguồn, kết quả đo và ngày của từng tài liệu.
