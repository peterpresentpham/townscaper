# Vịnh Mây · Lộ trình

**Đã xong:**

- **Phố:** bản đồ 24 × 24, lưới gần vuông, góc vát, mái chìa, mặt tiền có hốc cửa và hai mức chi tiết, vật liệu tường và mái ngói mới (3.1, 3.2), ánh sáng dội giữa các tường, tính cả nhà đối diện (3.4), cửa sáng vẫn thấy song cửa (3.5), bóng dưới chân đồ vật và chim (3.3), nhiều kiểu cửa sổ và nóc tháp, đồ trang trí phố, cột chống nhà treo.
- **Thiên nhiên:** ngày đêm tự chạy, thời tiết theo số liệu thật cùng mưa bóng mây, mưa sao băng và cực quang (4.8), mây khối, trời đêm và Ngân Hà mỗi lần một khác (4.2), một nguồn gió cho mọi thứ (4.1, 4.3), mặt nước theo vùng, gương nét hơn khi sát nước, biển soi tia nắng (4.4 đến 4.6), ánh cửa sổ hắt ra ngoài (4.7), nhiều loài cây và hoa, đàn 16 hải âu.
- **Phố khi nhìn gần:** tường có tuổi, chân kè có rêu và hà, vũng nước soi nhà và đèn, nước nhỏ từ mái, cửa sổ đêm có rèm và người đi qua, tán cây có chiều sâu, mèo trong phố (8.1 đến 8.6).
- **Tàu trên biển:** đường ray chìm, cột điện, ba toa có nội thất, sóng và nước bắn, hành khách bóng đêm, ga nhỏ và người xuống tàu, toa lắc nhẹ, đèn hắt xuống nước, báo tàu tới, hải âu đậu cột điện, ô che mưa, đi tàu (7.1 đến 7.9).
- **Âm thanh:** nhạc nền, sóng, gió, mưa, sấm, hải âu, tàu, hợp âm đón tàu, tiếng xây theo vật liệu, chuông tháp điểm giờ, tiếng bến ban đêm.
- **Giao diện:** Esc đóng từng lớp, menu chia nhóm, bảng màu thu gọn trên màn nhỏ, gợi ý theo công cụ, chơi được bằng bàn phím (5.1 đến 5.4).
- **Tiện ích:** tiếng Anh và tiếng Việt, chụp ảnh, quay video, trang tổng hợp đồ hoạ và âm thanh, bộ đo hiệu năng.
- **Tốc độ:** dựng nhà nhanh hơn, hết giật trên màn 120 Hz, bớt việc thừa cho card đồ hoạ (6.0 đến 6.9), gộp đỉnh trùng của nhà và cây, hết khựng khi tự chọn giờ (6.11).

**Còn lại:** bản đồ đầy nhà (6.10) và đo trên máy thật (6.12).

