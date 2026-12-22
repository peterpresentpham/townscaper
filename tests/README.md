# Đo đồ hoạ Vịnh Mây

Chạy từ thư mục gốc. Các bài thử dùng Node hỗ trợ TypeScript trực tiếp, Chrome và Playwright trong devDependencies. Bản phát triển và bản đo có API thử nghiệm. Bản phát hành thông thường loại bỏ API này.

## Kiểm tra nhanh

```sh
npm ci
npm test
npm run build
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Giữ Vite mở và chạy `npm run test:browser` từ terminal thứ hai. Nếu chỉ kiểm tra kiến trúc, chạy `node tests/browser/facades.cjs`. Ảnh tự ghi vào `artifacts/regression` và `artifacts/facades`. Đặt biến `ARTIFACTS` để đổi nơi ghi. Mỗi bài Playwright dùng phiên Chrome riêng. Bài lưu phố dùng phiên trống, các cảnh mẫu có `?sample` bỏ qua bản lưu của người chơi.

Bài hình học bắn tia vào tường, vòm và kính trên cả hai lưới. Bài trình duyệt kiểm tra chọn tầng, thêm tầng rồi hoàn tác, so ảnh tĩnh và thu phóng qua hai ngưỡng 10 vòng mỗi lưới. Xem thêm ảnh cửa ban đêm, bậu hoa, ban công và gầm nhà trên biển.

## Đo lặp lại

```sh
npm run bench:build
npm run bench:serve
```

Chạy lệnh sau từ terminal thứ hai, chọn tên mới cho mỗi lượt. Đừng chạy hai bộ đo cùng lúc trên cùng máy.

```sh
npm run bench -- moc-goc
```

Sau khi thay đổi code, dựng lại bản đo, chạy lại máy chủ ở cổng 4173 và đo cùng thiết bị, kích thước cửa sổ và chế độ nguồn.

```sh
npm run bench -- ban-moi
npm run bench:compare -- moc-goc ban-moi
```

Mở `artifacts/ban-moi/report.html` để kéo thanh so sánh. Giữ cả hai thư mục ảnh cạnh nhau. Có thể đặt `DISPLAY_INFO` để ghi tần số màn hình và chế độ nguồn, `BENCH_URL` để đổi địa chỉ máy chủ hoặc `SCENES=A,D` để giới hạn các cảnh chuyển động. Lệnh `npm run bench -- thu-nhanh --quick` rút ngắn phép đo cho việc kiểm tra công cụ.

- `manifest.json` chứa máy, trình duyệt, mã phố, số tầng, vị trí camera, điểm đích, FOV, giờ, thời gian mô phỏng và kích thước bộ đệm. Ảnh và video được ghi tách khỏi lượt đo. `orbit.webm` ghi lúc lia, `zoom.webm` ghi khi chuyển từ cửa sang toàn cảnh.
- `summary.json` tổng hợp ba lượt mỗi cảnh. Mỗi lượt mở lại trang có mã phiên riêng, làm nóng 5 giây và lấy mẫu 20 giây. File như `D-0.json` chứa từng khung. A là cận cửa, B là dãy nhà, C là nhà trên biển, D là toàn phố, E theo hải âu đang bay, F là phố 184 tầng cộng dồn.
- `frameMs` là khoảng cách giữa hai lần trình duyệt gọi lại để vẽ. `CpuMs` đo thời gian gửi lệnh. `GpuMs` đo bằng truy vấn bất đồng bộ khi thiết bị hỗ trợ. Bỏ mẫu GPU khi bộ đếm bị gián đoạn. Xem cỡ mẫu `n` trước khi so sánh. Lượt vẽ bóng nằm trong cảnh chính khi `shadow` bằng 1. `mirror` bằng 1 khi gương được vẽ lại.
- `edits.json` ghi 100 vòng thêm tầng, hoàn tác, làm lại, dỡ tầng, đổi lưới và trở lại. Theo dõi tài nguyên được renderer giữ lại qua các mốc. `editToSubmitMs` tính từ lúc bắt đầu đồng bộ đến khi gửi xong lệnh vẽ. Độ trễ hiển thị thực tế còn phụ thuộc GPU và màn hình.
- `comparison.json` chứa trung vị các lượt, cảnh trùng góc máy và cờ xác nhận điều kiện đo. Theo dõi riêng các cảnh có p95 tăng hơn 10%. Chỉ so hiệu năng khi các lượt đo có cùng cấu hình.

## Mở lại một góc máy

Trong bản phát triển, URL có dạng `/?sample&profile&pose=x,y,z,tx,ty,tz#ma-pho`. Dùng ba giá trị `eye`, ba giá trị `target` và trường `code` trong manifest cho cảnh nhìn gần FOV 23°. Thêm `&facade=shallow` trước dấu # để thử hốc 8%, hoặc `&facade=legacy` để xem kết cấu tường kín. Cấu hình chuẩn là 14%. Các công tắc này chỉ dùng cho cảnh thử. Phiên bản gốc chính xác được lưu bằng ảnh của lần đo trước khi sửa.
