# Vịnh Mây — Kế hoạch nâng cấp đồ hoạ

**Người mới tiếp nhận dự án** nên đọc [tài liệu bàn giao kỹ thuật](../BAN-GIAO.md) trước khi chạy thử hoặc thay đổi đồ hoạ.

Mục tiêu là một thị trấn đảo có hình khối dễ đọc từ xa, bề mặt giàu chi tiết ở gần và giao diện nhường chỗ cho công trình. Giữ kiến trúc ven biển riêng của Vịnh Mây, cơ chế xây, lịch sử thao tác và mã lưu hiện có.

## Lộ trình hiện tại cho bản web Three.js

Giữ bộ dựng hình WebGL và mã lưu phố trong các đợt đầu. Ưu tiên sửa những chỗ thấy rõ khi camera sát vật thể, sau đó kiểm tra lại toàn vịnh đang chuyển động. Mỗi thay đổi cần có ảnh cùng góc máy trước và sau, số tam giác, số lượt vẽ và thời gian khung hình. Chỉ bật mặc định hiệu ứng mới sau khi kiểm tra cả máy tính lẫn điện thoại.

### Đợt 1 đã triển khai · Hải âu và giao diện quan sát

Nhấn **G** hoặc chọn biểu tượng chim ở góc trên. Dùng hai mũi tên để chọn con, kéo để xoay, cuộn hoặc chụm để thu phóng. Chạm chim đang theo dõi để cất cánh hoặc chọn một mái trống cho chim đáp. Nút đàn chim màu cam làm cả đàn bay lên. Tạm dừng để xem cánh, nhấn H để ẩn giao diện và Esc để trở về góc xây. Tạm dừng dùng chung tuỳ chọn Chuyển động của vịnh. Ra lệnh bay sẽ bật lại chuyển động.

- [Mô hình](../src/birds/gull.ts) dùng hai mức chi tiết, gộp thân, đầu và cánh theo nhóm đối tượng dùng chung hình học. Các tư thế cánh và chân được trộn bằng morph targets. Xem [đậu mái](images/gull-rest.png) và [sải cánh](images/gull-flight.png).
- [Chuyển động](../src/birds/flock.ts) kết hợp đường bay quanh bờ, giữ khoảng cách, điều chỉnh hướng theo các con gần nhau và kiểm tra chiều cao công trình phía trước. Mỗi sống mái chỉ nhận một con. Các mái đặc biệt như hải đăng và sân thượng không nhận chim. Vùng tránh chướng ngại được ước lượng bằng hộp bao công trình, chưa kiểm tra từng dây, cành cây hay cột nhỏ.
- [Camera và thao tác](../src/birds/birdwatch.ts) theo chim đã chọn, nâng góc khi có nhà che, vô hiệu hóa xây dỡ và khôi phục camera cũ khi thoát. Xem [màn hình dọc](images/gull-mobile.png).
- Kiểm tra bằng [tests/browser/gulls.cjs](../tests/browser/gulls.cjs), [tests/browser/visual.cjs](../tests/browser/visual.cjs), [tests/browser/navigation.cjs](../tests/browser/navigation.cjs) và [tests/browser/sky.cjs](../tests/browser/sky.cjs) khi Vite chạy ở cổng 5173 và Node tìm được Playwright. Cảnh khởi động mẫu trên Chrome headless 1280 × 720 ghi nhận 137.091 tam giác và 79 lượt vẽ so với 127.937 và 77 trước khi đổi đàn chim. Đây là số đo ở một khung cảnh, chưa đại diện cho góc siêu gần hay thiết bị thật.

### Đợt 6A và 2 đã triển khai · Đo đồ hoạ và kiến trúc cận cảnh

Xem [kết quả và ảnh mẫu](KET-QUA-6A-2.md), [quy trình kiểm tra](../tests/README.md) và [kế hoạch triển khai](TRIEN-KHAI-DO-HOA-2-6.md).

- [Bố cục mặt tiền](../src/building/facadeLayout.ts) xác định các ô cửa, vị trí bậu, đèn và phụ kiện trước khi dựng hình. [Hốc cửa](../src/building/openings.ts) dùng chung đường bao với lỗ trên tường. Lớp kính lùi vào trong và rèm được mô phỏng bằng shader.
- [Chi tiết gần](../src/building/facadeDetail.ts) gồm tay nắm, chớp, bản lề, khe thư và đai lan can. Các phần nhỏ dùng chung một lượt vẽ bổ sung mỗi ô. Thu phóng không dựng lại phố.
- [Bộ đo](../src/render/profiler.ts) chỉ chạy trên cảnh thử có `profile` trong bản phát triển và bản đo chuyên dụng. Lệnh `npm run bench:compare` tạo báo cáo có thanh trượt trước và sau.

