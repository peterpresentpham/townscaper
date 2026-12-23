# Vịnh Mây · Lộ trình

**Đã xong:** âm thanh (nhạc nền, sóng, gió, mưa, sấm, hải âu, tàu), mốc đo và đợt tăng tốc đầu của giai đoạn 6, đàn hải âu (16 con, 4 loại, bay lượn và hạ cánh mới), bộ đo hiệu năng, mặt tiền có hốc cửa và hai mức chi tiết, dáng nhà cân đối (lưới gần vuông, góc vát, mái chìa), ngày đêm tự chạy và thời tiết, bản đồ 24 × 24, mây khối và trời đêm mới (4.2), bảng vật liệu, tường và mái ngói mới (3.1, 3.2), nhiều kiểu cửa sổ và nóc tháp, đồ trang trí phố, đèn đêm theo giờ, nhiều loài cây và hoa.

**Tiếp theo:** giai đoạn 7 (đoàn tàu trên biển), rồi 6.7, 3.3, 4.1, 4.3, 4.6 và 4.7. Con số trong các mục dưới là đề xuất để thử, trừ chỗ ghi là đã đo. Các file ghi "mới" chưa tồn tại.

Nguyên tắc chung:

- Giữ cách xây, điều khiển camera, hai kiểu lưới.
- **Phần nhìn là ưu tiên số một.** Tăng tốc bằng cách bỏ việc máy làm thừa, không bằng cách giảm chi tiết. Tốc độ dư ra dành cho hiệu ứng đẹp hơn.
- Lấy mốc đo trước khi sửa, theo [hướng dẫn đo](../tests/README.md). Nếu p95 tăng trên 10% qua ba lượt, tìm nguyên nhân trước khi bật mặc định.
- Mỗi hiệu ứng tốn kém có công tắc riêng để tắt và so sánh.
- Chỉ xét WebGPU khi đo được một việc cụ thể bị WebGL giới hạn.

## Giai đoạn 3 · Ánh sáng và vật liệu

- [ ] **3.3 Bóng tiếp xúc.** Bóng mềm dưới bậu, ghế, chậu và chân chim đã đáp. Không cập nhật bóng toàn phố mỗi lần chim vỗ cánh.
- [ ] **3.4 Bóng trong sân.** Mở rộng `courtyardShade` sang nhà đối diện cách một ô. Tập ô dựng lại trong `sync()` phải mở rộng theo.
- [ ] **3.5 Ngày và đêm.** Chỉnh bóng khe và nét viền trong [finish.ts](../src/render/finish.ts), cân lại [bloom.ts](../src/render/bloom.ts) để cửa sáng vẫn thấy song cửa.

**Nghiệm thu:** thêm `tests/browser/lighting.cjs` mới, chụp cùng góc với từng hiệu ứng bật và tắt, ở ba thời điểm trong ngày. Phân biệt được sắt, vôi, kính, ngói khi xoay. Không có quầng đen trên nước, cửa không cháy trắng, dỡ tháp không để lại bóng.

## Giai đoạn 4 · Môi trường

- [ ] **4.1 Một nguồn gió và thời gian.** Tạo module mới trong `src/environment/`, truyền cùng hướng gió và nhịp cho mọi hệ thống. Tắt Chuyển động thì dừng tất cả, nhưng vẫn xoay và xây được.
- [ ] **4.3 Cành, buồm và cánh chim.** Cho [cây](../src/environment/garden.ts), [thuyền](../src/environment/harbor.ts) và [chim](../src/birds/flock.ts) dùng chung gió. Giữ gốc cây và mép buồm cố định. Thuyền nhấp nhô theo sóng của [waves.ts](../src/environment/waves.ts). Chim tránh nhà bằng bản đồ độ cao thô nên có thể xuyên qua chi tiết mảnh.
- [ ] **4.4 Mặt nước theo vùng.** Trong [sea.ts](../src/environment/sea.ts), giảm gợn ở bến kín, tăng ngoài khơi, thêm vân quanh cột và mạn thuyền.
- [ ] **4.5 Phản chiếu.** Gương đang dùng nửa độ phân giải, rộng tối đa 1.250 px. Thử tăng chi tiết khi nhìn sát mặt nước, giảm tần suất khi camera đứng yên.
- [ ] **4.6 Biển soi tia nắng.** Nước mới soi trời và mây, chưa soi luồng sáng trong [skyRays.ts](../src/environment/skyRays.ts).
- [ ] **4.7 Đèn đêm hắt ra ngoài.** Ánh cửa sổ đổ xuống đường và mặt nước, theo nhà nào đang sáng đèn.

