# Vịnh Mây · Tài liệu kỹ thuật

Dành cho người sửa code. Việc sắp làm nằm trong [lộ trình](LO-TRINH.md), cách đo hiệu năng nằm trong [tests/README.md](../tests/README.md).

## Chạy trên máy

Cần Node.js, trình duyệt hỗ trợ WebGL 2, và Google Chrome để chạy bài thử trình duyệt. Đã kiểm tra với Node 26.7 và Chrome 159.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 3002 --strictPort
```

| Địa chỉ | Dùng để |
| --- | --- |
| [Trang chính](http://127.0.0.1:3002/) | Chơi với bản lưu của trình duyệt |
| [`?sample`](http://127.0.0.1:3002/?sample) | Thử nghiệm mà không đọc hay ghi đè phố đang chơi |
| [Cửa sổ và ban công góc 45°](http://127.0.0.1:3002/?sample=detail&profile&pose=-0.664,3.6,8.6808,-3.9625,3.6,5.7687#6.f-gBABECCCA) | Soi hốc cửa, khung và chi tiết khi zoom |
| [Bậu hoa](http://127.0.0.1:3002/?sample=detail&profile&pose=3.5564,3.6,7.8679,-0.2271,3.6,4.5991#6.f_gBABECDDA) | Soi phụ kiện, thử cả ban đêm |
| [`?sample&hour=17.5&weather=rain`](http://127.0.0.1:3002/?sample&hour=17.5&weather=rain) | Xem đúng một giờ và một kiểu thời tiết. `?sample` không kèm gì thì luôn là ban ngày, trời quang |
| [`gallery.html`](http://127.0.0.1:3002/gallery.html) | Xem mảnh ghép riêng. Dựng nhà bằng đường mã khác, không dùng để nghiệm thu mặt tiền |

## Cấu hình

Chép `.env-example` thành `.env` rồi sửa. Đổi xong phải khởi động lại máy chủ hoặc build lại. Không có `.env` thì dùng giá trị mặc định. Trên Vercel, đặt các biến này trong phần Environment Variables.

| Biến | Mặc định | Giới hạn |
| --- | --- | --- |
| `VITE_MAP_SIZE` | 24, tức 24 × 24 ô | Số chẵn từ 14 đến 24. Số lẻ được làm tròn, lớn hơn 24 vẫn tính là 24 |
| `VITE_MAX_FLOORS` | 15 | 1 đến 15, lớn hơn 15 vẫn tính là 15. Hạ số này thì nhà đã xây cao hơn vẫn mở được, chỉ không xây thêm lên |
| `VITE_DAY_MINUTES` | 10 | Số phút thật của một ngày đêm trong game, số nguyên từ 1 đến 1440 |

Đo trên Apple M1 Pro, cửa sổ 1280 × 720, bản đồ 24 × 24 với khoảng một nửa số ô là nhà, còn lại chủ yếu là đường: khoảng 15 ms một khung khi xoay, mở phố mất khoảng 1 giây.

## Điều khiển

| Thao tác | Cách làm |
| --- | --- |
| Chọn công cụ | 1 xây nhà, 2 lát bến, 3 mở kênh, 4 dỡ bỏ |
| Xây | Bấm trái để xây, bấm phải để dỡ. Shift + bấm trái để đổi tâm nhìn |
| Lát bến, mở kênh | Kéo trái để tô, kéo phải để xoay, kéo chuột giữa để dời |
| Nhìn quanh khi xây nhà | Hai chế độ ở thanh công cụ, phím R để đổi: **Xoay** (mặc định) và **Dời**. Kéo trái làm việc đang chọn, kéo phải hoặc Shift + kéo trái làm việc còn lại, kéo chuột giữa luôn là dời. Khi dời: nắm tường thì đi lên xuống, nắm mái, đất hoặc biển thì đi ngang. Cuộn để phóng tới chỗ con trỏ. WASD dời ngang, Q/E hạ hoặc nâng |
| Hoàn tác, làm lại | Ctrl hoặc Cmd + Z, thêm Shift để làm lại |
| Xoá trắng để xây từ đầu | Xoá trắng trong menu Tuỳ chọn, hoàn tác được. Phố khởi đầu nằm ở `STARTER` trong [town.ts](../src/core/town.ts) |
| Camera | B sát biển, Home toàn cảnh, F tự do. Khi tự do: WASD di chuyển, Q/E hạ hoặc nâng, bấm sân để đến |
| Ngày đêm | Tự chạy, mặc định 10 phút một ngày (`VITE_DAY_MINUTES`), tính cả lúc tab bị ẩn. Lần đầu mở là 8 giờ sáng, khoảng 4 phút 30 giây sau thì trời tối. Không có nút chỉnh tay. Tắt Chuyển động thì trời đứng yên |
| Thời tiết | Trong Tuỳ chọn: Tự đổi, Quang đãng, Nhiều mây, Mưa, Giông, Sương mù, Tuyết |
| Ngắm chim, ẩn giao diện | G ngắm chim, Esc thoát, H ẩn hoặc hiện giao diện. Khi ẩn còn icon con mắt ở góc trên bên phải để hiện lại. H không khoá việc xây |
| Cảm ứng | Chạm để xây, một ngón làm việc đang chọn (xoay hoặc dời), hai ngón làm việc còn lại, chụm để phóng tới giữa hai ngón. Khi tô: hai ngón để dời. Khi tự do: kéo để nhìn, hai ngón để di chuyển |

## Bản lưu và mã phố

- Khi mở, game thử lần lượt mã trong URL, khoá `vinh-may` trong `localStorage`, rồi phố khởi tạo. Lựa chọn đồ hoạ Ultra nằm ở khoá `bay-ultra`, giờ hiện tại trong game ở khoá `bay-hour`, chế độ kéo ở khoá `bay-drag`.
- **Mở mã của người khác ở trang chính có thể ghi đè phố đang chơi.** Chép link phố của mình trước, hoặc xem bằng `/?sample#MÃ_PHỐ`.
- Mã bắt đầu bằng `6.` dùng lưới bất quy tắc, `5.` dùng lưới cong nhẹ. Mã chỉ ghi khung chữ nhật quanh phần đã xây, tính từ giữa bản đồ, nên đổi cỡ bản đồ vẫn mở được nếu phố còn vừa. Chi tiết ở [code.ts](../src/core/code.ts).
- Dự án đang phát triển nên **không giữ tương thích với mã đời trước**. Phố lưu trong máy mà không đọc được thì chuyển sang khoá `vinh-may-truoc`.
- `localhost` và `127.0.0.1` có vùng lưu riêng, nên cùng một máy có thể thấy hai phố khác nhau.