### Những đợt tiếp theo theo thứ tự ưu tiên

| Đợt | Phần cần làm | Cách kiểm tra trước khi bật |
|---|---|---|
| 3 · Ánh sáng và vật liệu | Dùng độ nhám riêng cho sơn, ngói và sắt. Tạo độ nổi từ đường ghép ngói. Thử bóng tiếp xúc nhỏ dưới chân chim, ghế, chậu hoa và bóng dịu từ nhà đối diện. | Kiểm tra mái sáng, ngõ hẹp, nhà trên cột, ngày và đêm. Loại bỏ quầng tối trên biển và viền đen quanh vật mảnh. |
| 4 · Biển, trời và cây | Dùng chung hướng gió cho mây, cành, buồm và lông cánh. Tính mức gợn theo từng vùng, cải thiện phản chiếu ở gần và vệt nước sau thuyền. | Kiểm tra góc B và F, đường chân trời khi xoay 360°, mặt biển khi không có đảo và khi có nhiều cầu. Tắt chuyển động phải dừng được cảnh. |
| 5 · Giao diện toàn game | Chia tách phần xây dựng, ngắm cảnh và chụp ảnh. Hiển thị hướng dẫn theo công cụ đang chọn. Tăng diện tích chạm ở màn hình nhỏ, cho phép thu gọn bảng màu và khôi phục góc nhìn. | Thử dùng bằng chuột, bàn phím và cảm ứng. Đổi chế độ không làm mất thao tác hoàn tác hay sửa bản đồ. |
| 6 · Độ nét và hiệu năng | Đo riêng bóng, phản chiếu, lớp viền và hiệu ứng phát sáng. Thử khử răng cưa theo thời gian trên cảnh tĩnh, loại lịch sử điểm ảnh khi xây dỡ. Khi quá tải, hạ độ phân giải phản chiếu trước khi hạ độ nét cảnh chính. | Mục tiêu đề xuất cho p95 là 16,7 ms trên máy tính và 33,3 ms trên điện thoại phổ thông. Kiểm tra ở 1080p, Retina và trên máy thật. Loại bỏ phương án gây bóng ma sau cánh chim. |

Mỗi đợt nên giữ một cấu hình chuẩn làm mốc. Chỉ thử nhánh WebGPU khi số đo xác định được tác vụ cụ thể đang giới hạn tốc độ. Trước khi cân nhắc chuyển, phải kiểm tra lại shader vật liệu, phản chiếu, ghép cảnh và khả năng chạy khi trình duyệt chỉ có WebGL2.

## Đợt kiểm tra cận cảnh ngày 22/12/2026

