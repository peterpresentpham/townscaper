# Vịnh Mây · Kiểm tra kiến trúc cận cảnh

## Xem thử

[Mở cửa sổ và ban công ở góc 45°](http://127.0.0.1:5173/?sample=detail&profile&pose=-0.7059,3.6,7.6064,-4.2069,3.6,4.9413#4.B_B0EACCCAB_BN) · [Đến bậu hoa](http://127.0.0.1:5173/?sample=detail&profile&pose=-3.5023,3.6,10.4314,-1.7049,3.6,5.7656#4.B_B1EACDDAB_BM) · [Xem đoạn zoom ra xa](images/architecture/zoom.webm)

Hai liên kết mở cảnh mẫu trong Vite trên máy phát triển và không ghi đè bản lưu. Có thể kéo xoay, thu phóng, nhấn H để ẩn giao diện hoặc Home để xem toàn cảnh.

| Trước | Sau |
|---|---|
| ![Khung cửa trên tường kín](images/architecture/before.png) | ![Khung mới, kính và rèm lùi vào hốc](images/architecture/after.png) |
| ![Chậu hoa có giá đỡ](images/architecture/planter.png) | ![Cửa gỗ và vòm](images/architecture/door-v4.png) |
| ![Đèn và cửa vào buổi tối](images/architecture/night-v4.png) | ![Dãy nhà nhiều tầng](images/architecture/street.png) |

## Các quyết định đã áp dụng

- Hai mẫu cửa có kính lùi vào lần lượt 8% và 14% chiều rộng ô. Chọn 14% vì cạnh hốc và bóng của khung dễ đọc ở góc 45°. Khi nhìn ở góc 75°, cạnh gần che phần lớn kính. Rèm dùng shader trên kính đục. Phía sau cửa chưa có phòng nội thất.
- Các mặt tường, vòm, khung, bậu và phụ kiện dùng cùng bố cục, sau đó cùng biến dạng theo ô. Mẫu chi tiết dùng lại giữa các nhà. Cửa chớp giữ bản nền từ xa, lá chớp riêng, bản lề và tay nắm chỉ xuất hiện khi tới gần.
- Mỗi ô bật một nhóm chi tiết khi một cửa trong vùng nhìn rộng hơn 90 px CSS và giữ tới khi xuống dưới 70 px. Bộ nhớ đệm giữ tối đa 12 nhóm đã ẩn. Chi tiết nhỏ nhận bóng, không đổ thêm bóng động. Lỗ cửa và đường bao chính giữ nguyên ở cả hai mức.
- Giữ nguyên dữ liệu lưu, phép chọn tầng và điều khiển xây dựng. Đã sửa việc tầm nhìn xa của camera bị thay đổi sau khi hoàn tác thêm tầng. Ảnh trước và sau hoàn tác trùng từng điểm ảnh ở cả hai lưới trong bài kiểm tra tĩnh.

## Phạm vi kiểm tra

- `npm run build`, `npm test` và `npm run test:browser` đã qua. Bộ thử trình duyệt gồm 7 bài, sử dụng chuột, bàn phím và cảm ứng mô phỏng.
- 1.960 tia kiểm tra hình học ở 196 ô trên mỗi lưới, kể cả các ô bị kéo xiên. Kiểm tra thêm 10 vòng zoom trên mỗi lưới, số lần đổi chi tiết, giải phóng nhóm hình học và khôi phục khi hoàn tác.
- Chụp 24 góc ở mỗi phiên bản. Cảnh C sát biển có góc tự căn lệch nhẹ do kích thước bao của công trình thay đổi. 23 góc còn lại có cùng camera và thời gian mô phỏng.
- Đo trên Apple M1 Pro, Chrome 159 chạy headless, Ultra, cửa sổ 1280 × 720, bộ đệm 2560 × 1440. Mỗi cảnh có ba lượt độc lập, làm nóng 5 giây, đo 20 giây. Số liệu không đại diện cho điện thoại thật, Retina ở độ phân giải gốc hoặc mọi trình duyệt. Tần số màn hình vật lý và chế độ nguồn chưa được ghi nhận.

[Quy trình tái lập](../tests/README.md) · [Lộ trình tiếp theo](TRIEN-KHAI-DO-HOA-2-6.md)

## Kết quả trên máy phát triển

[Báo cáo tương tác với 24 cặp ảnh](http://127.0.0.1:5173/artifacts/after/report.html) chạy trên máy đã đo. Các kết quả thô trong `artifacts/before` và `artifacts/after` được lưu cục bộ. Dùng `npm run bench:compare -- before after` để tạo lại báo cáo khi có hai bộ dữ liệu này.

| Cảnh | p95 khung hình trước → sau, ms | Lượt vẽ chính trước → sau | Tam giác chính trước → sau |
|---|---:|---:|---:|
| A · Cửa sổ | 16,7 → 16,7 | 6 → 7 | 124.837 → 126.236 |
| B · Dãy nhà | 16,7 → 16,7 | 42 → 42 | 85.508 → 83.656 |
| C · Nhà trên biển | 16,7 → 16,7 | 19 → 19 | 30.068 → 30.078 |
| D · Toàn vịnh | 16,8 → 16,8 | 73 → 73 | 137.085 → 135.316 |
| E · Theo hải âu | 16,7 → 16,7 | 14 → 15 | 90.937 → 90.240 |
| F · Phố đông | 16,7 → 16,7 | 302 → 302 | 588.762 → 580.942 |

Mỗi cột dùng trung vị của ba lượt. Số lượt vẽ và tam giác được tính trong bước vẽ chính, lấy p50 mỗi lượt. Phản chiếu và hậu kỳ được đo riêng. Khoảng cách khung hình bám nhịp trình duyệt nên không thể suy ra GPU còn dư bao nhiêu công suất. Ở F, p95 GPU cho cảnh chính tăng từ 5,94 lên 7,06 ms. Các bước gương, bloom và ghép ảnh cũng tăng trong cùng cảnh. Cần đo riêng từng hiệu ứng ở giai đoạn 6B trước khi quy thay đổi này cho một nguyên nhân cụ thể.

Trong 600 thao tác trên phố F, p95 từ đầu đồng bộ đến khi gửi lệnh vẽ giảm từ **297,2 xuống 181,0 ms**. Trên bản mới, p95 thêm tầng là 24,1 ms, dỡ tầng là 23,3 ms. Hai chiều đổi lưới lần lượt là 180 và 187,5 ms vì phải dựng lại phố. Đây vẫn là thao tác có thể gây khựng. Cả hai bản đều khôi phục đúng mã phố. Ở lần kiểm tra cuối, renderer giữ 169 hình học và 16 texture trên mỗi bản.
