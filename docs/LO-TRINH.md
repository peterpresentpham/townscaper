# Vịnh Mây · Lộ trình

**Đã xong:**

- **Phố:** bản đồ 24 × 24, lưới gần vuông, góc vát, mái chìa, mặt tiền có hốc cửa và hai mức chi tiết, vật liệu tường và mái ngói mới (3.1, 3.2), nhiều kiểu cửa sổ và nóc tháp, đồ trang trí phố, cột chống nhà treo.
- **Thiên nhiên:** ngày đêm tự chạy, thời tiết, mây khối, trời đêm và Ngân Hà mỗi lần một khác (4.2), mặt nước mới, bọt quanh cột và gợn quanh thuyền, nhiều loài cây và hoa, đàn 16 hải âu.
- **Tàu trên biển:** đường ray chìm, cột điện, ba toa có nội thất, sóng và nước bắn, hành khách bóng đêm, ga nhỏ và người xuống tàu (7.1 đến 7.3).
- **Âm thanh:** nhạc nền, sóng, gió, mưa, sấm, hải âu, tàu.
- **Tiện ích:** tiếng Anh và tiếng Việt, chụp ảnh, quay video, trang tổng hợp đồ hoạ và âm thanh, bộ đo hiệu năng.
- **Tốc độ:** dựng nhà nhanh hơn, hết giật trên màn 120 Hz, bớt việc thừa cho card đồ hoạ (6.0 đến 6.9, trừ 6.7).

**Làm tiếp theo thứ tự này:**

1. Hoàn thiện đoàn tàu: 7.4 đến 7.7, và giảm độ nặng khi tàu chạy (7.9).
2. Ánh sáng: 3.3, 4.6, 4.7, rồi 6.7.
3. Gió chung cho mọi thứ: 4.1, rồi 4.3.
4. Giao diện: 5.1 đến 5.4.
5. Các mục còn lại.

Con số trong các mục là đề xuất để thử, trừ chỗ ghi là đã đo. File ghi "mới" thì chưa tồn tại.

## Nguyên tắc

- **Phần nhìn là ưu tiên số một.** Tăng tốc bằng cách bỏ việc máy làm thừa, không giảm chi tiết, độ phân giải hay hiệu ứng.
- Thay đổi nào làm khác hình thì chủ dự án xem ảnh và đồng ý trước.
- Giữ cách xây, điều khiển camera và hai kiểu lưới.
- Đo trước khi sửa, theo [hướng dẫn đo](../tests/README.md). Nếu p95 tăng trên 10% qua ba lượt, tìm nguyên nhân trước khi bật mặc định.
- Mỗi hiệu ứng tốn kém có công tắc riêng để tắt và so sánh.

## Giai đoạn 7 · Đoàn tàu trên biển

Lấy không khí của cảnh đoàn tàu chạy trên nước trong *Spirited Away*: yên tĩnh, mênh mông, hơi buồn. Toa tàu, sân ga, nhân vật và âm thanh đều thiết kế riêng cho Vịnh Mây, không chép hình hay nhạc của phim.

- [ ] **7.3 Toa lắc nhẹ khi chạy.** Người bên trong đã lắc, vỏ toa thì chưa. Sửa ở [railway.ts](../src/railway/railway.ts).
- [ ] **7.4 Nước quanh ga.** Vòng sóng lặng dần quanh ga sau khi tàu dừng. Sửa ở [waterShader.ts](../src/environment/waterShader.ts) và [passing.ts](../src/railway/passing.ts).
- [ ] **7.5 Ánh sáng của tàu.** Nắng thấp loé trên kính đã xong. Còn vệt sáng cửa sổ kéo dài và lay động trên nước, đèn pha xuyên sương và mưa, đèn ga hắt xuống nước. Sửa ở [paint.ts](../src/railway/paint.ts), [waterShader.ts](../src/environment/waterShader.ts), [station.ts](../src/railway/station.ts).
- [ ] **7.6 Báo tàu tới.** Góc nhìn lúc mở game chúc xuống phố nên không thấy tàu. Hiện dòng "Tàu sắp tới", bấm vào thì camera hạ xuống ngắm. Thêm vài hợp âm piano tự soạn khi tàu vào ga. Tiếng còi, chuông và bánh xe đã xong.
- [ ] **7.7 Sự sống quanh tàu.** Hải âu đậu trên cột điện, bay lên khi tàu tới. Trời mưa thì người chờ ở ga che ô.
- [ ] **7.8 Đi tàu.** Bấm vào tàu để ngồi bên cửa sổ, ngắm biển và phố trôi qua, Esc để xuống. File mới `src/railway/ride.ts`.
- [ ] **7.9 Nhẹ hơn khi tàu chạy.** Đã đo: lúc tàu ở ga, mỗi khung hình tốn thêm khoảng 2,5 ms ở phố thường và khoảng 10 ms ở bản đồ đầy nhà, vượt mức 10% đặt ra. Tìm xem phần nào do hình của tàu, phần nào do ảnh soi bóng phải vẽ lại liên tục, rồi bớt mà vẫn giữ nguyên hình.