Đã mở [bản đồ người chơi gửi](https://oskarstalberg.com/Townscaper/#IzRJcEQium2Vb8a1B9E5qFNVNtr2YQjNoVH08jon-WD5qFdt6qqea7_dIvo34j9e26QeavyX9P-dRP2n-902hctyrVf9Uz2mNSXrwW3vD5aaP2r5-wEnktNHpr1Zr73h8GvW9N-fC4ScS22ckuWntT7G7r_H7XHBsl4kstZj016sdjP2X91TAaSuNbkuWntL6p9GfsXPBoJZbwGpr1Z7_dIvo341TAabWNSXrw297Q_ZCQTCotZ1Idt2QuB) và phóng gần tháp đỏ cạnh cầu. Hàng mái ngang rõ hơn đường chia dọc. Tường có các mảng màu cùng tông. Bóng lạnh nối từ mặt nhà xuống đường và bờ kè. Cửa nhỏ, ít chi tiết nhưng đọc được nhờ tương phản sáng tối. Đây là quan sát hình ảnh, chưa xác định shader của demo.

[Phỏng vấn Oskar Stålberg](https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making) mô tả việc dùng stencil để khoét cửa sau khi đặt khối. Ở Vịnh Mây, khung và kính vẫn nhô ra khỏi tường. Tăng độ phân giải chỉ làm mép của chúng rõ hơn. [Three.js hỗ trợ sửa shader vật liệu](https://threejs.org/docs/pages/Material.html#onBeforeCompile) ngay trong WebGLRenderer hiện tại.

### Đã áp dụng

- Bỏ lớp tối lặp ở đáy từng tầng. Tạo chuyển sắc theo độ cao và bóng góc dựa vào các ô chung đỉnh. Đây là xấp xỉ lượng ánh sáng bầu trời, chưa tính ánh sáng phản xạ thực.
- Căn sáu hàng theo độ cao riêng của từng mái. Dùng độ phủ theo pixel để giảm nhấp nháy khi thu nhỏ. Thay đổi sắc độ viên ngói, tường và đá theo ô.
- Dùng UV riêng cho kính cửa chữ nhật, mô phỏng vệt sáng và chuyển sang đèn ấm. Tính màu viền sau bước nén dải sáng để nét trên bậu cửa sáng vẫn nhìn rõ.

So sánh cùng camera 960 × 720 ở [mặt tiền trước](images/detail-light-before.png), [sau](images/detail-light-after.png), [mái trước](images/roof-light-before.png), [sau](images/roof-detail.png). Xem [toàn cảnh](images/bay-day.png) và [ban đêm](images/bay-night.png). Chạy tests/browser/macro.cjs với đối số light-after và tests/browser/visual.cjs khi Vite chạy ở cổng 5173 và Node tìm thấy Playwright.

### Ghi chú ưu tiên trước khi thực hiện đợt 2

1. Dựng thử hốc cửa có cạnh trong trên một mặt nhà, kiểm tra góc xiên, tường méo và nhà ghép. Chỉ nhân rộng khi không còn khe xuyên tường hoặc chồng mặt. Dùng lại dữ liệu vị trí ô cửa để đồng bộ bậu, rèm và chậu hoa.
2. Thử ánh sáng che khuất từ các nhà đối diện qua khoảng sân rộng hơn một ô. Đo lại chi phí cập nhật khi xây và tháo tháp, kiểm tra bóng ở sát rìa camera.
3. Kiểm tra chuyển động trên máy Retina và điện thoại thật. Mức Ultra giới hạn 5,4 triệu pixel, thấp hơn 8,29 triệu pixel của 3840 × 2160. Đo thời gian GPU, bộ nhớ và độ rung của viền khi lia máy trước khi nâng trần. Chỉ thử chuyển công nghệ nếu có nút thắt đo được ở cùng kích thước khung hình và cùng cảnh.

## Hồ sơ đánh giá ban đầu

Phần sau ghi lại hiện trạng trước các đợt nâng cấp, một số hạng mục đã thay đổi.


Đã xem [sáu ảnh chính thức](https://www.townscapergame.com/), mở và phóng gần [demo Raw Fury](https://rawfury.com/playtownscaper/), đối chiếu với Vịnh Mây ở 1280 × 720 và hai ảnh [ngày](images/vinh-may.png), [đêm](images/vinh-may-night.png). Hai cảnh có số nhà khác nhau. So sánh tỷ lệ từng mặt nhà, độ rõ của vật liệu và diện tích giao diện, không suy ra thông số camera hoặc thuật toán từ ảnh.

[Phân tích của Game Developer](https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making) và [phỏng vấn trên MCV](https://mcvuk.com/business-news/when-we-made-townscaper/) giải thích vai trò của lưới và kiến trúc sinh theo ngữ cảnh. Các giải pháp Three.js dưới đây là đề xuất cho dự án này.

## Chẩn đoán theo mức ảnh hưởng

| Khu vực | Bằng chứng trong Vịnh Mây | Hệ quả |
|---|---|---|
| Ghép khối | town.ts uốn lưới vuông 14 × 14 nhưng mỗi ô vẫn có bốn láng giềng. cells.ts chọn hướng mái theo mặt tiền rồi mới xét nối hai đầu. Mỗi phòng hở đáy sinh bốn cột. | Dãy dài có mái và cột lặp, góc rẽ thiếu chuyển tiếp. Đổi hướng mặt tiền có thể làm đổi cả mái. |
| Tỷ lệ | pieces.ts dùng cùng một cửa vòm ở hầu hết các mặt. Cả khung rộng 0,802 trên mặt 3,2. Hai khung đã chiếm 50% bề ngang trước khi tính bậu. | Viền trắng tranh sự chú ý với màu tường. Lặp lại ở mọi tầng khiến công trình khó phân biệt công năng. |
| Vật liệu | kit.ts xoá UV và normal, gom phần đặc vào một vật liệu phẳng. Mái gần như một màu, tường chủ yếu chuyển sáng từ dưới lên. | Khi phóng gần, mái dài thành mảng trống. Tường, kè và sân thiếu dấu hiệu để cảm nhận kích thước. |
| Bờ nước | Mặt kè chỉ cao khoảng 0,73 so với tầng trệt 2,55. Sóng chỉ đổi màu theo vị trí và thời gian, không lấy thông tin từ bờ. | Biển thiếu dấu vết của công trình phía trên. Đảo trông như tấm đế mỏng. |
| Ánh sáng | finish.ts dùng chênh lệch độ sâu cho cả viền và bóng khe. main.ts dùng tối đa 14 đèn điểm theo khoảng cách đến tâm nhìn. | Góc gấp liền mặt dễ mất nét. Cần kiểm tra quầng tối khi di chuyển và đèn bật tắt đột ngột khi đổi tâm. |
| UI | Bản demo để màu ở rìa và thu tuỳ chọn vào một nút. Vịnh Mây có hai thanh trắng cùng hướng dẫn, che chân cột ở cảnh đang lưu. | Nút phụ có độ nổi gần bằng công trình, nhất là trên điện thoại. |

## Lộ trình và điều kiện chuyển bước

### 0. Cố định phép so sánh · chi phí thấp

- Tạo bộ cảnh bằng Town.encode() và dùng chế độ xem thử không ghi vào localStorage. Cố định thời gian sóng, trạng thái đèn, kích thước, camera và seed.
- Gồm nhà đơn sát biển, dãy 5 ô, góc L và chữ T, sân kín, cầu ba nhịp, nhà nhô trên nước, tháp, bản đồ dày. Giữ thêm bản lưu có dãy nhà vươn dài hiện tại làm ca hồi quy.
- Chụp gần, vừa, xa theo cùng chiều cao một tầng trên ảnh. Lưu ảnh bật và ẩn UI. Đo thời gian khung hình trung vị và p95, số lệnh vẽ, tam giác, thời gian dựng lại sau mỗi lần đặt trên thiết bị ghi rõ cấu hình.
- Đạt khi phát lại cùng cấu hình cho cùng hình và dữ liệu người chơi không đổi.

### 1. Làm một cụm mẫu hoàn chỉnh · tác động cao, chi phí vừa

Dùng một cụm chữ L có nhà cao thấp, sân, mép nước và một nhịp cầu. Thử từng thay đổi độc lập để biết phần nào đáng giữ.

- **Camera và UI** — So sánh góc nhìn hiện tại 32° với 20–24° và trực giao ở cùng kích thước công trình. Điều chỉnh khoảng cách theo biên công trình khi mở bản lưu, không tự giật máy khi xây. Giữ chọn màu và hoàn tác dễ thấy, thu lệnh phụ vào menu, để hướng dẫn tự ẩn. Bổ sung chế độ ẩn UI và nhãn trợ năng cho biểu tượng.
- **Tỷ lệ** — Thử cửa sổ rộng 15–19% mặt nhà tính cả khung. Dùng cửa vuông nhỏ cho tầng trên, vòm ở lối vào, tạo hốc có chiều sâu ở góc xiên. Dành một số mặt bên cho tường đặc. Tách màu diềm khỏi màu mái.
- **Kè** — Thử hai mức cao kè, chân loe, thân đá, gờ đỉnh, góc vát và đường ướt. Cập nhật đồng thời mặt nước, chân trụ, hình bắt chuột và vùng xem trước khi đặt.
- **Nước** — Thử dải sáng theo khoảng cách đến bờ và phản chiếu nhòe giảm dần. Bản nhẹ dùng mặt nạ bờ và sắc độ gần bến. Bản cao thử camera phản chiếu ở nửa độ phân giải mỗi chiều, loại mặt nước, con trỏ và UI khỏi lượt vẽ. So sánh chi phí trước khi chọn.

Đạt khi ảnh thu còn 320 px vẫn thấy rõ lối vào, cầu, mép đảo, khối chính. Khi phóng gần không có khe sáng giữa kè, dải nước cắt qua cầu hoặc cửa nổi khỏi tường. Chốt bộ tỷ lệ và màu trước khi nhân rộng.

### 2. Dựng kiến trúc theo cụm · tác động cao nhất, chi phí cao

- Tách bước phân tích láng giềng khỏi buildCell. Mỗi tầng lập bản đồ cạnh lộ, góc lồi/lõm, chênh cao, khoảng vượt và mặt tiếp nước. Giữ cấu trúc lưu của Town.
- Chia dãy theo chiều cao, hướng chính và điểm rẽ. Sinh sống mái chung, đầu hồi, mái hông, giao mái chữ L/T và chỗ kết thúc sát tường cao. Mặt tiền được chọn độc lập. Không sinh tường khuất hoặc hai diềm trùng mặt.
- Với nhà trên cao, gộp các chân trụ cùng vị trí theo đỉnh lưới. Xác định hai đầu chịu lực, dùng vòm cho nhịp ngắn và trụ có giằng cho nhịp dài. Chừa lối thuyền dưới cầu. Tháp chỉ nhận điểm nhấn khi cả cụm phù hợp.
- Thay phạm vi cập nhật cố định hai ô trong sync bằng tập cụm cũ và mới bị ảnh hưởng. Khi xoá giữa dãy, cập nhật cả hai phần tách ra. Dùng chung đỉnh biên giữa các mảnh và kiểm tra hình bắt chuột của mái mới.
- Chỉ thử lưới có số láng giềng thay đổi nếu thử nghiệm trên lưới hiện tại vẫn quá đều. Đây là dự án riêng vì ảnh hưởng chọn ô, mã lưu và hoàn tác.

Đạt khi xoay 360° quanh L/T, dãy dài và nhà vượt kênh không thấy mái xuyên nhau, trụ đôi hay khe hở. Xây rồi hoàn tác khôi phục đúng hình. Đổi một phòng không làm đổi cửa ở cụm xa.

### 3. Vật liệu, nét và ánh sáng · chi phí vừa đến cao

- kit.ts cần giữ toạ độ bề mặt trước khi uốn lưới và mã vật liệu trên mọi geometry được gộp. Tạo UV cho mái tam giác tự dựng, cấp giá trị mặc định cho mảnh khác. Dùng pháp tuyến sau biến dạng để tính sáng.
- Tạo hoa văn riêng theo tỷ lệ thế giới cho vữa, phiến mái, đá kè, sàn và lá. Đổi sắc độ nhẹ theo mảng, giữ vân liên tục qua cạnh ghép. Làm mờ chi tiết nhỏ bằng mipmap hoặc fwidth khi thu xa.
- So sánh viền theo độ sâu hiện tại với viền bổ sung từ pháp tuyến ở góc lớn. Ưu tiên đường bao ngoài, giảm nét nội bộ. Thêm bóng tiếp xúc ổn định theo hình học ở chân tường, dưới mái và trong hốc. Kiểm tra khi tắt riêng từng hiệu ứng.
- Cân bằng nắng ấm, bóng mát và ánh hắt từ biển. Ban đêm ưu tiên cửa sổ phát sáng, hạn chế đốm sáng cháy trên tường, nội suy đèn khi đổi tâm. Thử dải màu trời và biển dịu dần về xa.
- Thêm chi tiết theo điều kiện như bậc xuống bến, ghế ở sân rộng, phao cạnh cầu, cây ở góc kín gió. Dùng seed cố định theo vị trí. Giảm chi tiết theo khoảng cách.

Đạt khi đọc được chất liệu ở gần, không nhấp nháy khi kéo camera, góc khuất có chiều sâu mà màu tường còn rõ cả ngày và đêm.

### 4. Kiểm thử và phát hành · chi phí vừa

- Kiểm tra 390 × 844, 1280 × 720 và 1920 × 1080. Đảm bảo chọn màu, xoay, phóng, xây, dỡ, chia sẻ, đọc link cũ và hoàn tác hoạt động. Mục tiêu vùng bấm cảm ứng ít nhất 44 × 44 CSS px.
- Mục tiêu ban đầu cho p95 khi xoay là 16,7 ms trên máy tính và 33,3 ms trên điện thoại thử nghiệm. Đây là ngân sách đề xuất, chưa có kết quả đo. Nếu vượt, giảm độ phân giải phản chiếu, số đèn và mẫu bóng trước khi giảm độ rõ hình khối.
- Đo riêng thời gian dựng hình sau chỉnh sửa. Kiểm tra bộ nhớ sau 100 chu kỳ xây/dỡ. Mỗi thay đổi lớn có công tắc so sánh và ảnh trước/sau trên cùng cảnh. Chỉ bật mặc định khi qua cả kiểm tra thẩm mỹ, hiệu năng và dữ liệu.

**Mốc bàn giao đầu tiên** là một cụm mẫu chạy thật với hai phương án camera, cửa và kè, kèm ảnh ba mức zoom, ảnh đêm, giao diện thu gọn và bảng chi phí GPU/CPU nếu thiết bị hỗ trợ đo. Sau đó mới mở rộng quy tắc cho toàn bản đồ.