**Nghiệm thu:** mở rộng các bài thử trời, cây, chim và thêm `tests/browser/sea.cjs` mới. Quay 360° ở góc B và F không thấy đường nối. Dừng 3 giây thì hai khung hình phải giống nhau.

## Giai đoạn 5 · Giao diện

- [ ] **5.1 Chế độ.** Gom việc chuyển giữa xây, khám phá và chụp ảnh về một nơi. Esc mỗi lần chỉ đóng một lớp. Bấm nút không được xuyên xuống cảnh. Ẩn giao diện thì không xây nhầm.
- [ ] **5.2 Bố cục.** Tách CSS từ [index.html](../index.html) sang `src/ui/ui.css` mới. Gộp giờ trong ngày, chuyển động, âm thanh và chất lượng vào nhóm cài đặt.
- [ ] **5.3 Cảm ứng.** Vùng chạm tối thiểu 44 × 44 px. Màn hẹp thu bảng màu về màu đang chọn. Chừa chỗ cho tai thỏ và thanh hệ thống.
- [ ] **5.4 Hướng dẫn và trợ năng.** Gợi ý theo công cụ đang dùng, khác nhau cho chuột và cảm ứng. Dùng được bằng bàn phím, không chỉ dựa vào màu để báo trạng thái.

**Nghiệm thu:** thêm `tests/browser/ui.cjs` mới, chạy ở 360 × 800, 390 × 844, 844 × 390, 1366 × 768 và 1920 × 1080. Đổi qua lại các chế độ rồi hoàn tác, mã phố và camera phải đúng. Thử thêm trên điện thoại thật.

## Giai đoạn 6 · Tăng tốc, giữ nguyên hình

**Vì sao chậm.** Đo ngày 23/12/2026 bằng Chrome chạy ẩn, bộ đệm 2560 × 1440, camera xoay liên tục, không giới hạn số khung hình:

| | Phố khởi đầu | Bản đồ đầy nhà |
| --- | ---: | ---: |
| Thời gian mỗi khung, trung vị | 12 ms | 23–24 ms |
| Logic chim, cây, chi tiết mặt tiền | 0,3 ms | 0,9 ms |
| Tam giác, cả cảnh chính và gương | 0,2 triệu | 6,2 triệu |
| Lượt vẽ | 118 | 3.190 |

JavaScript chủ yếu ngồi chờ card đồ hoạ. Vì vậy **không chuyển sang Rust**: WebAssembly chỉ tăng tốc được phần logic, chưa tới 1 ms mỗi khung, mà dự án phải nuôi hai ngôn ngữ. Chỉ xét lại nếu xong 6.6 mà dựng nhà vẫn chậm.

**Luật của giai đoạn này: không giảm đồ hoạ.** Không giảm chi tiết nhà, cây, hoa ở xa, không giảm chi tiết trong gương nước, không hạ độ phân giải, không bớt hiệu ứng. Chỉ bỏ việc máy làm thừa.

**Phần nào tốn nhất** (đo 23/12/2026, tắt tạm từng phần trong trình duyệt thử, bản đồ đầy nhà, gốc 21,8 ms mỗi khung):

| Bỏ hẳn phần này | Còn lại |
| --- | ---: |
| Tô màu tường, mái, kính (tính vân ngói, phản chiếu trời) | 14,5 ms |
| Tô màu biển | 18,4 ms |
| Gương nước | 19,4 ms |
| Khử răng cưa | 19,5 ms |
| Viền và bóng khe | 19,6 ms |
| Cây, hoa | 19,7 ms |

Thu khung hình xuống 160 × 90 thì mỗi khung vẫn mất 9,6 ms (có bật bộ đo). Phần đó là JavaScript, lệnh vẽ và xử lý đỉnh, không phụ thuộc số điểm ảnh, nhưng 6.3, 6.4, 6.5 đều đã thử và không có lợi (xem dưới).

| Bước | Việc làm | File chính | Rủi ro |
| --- | --- | --- | --- |
| 6.7 | Dùng tốc độ dư để làm đẹp hơn | `finish.ts` | Cần chủ dự án xem hình |

