# Vịnh Mây · Lộ trình

**Đã xong:** đàn hải âu, bộ đo hiệu năng, mặt tiền có hốc cửa và hai mức chi tiết, dáng nhà cân đối (lưới gần vuông, góc vát, mái chìa), ngày đêm tự chạy và thời tiết, bản đồ 24 × 24.

**Tiếp theo:** giai đoạn 3, bắt đầu từ 3.1. Con số trong các mục dưới là đề xuất để thử, không phải kết quả đo. Các file ghi "mới" chưa tồn tại.

Nguyên tắc chung:

- Giữ cách xây, điều khiển camera, hai kiểu lưới.
- Lấy mốc đo trước khi sửa, theo [hướng dẫn đo](../tests/README.md). Nếu p95 tăng trên 10% qua ba lượt, tìm nguyên nhân trước khi bật mặc định.
- Mỗi hiệu ứng tốn kém có công tắc riêng để tắt và so sánh.
- Chỉ xét WebGPU khi đo được một việc cụ thể bị WebGL giới hạn.

## Giai đoạn 3 · Ánh sáng và vật liệu

- [ ] **3.1 Bảng vật liệu.** [surfaces.ts](../src/render/surfaces.ts) đang dùng chung độ nhám 0,96. Tách các nhánh shader dựa vào thứ tự số của `Surface`, rồi thêm sắt sơn và gỗ. Thử độ nhám vôi 0,90, ngói 0,72, sắt sơn 0,48, kính 0,25. Số lượt vẽ không được tăng theo số cửa.
- [ ] **3.2 Mái và tường.** Dùng một hàm đường ghép ngói cho cả màu, độ nhám và pháp tuyến. Làm mờ dần khi đường ghép hẹp dưới một pixel. Giảm mảng màu vuông lặp lại trên tường.
- [ ] **3.3 Bóng tiếp xúc.** Bóng mềm dưới bậu, ghế, chậu và chân chim đã đáp. Không cập nhật bóng toàn phố mỗi lần chim vỗ cánh.
- [ ] **3.4 Bóng trong sân.** Mở rộng `courtyardShade` sang nhà đối diện cách một ô. Tập ô dựng lại trong `sync()` phải mở rộng theo.
- [ ] **3.5 Ngày và đêm.** Chỉnh bóng khe và nét viền trong [finish.ts](../src/render/finish.ts), cân lại [bloom.ts](../src/render/bloom.ts) để cửa sáng vẫn thấy song cửa.

**Nghiệm thu:** thêm `tests/browser/lighting.cjs` mới, chụp cùng góc với từng hiệu ứng bật và tắt, ở ba thời điểm trong ngày. Phân biệt được sắt, vôi, kính, ngói khi xoay. Không có quầng đen trên nước, cửa không cháy trắng, dỡ tháp không để lại bóng.

## Giai đoạn 4 · Môi trường

- [ ] **4.1 Một nguồn gió và thời gian.** Tạo module mới trong `src/environment/`, truyền cùng hướng gió và nhịp cho mọi hệ thống. Tắt Chuyển động thì dừng tất cả, nhưng vẫn xoay và xây được.
- [ ] **4.2 Mây và chân trời.** Trong [sky.ts](../src/environment/sky.ts), tách lớp mây xa và cụm mây gần. Mây trôi theo thế giới, không theo camera. Màu sương của trời và biển phải khớp nhau.
- [ ] **4.3 Cành, buồm và cánh chim.** Cho [cây](../src/environment/garden.ts), [thuyền](../src/environment/harbor.ts) và [chim](../src/birds/flock.ts) dùng chung gió. Giữ gốc cây và mép buồm cố định. Chim hiện tránh nhà bằng hộp bao nên có thể xuyên qua chi tiết mảnh.
- [ ] **4.4 Mặt nước theo vùng.** Trong [sea.ts](../src/environment/sea.ts), giảm gợn ở bến kín, tăng ngoài khơi, thêm vân quanh cột và mạn thuyền.
- [ ] **4.5 Phản chiếu.** Gương đang dùng nửa độ phân giải, rộng tối đa 1.250 px. Thử tăng chi tiết khi nhìn sát mặt nước, giảm tần suất khi camera đứng yên.

