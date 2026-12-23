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
| [`?sample&hour=23&galaxy`](http://127.0.0.1:3002/?sample&hour=23&galaxy) | Đêm có dải Ngân Hà. Trang thử không có `galaxy` thì không bao giờ hiện |
| [`gallery.html`](http://127.0.0.1:3002/gallery.html) | Xem riêng từng món đồ hoạ và nghe riêng từng âm thanh, dựng bằng đúng code của game. Đổi được giờ, thời tiết, dáng cây, lưới, vị trí tàu. Địa chỉ nhớ món đang xem, ví dụ `#cay/3`, `#am-thanh`. Thêm món mới ở [boards.ts](../src/gallery/boards.ts), âm thanh mới ở [desk.ts](../src/gallery/desk.ts). Chữ trên trang này chỉ có tiếng Việt |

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
| Ngôn ngữ | Tự theo trình duyệt: có tiếng Việt thì dùng tiếng Việt, còn lại dùng tiếng Anh. Đổi trong Tuỳ chọn, lựa chọn được nhớ lại. Thêm `?lang=vi` hoặc `?lang=en` vào link để ép ngôn ngữ |
| Ẩn giao diện | H ẩn hoặc hiện giao diện. Khi ẩn còn icon con mắt ở góc trên bên phải để hiện lại. H không khoá việc xây |
| Chụp ảnh | P hoặc nút máy ảnh, dùng được cả khi đi bộ hay ẩn giao diện. Ảnh JPEG đúng khung và độ nét đang hiện, không có nút, con trỏ hay viền bản đồ. Hiện tấm ảnh để tải hoặc chia sẻ (nút chia sẻ chỉ có khi trình duyệt hỗ trợ), Esc đóng thẻ ảnh trước rồi mới thoát chế độ. Thẻ này ở [keepsake.ts](../src/ui/keepsake.ts), dùng chung với video. Phần chụp ở [snapshot.ts](../src/ui/snapshot.ts): phải gọi `take()` ngay sau khi vẽ xong khung hình, vì trình duyệt xoá canvas sau đó |
| Quay video | V hoặc nút quay phim để bắt đầu và dừng, tối đa 2 phút (`LONGEST`). Cạnh dài tối đa 1920 px, có tiếng của game, không có nút hay con trỏ. Ghi MP4, trình duyệt không ghi được MP4 thì ra WebM. Tab bị ẩn thì tạm dừng quay. Phần quay ở [recorder.ts](../src/ui/recorder.ts), chép khung hình bằng WebGL trong [reel.ts](../src/ui/reel.ts) vì canvas 2D làm game chậm đi một nửa; mọi âm thanh phải đi qua `speaker` trong [speaker.ts](../src/sound/speaker.ts) thì video mới có tiếng |
| Âm thanh | Hai công tắc trong menu Tuỳ chọn: Âm thanh (tất cả) và Nhạc nền, được nhớ cho lần sau. Trình duyệt chỉ cho phát tiếng sau cú bấm hoặc phím đầu tiên. Tab bị ẩn thì im |
| Cảm ứng | Chạm để xây, một ngón làm việc đang chọn (xoay hoặc dời), hai ngón làm việc còn lại, chụm để phóng tới giữa hai ngón. Khi tô: hai ngón để dời. Khi tự do: kéo để nhìn, hai ngón để di chuyển |

## Bản lưu và mã phố

- Khi mở, game thử lần lượt mã trong URL, khoá `vinh-may` trong `localStorage`, rồi phố khởi tạo. Lựa chọn đồ hoạ Ultra nằm ở khoá `bay-ultra`, giờ hiện tại trong game ở khoá `bay-hour`, chế độ kéo ở khoá `bay-drag`, ngôn ngữ đã chọn ở khoá `bay-language`.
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
| Bố cục cửa | [facadeLayout.ts](../src/building/facadeLayout.ts) | Lỗ tường, khung và phụ kiện dùng chung bố cục này. Mỗi nhà giữ một kiểu cửa sổ (`Shape`) |
| Hốc cửa, cửa sổ | [openings.ts](../src/building/openings.ts) | Kính lùi 14% chiều rộng cửa. Rèm do shader vẽ, không có nội thất |
| Nóc tháp | [towers.ts](../src/building/towers.ts) | Nhà không có nhà cạnh bên ở tầng trên cùng: tháp chuông, đồng hồ, vòm tròn, mái nhọn, vườn, sân thượng. Hải đăng hiếm, chỉ ở nhà có ít nhất hai mặt giáp biển |
| Màu cửa và cánh chớp | [paint.ts](../src/building/paint.ts) | Mỗi màu tường có vài màu hợp để chọn |
| Dây phơi, dây leo, cột đèn, bảng hiệu, cọc buộc thuyền | [life.ts](../src/building/life.ts) | Vị trí theo `hash()`, gộp chung vào hình của ô |
| Cây, hoa, chậu cây | [garden.ts](../src/environment/garden.ts), [plants/](../src/environment/plants/) | `trees.ts` 12 loài cây, `flowers.ts` 10 loài hoa, `pots.ts` 7 loại cây chậu, `sprout.ts` là bộ dựng lá, cánh, cành. Loài chọn theo vị trí nên cùng mã phố thì cùng cây. Bản xa phải rút số ngẫu nhiên giống bản gần, nếu không cây đổi dáng khi zoom: phần nào rút khác nhau thì bọc trong `apart()` |
| Khói bếp, vệt đèn trên nước | [smoke.ts](../src/environment/smoke.ts), [lampGlow.ts](../src/environment/lampGlow.ts) | Mỗi thứ một lượt vẽ, không vẽ vào gương nước |
| Ban công, bồn hoa, sân thượng | [facades.ts](../src/building/facades.ts), [pieces.ts](../src/building/pieces.ts) | Phụ kiện không được vượt mép tường |
| Chi tiết khi zoom gần | [facadeDetail.ts](../src/building/facadeDetail.ts) | Hai ngưỡng bật và tắt riêng |
| Cột chống, đáy nhà treo | [supports.ts](../src/core/supports.ts), [underside.ts](../src/building/underside.ts), [piers.ts](../src/building/piers.ts) | `supports` tính chỗ đặt cột theo mặt sàn liền nhau và cặp cột nào được giằng với nhau. `underside` dựng phần gắn với từng phòng: sàn, đà gỗ, dầm thép vát góc theo tường, vòm gạch. Khe một ô sát nhà bên thì là vòm (`isArched`), khe dài hơn là dầm. `piers` dựng cột, giằng, thang, bệ đá, và trả về chân cột dưới nước để `coast` ghi vào kênh g, mặt biển dựa vào đó vẽ bọt. Chiều cao đầu cột lấy từ `postTop()`, đổi dầm hay vòm thì đổi ở đó. Đổi quy tắc thì chạy lại [bài thử cột](../tests/unit/supports.mjs), xem hình ở `gallery.html#cot` |
| Tốc độ | [piece.ts](../src/render/piece.ts), [pack.ts](../src/render/pack.ts), [rest.ts](../src/render/rest.ts), [thriftyLight.ts](../src/render/thriftyLight.ts) | `piece` dựng từng mảnh bằng dãy số trần, `k.box` và `k.rod` nhanh hơn hẳn `k.add`. `pack` ghép các mảnh của một ô và bỏ đỉnh trùng. Bờ biển (`coast.ts`) chỉ tính lại khi đất hoặc lưới đổi. `rest` ngừng vẽ khi tắt Chuyển động và không ai chạm vào; thứ gì đổi hình mà không qua chuột, phím hay camera thì phải gọi `rest.wake()`. Biển vẽ sau nhà, cùng độ sâu thì nhà thắng. `thriftyLight` sửa một đoạn shader của Three.js để cây bỏ qua đèn đang tắt; nâng cấp Three.js mà đoạn đó đổi thì nó báo lỗi ngay |
| Hình học, vật liệu | [kit.ts](../src/render/kit.ts), [surfaces.ts](../src/render/surfaces.ts), [surfaceShader.ts](../src/render/surfaceShader.ts) | Tường giữ màu sơn sạch, không thêm vết loang, rêu hay gạch lộ. Kính soi trời và mây. Sắt, cửa, cánh chớp bóng hơn, nhận ra theo mã màu trong `GLOSSY`. Thuộc tính `pattern` phải còn sau bước gộp. Khoá của mẫu dùng lại phải gồm mọi biến thể làm đổi hình |
| Bóng, nét viền, quầng sáng | [shadowFocus.ts](../src/render/shadowFocus.ts), [finish.ts](../src/render/finish.ts), [bloom.ts](../src/render/bloom.ts) | Báo cập nhật bóng khi đèn hoặc hình đổi. Đèn ngày đêm ở `applyNight()` và `placeLights()` trong main.ts |
| Đường tàu | Vận hành: [railway.ts](../src/railway/railway.ts), [track.ts](../src/railway/track.ts), [timetable.ts](../src/railway/timetable.ts), [passing.ts](../src/railway/passing.ts). Toa: [carriage.ts](../src/railway/carriage.ts), [bodywork.ts](../src/railway/bodywork.ts), [shell.ts](../src/railway/shell.ts), [cabin.ts](../src/railway/cabin.ts), [running.ts](../src/railway/running.ts), [style.ts](../src/railway/style.ts). Hành khách: [passengers.ts](../src/railway/passengers.ts), [ghost.ts](../src/railway/ghost.ts). Cột và dây: [pole.ts](../src/railway/pole.ts), [line.ts](../src/railway/line.ts). Nước bắn: [spray.ts](../src/railway/spray.ts), [splash.ts](../src/railway/splash.ts). Màu: [paint.ts](../src/railway/paint.ts) | Hai chuyến mỗi ngày, giờ tới trong `ARRIVALS`. Không có tàu thì biển trống: cột và dây hiện dần trước mũi tàu rồi tan sau đuôi, theo `AHEAD` và `BEHIND`. Ray nằm dưới nước nên vẽ trong [waterShader.ts](../src/environment/waterShader.ts), cùng sóng rẽ và vệt bọt. Vỏ toa là các dải chạy theo một đường viền nhìn từ trên (`Shell`), nên cửa, kính, gờ đều uốn theo mũi tàu. Hành khách là bóng đêm nhìn xuyên được, càng lại gần càng rõ, theo `CLOSE` và `DENSITY` trong `ghost`. Nước bắn: mỗi nhịp nước giữ lực lúc rời mũi (`gushAt`), tấm nước, giọt và bụi dùng chung đường bay trong `flightGLSL`. Nước ghi vào kênh alpha của ảnh phần bị nó che, [finish.ts](../src/render/finish.ts) dựa vào đó để làm mờ nét viền phía sau. Vì vậy vật liệu mới không được để alpha dưới 1 nếu không có ý đó. `spotAt()` đổi quãng đường ra chỗ trên biển, `alongAt()` và `trackAt()` trong shader đổi ngược lại, sửa một chỗ phải sửa cả ba. Thử nhanh: `?sample&hour=16.9`, hoặc gọi `pho.train(-15)` trong bảng điều khiển trình duyệt |
| Nhịp khung hình | [pace.ts](../src/render/pace.ts), [calm.ts](../src/render/calm.ts), [finish.ts](../src/render/finish.ts) | Màn 120 Hz mà card đồ hoạ không kịp thì `pace` vẽ cách một nhịp, đều 60 hình mỗi giây, rồi thử lại khi card rảnh. Trang có `profile` không qua `pace`. `calm` tìm vùng toàn nước hay toàn trời để `finish` khỏi dò viền. Vật liệu nằm sẵn trong cảnh được dựng shader lúc mở trang bằng `draw.warm()`; vật chỉ thêm vào sau phải đưa vào `extras`. Đừng bật tắt `visible` của đèn: số đèn đổi thì mọi shader phải dựng lại |
| Âm thanh nặng | [workshop.ts](../src/sound/workshop.ts), [crafts.ts](../src/sound/crafts.ts), [worker.ts](../src/sound/worker.ts) | Tiếng phải tính lâu (mưa, sấm, hải âu, nhiễu nền) là hàm chỉ nhận số và trả về mẫu âm, khai báo trong `crafts`, gọi bằng `order()` để chạy ở luồng riêng |
| Trời, biển, cây, thuyền | [sky.ts](../src/environment/sky.ts), [sea.ts](../src/environment/sea.ts), [garden.ts](../src/environment/garden.ts), [harbor.ts](../src/environment/harbor.ts) | Tắt Chuyển động thì cảnh phải đứng yên |
| Chữ trên giao diện | [words.ts](../src/ui/words.ts), [language.ts](../src/ui/language.ts) | Mọi câu chữ nằm trong `words.ts`, mỗi ngôn ngữ một bảng. Thiếu bản dịch thì TypeScript báo lỗi. Thẻ HTML lấy chữ qua `data-text`, `data-title`, `data-label`. Chữ phụ thuộc trạng thái thì bọc trong `translated()` để tự đổi theo |
| Đàn chim | [flock.ts](../src/birds/flock.ts), [motion.ts](../src/birds/motion.ts), [landing.ts](../src/birds/landing.ts), [plumage.ts](../src/birds/plumage.ts), [gull.ts](../src/birds/gull.ts) | 16 con, 4 loại. `flock` quyết định việc làm và đường bay, `motion` lo nhịp cánh và dáng người, `landing` chọn hướng vào và đường hạ cánh, `skyline` là bản đồ độ cao để tránh nhà. Khớp xương do shader trong `gull` xử lý, mỗi mức chi tiết một lượt vẽ. Chỗ đậu khai báo bằng `Kit.perch()` |
| Mặt nước | [waterShader.ts](../src/environment/waterShader.ts), [waves.ts](../src/environment/waves.ts), [coast.ts](../src/environment/coast.ts), [sea.ts](../src/environment/sea.ts) | `waves` vẽ lại ảnh độ dốc sóng mỗi khung hình, `coast` đo khoảng cách tới bờ sau mỗi lần xây để có vùng nông và bọt, `sea` lo ảnh soi bóng phố. Mặt biển vẫn là mặt phẳng, chỉ hướng phản chiếu thay đổi, vì finish.ts nhận ra nước nhờ độ cao |
| Mây | [clouds.ts](../src/environment/clouds.ts), [cloudShape.ts](../src/environment/cloudShape.ts), [cloudNoise.ts](../src/environment/cloudNoise.ts) | Mây khối dò theo tia, vẽ dần vào một ảnh toàn bầu trời trong `SPAN` giây. Ảnh nhớ cả khoảng cách tới mây, nên giữa hai ảnh `cloudsAt()` dời từng cụm theo gió (`WIND`) ở mỗi khung hình. Mỗi ảnh được vẽ cho đúng thời điểm nó hiện rõ hoàn toàn, nhờ vậy hai ảnh chồng khít khi chuyển. Trời và sao dùng bản đủ, có bước dò lại khoảng cách. Biển và cửa kính dùng bản rẻ, coi mọi cụm là mây thấp: dùng bản đủ ở đây làm map đầy chậm thêm khoảng 6 ms. `carved()` trong [sky.ts](../src/environment/sky.ts) khắc nếp nhỏ lúc hiển thị, bám theo vị trí thật của mây. Thời tiết mới kéo tới từ phía gió (`forecast()`), không đổi cả trời cùng lúc. Màu tính trong `cloudColour()` của [skyColour.ts](../src/environment/skyColour.ts). Bầu trời cong xuống theo khoảng cách (`BEND`) và mỗi cụm có độ cao đáy riêng, nên không có vạch đáy phẳng ở chân trời |
| Tia nắng | [skyRays.ts](../src/environment/skyRays.ts), [sunShafts.ts](../src/render/sunShafts.ts) | `skyRays` tính luồng sáng qua khe mây từ chính hình dạng mây, vẽ lại cùng nhịp với ảnh mây. `sunShafts` là ánh sáng tràn qua mép nhà khi nhìn về phía mặt trời, chỉ chạy ở chất lượng cao |
| Trời mỗi ngày một khác | [skyMood.ts](../src/environment/skyMood.ts) | Chỗ bắt đầu trong biển mây đổi theo mỗi lần mở game. Lượng mây, mây tơ, sắc hoàng hôn và độ lặng của biển đổi mỗi sáng và mỗi tối. Trang `?sample` luôn giữ một bầu trời để so ảnh, thêm `&varied` nếu muốn ngẫu nhiên |
| Trời đêm | [nightSky.ts](../src/environment/nightSky.ts), [stars.ts](../src/environment/stars.ts), [milkyWay.ts](../src/environment/milkyWay.ts), [nightLens.ts](../src/environment/nightLens.ts) | Trăng, sao băng, sao, dải Ngân Hà. Sao không rải đều: `createCrowd()` trong `stars` chia trời thành vùng nhiều sao và khoảng trống, `LEAST` là lượng sao còn lại ở chỗ trống. Camera nhìn rất hẹp (23°), nên sao và Ngân Hà có ống kính rộng riêng: `throughLens()` đổi hướng nhìn sang chỗ trên trời, `intoPicture()` đổi ngược lại. Mọi thứ thuộc trời sao phải đi qua cặp hàm này, còn mây, trăng và sao băng thì không. Ngân Hà hiện khoảng một phần ba số đêm, không bao giờ vắng quá ba đêm liền, dựng thành một dải nghiêng mọc lên từ mặt biển bên cạnh phố theo `COLUMN` trong `nightSky`: lõi vàng ở thấp, lên cao thì tan dần. Mỗi lần hiện là một dải khác: `another()` trong `milkyWay` chọn ngẫu nhiên hình mây sao, độ rộng, độ cong, dòng bụi tối, sắc vàng tím, còn `VARIED` trong `nightSky` chọn chỗ đứng, độ nghiêng. Hình mới được vẽ dần vào ban ngày, mỗi khung hình một dải hẹp (`STRIPS`), nên không gây khựng. Trang `?sample&galaxy` luôn giữ một hình để so ảnh, thêm `&varied` nếu muốn ngẫu nhiên. Xem nhanh nhiều hình bằng nút **Ngân Hà khác** ở `gallery.html#troi/5`. Sao sáng có tia, quầng màu và nhấp nháy đổi màu khi ở thấp. Biển soi Ngân Hà nhưng không soi từng ngôi sao |
| Ngày đêm | [daylight.ts](../src/environment/daylight.ts) | Tính vị trí mặt trời, mặt trăng và mức sáng theo giờ |
| Thời tiết | [weather.ts](../src/environment/weather.ts), [precipitation.ts](../src/environment/precipitation.ts) | Kiểu thời tiết, mức chuyển dần, hạt mưa và tuyết |
| Ánh sáng lên phố | [lighting.ts](../src/environment/lighting.ts) | Gộp giờ và thời tiết thành đèn, sương, màu. Bảng `AWAKE` là tỉ lệ nhà còn sáng đèn theo giờ. Ướt và tuyết đọng nằm trong [surfaces.ts](../src/render/surfaces.ts) |
| Camera, giao diện | [cameraRig.ts](../src/ui/cameraRig.ts), [navigation.ts](../src/ui/navigation.ts), [ui.ts](../src/ui/ui.ts), [index.html](../index.html) | `cameraRig` giữ tâm nhìn trên phố khi đang xây, [grab.ts](../src/ui/grab.ts) lo việc nắm và dời phố, `navigation` lo camera tự do. Bàn phím và con trỏ xử lý trong [main.ts](../src/main.ts). CSS nằm trong index.html |
| Âm thanh | [soundscape.ts](../src/sound/soundscape.ts), [stage.ts](../src/sound/stage.ts), [speaker.ts](../src/sound/speaker.ts), [music.ts](../src/sound/music.ts), [sea.ts](../src/sound/sea.ts), [wind.ts](../src/sound/wind.ts), [thunder.ts](../src/sound/thunder.ts), [rain.ts](../src/sound/rain.ts), [gulls.ts](../src/sound/gulls.ts), [flockVoices.ts](../src/sound/flockVoices.ts), [train.ts](../src/sound/train.ts), [touch.ts](../src/sound/touch.ts) | Tất cả tạo bằng Web Audio, không có file âm thanh. `soundscape` nhìn cảnh 10 lần mỗi giây rồi chỉnh từng phần; độ to của mỗi phần nằm trong `MIX`. `stage` giữ nhiễu nền, tiếng vang và `guard` chống vỡ tiếng. `music` tự soạn bản piano ngắn theo ngày, chiều tối, đêm, giữa hai bản là khoảng lặng. `thunder` dựng một tia sét ngoằn ngoèo rồi cộng tiếng nổ của từng đoạn theo quãng đường tới tai. `gulls` hát lại cao độ và bội âm đo từ bản ghi hải âu thật. `rain` tạo mưa từ hàng nghìn cú gõ ngắn đủ mọi tần số; đừng thay bằng tiếng ngân hay tiếng ào bị cắt phần cao, tai sẽ nghe thành tiếng suối. Nốt nhạc và tiếng gảy khi xây cùng thuộc giọng Sol trưởng |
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
3. **Shader nhận sai vật liệu.** surfaceShader.ts phân loại theo thứ tự số của `Surface`: kính là 6 và 7, đồ sơn bóng là 8. Thêm loại mới thì thêm nhánh riêng và xem lại phần ướt, tuyết trong surfaces.ts.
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

- Bản web chạy tại [cloudbay.peter-present.xyz](https://cloudbay.peter-present.xyz/). Nội dung `dist/` là trang tĩnh, đặt được ở gốc của bất kỳ tên miền nào. Muốn đặt trong thư mục con thì thêm `base` vào [vite.config.ts](../vite.config.ts).
- **Đổi tên miền:** sửa `SITE_URL` trong vite.config.ts rồi build lại. Thẻ canonical, ảnh chia sẻ, `robots.txt`, `sitemap.xml` và `llms.txt` đều lấy địa chỉ từ đó.
- Icon và ảnh chia sẻ nằm trong [public](../public/), nội dung cho máy tìm kiếm nằm trong [seo](../seo/).