- [x] **6.0 Tô tường nhanh hơn, cùng một màu.** Mỗi điểm ảnh đang cộng đủ 8 đèn đường, kể cả đèn tắt hoặc ở xa. Bỏ phép cộng đó (`thriftyLight.ts`):
  - Cây, hoa: đã làm, hình trùng tuyệt đối, bớt khoảng 0,5 ms mỗi khung ở bản đồ đầy nhà.
  - Nhà: bớt thêm khoảng 1,5 ms, nhưng làm tròn số khiến 1–2 điểm ảnh ở 2 trong 12 cảnh lệch 1/255. **Chủ dự án đã quyết không dùng**, hình phải trùng tuyệt đối.
  - Đã thử, không có lợi rõ: bỏ tra bóng đổ ở mặt khuất nắng, bỏ phản chiếu trời trên kính, bỏ độ nghiêng của ngói.
- [x] **6.3 Vẽ chung nhà và cây: đã thử, đã gỡ.** Lượt vẽ giảm từ 3.183 xuống 25, số tam giác giữ nguyên, nhưng mỗi khung ở bản đồ đầy nhà tăng từ 20 lên 42 ms (`BatchedMesh` cho cả nhà và cây), 28 ms khi tắt `WEBGL_multi_draw`, 27 ms khi chỉ gộp nhà và không tra ma trận từng đỉnh. Trên máy đo (Chrome, Metal) số lượt vẽ không phải chỗ nghẽn. Đừng thử lại nếu chưa có số đo cho thấy ngược lại trên máy khác.
- [x] **6.4 Gương bỏ thứ không thể thấy: đã đếm thử, không làm.** Ở bản đồ đầy nhà chỉ bỏ được 0–2% số nhà khỏi gương, phố đông 1–14%: gần như góc nhìn nào cũng có nước ở đâu đó giữa bóng nhà và camera. Bỏ hẳn cả gương cũng chỉ bớt 2,4 ms.
- [x] **6.5 Bỏ mặt khuất: đã thử, đã gỡ.** Soi từ 2.400 góc thì chỉ dưới 11% tam giác của nhà không bao giờ lộ ra. Không vẽ mặt sau của khối kín (hộp, thanh, ống) thì không thủng chỗ nào, nhưng chỉ bớt khoảng 0,5 ms mà vài trăm điểm ảnh ở viền lệch, nhiều nhất 41/255.
- [x] **6.6 Hết khựng khi xây.** Mảnh nhà dựng thẳng bằng dãy số (`piece.ts`), không tạo đối tượng Three.js cho từng cái hộp; bờ biển chỉ tính lại khi đất đổi. Hình học trùng từng con số. Đo xen với bản cũ, trung vị:

  | | Trước | Sau |
  | --- | ---: | ---: |
  | Thêm, dỡ một tầng, phố đông | 16 ms | 9 ms |
  | Thêm, dỡ một tầng, bản đồ đầy nhà | 26 ms | 15 ms |
  | Đổi lưới, phố đông | 221 ms | 142 ms |
  | Đổi lưới, bản đồ đầy nhà | 1.079 ms | 696 ms |

  Một lần xây đã gọn trong một khung hình (16,7 ms), nên chưa cần Web Worker. Chỉ còn đổi lưới và mở bản đồ rất đông là khựng; muốn hết hẳn mới phải làm Worker, đổi lại code phức tạp hơn nhiều.
- [x] **6.8 Hết giật trên màn 120 Hz.** Trên màn hình thật (M1 Pro, 120 Hz), mỗi khung mất khoảng 13–16 ms nên khung lúc tới sau 8 ms, lúc sau 16 ms. Đo lúc xoay camera, cửa sổ 1200 × 818:

  | | Trước | Sau |
  | --- | ---: | ---: |
  | Số lần đổi nhịp, phố khởi đầu | 81% | 0% |
  | Số lần đổi nhịp, phố đông | 57% | 0% |
  | Hình mỗi giây, phố khởi đầu | 77, không đều | 60, đều |
  | Cú bấm đầu tiên chặn luồng chính | 288 ms | không còn |
  | Tàu tới lần đầu | 67 ms | 17 ms |

  - Nhịp vẽ đều (`pace.ts`), âm thanh tính ở luồng riêng (`workshop.ts`), shader dựng sẵn lúc mở trang (`draw.warm`), không dò viền và bóng khe ở vùng toàn nước hay toàn trời (`calm.ts`, bớt 1–2 ms).
  - Đã thử, không giữ: tắt khử răng cưa của canvas (bớt 0,5–1 ms, lệch 1/255 ở 7–15 điểm ảnh, chờ chủ dự án quyết), bỏ tra nhiễu bọt ở biển xa (không nhanh hơn rõ).
  - Còn khựng khoảng 0,1 giây khi tự tay chọn đêm trong bảng chọn, vì cả bầu mây phải vẽ lại một lúc. Ngày đêm tự trôi thì không bị.