**Luật chung.** Không có tàu thì biển trống: không ray, cột, dây hay ga, và gần như không tốn thêm thời gian vẽ. Tàu không làm đổi thời tiết, giờ hay bầu trời, và không ghi vào mã phố. Mọi thứ hiện dần và ẩn dần tại chỗ. Tắt Chuyển động thì tàu đứng yên.

**Nghiệm thu:** chụp chuyến sáng và tối ở góc sát nước, màn ngang và màn dọc, thêm mưa, sương và đêm Ngân Hà. Bóng dưới nước khớp với tàu khi đang chạy. Phố và bóng của nhà không đổi. Lúc tàu chạy trên bản đồ đầy nhà, p95 không tăng quá 10%.

## Giai đoạn 3 · Ánh sáng và vật liệu

- [ ] **3.3 Bóng tiếp xúc.** Bóng mềm dưới bậu, ghế, chậu và chân chim đã đáp. Không cập nhật bóng toàn phố mỗi lần chim vỗ cánh.
- [ ] **3.4 Bóng trong sân.** Mở rộng `courtyardShade` trong [cells.ts](../src/building/cells.ts) sang nhà đối diện cách một ô. Tập ô dựng lại trong `sync()` phải mở rộng theo.
- [ ] **3.5 Ngày và đêm.** Chỉnh bóng khe và nét viền trong [finish.ts](../src/render/finish.ts), cân lại [bloom.ts](../src/render/bloom.ts) để cửa sáng vẫn thấy song cửa.

**Nghiệm thu:** thêm `tests/browser/lighting.cjs` mới, chụp cùng góc với từng hiệu ứng bật và tắt, ở ba thời điểm trong ngày. Không có quầng đen trên nước, cửa không cháy trắng, dỡ tháp không để lại bóng.

## Giai đoạn 4 · Môi trường

- [ ] **4.1 Một nguồn gió.** Lá cây, dây phơi, thuyền, mây và sóng đang lay động theo nhịp và hướng riêng của từng thứ. Tạo module mới trong `src/environment/`, truyền cùng hướng gió và nhịp cho mọi hệ thống.
- [ ] **4.3 Cây, buồm và chim theo gió.** Lá đã rung nhẹ nhưng không theo hướng gió, trời giông cũng không mạnh hơn. Cho [cây](../src/environment/garden.ts), [thuyền](../src/environment/harbor.ts) và [chim](../src/birds/flock.ts) dùng gió chung, giữ gốc cây và mép buồm cố định. Thuyền nhấp nhô theo sóng của [waves.ts](../src/environment/waves.ts).
- [ ] **4.4 Mặt nước theo vùng.** Giảm gợn ở bến kín, tăng ngoài khơi.
- [ ] **4.5 Phản chiếu.** Ảnh soi bóng rộng tối đa 1.250 px. Thử tăng chi tiết khi nhìn sát mặt nước.
- [ ] **4.6 Biển soi tia nắng.** Nước mới soi trời và mây, chưa soi luồng sáng trong [skyRays.ts](../src/environment/skyRays.ts).
- [ ] **4.7 Đèn đêm hắt ra ngoài.** Đèn đường đã có vệt sáng trên nước. Còn ánh cửa sổ đổ xuống đường và mặt nước, theo nhà nào đang sáng đèn.

**Nghiệm thu:** mở rộng các bài thử trời, cây, chim và thêm `tests/browser/sea.cjs` mới. Quay 360° ở góc B và F không thấy đường nối. Tắt Chuyển động, chờ 3 giây thì hai khung hình phải giống nhau.

## Giai đoạn 5 · Giao diện

