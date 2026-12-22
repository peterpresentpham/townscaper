# Vịnh Mây · Kế hoạch triển khai đồ hoạ giai đoạn 2–6

Bản web Three.js · Kế hoạch sau [giai đoạn 1 về hải âu](KE-HOACH-DO-HOA.md#lộ-trình-hiện-tại-cho-bản-web-threejs) · Đã triển khai 6A và 2. [Hướng dẫn kiểm tra](../tests/README.md) · [Kết quả đo](KET-QUA-6A-2.md).

**Mốc xem thử đầu tiên** là một ngôi nhà hai tầng. Khi xoay từ chính diện sang góc xiên, người chơi thấy cạnh trong hốc cửa, khung che dần ô kính, bậu bắt sáng và chậu hoa nằm đúng trên bậu. Khi kéo ra xa, người chơi vẫn phân biệt được các tầng bằng nhịp cửa và phụ kiện. Dùng cảnh này để quyết định có nhân rộng kỹ thuật dựng mặt tiền hay cần chỉnh tiếp.

## Thứ tự và quy mô

| Thứ tự | Kết quả bàn giao | Phụ thuộc | Ngày công dự kiến |
|---|---|---|---:|
| 6A · Đo trước khi sửa | Bộ cảnh cố định, ảnh gốc và báo cáo thời gian khung hình | Bản sau giai đoạn 1 | 1–2 |
| 2 · Kiến trúc | Nhà mẫu, sau đó cả phố có hốc cửa và hai mức chi tiết | 6A | 5–8 |
| 3 · Vật liệu và ánh sáng | Phân biệt ngói, vôi, sắt và kính. Bóng ở sân, mái và ngõ | Hình học và điểm neo của 2 | 4–6 |
| 4 · Môi trường | Gió, mây, cây, thuyền và phản chiếu chuyển động cùng cảnh | 6A, màu và ánh sáng của 3 | 4–7 |
| 5 · Giao diện | Xây, khám phá, ngắm chim và chụp ảnh trên máy tính và điện thoại | Có thể bắt đầu sau 6A. Chốt sau 4 để kiểm tra trên nền sáng, tối và chuyển động | 3–5 |
| 6B · Hoàn thiện | Cấu hình chất lượng, khử răng cưa, kiểm tra trên máy thật | 2–5 | 4–7 |

**Tổng 21–35 ngày công** cho một người làm tuần tự, gồm lập trình, kiểm thử và một vòng chỉnh hình mỗi giai đoạn. Đây là ước lượng ban đầu với giả định có sẵn thiết bị thử. Cập nhật sau khi đo 6A và duyệt nhà mẫu 2.2. Nếu cần rút ngắn, giữ hốc cửa, vật liệu, chuyển động đồng bộ và giao diện cảm ứng. Hoãn thử nghiệm tích luỹ nhiều khung hình và bóng sân mở rộng trước tiên.

Giữ Three.js/WebGL, hai kiểu lưới, mã lưu v3/v4, hoàn tác, liên kết chia sẻ và điều khiển camera hiện tại. Các lựa chọn đồ hoạ chỉ tồn tại ở máy người chơi. Mọi tên file ghi “mới” và các ngưỡng kỹ thuật bên dưới đều là đề xuất.

## 6A · Đặt mốc trước giai đoạn 2

- [x] **6A.1 — Cố định cảnh.** Tạo `tests/scenes.cjs` dùng chung cho các bài kiểm tra trình duyệt. Ghi mã phố, vị trí, điểm nhìn, FOV, giờ, thời gian mô phỏng, kích thước cửa sổ, DPR và kích thước bộ đệm thật. Mở rộng `window.pho` trong [main.ts](../src/main.ts) trong bản phát triển và bản đo riêng để khôi phục góc máy và tiến từng bước thời gian. Dùng `?sample` cho cảnh thử, tách phiên trình duyệt kiểm tra lưu phố.
- [x] **6A.2 — Tách kết quả.** Cho các bài chụp ảnh nhận thư mục đích. Lưu ảnh gốc và ảnh mới ở hai thư mục riêng theo phiên bản, kèm JSON thông số và đoạn quay ngắn khi lia máy. Giữ nguyên ảnh trong `docs/images/`. Chụp ảnh tĩnh ở cùng thời điểm, đo chuyển động ở lượt chạy riêng.
- [x] **6A.3 — Đo từng phần.** Tạo `tests/bench/perf.cjs` và bộ đo chỉ bật khi thử. Ghi thời gian CPU của `sync`, dựng ô, cập nhật đàn chim và cây. Đếm lượt vẽ, tam giác trước và sau phản chiếu, cảnh chính, bloom và ghép ảnh. Phân biệt khung có cập nhật bóng hoặc gương với khung dùng lại. Đo GPU bất đồng bộ nếu thiết bị hỗ trợ, bỏ mẫu lỗi. Nếu thiếu bộ đếm GPU, ghi rõ và so sánh bật/tắt từng hiệu ứng.
- [x] **6A.4 — Lấy mốc.** Chạy 3 lượt mỗi kịch bản, làm nóng 5 giây rồi lấy mẫu 20 giây mỗi lượt. Ghi p50, p95, p99 khoảng cách khung hình, thời gian từ lúc đồng bộ đến khi gửi xong lệnh vẽ khung kế tiếp, số hình học và texture còn giữ. Lưu tên máy và trình duyệt. Ghi tần số màn hình, chế độ nguồn khi có dữ liệu từ thiết bị. Dùng bản build để xác nhận hiệu năng, dùng bản dev để truy nguyên nguyên nhân.

| Cảnh chuẩn | Đầu vào và góc cần có | Lỗi cần tìm |
|---|---|---|
| A · Mặt tiền | Ô 117 trong [macro.cjs](../tests/browser/macro.cjs), ô 118 trong [plants.cjs](../tests/browser/plants.cjs). Chính diện, 45°, 75° so với pháp tuyến, nhìn từ dưới bậu | Khe hở, viền kép, chậu nổi, bóng bẩn |
| B · Dãy nhà | Biến thể mới gồm nhà 1, 3 và 5 tầng, sân trong, ngõ hẹp và hai nhà chung mái trên cả hai lưới | Mái đứt, tầng lặp, phụ kiện đổi khi xây thêm |
| C · Trên nước | Cảnh deck và towers của [visual.cjs](../tests/browser/visual.cjs), thêm biển trống và bến nhiều cầu | Cột biến mất, bóng đen trên biển, phản chiếu trễ |
| D · Toàn vịnh | Phố mẫu ngày, hoàng hôn, đêm. Home, B, quay 360°, bay F từ biển vào sân | Đường chân trời, nhấp nháy, hụt khung khi đổi góc |
| E · Sinh vật | [Chim đậu](images/gull-rest.png), [chim bay](images/gull-flight.png), [hoa](images/flowers-after.png), [cây](images/tree-after.png). Theo G, gọi đàn, dừng và tiếp tục | Bóng ma, chân nổi, lá rung khi tạm dừng |
| F · Tải nặng | Tạo bằng API Town với seed cố định, nhiều tháp, cầu, cây và mặt tiền lộ ra. Lưu mã phố và số tầng thực tế. Xây, xoá, hoàn tác, đổi lưới 100 vòng | Rò bộ nhớ, sụt tốc độ khi dựng lại, mất dữ liệu |

**Đủ điều kiện bắt đầu 2** khi có thể chụp lại đúng cảnh A–F và có mốc trên máy phát triển. Số đo cũ 137.091 tam giác và 79 lượt vẽ ở 1280 × 720 chỉ mô tả một khung mẫu. Dùng số đo mới cùng điều kiện cho từng so sánh. Nếu p95 kém hơn mốc trên 10% qua ba lượt, khoanh vùng chi phí trước khi bật tính năng mặc định.

## Giai đoạn 2 · Kiến trúc chịu được góc nhìn sát tường

Hiện [buildCell](../src/building/cells.ts) gọi [wall](../src/building/pieces.ts) tạo một khối kín trước khi đặt cửa. [casement](../src/building/architecture.ts) và [upperFace](../src/building/facades.ts) quyết định nhiều chi tiết ở các chỗ khác nhau. Nếu chỉ đẩy kính vào trong, tường sẽ che kính.

- [x] **2.1 — Tách bố cục khỏi phần vẽ.** Tạo `src/building/facadeLayout.ts` mới. Với từng ô, tầng và cạnh lộ ra, trả về danh sách cửa, đường bao, độ sâu, vị trí bậu, đèn và vùng trống cho phụ kiện. Chuyển quy tắc `frontOf`, cửa đơn/đôi, nhịp tầng và điều kiện ban công sang dữ liệu dùng chung. Giữ lựa chọn ổn định theo ô, hướng và tầng. So ảnh với bản cũ trước khi đổi hình học.
- [x] **2.2 — Dựng một cửa chữ nhật.** Thử trên cảnh A. Thay đúng mặt tường có cửa bằng một mặt được chia tam giác quanh đường bao lỗ, giữ nắp trên, đáy và các mặt còn lại. Thêm má cửa, trần hốc, bậu vát, khung ngoài, kính lùi và rèm. Dùng kính đục có sắc phản sáng cùng lớp rèm mô phỏng phía sau để thử trước. So hai độ sâu bằng 8% và 14% chiều rộng cửa. Chọn mức đọc rõ cạnh trong mà vẫn thấy kính ở 45°.
- [x] **2.3 — Bảo toàn hình trên ô méo.** Dựng trong hệ cục bộ, dùng chung đỉnh biên và toạ độ vân tường liên tục trước khi [Kit](../src/render/kit.ts) áp dụng `warp`. Thử hai cửa sát góc, tầng treo và hai nhà liền kề. Không để mặt hộp cũ trùng với mặt mới. Giữ proxy chọn ô của `buildView` độc lập để nhấp vào hốc vẫn chọn đúng tầng.
- [x] **2.4 — Nhân rộng sau khi duyệt mẫu.** Cửa vòm dùng chung đường cong cho lỗ và khung. Cắt đoạn len chân tường chạy qua lối vào. Gắn chậu, cửa chớp, mái vải và ban công theo điểm neo. Trên nhà cao, giữ trật tự cửa, luân phiên một điểm nhấn mỗi tầng. Khi thiếu chỗ, bỏ phụ kiện phụ trước. Bo nhẹ mép bậu, tay vịn và diềm mái, giữ điểm nối mái và điểm chim đậu.
- [x] **2.5 — Hai mức chi tiết.** Thử bật chi tiết nhỏ khi cửa rộng hơn 90 px CSS và tắt dưới 70 px. Đo bằng chiều rộng chiếu lên màn hình để dùng được với cả camera F và G. Giữ hốc, khung, dáng mái và ban công ở cả hai mức. Gộp thanh chớp, nẹp, tay nắm theo ô. Chỉ tạo khi cần, giới hạn bộ nhớ đệm và giải phóng khi thay ô. Tránh gọi `sync()` khi zoom.

**Nghiệm thu.** Thêm `tests/browser/facades.cjs` kiểm tra điểm neo, lựa chọn tầng và bố cục trước/sau xây thêm rồi hoàn tác. Chụp A/B trên cả hai lưới. Kiểm tra cả đường viền bên trong hốc, gờ mái nhìn từ sân và đáy tầng treo. Zoom qua lại 10 lần, kiểm tra số lần đổi chi tiết, không được nhấp nháy khi đứng sát ngưỡng. Nếu một dạng ô lỗi, giữ mặt tiền cũ cho dạng đó và thêm vào bộ cảnh hồi quy.

## Giai đoạn 3 · Để ánh sáng làm rõ từng vật liệu

- [ ] **3.1 — Chốt bảng vật liệu.** [surfaces.ts](../src/render/surfaces.ts) đang dùng độ nhám chung 0,96 cho nhóm vật rắn. Giữ cách gộp hình của Kit, bổ sung loại bề mặt cho sắt sơn và gỗ, phân biệt kính sáng và kính tối. Thử độ nhám vôi 0,90, ngói 0,72, sắt sơn 0,48 và kính 0,25. Kiểm tra dưới nắng xiên trước khi điều chỉnh. Tách các điều kiện shader đang dựa vào thứ tự số của `Surface` để loại mới không bị xử lý như lá hay kính.
- [ ] **3.2 — Mái và tường.** Dùng cùng hàm mô tả đường ghép ngói để điều chỉnh màu, độ nhám và pháp tuyến. Làm mờ dần biến thiên nhỏ khi đường ghép hẹp dưới một pixel bằng đạo hàm màn hình. Chỉ dựng hình nổi ở diềm và sống mái. Giảm mảng màu vuông lặp trên tường, giữ biến thiên nhẹ theo mảng vữa. So với [ảnh mái](images/roof-detail.png) ở góc gần và xa.
- [ ] **3.3 — Bóng tiếp xúc.** Dùng điểm neo của 2 cho bóng mềm dưới bậu, ghế, chậu. Với chim đã đáp, thử bóng nhỏ bám theo độ dốc mái, mờ dần khi cất cánh. Xoá bóng ngay khi dỡ mái. Tránh cập nhật bản đồ bóng toàn phố mỗi khi chim vỗ cánh. Kiểm tra riêng [shadowFocus.ts](../src/render/shadowFocus.ts) khi camera bám chim.
- [ ] **3.4 — Bóng trong sân.** Mở rộng thử nghiệm `courtyardShade` sang nhà đối diện cách một ô trống. Dùng chiều cao và khoảng cách để ước tính mức che sáng, giới hạn độ tối. Nếu đọc dữ liệu ngoài nhóm chung góc, mở rộng tập ô cần dựng lại trong `sync` tương ứng. So xây, dỡ tháp và tải lại cùng mã phố. Kết quả phải trùng khớp.
- [ ] **3.5 — Ghép ảnh ngày và đêm.** Tinh chỉnh bóng khe và nét viền trong [finish.ts](../src/render/finish.ts) sau khi vật liệu ổn định. Giảm viền ở vùng đã có bóng tiếp xúc, loại vùng trời và mặt nước. Cân lại [bloom](../src/render/bloom.ts) để cửa sáng vẫn đọc được song cửa. Kiểm tra lúc đổi nhóm đèn gần camera.

**Nghiệm thu.** Thêm `tests/browser/lighting.cjs` chụp cùng góc với từng hiệu ứng bật/tắt ở A–E. So ngày, hoàng hôn và đêm. Phải thấy khác biệt giữa sắt, vôi, kính và ngói khi xoay. Không có quầng đen quanh cột, bóng chim lơ lửng hay cửa cháy trắng. Nếu bóng sân quá tốn chi phí cập nhật, giữ cách tính hiện có và đưa thử nghiệm này vào tuỳ chọn phát triển.

## Giai đoạn 4 · Chuyển động môi trường từ mặt nước tới bầu trời

- [ ] **4.1 — Một đồng hồ môi trường.** Tạo `src/environment.ts` mới trả về thời gian, hướng gió trên mặt phẳng ngang, cường độ và gió giật nhẹ theo vị trí. Cập nhật trước các hệ thống hình ảnh trong [main.ts](../src/main.ts). Truyền cùng dữ liệu sang shader và mô phỏng. Khi tắt Chuyển động, giữ nguyên thời gian môi trường, cho phép xoay camera và xây. Giữ hành vi ra lệnh cho chim sẽ bật lại chuyển động.
- [ ] **4.2 — Mây và chân trời.** Trong [sky.ts](../src/environment/sky.ts), tách lớp mây xa trôi chậm và cụm gần có vùng sáng, đáy lạnh, mép mềm. Hướng trôi theo thế giới để xoay camera không kéo mây theo. Đồng bộ màu sương của trời và biển ở ba thời điểm. Kiểm tra đường nối khi quay hết vòng và khi nhìn sát mép nước.
- [ ] **4.3 — Cành, buồm và cánh.** Truyền gió sang [garden.ts](../src/environment/garden.ts), [harbor.ts](../src/environment/harbor.ts), [flock.ts](../src/birds/flock.ts) và [gull.ts](../src/birds/gull.ts). Giữ gốc cây và mép buồm gắn cột, thêm vài đỉnh giữa buồm để thể hiện độ căng. Lệch pha giữa các cụm lá, giữ pha khi đổi mức chi tiết. Chỉ thêm dao động nhỏ lúc chim lượn, giữ ưu tiên tránh nhà và đáp mái.
- [ ] **4.4 — Mặt nước theo vùng.** Dùng lại dữ liệu bờ trong [sea.ts](../src/environment/sea.ts) để giảm độ gợn ở bến kín, tăng gợn ngoài khơi, tạo vân mảnh quanh chân cột và mạn thuyền. Ba thuyền hiện neo tại chỗ. Khi neo chỉ tạo gợn lan ngắn theo nhịp nhấp nhô. Chỉ tạo vệt dài theo tốc độ ngang khi có thuyền chạy, bỏ qua bước nhảy vị trí do xây lại bến.
- [ ] **4.5 — Phản chiếu.** Gương hiện dùng nửa độ phân giải theo chiều, giới hạn chiều rộng 1.250 px. Đo riêng góc B, F và lúc camera đứng yên. Thử tăng chi tiết gương khi nhìn sát mặt nước, giảm méo gần chân công trình. Buộc làm mới khi đổi camera, kích thước, ánh sáng hoặc hình học. Khi camera đứng yên, điều tiết tần suất theo chuyển động trong ảnh. Giữ nền gương trong suốt để pha màu chân trời.

**Nghiệm thu.** Mở rộng [sky.cjs](../tests/browser/sky.cjs), [plants.cjs](../tests/browser/plants.cjs) và [gulls.cjs](../tests/browser/gulls.cjs). Thêm `tests/sea.cjs` cho biển trống, bến, cầu và dỡ bến. Đối chiếu khung đầu/cuối khi dừng 3 giây, đợi chuyển cảnh và hiệu ứng xây kết thúc trước khi chụp. Sau khi tiếp tục, thời gian phải đi tiếp từ mốc dừng. Nếu máy yếu, giảm lớp mây phụ và độ phân giải gương, giữ màu chân trời và hướng gió.

## Giai đoạn 5 · Giao diện theo việc người chơi đang làm

**Bố cục đề xuất.** Khi xây, giữ bảng màu bên trái và công cụ phía dưới để người chơi quen tay. Khi khám phá, nhường khoảng giữa và hai bên cho cảnh. Khi ngắm chim, chỉ hiện điều khiển đàn và đường quay về. Chế độ chụp ảnh phủ lên trạng thái đang dùng, thoát ra trở lại đúng trạng thái đó.

| Ngữ cảnh | Điều khiển chính | Cần bảo toàn |
|---|---|---|
| Xây | Công cụ, màu, hoàn tác, làm lại, hướng dẫn theo công cụ | Kéo trái xoay ở công cụ nhà, kéo phải dịch. Với công cụ tô, kéo trái tô và kéo phải xoay |
| Khám phá | F bay tự do, B góc sát biển, Home nhìn toàn phố | B và Home là thao tác đặt góc. Khi bay, chạm cảnh không xây |
| Ngắm chim | G, chọn con, gọi đàn, dừng, chọn mái, thoát | Khôi phục camera trước khi ngắm và màu đang chọn |
| Chụp ảnh | H ẩn giao diện, nút thoát trên cảm ứng, Esc trở về | Giữ góc máy, ngăn xây nhầm và ẩn khối xem trước |

- [ ] **5.1 — Quyền nhận thao tác.** Tập trung xử lý chuyển chế độ ở một nơi, phối hợp [main.ts](../src/main.ts), [ui.ts](../src/ui/ui.ts), [navigation.ts](../src/ui/navigation.ts) và [birdwatch.ts](../src/birds/birdwatch.ts). Xử lý Esc theo lớp trên cùng, mỗi lần chỉ đóng một lớp. Khi đổi chế độ giữa nét tô, kết thúc đúng một lần và xoá con trỏ đang giữ. Không để nhấn nút xuyên xuống canvas.
- [ ] **5.2 — Thiết kế và bố cục.** Tách CSS giao diện từ [index.html](../index.html) sang `src/ui/ui.css` mới. Chuẩn hoá kích thước biểu tượng, màu chọn, trạng thái tắt và viền focus. Gộp giờ trong ngày, chuyển động, âm thanh và chất lượng vào nhóm cài đặt. Dùng bản phác thảo trên ảnh [ngày](images/bay-day.png), [đêm](images/bay-night.png) và [màn hình dọc](images/bay-mobile.png) trước khi thay CSS.
- [ ] **5.3 — Cảm ứng.** Đặt mục tiêu vùng chạm tối thiểu 44 × 44 px CSS. Trên màn hẹp, thu bảng màu về màu đang chọn, mở bảng theo chiều còn trống. Chừa vùng an toàn cho tai thỏ, thanh hệ thống và nút thoát. Kiểm tra xoay máy, chụm hai ngón, huỷ chạm và kéo từ UI ra cảnh.
- [ ] **5.4 — Hướng dẫn và truy cập.** Hiện gợi ý ngắn cho công cụ đang dùng, đổi theo chuột hoặc cảm ứng. Giữ tên tiếng Việt cho nút, `aria-pressed`, thứ tự Tab, Enter, Space và focus khi đóng menu. Tôn trọng tuỳ chọn giảm chuyển động. Không dùng màu làm dấu hiệu duy nhất cho trạng thái chọn.

**Nghiệm thu.** Tạo `tests/ui.cjs` chạy ở 360 × 800, 390 × 844, 844 × 390, 1366 × 768 và 1920 × 1080. Thử xây → G → H → Esc → Esc → hoàn tác → làm lại, rồi thử F → H → thoát và B → Home. So mã phố, vị trí camera, công cụ, màu trước/sau các bước. Mở liên kết chia sẻ cũ và mới. Chạy lại [navigation.cjs](../tests/browser/navigation.cjs) và kiểm tra thao tác thật trên điện thoại.

## Giai đoạn 6B · Độ nét, tốc độ và phát hành

- [ ] **6B.1 — Xác định nút thắt.** Chạy lại 6A trên bản tích hợp. Tách chậm do dựng hình học khi xây khỏi chậm do số pixel khi lia máy. Đo lần lượt gương, bóng, bóng khe, viền, bloom và độ phân giải. Nếu CPU chậm khi xây, xem lại tập ô dựng lại, cấp phát hình học và cập nhật bờ trước khi giảm chất lượng hình.
- [ ] **6B.2 — So ba cách khử răng cưa.** Lấy bộ đệm MSAA 2 mẫu hiện tại làm chuẩn. So với tăng mẫu nếu thiết bị hỗ trợ và tích luỹ 4–8 mẫu lệch dưới một pixel khi toàn cảnh đã đứng yên. Tích luỹ màu trước bước làm nét, không tích luỹ UI. Đặt lại ngay khi camera, ánh sáng, kích thước, mức chi tiết hoặc phố thay đổi. Khi chim, sóng, lá hoặc hiệu ứng xây đang chạy, dùng cách xử lý từng khung. Chỉ thử tích luỹ khi đang chuyển động nếu đã có dữ liệu chuyển động và cách loại bỏ mẫu bị che.
- [ ] **6B.3 — Cấu hình chất lượng.** Tạo `src/render/quality.ts` mới, gom giới hạn pixel, gương, bóng khe, bloom và mức chi tiết. Giữ lựa chọn thủ công Thường và Ultra. Thử thêm Tự động sau khi có số đo. Giới hạn bộ đệm cảnh hiện là 2,5 triệu và 5,4 triệu pixel, cần ghi độ phân giải thực khi so màn hình Retina.
- [ ] **6B.4 — Điều tiết có độ trễ.** Trong Tự động, thử giảm một bậc nếu p95 vượt 115% ngân sách trong 3 giây. Chỉ tăng lại khi dưới 85% trong 10 giây với số đo GPU hợp lệ. Khi chỉ có khoảng cách khung hình, dùng tỷ lệ khung trễ và thử phục hồi một bậc sau giai đoạn ổn định để tránh giới hạn tần số màn hình. Bỏ qua lúc tab ẩn, tải cảnh hoặc thay kích thước. Giảm gương trước, sau đó bloom, số mẫu bóng khe và chi tiết phụ xa. Giảm độ phân giải cảnh chính cuối cùng.
- [ ] **6B.5 — Độ bền.** Chạy cảnh F, đổi chế độ liên tục và chơi tối thiểu 10 phút trên điện thoại. Kiểm tra giải phóng hình học riêng của ô, bộ đệm gương, bóng và lịch sử tích luỹ khi đổi kích thước. So bộ nhớ sau khi trở về cùng cảnh và bộ nhớ đệm đã ổn định. Kiểm tra cả đường dự phòng khi thiếu bộ đệm màu dấu phẩy động.

### Mục tiêu nghiệm thu đề xuất

| Thiết bị và cảnh | Mục tiêu | Cách quyết định |
|---|---|---|
| Máy tính 1920 × 1080, cảnh mẫu đang xoay và theo chim | p95 khoảng cách khung hình ≤ 16,7 ms | So sánh trên cùng máy, cùng tần số, ghi cả p99 và số khung trễ |
| Điện thoại phổ thông, cảnh mẫu ở chế độ Tự động | p95 ≤ 33,3 ms sau khi máy nóng | Thử Chrome Android và Safari iOS nếu có máy. Ghi model và độ phân giải render |
| Retina, cận cảnh và toàn vịnh | Giữ rõ thanh cửa, lá và lan can, không bóng ma | So ảnh ở tỷ lệ 1:1 và video lia chậm, ghi riêng chi phí Ultra |
| Cảnh F và 100 vòng chỉnh sửa | Không sai mã phố, không tăng tài nguyên liên tục, không lỗi WebGL | Báo cáo riêng mức tải tối đa thực tế và độ trễ khi xây |

Các con số trên là mục tiêu cần đo. Nếu chưa có máy thật, đánh dấu rõ cấu hình chưa kiểm chứng và giữ mặc định đã ổn định. Chỉ cân nhắc WebGPU sau khi xác định tác vụ cụ thể bị giới hạn trên WebGL và có phép so cùng cảnh, cùng độ phân giải.

## Quy trình kiểm tra và bàn giao

1. Mỗi lần thay đổi, chạy build và hai bài kiểm tra dữ liệu. Bổ sung các bài trình duyệt liên quan trong từng giai đoạn. Trước khi bật mặc định, chạy lại toàn bộ bộ kiểm thử.
2. Lưu một bảng kết quả cho từng cảnh gồm phiên bản, thiết bị, cài đặt, kích thước render, p50/p95/p99, số lượt vẽ, tam giác, ảnh cùng góc, lỗi còn lại và quyết định bật hay giữ thử nghiệm. Không trộn ảnh từ các mức zoom hoặc DPR khác nhau.
3. Mỗi hiệu ứng đắt có công tắc thử nghiệm riêng. Nếu sai hình hoặc vượt ngân sách, tắt riêng hiệu ứng đó và chạy lại cùng cảnh. Không đổi mã lưu để quay lại cấu hình cũ.

### Lệnh hiện có

Dùng Node hỗ trợ chạy TypeScript trực tiếp. Playwright đã được khai báo trong [package.json](../package.json), các bài trình duyệt dùng Chrome. [Hướng dẫn đo lặp lại](../tests/README.md) mô tả cấu hình, cách chạy bộ so sánh và các giới hạn của số liệu.

```sh
npm test
npm run build
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Khi Vite đã chạy ở cổng 5173, dùng terminal khác chạy `npm run test:browser`.

### Kết quả đầu tiên

1. **6A** — 24 góc cố định, 6 nhóm cảnh chuyển động, 100 vòng chỉnh sửa trên bản đồ có tổng cộng 184 tầng.
2. **2.1** — Tách bố cục mặt tiền. So ảnh trước khi thay mô hình cho kết quả trùng khớp ở 8 góc trên cả hai lưới.
3. **2.2–2.5** — Chọn hốc cửa sâu 14% chiều rộng sau khi thử thêm phương án 8%. Đã áp dụng cửa sổ, cửa vòm và phụ kiện ở cả hai lưới. Chi tiết nhỏ bật ở 90 px và ẩn dưới 70 px. Bóng tiếp xúc riêng và độ nhám theo từng vật liệu thuộc giai đoạn 3.