## Từ cú nhấp đến khung hình

1. `pick()` tìm ô và tầng bằng các khối dò chuột vô hình.
2. `Town` áp dụng luật xây.
3. `sync()` tìm các ô bị ảnh hưởng rồi gọi `buildView()` cho từng ô.
4. `buildCell()` dựng kiến trúc, `Kit` đặt hình vào ô méo rồi gộp lại.
5. `finish()` chốt lịch sử và lưu mã phố khi thao tác kết thúc.
6. Vòng vẽ cập nhật chuyển động, camera, độ chi tiết, bóng, phản chiếu, cảnh chính và hậu kỳ.

## Cần sửa gì thì mở file nào

| Phần | File | Điều cần giữ |
| --- | --- | --- |
| Cỡ bản đồ, số tầng tối đa | [config.ts](../src/core/config.ts), `.env` | Xem mục Cấu hình |
| Luật xây, hoàn tác | [town.ts](../src/core/town.ts) | Tìm hàng xóm bằng `near()`, `hasAt()`, không cộng trừ chỉ số |
| Lưới | [grid.ts](../src/core/grid.ts) | Cặp ô xoay chọn theo `hash()`. Toạ độ ô tính từ giữa bản đồ, đổi qua lại bằng `cellAt()`, `cellX()`, `cellZ()` |
| Mã phố | [code.ts](../src/core/code.ts) | |
| Viền mép bản đồ | [boundary.ts](../src/render/boundary.ts) | Hiện khi con trỏ cách mép dưới 4 ô |
| Tầng, sân, bến | [cells.ts](../src/building/cells.ts) | Điểm chim đậu và khối dò chuột |
| Tường, góc vát | [walls.ts](../src/building/walls.ts) | Xem [Dáng nhà](#dáng-nhà) |
| Mái, sàn treo | [architecture.ts](../src/building/architecture.ts) | Mái các nhà cạnh nhau phải khớp mép |
| Bố cục cửa | [facadeLayout.ts](../src/building/facadeLayout.ts) | Lỗ tường, khung và phụ kiện dùng chung bố cục này |
| Hốc cửa, cửa sổ | [openings.ts](../src/building/openings.ts) | Kính lùi 14% chiều rộng cửa. Rèm do shader vẽ, không có nội thất |
| Ban công, bồn hoa, sân thượng, tháp đồng hồ | [facades.ts](../src/building/facades.ts), [pieces.ts](../src/building/pieces.ts) | Phụ kiện không được vượt mép tường |
| Chi tiết khi zoom gần | [facadeDetail.ts](../src/building/facadeDetail.ts) | Hai ngưỡng bật và tắt riêng |
| Cột chống | [supports.ts](../src/core/supports.ts), [piers.ts](../src/building/piers.ts) | Tính theo mặt sàn liền nhau. Đổi quy tắc thì chạy lại [bài thử cột](../tests/unit/supports.mjs) |
| Hình học, vật liệu | [kit.ts](../src/render/kit.ts), [surfaces.ts](../src/render/surfaces.ts) | Thuộc tính `pattern` phải còn sau bước gộp. Khoá của mẫu dùng lại phải gồm mọi biến thể làm đổi hình |
| Bóng, nét viền, quầng sáng | [shadowFocus.ts](../src/render/shadowFocus.ts), [finish.ts](../src/render/finish.ts), [bloom.ts](../src/render/bloom.ts) | Báo cập nhật bóng khi đèn hoặc hình đổi. Đèn ngày đêm ở `applyNight()` và `placeLights()` trong main.ts |
| Trời, biển, cây, thuyền | [sky.ts](../src/environment/sky.ts), [sea.ts](../src/environment/sea.ts), [garden.ts](../src/environment/garden.ts), [harbor.ts](../src/environment/harbor.ts) | Tắt Chuyển động thì cảnh phải đứng yên |
| Hải âu | [gull.ts](../src/birds/gull.ts), [flock.ts](../src/birds/flock.ts), [birdwatch.ts](../src/birds/birdwatch.ts) | 7 con, mỗi sống mái một con. Ra lệnh bay sẽ bật lại chuyển động |
| Ngày đêm | [daylight.ts](../src/environment/daylight.ts) | Tính vị trí mặt trời, mặt trăng và mức sáng theo giờ |
| Thời tiết | [weather.ts](../src/environment/weather.ts), [precipitation.ts](../src/environment/precipitation.ts) | Kiểu thời tiết, mức chuyển dần, hạt mưa và tuyết |
| Ánh sáng lên phố | [lighting.ts](../src/environment/lighting.ts) | Gộp giờ và thời tiết thành đèn, sương, màu. Ướt và tuyết đọng nằm trong [surfaces.ts](../src/render/surfaces.ts) |
| Camera, giao diện, âm thanh | [cameraRig.ts](../src/ui/cameraRig.ts), [navigation.ts](../src/ui/navigation.ts), [ui.ts](../src/ui/ui.ts), [sound.ts](../src/ui/sound.ts), [index.html](../index.html) | `cameraRig` giữ tâm nhìn trên phố khi đang xây, [grab.ts](../src/ui/grab.ts) lo việc nắm và dời phố, `navigation` lo camera tự do. Bàn phím và con trỏ xử lý trong [main.ts](../src/main.ts). CSS nằm trong index.html |
| Bộ đo | [profiler.ts](../src/render/profiler.ts) | `window.pho.bench` chỉ có với `?sample&profile`, ở bản phát triển hoặc bản đo |

## Dáng nhà

- **Lưới:** `squareUp()` kéo các ô của lưới bất quy tắc về gần vuông. Phố vẫn cong quanh những cặp ô bị xoay cạnh chung.
- **Tường:** cửa và phụ kiện dựng bằng `Kit.on()` trong hệ toạ độ riêng của từng mặt tường, theo kích thước thật. Chúng không bị kéo dãn theo ô.
- **Góc:** chỉ vát khi góc đó không chạm nhà nào cùng tầng.
- **Cửa:** tường hẹp có một cửa ở giữa. Hai cửa chỉ xuất hiện khi đủ chỗ cho bậu, cửa chớp, mái hiên hoặc bậc thềm.
- **Mái:** độ chìa tính theo đơn vị ô, nhờ vậy mái hai nhà cạnh nhau gặp đúng một điểm.

## Năm chỗ dễ gây lỗi

1. **Bóng còn sót sau khi dỡ nhà.** `sync()` chỉ dựng lại các ô chung đỉnh. Nếu tính che sáng từ xa hơn, phải mở rộng tập ô này và so với việc tải lại cùng mã phố.
2. **Chi tiết nhấp nháy khi zoom.** Nhóm chi tiết bật khi một cửa rộng hơn 90 px trên màn hình và tắt dưới 70 px. Giữ hai ngưỡng, giữ tối đa 12 nhóm ẩn, và không gọi `sync()` khi zoom.
3. **Shader nhận sai vật liệu.** Trong surfaces.ts, `kind > 5.5` gồm kính và mọi giá trị lớn hơn. Tách nhánh này trước khi thêm vật liệu mới, nếu không vật liệu đó sẽ phát sáng vào ban đêm.
4. **Nét viền vẽ nhầm lên biển.** finish.ts tìm cạnh nhà bằng độ sâu, nên mép biển ở chân trời và mặt nước nhìn sát dễ bị nhận nhầm, thành vệt ngang hoặc sọc tối. Lỗi chỉ hiện ở một số cỡ cửa sổ. Khi sửa, thử nhiều cỡ, cả màn hình thường lẫn Retina, cả mức thường lẫn Ultra.
5. **Tâm nhìn trôi khỏi phố.** Tâm của OrbitControls quyết định tốc độ dời, điểm zoom gần nhất và trục xoay. Nếu nó lơ lửng thì không tới được nhà. Mọi chỗ dời tâm phải để `cameraRig` giữ nó trong phố.

## Kiểm thử

| Lệnh | Kiểm tra |
| --- | --- |
| `npm run eslint` | Lỗi code |
| `npm run format:check` | Định dạng. `npm run format` để tự sửa. File `.md` được bỏ qua |
| `npm test` | Mã phố, cột chống và hình học trên cả hai lưới |
| `npm run build` | Kiểu dữ liệu, rồi tạo `dist/` |
| `npm run test:browser` | 7 bài trên Chrome: xây, camera, cây, trời, chim, mặt tiền, cảm ứng mô phỏng. Cần máy chủ ở cổng 3002 |

Sau khi sửa đồ hoạ, xem lại bằng mắt: xoay một vòng, zoom gần rồi lùi xa, đổi lưới, đổi ngày đêm, xây rồi hoàn tác.

TypeScript được cài hai bản có chủ đích: `tsc` là bản 7, còn gói tên `typescript` là bản 6 dành cho ESLint.

## Phát hành

- Bản web chạy tại [townscaper-taupe.vercel.app](https://townscaper-taupe.vercel.app/). Nội dung `dist/` là trang tĩnh, đặt được ở gốc của bất kỳ tên miền nào. Muốn đặt trong thư mục con thì thêm `base` vào [vite.config.ts](../vite.config.ts).
- **Đổi tên miền:** sửa `SITE_URL` trong vite.config.ts rồi build lại. Thẻ canonical, ảnh chia sẻ, `robots.txt`, `sitemap.xml` và `llms.txt` đều lấy địa chỉ từ đó.
- Icon và ảnh chia sẻ nằm trong [public](../public/), nội dung cho máy tìm kiếm nằm trong [seo](../seo/).