- [ ] **6.7 Dùng tốc độ dư.** So MSAA 2 mẫu hiện tại với 4 mẫu, và với tích luỹ nhiều khung khi đứng yên, để viền mịn hơn. Bỏ cách nào để lại bóng ma sau cánh chim. Tiếp theo là 3.3, 4.6 và 4.7.

**Nghiệm thu mỗi bước, trước khi sang bước sau:**

1. Ảnh trước và sau trùng nhau. Có điểm khác thì phải giải thích được từng chỗ, mắt thường nhìn ra thì bỏ cách làm đó.
2. Đo ba lượt, cùng máy. Bước nào không nhanh hơn rõ rệt thì gỡ ra, không giữ code phức tạp vô ích.
3. Xây, dỡ, hoàn tác, đổi lưới 100 lần, bộ nhớ trở về mức cũ.
4. Sau 6.6, chơi 10 phút trên điện thoại thật.

Nếu xong hết mà vẫn chưa đạt mục tiêu dưới đây, đưa số đo để chủ dự án quyết định, không tự giảm hình.

| Thiết bị | Mục tiêu p95 |
| --- | --- |
| Máy tính 1920 × 1080, đang xoay | 16,7 ms |
| Điện thoại phổ thông, sau khi máy nóng | 33,3 ms |

## Mốc đo gần nhất

Đo ngày 22/12/2026, **trước** khi sửa dáng nhà và mở rộng bản đồ. Cần đo lại bằng cùng bài đo trước khi bắt đầu giai đoạn 6.

| Chỉ số | Kết quả |
| --- | ---: |
| p95 khung hình, mọi cảnh | 16,7–16,8 ms |
| Tam giác cảnh chính, toàn vịnh | 135.316 |
| Tam giác cảnh chính, phố đông 184 tầng | 580.942 |
| Lượt vẽ cảnh chính, toàn vịnh và phố đông | 73 và 302 |
| p95 GPU cảnh chính, phố đông | 7,06 ms |
| p95 thêm một tầng, phố đông | 24,1 ms |

Máy đo: Apple M1 Pro, Chrome 159 headless, Ultra, cửa sổ 1280 × 720, bộ đệm 2560 × 1440. Chưa đo trên điện thoại hay màn hình Retina thật. Số liệu thô nằm trong `artifacts/after/` trên máy đã đo, không có trong git.

## Giai đoạn 7 · Đoàn tàu trên biển

Lấy không khí của cảnh đoàn tàu chạy trên nước trong *Spirited Away*: yên tĩnh, mênh mông, hơi buồn. Toa tàu, sân ga, nhân vật và âm thanh đều thiết kế riêng cho Vịnh Mây, không chép hình hay nhạc của phim.

**Chuyến tàu.** Mỗi ngày trong game hai chuyến, cùng một chiều. Với ngày dài 10 phút, một giờ trong game là 25 giây, nên một chuyến khoảng 55 giây kéo dài hơn hai giờ trong game:

- **Sáng:** hiện ra khoảng 6 giờ, dừng ở ga khoảng 7 giờ. Nắng thấp, tàu hiện dần ra từ lớp mờ sẵn có ở chân trời.
- **Tối:** hiện ra khoảng 17 giờ 15, dừng ở ga khoảng 18 giờ 15, khuất hẳn khoảng 19 giờ 30. Tới trong ánh vàng cuối ngày, đi khi sao đầu tiên hiện ra.

**Đường ray.** Nằm ngoài vùng xây, cách mép bản đồ khoảng 14 đơn vị, tính theo `MAP_SIZE` nên bản đồ nhỏ hơn thì ray cũng gần lại. Chạy ngang phía sau phố theo góc nhìn mặc định, rồi uốn nhẹ ra xa tới chân trời để có chiều sâu.

**Những chỗ phải xử lý trước, thấy khi đọc code:**