**Ý tưởng, chưa duyệt để làm:** [điểm nhấn trong cách chơi](#ý-tưởng--điểm-nhấn-trong-cách-chơi).

Việc liên quan tới Blender nằm riêng ở [kế hoạch dùng Blender](BLENDER.md).

Con số trong các mục là đề xuất để thử, trừ chỗ ghi là đã đo. File ghi "mới" thì chưa tồn tại.

## Nguyên tắc

- **Phần nhìn là ưu tiên số một.** Tăng tốc bằng cách bỏ việc máy làm thừa, không giảm chi tiết, độ phân giải hay hiệu ứng.
- Thay đổi nào làm khác hình thì chủ dự án xem ảnh và đồng ý trước.
- Giữ cách xây, điều khiển camera và hai kiểu lưới.
- Đo trước khi sửa, theo [hướng dẫn đo](../tests/README.md). Nếu p95 tăng trên 10% qua ba lượt, tìm nguyên nhân trước khi bật mặc định.
- Mỗi hiệu ứng tốn kém có công tắc riêng để tắt và so sánh.

**Luật chung cho đoàn tàu.** Lấy không khí của cảnh tàu chạy trên nước trong *Spirited Away*: yên tĩnh, mênh mông, hơi buồn. Mọi thứ thiết kế riêng cho Vịnh Mây, không chép hình hay nhạc của phim. Không có tàu thì biển trống: không ray, cột, dây hay ga, và gần như không tốn thêm thời gian vẽ. Tàu không làm đổi thời tiết, giờ hay bầu trời, và không ghi vào mã phố. Mọi thứ hiện dần và ẩn dần tại chỗ.

## Ý tưởng · Điểm nhấn trong cách chơi

Mới là đề xuất, chủ dự án chưa duyệt để làm. Bản gốc gần như chỉ có xây, còn Vịnh Mây đã có một thế giới tự sống, nên điểm nhấn nằm ở việc ngắm và bắt gặp.

**Luật chung:** thưởng cho việc ngắm và xây tự do. Không có tiền, nhiệm vụ bắt buộc hay đếm giờ. Ai không thích thì bỏ qua mà không mất gì.

Làm theo thứ tự dưới đây, vì sổ tay là khung để hai phần sau gắn vào.

1. **Sổ tay của vịnh.** Khoảng 20 đến 25 trang trống, mỗi trang là một điều để bắt gặp: chuyến tàu đêm, cầu vồng, mèo ngủ trên bậu cửa, hải âu đậu cột điện.
   - Chụp ảnh bằng phím P khi thứ đó đang ở trong khung hình thì ảnh được dán vào sổ, kèm ngày giờ và thời tiết.
   - Trang chưa có chỉ hiện một câu gợi ý mơ hồ, như "Có ai đó xuống ga lúc nửa đêm".
   - Tận dụng chụp ảnh, thanh báo tin và các sự kiện hiếm đã có.
   - Khó nhất: nhận đúng vật có thật trong ảnh, không bị nhà che.
   - Bản đầu chỉ khoảng 10 trang, để thử xem có vui không.
2. **Cách xây gọi khách đến.** Xây đúng kiểu thì có điều xảy ra, game không nói trước. Ví dụ: sân kín có cây thì mèo tụ lại, tháp cao đứng riêng thì hải âu làm tổ. Mỗi điều tìm ra thành một trang sổ.
3. **Chai thư trôi dạt.** Thỉnh thoảng một cái chai tấp vào kè, bấm vào thì có một mẩu chuyện ngắn về vịnh. Các mẩu ghép lại dần hé lộ chuyến tàu bóng đêm từ đâu tới.

## Giai đoạn 6 · Tốc độ

- [ ] **6.10 Bản đồ đầy nhà.** Chưa đạt mục tiêu bên dưới. Card đồ hoạ là chỗ nghẽn, không phải JavaScript.
- [ ] **6.12 Đo trên máy khác.** Chưa đo trên điện thoại và Safari thật. Điện thoại thì chơi 10 phút rồi mới đo.

| Thiết bị | Mục tiêu p95 |
| --- | --- |
| Máy tính 1920 × 1080, đang xoay | 16,7 ms |
| Điện thoại phổ thông, sau khi máy nóng | 33,3 ms |

Làm hết mà vẫn chưa đạt thì đưa số đo để chủ dự án quyết định, không tự giảm hình.

### Số đo hiện tại

Đo ngày 23/12/2026 trên Apple M1 Pro, Chrome chạy ẩn, cửa sổ 1512 × 860 Retina, 10 giờ sáng, camera đứng yên. Đây là thời gian để vẽ xong một khung hình, tính trung vị. Lượt vẽ đếm ở khung hình có vẽ lại ảnh soi bóng.

| | Phố khởi đầu | Phố đông | Nửa bản đồ là nhà |
| --- | ---: | ---: | ---: |
| Không có tàu | 11,4 ms | 14,2 ms | 24,8 ms |
| Tàu đang ở ga | 13,5 ms | 17,8 ms | 33,1 ms |
| Lượt vẽ | 123 | 565 | 3.191 |
| Tam giác | 0,2 triệu | 1,1 triệu | 6,2 triệu |

Để so sánh: cùng cỡ cửa sổ, một khung hình của Townscaper bản web mất 7,5 ms. Vịnh Mây ở phố khởi đầu từng mất 14,7 ms, đo theo lượt nhanh nhất thì nay còn 9,8 ms.

Đo lại ngày 24/12/2026 sau khi xong giai đoạn 3, 4, 5 và 7, so xen kẽ với bản đã phát hành trên cùng máy, cùng cỡ cửa sổ: phố khởi đầu chậm thêm khoảng 1,5 ms (14,1 lên 15,4 ms), phố đông chậm thêm khoảng 1 ms, có tàu ở phố đông chậm thêm dưới 1 ms. Tàu ở phố đông nay chỉ tốn thêm khoảng 2 ms khi camera đứng yên, vì gương chỉ vẽ lại phần có tàu. Khi đang xoay thì gương vẫn phải vẽ cả tấm. Chưa đo lại bản đồ đầy nhà.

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
| Xoay mẫu dò bóng khe theo từng điểm rồi làm mịn, để hết bóng ma của lan can | Tốn thêm khoảng 2 đến 3 ms, nhìn gần như không khác |
| Dựng nhà ở luồng riêng | Một lần xây đã gọn trong một khung hình. Chỉ đổi lưới trên bản đồ rất đông còn mất khoảng 0,7 giây |
