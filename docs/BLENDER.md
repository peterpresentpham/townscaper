# Vịnh Mây · Kế hoạch dùng Blender

Blender không có mặt trong game. Nó giúp hai việc: làm ảnh chuẩn để chỉnh ánh sáng, và nặn những mẫu cố định. Nhà do code dựng theo từng cú bấm nên không làm sẵn trong Blender được.

## Đã biết gì

Đo ngày 23/12/2026 trên Apple M1 Pro, Chrome, cửa sổ 1512 × 860 Retina, Blender 5.3.1.

- **Ánh sáng là chỗ kém ảnh chuẩn nhiều nhất.** Cùng phố, cùng màu sơn, cùng nắng: Blender có nắng dội từ đường và tường nên mặt khuất nắng ấm, còn game thì xám và phẳng.
- **Nhà nặng vì tam giác, không vì độ nét.** Ở bản đồ nửa là nhà, nhà chiếm 13 trong 26 ms. Thu cửa sổ còn rất nhỏ thì nhà vẫn tốn khoảng 9 ms.
- **52% tam giác của nhà ở đó nhỏ hơn nửa điểm ảnh.** Bỏ hết thì được nhiều nhất chừng này (đo trước khi gộp đỉnh):

| Bỏ tam giác | Bình thường | Vẽ lại bóng nước mỗi khung |
| --- | ---: | ---: |
| Không bỏ | 26 ms | 33 ms |
| Dưới nửa điểm ảnh | 24,5 ms | 31 ms |
| Dưới 2 điểm ảnh | 22,6 ms | 28,4 ms |

## Việc cần làm

- [x] **1. Ánh sáng dội.** Đã vào game, xem [Ánh sáng dội](KY-THUAT.md#ánh-sáng-dội).
- [x] **2. Nhà và cây nhẹ hơn mà không bớt chi tiết.** Không bỏ được món nào: ở góc nhìn mặc định, thanh lan can mảnh nhất vẫn rộng gần 2 điểm ảnh. Thay vào đó, các đỉnh trùng nhau được gộp lại, riêng nhà từ 4,5 còn 1,5 triệu đỉnh ở bản đồ nửa là nhà. Mỗi khung nhanh hơn khoảng 4,5 ms, lúc tàu ở ga khoảng 6 ms, ảnh so từng điểm lệch nhiều nhất 8/255.
- [x] **3. Hải âu nặn bằng Blender.** Đã vào game. Thuyền, hành khách và toa tàu chưa định làm lại: hải âu mềm nên hợp với nặn nhất, mà cũng chỉ hơn rõ khi nhìn gần.

### Đưa mẫu Blender vào game

- **Blender chỉ làm hình.** Mỗi đỉnh ghi sẵn khớp, mức đi theo khớp và số màu, giống mẫu dựng bằng code. Nhờ vậy cử động và bốn bộ lông dùng chung, không phải làm lại.
- **File nặng 233 KB**, nén khi tải còn khoảng 128 KB, gồm cả bản gần và bản xa. Game tải riêng, chim hiện ra khi tải xong.
- **Chi tiết nhỏ phải tô, đừng nặn.** Game vẽ nét viền quanh mọi mép gập, nên từng chiếc lông vai rời nhau sẽ thành vảy.
- **Chỗ phải xoắn thì chia lưới thành vòng đều.** Lưới do Blender tự rút gọn làm cổ nhăn khi chim quay đầu.
- Script nặn là [gull.py](../src/birds/gull.py), chạy ngầm khoảng 5 giây.

## Làm ảnh chuẩn

Script nằm ở `artifacts/anh-sang-doi/`, không đưa lên git:

1. `xuat.cjs` xuất phố đang có ra hình thô, kèm nắng và góc máy.
2. `dung.py` cho Blender chạy ngầm dựng lại đúng cảnh đó, mỗi ảnh khoảng 25 giây.
3. `mang.sh` so màu từng mảng tường giữa game và Blender.

Ảnh chuẩn dùng để xem ánh sáng, không phải để chép y nguyên: nước, trời, ngói và gạch của game không có trong đó.