- Góc nhìn lúc mở game chúc xuống phố nên không thấy đường ray. Cần báo khi tàu tới và cho bấm để camera tự hạ xuống ngắm.
- Mặt biển là lớp đặc, không nhìn xuyên được, và ở góc sát nước thì chỉ thấy phản chiếu. Phần ray chìm vẽ trong [waterShader.ts](../src/environment/waterShader.ts) và chỉ thấy khi nhìn từ trên xuống.
- Ảnh soi bóng dưới nước chỉ làm mới khoảng 8 lần mỗi giây khi camera đứng yên. Lúc có tàu phải làm mới tối thiểu khoảng 30 lần, nếu không bóng tàu sẽ giật.
- Bản đồ bóng đổ chỉ ôm vừa phố. Mở rộng ra tới ray sẽ làm bóng của nhà bị nhoè, nên bóng tàu trên nước phải tính riêng.
- Sương của cảnh khác màu chân trời. Tàu ở xa cần tan vào đúng màu trời của `seaMist()`.
- Camera có thể lùi ra ngoài đường ray. Toa nào quá gần camera thì mờ đi, để không đâm xuyên qua màn hình.

| Bước | Việc làm | File chính |
| --- | --- | --- |
| 7.1 | **Dựng bố cục.** Đã dựng đường ray, tàu, giờ chạy, đang chờ chủ dự án duyệt cỡ, tốc độ và màu | `src/railway/` |
| 7.2 | **Đường ray và sân ga.** Đã xong ray chìm và cột điện. Chủ dự án muốn biển trống khi không có tàu: cột và dây hiện từ hư không khi tàu tới, tan đi sau tàu. Còn bệ ga nhỏ giữa nước, cũng hiện và tan theo tàu: mái che, ghế, bảng tên, một ngọn đèn | `station.ts` |
| 7.3 | **Đoàn tàu.** Đã xong ba toa kiểu cũ, mui hai tầng, nội thất, đèn và bóng hành khách. Còn toa lắc nhẹ khi chạy | `carriage.ts`, `railway.ts` |
| 7.4 | **Nước.** Đã xong sóng chữ V, cánh nước ở mũi, giọt và bụi nước, vệt bọt sau đuôi. Còn vòng sóng lặng dần quanh ga | `waterShader.ts`, `passing.ts`, `splash.ts` |
| 7.5 | **Ánh sáng.** Cửa sổ sáng dần theo giờ, vệt vàng kéo dài và lay động trên nước. Đèn pha xuyên sương, mưa. Nắng thấp loé trên thân tàu. Đèn ga bật trước khi tàu tới | `train.ts`, `waterShader.ts`, `station.ts` |
| 7.6 | **Âm thanh và lời báo.** Đã xong tiếng còi xa, chuông, tiếng bánh qua mối nối, to nhỏ theo khoảng cách. Còn dòng báo "Tàu sắp tới", bấm để xem. Vài hợp âm piano tự soạn khi tàu vào ga | `src/sound/train.ts`, `words.ts` |
| 7.7 | **Sự sống.** Hải âu đậu trên cột điện, bay lên khi tàu tới. Thỉnh thoảng có một hành khách đứng chờ với chiếc ô, tàu đi thì ga vắng | [flock.ts](../src/birds/flock.ts), `station.ts` |
| 7.8 | **Đi tàu.** Bấm vào tàu để ngồi bên cửa sổ, ngắm biển và phố trôi qua. Bấm Esc để xuống | `src/railway/ride.ts` |

**Luật chung.** Không có tàu thì biển trống, không ray, cột hay dây. Tàu không làm đổi thời tiết, giờ hay bầu trời, chỉ chạy trong thời tiết đang có. Có cách gọi tàu ngay, dùng được cả khi đã cố định giờ. Ga không còn đứng sẵn nên cách gọi cần chọn lại. Tắt Chuyển động thì tàu đứng yên. Tàu không ghi vào mã phố. Toàn bộ đường tàu thêm tối đa khoảng 10 lượt vẽ. Không có tàu thì gần như không tốn thêm thời gian vẽ.

**Nghiệm thu:** chụp chuyến sáng và tối ở góc sát nước, màn ngang và màn dọc, thêm mưa, sương và đêm Ngân Hà. Không có lúc tàu tự hiện hay tự biến mất. Bóng dưới nước khớp với tàu khi đang chạy. Phố và bóng của nhà không đổi. Đo trên bản đồ đầy nhà lúc tàu chạy, p95 không tăng quá 10%.