**Nghiệm thu:** mở rộng các bài thử trời, cây, chim và thêm `tests/browser/sea.cjs` mới. Quay 360° ở góc B và F không thấy đường nối. Dừng 3 giây thì hai khung hình phải giống nhau.

## Giai đoạn 5 · Giao diện

- [ ] **5.1 Chế độ.** Gom việc chuyển giữa xây, khám phá, ngắm chim và chụp ảnh về một nơi. Esc mỗi lần chỉ đóng một lớp. Bấm nút không được xuyên xuống cảnh. Ẩn giao diện thì không xây nhầm.
- [ ] **5.2 Bố cục.** Tách CSS từ [index.html](../index.html) sang `src/ui/ui.css` mới. Gộp giờ trong ngày, chuyển động, âm thanh và chất lượng vào nhóm cài đặt.
- [ ] **5.3 Cảm ứng.** Vùng chạm tối thiểu 44 × 44 px. Màn hẹp thu bảng màu về màu đang chọn. Chừa chỗ cho tai thỏ và thanh hệ thống.
- [ ] **5.4 Hướng dẫn và trợ năng.** Gợi ý theo công cụ đang dùng, khác nhau cho chuột và cảm ứng. Dùng được bằng bàn phím, không chỉ dựa vào màu để báo trạng thái.

**Nghiệm thu:** thêm `tests/browser/ui.cjs` mới, chạy ở 360 × 800, 390 × 844, 844 × 390, 1366 × 768 và 1920 × 1080. Đổi qua lại các chế độ rồi hoàn tác, mã phố và camera phải đúng. Thử thêm trên điện thoại thật.

## Giai đoạn 6 · Hiệu năng và độ nét

- [ ] **6.1 Tìm nút thắt.** Tách khựng khi xây khỏi chậm khi lia máy. Đổi lưới từng mất 180–188 ms vì dựng lại cả phố.
- [ ] **6.2 Khử răng cưa.** So MSAA 2 mẫu hiện tại với nhiều mẫu hơn, và với tích luỹ 4–8 khung khi cảnh đứng yên. Bỏ cách nào để lại bóng ma sau cánh chim.
- [ ] **6.3 Mức chất lượng.** Gom giới hạn pixel, gương, bóng, bloom và chi tiết vào `src/render/quality.ts` mới. Giới hạn hiện tại là 2,5 triệu pixel ở mức thường và 5,4 triệu ở Ultra.
- [ ] **6.4 Tự động điều tiết.** Giảm một bậc khi p95 vượt 115% mục tiêu trong 3 giây, tăng lại khi dưới 85% trong 10 giây. Giảm gương trước, độ phân giải cảnh chính sau cùng.
- [ ] **6.5 Độ bền.** Chơi liên tục 10 phút trên điện thoại, kiểm tra bộ nhớ có trở về mức cũ.

| Thiết bị | Mục tiêu p95 |
| --- | --- |
| Máy tính 1920 × 1080, đang xoay hoặc theo chim | 16,7 ms |
| Điện thoại phổ thông, sau khi máy nóng | 33,3 ms |

## Mốc đo gần nhất

Đo ngày 22/12/2026, **trước** khi sửa dáng nhà và mở rộng bản đồ. Cần đo lại trước khi bắt đầu giai đoạn 3.

| Chỉ số | Kết quả |
| --- | ---: |
| p95 khung hình, mọi cảnh | 16,7–16,8 ms |
| Tam giác cảnh chính, toàn vịnh | 135.316 |
| Tam giác cảnh chính, phố đông 184 tầng | 580.942 |
| Lượt vẽ cảnh chính, toàn vịnh và phố đông | 73 và 302 |
| p95 GPU cảnh chính, phố đông | 7,06 ms |
| p95 thêm một tầng, phố đông | 24,1 ms |

Máy đo: Apple M1 Pro, Chrome 159 headless, Ultra, cửa sổ 1280 × 720, bộ đệm 2560 × 1440. Chưa đo trên điện thoại hay màn hình Retina thật. Số liệu thô nằm trong `artifacts/after/` trên máy đã đo, không có trong git.