- [ ] **5.1 Chế độ.** Gom việc chuyển giữa xây, khám phá và chụp ảnh về một nơi. Esc mỗi lần chỉ đóng một lớp.
- [ ] **5.2 Bố cục.** Tách CSS từ [index.html](../index.html) sang `src/ui/ui.css` mới. Chia menu Tuỳ chọn thành nhóm.
- [ ] **5.3 Màn nhỏ.** Thu bảng màu về màu đang chọn. Chừa chỗ cho tai thỏ và thanh hệ thống. Rà lại vùng chạm, tối thiểu 44 × 44 px.
- [ ] **5.4 Hướng dẫn và trợ năng.** Gợi ý theo công cụ đang dùng. Dùng được bằng bàn phím, không chỉ dựa vào màu để báo trạng thái.

**Nghiệm thu:** thêm `tests/browser/ui.cjs` mới, chạy ở 360 × 800, 390 × 844, 844 × 390, 1366 × 768 và 1920 × 1080. Đổi qua lại các chế độ rồi hoàn tác, mã phố và camera phải đúng. Thử thêm trên điện thoại thật.

## Giai đoạn 6 · Tốc độ

- [ ] **6.7 Viền mịn hơn.** So khử răng cưa 2 mẫu hiện tại với 4 mẫu, và với cách tích luỹ nhiều khung khi đứng yên. Bỏ cách nào để lại bóng ma sau cánh chim.
- [ ] **6.10 Bản đồ đầy nhà.** Chưa đạt mục tiêu bên dưới. Card đồ hoạ là chỗ nghẽn, không phải JavaScript.
- [ ] **6.11 Khựng khi tự chọn thời tiết hay giờ.** Còn khoảng 0,1 giây vì cả bầu mây phải vẽ lại một lúc. Ngày đêm tự trôi thì không bị.
- [ ] **6.12 Đo trên máy khác.** Chưa đo trên điện thoại, Safari và Firefox. Điện thoại thì chơi 10 phút rồi mới đo.

| Thiết bị | Mục tiêu p95 |
| --- | --- |
| Máy tính 1920 × 1080, đang xoay | 16,7 ms |
| Điện thoại phổ thông, sau khi máy nóng | 33,3 ms |

Làm hết mà vẫn chưa đạt thì đưa số đo để chủ dự án quyết định, không tự giảm hình.

### Số đo hiện tại

Đo ngày 23/12/2026 trên Apple M1 Pro, Chrome chạy ẩn, cửa sổ 1512 × 860 Retina, 10 giờ sáng, camera đứng yên. Đây là thời gian để vẽ xong một khung hình, tính trung vị. Lượt vẽ đếm ở khung hình có vẽ lại ảnh soi bóng.

| | Phố khởi đầu | Phố đông | Nửa bản đồ là nhà |
| --- | ---: | ---: | ---: |
| Không có tàu | 10,9 ms | 14,1 ms | 26,7 ms |
| Tàu đang ở ga | 13,5 ms | 17,7 ms | 37,0 ms |
| Lượt vẽ | 123 | 565 | 3.191 |
| Tam giác | 0,2 triệu | 1,1 triệu | 6,2 triệu |

Để so sánh: cùng cỡ cửa sổ, một khung hình của Townscaper bản web mất 7,5 ms. Vịnh Mây ở phố khởi đầu từng mất 14,7 ms, đo theo lượt nhanh nhất thì nay còn 9,8 ms.

### Đã thử hoặc đã cân nhắc, không làm

Đừng thử lại nếu chưa có số đo mới cho thấy ngược lại.

| Ý tưởng | Vì sao không |
| --- | --- |
| Chuyển sang Rust | Chỉ tăng tốc được phần logic, chưa tới 1 ms mỗi khung |
| Chuyển sang WebGPU | Chỉ xét khi đo được một việc cụ thể bị WebGL giới hạn |
| Vẽ chung nhà và cây (`BatchedMesh`) | Lượt vẽ giảm từ 3.183 xuống 25 nhưng mỗi khung tăng từ 20 lên 42 ms |
| Gương nước bỏ nhà không thể thấy | Bản đồ đầy nhà chỉ bỏ được 0–2% số nhà |
| Không vẽ mặt sau của khối kín | Chỉ bớt 0,5 ms mà viền lệch, nhiều nhất 41/255 |
| Tính nước ở nửa độ chính xác, lọc sóng nhẹ hơn, bớt mẫu dò bóng quanh phố, bỏ nhiễu bọt ở biển xa | Không nhanh hơn rõ |
| Bỏ tra bóng ở mặt khuất nắng, bỏ phản chiếu trên kính, bỏ độ nghiêng của ngói | Không nhanh hơn rõ |
| Dựng nhà ở luồng riêng | Một lần xây đã gọn trong một khung hình. Chỉ đổi lưới trên bản đồ rất đông còn mất khoảng 0,7 giây |
