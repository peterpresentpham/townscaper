# Vịnh Mây · Tài liệu kỹ thuật

Dành cho người sửa code: chạy game, tìm đúng file cần sửa, tránh những lỗi đã gặp. Việc sắp làm nằm trong [lộ trình](LO-TRINH.md) và [kế hoạch dùng Blender](BLENDER.md), cách đo hiệu năng nằm trong [tests/README.md](../tests/README.md).

- [Chạy trên máy](#chạy-trên-máy)
- [Cấu hình](#cấu-hình)
- [Điều khiển](#điều-khiển)
- [Bản lưu và mã phố](#bản-lưu-và-mã-phố)
- [Từ cú nhấp đến khung hình](#từ-cú-nhấp-đến-khung-hình)
- [Cần sửa gì thì mở file nào](#cần-sửa-gì-thì-mở-file-nào): [luật và lưới](#luật-và-lưới), [công trình](#công-trình), [vật liệu và hậu kỳ](#vật-liệu-và-hậu-kỳ), [tốc độ](#tốc-độ), [trời và thời tiết](#trời-và-thời-tiết), [biển](#biển), [cây, thuyền, chim](#cây-thuyền-chim), [đường tàu](#đường-tàu), [âm thanh](#âm-thanh), [giao diện](#giao-diện), [trang tổng hợp](#trang-tổng-hợp)
- [Năm chỗ dễ gây lỗi](#năm-chỗ-dễ-gây-lỗi)
- [Kiểm thử](#kiểm-thử)
- [Phát hành](#phát-hành)

## Chạy trên máy

Cần Node.js 22.18 trở lên (hoặc từ 24), trình duyệt có WebGL 2, và Google Chrome để chạy bài thử trình duyệt.

```sh
npm ci
npm run dev
```

Game chạy ở cổng 3002, đặt trong [vite.config.ts](../vite.config.ts). Cổng đang bận thì máy chủ báo lỗi, không tự nhảy sang cổng khác.

| Địa chỉ | Dùng để |
| --- | --- |
| [Trang chính](http://localhost:3002/) | Chơi với bản lưu của trình duyệt |
| [`?sample`](http://localhost:3002/?sample) | Trang thử: không đọc, không ghi đè phố đang chơi. Luôn là ban ngày, trời quang |
| [`gallery.html`](http://localhost:3002/gallery.html) | Trang tổng hợp: xem từng món đồ hoạ, nghe từng âm thanh |

Thêm vào sau `?sample`:

| Tham số | Kết quả |
| --- | --- |
| `hour=17.5` | Đứng yên ở một giờ |
| `weather=rain` | Một kiểu thời tiết: `clear`, `cloudy`, `rain`, `sunshower`, `storm`, `fog`, `snow` |
| `event=aurora` | Cảnh hiếm ban đêm: `aurora` là cực quang, `meteors` là mưa sao băng. Dùng cùng `hour=22` |
| `sky=banks` | Một kiểu trời quang: `open`, `puffs`, `heaps`, `towers`, `rags`, `banks`, `fleecy`, `rippled`, `brushed`, `mixed` |
| `news=aurora` | Hiện thanh báo sắp có cảnh hiếm: `aurora`, `meteors`, `rainbow`, `galaxy`, `snow`, `storm` |
| `galaxy` | Đêm có dải Ngân Hà. Không có tham số này thì trang thử không bao giờ hiện |
| `varied` | Mây, sao và Ngân Hà ngẫu nhiên như trong game. Bình thường trang thử giữ một bầu trời để so ảnh |
| `profile` | Bật bộ đo. Chỉ có ở bản phát triển và bản đo |
| `pose=x,y,z,tx,ty,tz` | Đặt camera và điểm nhìn, cần `profile` |

Hai góc soi mặt tiền: [cửa sổ và ban công góc 45°](http://localhost:3002/?sample=detail&profile&pose=-0.664,3.6,8.6808,-3.9625,3.6,5.7687#6.f-gBABECCCA), [bậu hoa](http://localhost:3002/?sample=detail&profile&pose=3.5564,3.6,7.8679,-0.2271,3.6,4.5991#6.f_gBABECDDA).

## Cấu hình

Chép `.env-example` thành `.env` rồi sửa. Đổi xong phải khởi động lại máy chủ hoặc build lại. Trên Vercel, đặt trong phần Environment Variables. Phần đọc các biến này nằm ở [config.ts](../src/core/config.ts).

| Biến | Mặc định | Giới hạn |
| --- | --- | --- |
| `VITE_MAP_SIZE` | 24, tức 24 × 24 ô | Số chẵn từ 14 đến 24. Số lẻ được làm tròn |
| `VITE_MAX_FLOORS` | 15 | Từ 1 đến 15. Nhà đã xây cao hơn vẫn mở được, chỉ không xây thêm lên |
| `VITE_DAY_MINUTES` | 10 | Số phút thật của một ngày đêm, từ 1 đến 1440 |

Đặt vượt giới hạn thì game dùng mức gần nhất còn cho phép.

## Điều khiển

| Thao tác | Cách làm |
| --- | --- |
| Chọn công cụ | 1 xây nhà, 2 lát bến, 3 mở kênh, 4 dỡ bỏ |
| Xây, dỡ | Bấm trái để xây, bấm phải để dỡ |
| Lát bến, mở kênh | Kéo trái để tô, kéo phải để xoay, kéo chuột giữa để dời |
| Nhìn quanh khi xây nhà | R đổi giữa **Xoay** (mặc định) và **Dời**. Kéo trái làm việc đang chọn, kéo phải hoặc Shift + kéo trái làm việc còn lại, kéo chuột giữa luôn là dời |
| Dời | Nắm tường thì đi lên xuống. Nắm mái, đất hoặc biển thì đi ngang. WASD dời ngang, Q/E hạ hoặc nâng |
| Phóng to | Cuộn, phóng tới chỗ con trỏ. Shift + bấm trái để đổi tâm nhìn |
| Camera | B sát biển, Home toàn cảnh, F tự do. Khi tự do: WASD di chuyển, Q/E hạ hoặc nâng, bấm sân để đến |
| Cảm ứng | Chạm để xây hoặc dỡ. Giữ 0,3 giây để ngắm: hiện khung ô sắp xây và kính lúp, trượt để chỉnh, nhấc tay để đặt, thêm ngón thứ hai để bỏ. Một ngón làm việc đang chọn, hai ngón làm việc còn lại, chụm để phóng. Khi tô: hai ngón để dời. Khi tự do: kéo để nhìn, hai ngón để di chuyển |
| Hoàn tác, làm lại | Ctrl hoặc Cmd + Z, thêm Shift để làm lại |
| Chơi bằng bàn phím | Mũi tên chọn ô, Enter hoặc phím cách dùng công cụ, Delete dỡ. Shift + mũi tên để xoay, + và − để phóng. Chỉ khi không có nút nào đang được chọn |
| Tàu tới | Thanh báo hiện ở trên: **Ngắm tàu** đưa camera xuống sát nước, **Lên tàu** (hoặc bấm thẳng vào tàu) để ngồi bên cửa sổ, kéo để nhìn quanh |
| Sắp có cảnh hiếm | Thanh báo hiện ở trên khoảng 25 giây trước cực quang, mưa sao băng, cầu vồng, dải Ngân Hà, tuyết và giông. **Ngắm** đưa camera xuống sát nước, quay về phía có cảnh đó, đứng chếch cạnh phố để nhà chỉ ở mép khung hình |
| Đóng, thoát | Esc, mỗi lần một lớp: thẻ ảnh, menu, bảng màu, chế độ ẩn giao diện, chuyến tàu, camera tự do |
| Chụp ảnh | P. Ảnh JPEG đúng khung đang hiện, không có nút hay con trỏ |
| Quay video | V để bắt đầu và dừng, tối đa 2 phút, cạnh dài tối đa 1920 px, có tiếng của game |
| Ẩn giao diện | H. Vẫn xây được khi giao diện đang ẩn |
| Menu Tuỳ chọn | Thời tiết, đồ hoạ Ultra, Chuyển động, Âm thanh, Nhạc nền, kiểu lưới, ngôn ngữ, chép link, xoá trắng (hoàn tác được) |

- **Ngày đêm** tự chạy và không có nút chỉnh tay, tính cả lúc tab bị ẩn. Lần đầu mở là 8 giờ sáng, các lần sau chạy tiếp từ giờ cũ.
- **Tắt Chuyển động** thì mọi thứ đứng yên, kể cả trời, chim và tàu, nhưng vẫn xoay và xây được.
- **Âm thanh** chỉ phát sau cú bấm hoặc phím đầu tiên, vì trình duyệt không cho phát sớm hơn. Tab bị ẩn thì im.
- **Ngôn ngữ** theo trình duyệt: có tiếng Việt thì dùng tiếng Việt, còn lại dùng tiếng Anh. Thêm `?lang=vi` hoặc `?lang=en` vào link để chọn sẵn: game ghi nhớ rồi bỏ phần đó khỏi địa chỉ.

## Bản lưu và mã phố

Phố lưu trong máy, thanh địa chỉ không mang mã. Nút **Chép link** mới tạo link có mã sau dấu `#`; mở link đó xong game bỏ mã khỏi địa chỉ. Trang thử `?sample`, hay trình duyệt chặn lưu trữ, thì mã vẫn nằm trên địa chỉ.

Khi mở, game thử lần lượt: mã trong URL, phố lưu trong máy, phố khởi đầu (`STARTER` trong [town.ts](../src/core/town.ts)).

| Khoá trong `localStorage` | Lưu gì |
| --- | --- |
| `vinh-may` | Phố đang chơi |
| `vinh-may-truoc` | Phố đã lưu mà bản hiện tại không đọc được |
| `bay-hour` | Giờ trong game |
| `bay-weather` | Thời tiết của ngày đang chơi |
| `bay-ultra`, `bay-sound`, `bay-music` | Đồ hoạ Ultra, âm thanh, nhạc nền |
| `bay-drag`, `bay-language` | Xoay hay dời, ngôn ngữ đã chọn |

- **Mở mã của người khác ở trang chính có thể ghi đè phố đang chơi.** Chép link phố của mình trước, hoặc xem bằng `/?sample#MÃ_PHỐ`.
- Mã bắt đầu bằng `6.` là lưới bất quy tắc, `5.` là lưới cong nhẹ. Mã chỉ ghi khung chữ nhật quanh phần đã xây, tính từ giữa bản đồ, nên đổi cỡ bản đồ vẫn mở được nếu phố còn vừa. Chi tiết ở [code.ts](../src/core/code.ts).
- Dự án đang phát triển nên **không giữ tương thích với mã đời trước**.
- `localhost` và `127.0.0.1` có vùng lưu riêng, nên cùng một máy có thể thấy hai phố khác nhau.

## Từ cú nhấp đến khung hình

Các bước này nối với nhau trong [main.ts](../src/main.ts).

1. `pick()` tìm ô và tầng bằng các khối dò chuột vô hình.
2. `Town` áp dụng luật xây.
3. `sync()` tìm các ô bị ảnh hưởng rồi gọi `buildView()` cho từng ô.
4. `buildCell()` dựng kiến trúc, `Kit` đặt hình vào ô méo rồi gộp lại.
5. `finish()` chốt lịch sử và lưu mã phố khi thao tác kết thúc.
6. Mỗi khung hình: cập nhật chuyển động và ánh sáng, vẽ ảnh soi bóng dưới nước, vẽ cảnh chính, rồi hậu kỳ.

## Cần sửa gì thì mở file nào

### Luật và lưới

| Phần | File |
| --- | --- |
| Luật xây, hoàn tác, phố khởi đầu | [town.ts](../src/core/town.ts) |
| Lưới, vị trí ô, `hash()` | [grid.ts](../src/core/grid.ts) |
| Mã phố | [code.ts](../src/core/code.ts) |
| Chỗ đặt cột chống | [supports.ts](../src/core/supports.ts) |
| Viền mép bản đồ | [boundary.ts](../src/render/boundary.ts) |

- Tìm hàng xóm bằng `near()` và `hasAt()`, không cộng trừ chỉ số. Đổi toạ độ bằng `cellAt()`, `cellX()`, `cellZ()`, tính từ giữa bản đồ.
- `squareUp()` kéo các ô của lưới bất quy tắc về gần vuông. Phố vẫn cong quanh những cặp ô bị xoay cạnh chung.

### Công trình

| Phần | File |
| --- | --- |
| Dựng một ô: tầng, sân, bến | [cells.ts](../src/building/cells.ts) |
| Tường, góc vát | [walls.ts](../src/building/walls.ts) |
| Mái | [architecture.ts](../src/building/architecture.ts) |
| Nóc tháp: chuông, đồng hồ, vòm, chóp nhọn, hải đăng, vườn, sân thượng | [towers.ts](../src/building/towers.ts) |
| Kim đồng hồ trên tháp, chạy theo giờ trong game | [clocks.ts](../src/building/clocks.ts) |
| Bố cục cửa | [facadeLayout.ts](../src/building/facadeLayout.ts) |
| Hốc cửa, cửa sổ | [openings.ts](../src/building/openings.ts) |
| Ban công, bồn hoa, lan can | [facades.ts](../src/building/facades.ts), [pieces.ts](../src/building/pieces.ts) |
| Chi tiết khi zoom gần | [facadeDetail.ts](../src/building/facadeDetail.ts) |
| Màu cửa và cánh chớp | [paint.ts](../src/building/paint.ts) |
| Dây phơi, dây leo, cột đèn, bảng hiệu, cọc buộc thuyền | [life.ts](../src/building/life.ts) |
| Đáy nhà treo, cột chống | [underside.ts](../src/building/underside.ts), [piers.ts](../src/building/piers.ts) |

- **Tường:** cửa và phụ kiện dựng bằng `Kit.on()` theo kích thước thật của từng mặt tường, nên không bị kéo dãn theo ô. Phụ kiện không được vượt mép tường. Góc chỉ vát khi không chạm nhà nào cùng tầng.
- **Cửa:** lỗ tường, khung và phụ kiện dùng chung một bố cục. Tường hẹp có một cửa ở giữa, hai cửa chỉ xuất hiện khi đủ chỗ. Kính lùi vào 14% chiều rộng cửa. Rèm và đồ trên bậu do shader vẽ, không có nội thất.
- **Mái:** độ chìa tính theo đơn vị ô, nhờ vậy mái hai nhà cạnh nhau gặp đúng một điểm.
- **Nhà treo:** `supports` chọn chỗ đặt cột và cặp cột được giằng với nhau. `underside` dựng sàn, đà gỗ, dầm thép hoặc vòm gạch: khe một ô sát nhà bên là vòm (`isArched`), khe dài hơn là dầm. `piers` dựng cột, giằng, thang, bệ đá. Đổi độ cao đầu cột ở `postTop()`.

### Vật liệu và hậu kỳ

| Phần | File |
| --- | --- |
| Bộ dựng hình | [kit.ts](../src/render/kit.ts), [piece.ts](../src/render/piece.ts), [pack.ts](../src/render/pack.ts), [weld.ts](../src/render/weld.ts) |
| Vật liệu nhà | [surfaces.ts](../src/render/surfaces.ts), [surfaceShader.ts](../src/render/surfaceShader.ts) |
| Tường cũ, kè ngâm nước | [aging.ts](../src/render/aging.ts), [stains.ts](../src/render/stains.ts) (vệt nước dưới bậu cửa) |
| Trong ô cửa sổ, màu đèn | [windows.ts](../src/render/windows.ts) |
| Vùng bóng đổ | [shadowFocus.ts](../src/render/shadowFocus.ts) |
| Nét viền, chỉnh màu, ghép ảnh cuối | [finish.ts](../src/render/finish.ts) |
| Bóng ở khe | [creases.ts](../src/render/creases.ts) |
| Ánh sáng dội giữa tường, đường và biển | [bounce/](../src/render/bounce/) |
| Bóng dưới chân ghế, chậu, cột đèn và chim đã đáp | [contact.ts](../src/render/contact.ts) |
| Quầng sáng, nắng tràn mép nhà | [bloom.ts](../src/render/bloom.ts), [sunShafts.ts](../src/render/sunShafts.ts) |

- **Dấu vết thời gian** (vữa loang, chân tường ẩm, gạch lộ, rêu và hà ở kè) chỉ hiện khi nhìn gần, `closeTo()` làm chúng nhạt hết ở xa. Từ góc toàn cảnh, màu tường phải như sơn sạch, lệch không quá 5%.
- Mỗi nhà có một số riêng, ghi trong phần lẻ của mã bề mặt `Lime` (`HOUSE_SPAN`). Khoảng một phần tư số nhà có gạch lộ (`WORN`).
- **Vũng nước:** `puddleAt()` quyết định chỗ đọng nước, cả `puddles` lẫn `puddleGlow` đều gọi nó. Vũng là một lớp riêng phủ lên mặt đường, đừng gộp vào vật liệu phố: đã đo, gộp vào thì mọi bức tường đều chậm, cả ngày khô, thêm 10 đến 20 ms mỗi khung. Nhà trong vũng được dò trong lưới ô thô của ánh sáng dội (`townMap`), còn cửa sổ và đèn là hình lật ngược dưới mặt đường.
- **Cửa sổ:** rèm, đồ trên bậu và người đi qua đều suy ra từ số riêng của ô cửa. Màu đèn chỉ có một chỗ tính là `lampColour()`, để vệt sáng dưới đất luôn cùng màu với ô cửa.
- Sắt, cửa và cánh chớp bóng hơn tường, nhận ra theo mã màu trong `GLOSSY`. Thuộc tính `pattern` phải còn sau bước gộp hình.
- Thứ đứng trên mặt đất thì gọi `Kit.stands()` để có bóng ở chân. Chim cũng dùng lớp này, nên chim đáp hay bay không phải vẽ lại bóng của cả phố.
- **Lớp sáng, lớp tối phủ lên cảnh** (đèn pha, ánh cửa sổ, bóng ở chân) giữ nguyên alpha của ảnh. Trong shader, `pow()` của số âm ra điểm hỏng và `finish` vẽ thành vệt chấm đen, nên chặn dưới bằng `max(0., …)`.
- Màn hình dưới 1,5 điểm ảnh mỗi px được khử răng cưa 4 mẫu, màn dày hơn dùng 2 mẫu.
- Khoá của mẫu hình dùng lại phải gồm mọi biến thể làm đổi hình.
- **Alpha của ảnh chính có nghĩa riêng:** nước bắn, bóng người và đoàn tàu ở xa trong sương ghi alpha thấp để `finish` làm mờ nét viền ở đó. Ảnh soi bóng cũng đọc alpha là "chỗ này có hình", nên thứ gì hạ alpha phải được trộn màu thật (`CustomBlending`), không chỉ ghi alpha. Vật liệu mới không được để alpha dưới 1 nếu không có ý này.
- Đèn hoặc hình đổi thì phải báo vẽ lại bóng đổ (`shadowMap.needsUpdate`).

#### Ánh sáng dội

Thay cho lớp sáng trời đều của Three.js trên nhà, cây và thuyền. Phố được chép thô vào lưới ô 0,8 đơn vị, một worker tính ánh sáng tới từng ô, shader chỉ tra bảng.

| Bước | File | Khi nào chạy |
| --- | --- | --- |
| Chép hình của từng ô phố vào lưới | [voxels.ts](../src/render/bounce/voxels.ts) | Ô đó đổi |
| Tách lòng nhà, dò tia | [field.ts](../src/render/bounce/field.ts) | Phố đổi, chỉ dò lại tia đi qua chỗ đổi |
| Tính ánh sáng | [relight.ts](../src/render/bounce/relight.ts) | Phố đổi, mặt trời đi 3° hoặc màu nắng đổi |
| Gọi worker, chuyển dần sang kết quả mới | [bounce.ts](../src/render/bounce/bounce.ts) | Mỗi khung hình |
| Tra bảng | [shader.ts](../src/render/bounce/shader.ts) | Mỗi điểm ảnh |

- Chỗ trống trải phải ra đúng ánh sáng cũ, để biển, tàu và nhà đứng riêng không đổi màu. Bài thử `bounce.mjs` giữ điều này.
- Ít nắng thì trả lại một phần độ sáng (`LIFT`). Bỏ đi thì hoàng hôn, đêm và lúc mưa bị xỉn.
- Ô nhà mới dựng phải gọi `bounce.place()`.
- Nhiều máy chỉ cho một shader dùng 16 ảnh. Vì vậy ba phần của bảng xếp chồng trong một ảnh, thay vì mỗi phần một ảnh.

### Tốc độ

| Phần | File |
| --- | --- |
| Nhịp khung hình đều | [pace.ts](../src/render/pace.ts) |
| Giảm nhịp khi không ai chơi | [ease.ts](../src/render/ease.ts) |
| Ngừng vẽ khi cảnh đứng yên | [rest.ts](../src/render/rest.ts) |
| Tìm vùng toàn nước hay toàn trời | [calm.ts](../src/render/calm.ts) |
| Bỏ qua đèn đang tắt | [thriftyLight.ts](../src/render/thriftyLight.ts) |
| Bộ đo | [profiler.ts](../src/render/profiler.ts) |

- **Dựng nhà:** `k.box` và `k.rod` nhanh hơn hẳn `k.add`. `pack` ghép các mảnh của một ô và bỏ đỉnh trùng.
- **Nhà không mang hướng mặt (`normal`).** Nhờ vậy các mặt của một cái hộp dùng chung đỉnh. Shader tự tính hướng mặt, còn [flatShadow.ts](../src/render/flatShadow.ts) lo phần dời bóng đổ. Thêm lại `normal` vào nhà thì số đỉnh tăng gấp ba và bóng bị dời hai lần.
- **Nhịp:** card đồ hoạ không kịp tần số màn hình thì `pace` vẽ cách một nhịp cho đều, rồi thử lại khi card rảnh. Trang có `profile` không qua `pace`.
- **Đỡ nóng máy:** `ease` cho 60 hình/giây khi đang chơi, chỉ lúc góc nhìn chuyển động mới theo hết tần số màn hình. Sau 20 giây không chạm, hoặc đang ở cửa sổ khác, thì xuống 30. Sau 3 phút xuống 15. Đi tàu, có tàu, có cảnh hiếm đang chuyển động (trừ dải Ngân Hà) hay đang quay video thì vẫn giữ 60. Đo trên M1 Pro, cửa sổ 1512 × 860, cả máy: 60 hình/giây tốn 32,8 W, 15 hình/giây 20,4 W, ngừng vẽ 17,3 W. Thứ gì mới cần mượt khi không ai chạm thì thêm vào `special` trong `main.ts`.
- **Đứng yên:** tắt Chuyển động và không ai chạm vào thì `rest` ngừng vẽ. Thứ gì đổi hình mà không qua chuột, phím hay camera thì phải gọi `rest.wake()`.
- **Shader:** mọi shader được gửi đi dựng song song lúc mở trang, dựng xong hết mới vẽ khung hình đầu ([prepare.ts](../src/render/prepare.ts)). Dùng tới một shader chưa xong thì cả trang đứng chờ nó. Vật trong cảnh do `draw.warm()` lo, vật thêm vào sau phải đưa vào `extras`. Lượt vẽ phủ cả ảnh thì tạo bằng `screenPass()`, thứ chỉ vẽ một lần lúc mở trang thì bọc trong `whenReady()`. Đừng bật tắt `visible` của đèn, vì số đèn đổi thì mọi shader phải dựng lại.
- **Chia nhỏ việc nặng:** lượt vẽ nặng lặp nhiều lần trong một khung hình thì gọi `breathe()` sau mỗi lần. Card điện thoại bỏ dở một khối việc quá dài mà không báo lỗi. Các ảnh ghi cùng lúc bị trống theo, làm nhà đen, mất nắng và biển loang từng mảng (gặp trên Samsung Xclipse 530). Máy tính không bị nên phải thử trên điện thoại thật.
- **Bóng ở khe:** `creases` chỉ tính cho một phần tư số điểm, `finish` trải ra theo từng mặt, ở mép thì tính đủ.
- **Nâng cấp Three.js:** `thriftyLight` sửa một đoạn shader của thư viện. Đoạn đó đổi thì nó báo lỗi ngay.

### Trời và thời tiết

| Phần | File |
| --- | --- |
| Giờ, vị trí mặt trời và mặt trăng | [daylight.ts](../src/environment/daylight.ts) |
| Thời tiết, mưa và tuyết rơi | [weather.ts](../src/environment/weather.ts), [precipitation.ts](../src/environment/precipitation.ts) |
| Xác suất và lịch thời tiết của mỗi ngày | [forecast.ts](../src/environment/forecast.ts) |
| Đèn, sương và màu theo giờ và thời tiết | [lighting.ts](../src/environment/lighting.ts) |
| Bầu trời, màu trời | [sky.ts](../src/environment/sky.ts), [skyColour.ts](../src/environment/skyColour.ts) |
| Trời mỗi ngày một khác | [skyMood.ts](../src/environment/skyMood.ts) |
| **Gió chung**: hướng, sức gió, từng cơn | [wind.ts](../src/environment/wind.ts) |
| Mây mỏng tầng cao | [highClouds.ts](../src/environment/highClouds.ts) |
| Mây khối | [clouds.ts](../src/environment/clouds.ts), [cloudMap.ts](../src/environment/cloudMap.ts) (bản đồ mây), [cloudWindow.ts](../src/environment/cloudWindow.ts) (ảnh nét của vùng đang nhìn), [cloudShape.ts](../src/environment/cloudShape.ts), [cloudNoise.ts](../src/environment/cloudNoise.ts) |
| Tia nắng qua khe mây | [skyRays.ts](../src/environment/skyRays.ts) |
| Trăng, sao | [nightSky.ts](../src/environment/nightSky.ts), [stars.ts](../src/environment/stars.ts) |
| Sao băng, cực quang | [meteors.ts](../src/environment/meteors.ts), [aurora.ts](../src/environment/aurora.ts) |
| Dải Ngân Hà | [milkyWay.ts](../src/environment/milkyWay.ts), [nightLens.ts](../src/environment/nightLens.ts) |
| Khói bếp, vệt đèn trên nước | [smoke.ts](../src/environment/smoke.ts), [lampGlow.ts](../src/environment/lampGlow.ts) |
| Ánh cửa sổ hắt xuống đường và nước | [windowGlow.ts](../src/environment/windowGlow.ts) |
| Vũng nước trên đường, chỗ nước đọng | [environment/puddles.ts](../src/environment/puddles.ts), [render/puddles.ts](../src/render/puddles.ts) |
| Cửa sổ và đèn soi trong vũng | [puddleGlow.ts](../src/environment/puddleGlow.ts) |
| Nước nhỏ từ mép mái | [drips.ts](../src/environment/drips.ts) |

**Gió**

- Mây, sóng, khói, mưa, lá, dây phơi, buồm và chim đều lấy hướng và sức gió từ `wind.ts`. Đừng đặt hướng riêng ở chỗ khác. Mẫu mây dời ngược hướng gió (`WIND` trong `clouds`), vì đó là hướng tra ảnh.
- `wind.w` là đồng hồ chạy nhanh hơn khi gió mạnh. Nhịp lay động phải tính theo nó, vì nhân thời gian với sức gió thì lá sẽ giật mỗi khi gió đổi.
- `gustAt()` là từng cơn gió lăn qua vịnh, có một bản cho shader và một bản cho code thường. Sửa một bản phải sửa cả hai.

**Mây**

- Mây khối được dò theo tia vào hai loại ảnh. Ảnh cả bầu trời vẽ lại mỗi `SPAN` giây, dùng cho bóng nước, tia nắng và lúc xoay nhanh. Ảnh của riêng vùng đang nhìn (`cloudWindow`) nét hơn và vẽ lại mỗi 1,4 giây. Giữa hai lần vẽ, `cloudsAt()` dời từng cụm theo gió (`WIND`) dựa vào khoảng cách đã nhớ, nên vẽ càng thưa thì thân mây càng bị kéo vệt.
- **Hai loại ảnh mây phải luôn cho thấy cùng một bầu trời, chỉ khác độ nét.** Mỗi ảnh cả vòm trời giữ một trạng thái (`CloudState`: hướng sáng, độ xám, lượng mây), và trên trời luôn là hỗn hợp của hai trạng thái. Ảnh nét vẽ đúng hỗn hợp đó (`mixAt()`, `towards`), không được lấy thời tiết mới nhất. Trước đây nó lấy thời tiết mới hơn, nên khi trời đang chuyển, xoay camera là thấy một đường cắt đứng giữa hai bầu trời rồi mây biến mất.
- Tia dò phải tìm đúng chỗ nó chạm mặt mây (chia đôi khoảng) rồi mới bước ngắn vào trong. Bước dài ở mặt mây thì mây bị cắt lớp, có sọc ngang và sạn, mất hết múi nhỏ.
- Ảnh cả vòm trời được gió dời đi theo khoảng cách ghi trong ảnh. Phải đọc khoảng cách ở bản thu nhỏ (mipmap, `blur` trong `blown`), dời càng xa thì đọc càng mềm. Đọc khoảng cách chính xác thì mép mây gần bị rách răng cưa.
- Khối múi nổi lên nhờ `lit` (mặt nào hướng nắng) và khe tối (`ridge`). Khoảng so độ dốc của `lit` phải dài hơn hai ô lưới của khối vân, nếu không sẽ hiện vân sọc.
- Ảnh cả vòm trời mất hai lượt vẽ mới hiện hết, nên `foresee()` tính trước thời tiết lúc đó. Bản đồ mây chỉ được vẽ lại khi không ảnh nào còn mây của bản đồ cũ (`bare()`).
- **Dáng mây chỉ được phụ thuộc vào chỗ của nó trong gió, không phụ thuộc vào khoảng cách tới người nhìn.** Trước đây trời tự quang ở trên đầu, nên cụm nào trôi lại gần cũng bị gặm thành mẩu vụn.
- `cloudMap` vẽ bản đồ mây nhìn từ trên xuống: mỗi đám là một chùm vòm có cỡ, độ cao và đường viền riêng. Mỗi lần vào game và mỗi đêm là một bản đồ mới. Mây cũ tan và mây mới tụ trong lúc trời tối.
- Đừng đổi cỡ vân nhiễu (`lift/...`) theo vị trí. Toạ độ rất lớn, nên lệch nhẹ là vân vỡ thành bụi. Hãy trộn hai cỡ cố định.
- Trời và sao dùng bản đủ. Biển và cửa kính dùng bản rẻ, vì bản đủ ở đó từng làm bản đồ đầy nhà chậm thêm khoảng 6 ms.
- Trời quang có mười kiểu trong `KINDS` của `skyMood`: gần như không mây, bông nhỏ, đống, tháp, mây rách, dải dẹt, lông cừu, gợn sóng, tơ và pha trộn. Mỗi kiểu ghi lượng mây trên bản đồ (`puffs`, `heaps`, `towers`, `banks`) và bốn loại mây mỏng (`highKinds`). Loại nào không ghi thì không có.
- Mây mỏng vẽ một lần lúc mở game vào một tấm ảnh lặp lại được. Khi hiển thị chỉ tra ảnh, nên gần như không tốn thời gian. Mỗi lần vào game là một tấm khác.
- Mây mềm dùng vân tơ xoắn (`domes.a`) và ít chất hơn (`body`), mây chắc dùng khối tròn. Đây là cách của Nubis trong Horizon Forbidden West. Các khối vân được lấy theo mặt nghiêng (`SLANT`), nên không thấy lặp.
- `curlsAt()` lấy nếp nhỏ trên hai lớp vỏ quanh người nhìn. Lấy đúng ở khoảng cách của mây thì nếp sẽ chạy vòng như đường đồng mức trên bản đồ.
- Bước dò dài hơn chỉ khi còn xa mọi cụm mây (`vacant`, km tới đám gần nhất). Vì vậy bản đồ phải biết đủ các đám ở quanh: `herd()` mà dò thiếu ô thì tia nhảy qua đầu mây và để lại chấm.
- `carved()` trong `sky` khắc nếp nhỏ lúc hiển thị. Bầu trời cong xuống theo khoảng cách (`BEND`) và mỗi cụm có độ cao đáy riêng, nên chân trời không có vạch phẳng.
- Dáng mây nằm ở `shapeAt()`: đường viền và độ cao lấy từ bản đồ, trừ đi các khối tròn trong `domes`. Khối tròn chỉ được khoét vào, không cộng thêm, nếu không sẽ có vụn mây bay quanh. Trời xám là một lớp riêng (`deckAt()`).
- Thời tiết mới kéo tới từ phía gió (`forecast()`), không đổi cả trời cùng lúc. Ở chỗ đang đổi, `firm` làm mây mỏng đi, nên mây tụ lại từ làn mỏng thay vì hiện ra ngay.
- `carved()` chỉ khắc ở mép thật của từng ảnh mây (`solidThen`, `edgeThen`). Khắc sau khi đã trộn hai ảnh thì cụm mây đang hiện dần sẽ nổi vân xoáy khắp thân.
- Kênh `b` của ảnh mây là khoảng cách, không nhân với độ đặc. Khoảng trời trống giữ khoảng cách của cụm mây gần nhất, nếu không mép mây sẽ có bóng đôi khi gió dời ảnh.
- `cloudlight()` là độ sáng trên mây lúc mặt trời đổi chỗ cho mặt trăng. Mặt trời lặn rồi vẫn còn chiếu mây từ dưới lên một lúc.

**Trời đêm**

- Camera nhìn rất hẹp (23°), nên sao và Ngân Hà có ống kính rộng riêng. Mọi thứ thuộc trời sao phải đi qua `throughLens()` và `intoPicture()`. Mây, trăng và sao băng thì không. Ống kính này nhắm một lần lúc trời tối rồi đứng yên. Đừng cho nó đi theo camera: Ngân Hà và sao sẽ dính vào màn hình khi xoay. Sao thường được lặp lại vài vòng quanh trời, còn Ngân Hà chỉ có một.
- Sao không rải đều: `createCrowd()` chia trời thành vùng nhiều sao và khoảng trống, `LEAST` là lượng sao còn lại ở chỗ trống.
- Ngân Hà hiện khoảng một phần ba số đêm, không vắng quá ba đêm liền. Mỗi lần là một dải khác: `another()` chọn hình, `VARIED` trong `nightSky` chọn chỗ đứng và độ nghiêng. Hình mới được vẽ dần vào ban ngày để không gây khựng.

**Cảnh hiếm**

- `tonight()` trong `forecast` bốc thăm mỗi đêm quang: mưa sao băng 5%, cực quang 2% (đêm của ngày lạnh là 10%). Đây là số tự đặt.
- Cực quang chọn hướng một lần lúc bắt đầu rồi đứng yên trên trời, soi xuống biển và nhuộm xanh nhẹ lên phố. Đêm đó Ngân Hà nhường chỗ.
- **Sao băng** theo ảnh chụp cả trận mưa: mỗi vệt là một **cây kim** nhọn hai đầu, rộng nhất quá giữa một chút, cả vệt cùng sáng rồi cùng tắt. Đầu sáng đuôi mờ thì trông như hạt mưa. Phần lớn nhỏ và mờ ngang sao, vài vệt nổi bật, lâu lâu một vệt rất sáng (`BRILLIANT`).
- Mưa sao băng toả ra từ một điểm **trong khung hình** (`RADIANT`): gần điểm đó vệt ngắn, xa thì dài. Rơi song song thì lại giống mưa. Đêm đó mây dạt đi, trời nhiều sao và có Ngân Hà mờ phía sau (`BEHIND`).
- Mỗi trận mưa có **một tông màu riêng** (`THEMES`), không trùng trận trước. Đừng trộn nhiều màu trong một trận: rối mắt và không giống thật. Vòng tròn đồng tâm trong nhiều ảnh trên mạng là vệt sao do phơi sáng lâu, không phải sao băng.
- Mưa bóng mây có nắng nên hạt mưa lấp lánh và có cầu vồng.
- **Chớp trong cơn giông** có ba kiểu, tỉ lệ nằm ở `VEINS` và `BOLT` trong [weather.ts](../src/environment/weather.ts): phần lớn chỉ loé sáng, khoảng 30% có tia nhì nhằng dưới mây, 4% đánh xuống biển (khoảng 5 cơn giông mới gặp một lần). [lightningShape.ts](../src/environment/lightningShape.ts) lo hình dáng và nhịp sáng, [lightning.ts](../src/environment/lightning.ts) vẽ. Nhánh tắt trước, thân tia sét loé lại một lần. Đừng cho chớp nhanh hơn: quá 3 lần mỗi giây dễ gây co giật cho người nhạy cảm với ánh sáng.
- **Cầu vồng** ([rainbow.ts](../src/environment/rainbow.ts)) cần nắng và hạt mưa cùng lúc: mây phải hé (`SUN_OUT`) thì mới hiện dần, rồi mờ đi khi cơn mưa ra xa. Một ngày chỉ dài 10 phút nên nếu bám theo mặt trời thì nó chìm xuống biển trước mắt người chơi. Vì vậy nó đứng yên ở chỗ đã hiện ra (`bowSun`), nút **Ngắm** cũng nhìn về chỗ đó.

**Mưa và tuyết**

- Hạt lấp đầy mọi thứ camera thấy, từ sát ống kính tới chân trời, chia thành các lớp sâu dần trong `BANDS`. Đừng gom hạt quanh chỗ đang nhìn: khi lùi xa sẽ thành chỉ mưa vào phố.

**Ánh sáng lên phố**

- Bảng `AWAKE` là tỉ lệ nhà còn sáng đèn theo giờ. Độ ướt và tuyết đọng nằm trong `surfaces`.
- Cửa sổ hai tầng dưới hắt sáng xuống đường hoặc nước theo đúng nhà nào đang bật đèn. Khai báo bằng `spill()` trong [spill.ts](../src/building/spill.ts): ngoài mép bản đồ là biển, và vệt sáng dừng ở mép kè. Quên hai điều này thì ánh sáng nằm lơ lửng trên không.
- **Bóng đổ phải theo thời tiết.** `directLight()` trong `lighting` là phần nắng còn chiếu thẳng khi có mây hoặc sương dày. Phố và mặt nước cùng dùng nó, nên trời giông không còn bóng sắc trên biển.
- `air.gloom` là mức trời tối đi vì giông, mưa hay sương dày. Đèn, cửa sổ và quầng đèn trên nước cùng bật theo nó.
- Phố chỉ có 8 đèn đường thật, `placeLights()` trong main.ts dời chúng tới gần chỗ đang nhìn.

#### Thời tiết theo ngày

Mỗi nửa đêm `dayAfter()` chọn ngày mới là khô, ẩm hay lạnh dựa vào ngày hôm trước, rồi `plan()` xếp nhiều nhất một sự kiện cho ngày đó. Xác suất nằm ở đầu `forecast.ts`. Từ ngày ẩm sang ngày lạnh phải qua một ngày khô, nên mưa và tuyết không bao giờ ở cùng ngày hay hai ngày liền nhau.

Số lấy từ Venice, phố biển có đủ sương, giông và tuyết. Mưa theo giờ 2015–2024 từ [Open-Meteo](https://open-meteo.com/en/docs/historical-weather-api), sương, giông và tuyết từ bản tin sân bay lưu ở [IEM](https://mesonet.agron.iastate.edu/request/download.phtml).

| | Venice | Hạ Long / Hải Phòng | Nha Trang / Cam Ranh |
| --- | ---: | ---: | ---: |
| Ngày có mưa từ 1 mm | 28% | 49% | 48% |
| Mưa tiếp nếu hôm trước mưa / không mưa | 55% / 18% | 74% / 25% | 69% / 28% |
| Một đợt mưa: trung vị / trung bình | 2 / 4 giờ | 2 / 4 giờ | 2 / 4 giờ |
| Ngày có giông | 11% | 18% | 9% |
| Ngày có sương mù | 13% | 1% | 0% |
| Ngày có tuyết | 0,5% | 0% | 0% |
| Giờ trời kín mây, không mưa | 31% | 43% | 41% |

Ở Venice, giông kéo dài khoảng 2 giờ và nằm trong cơn mưa, 58% rơi vào 15–24 giờ. Sương có 57% rơi vào 0–9 giờ. Khoảng 30% cơn mưa bắt đầu khi trời chưa kín mây.

Cố ý khác thực tế: nhiều mây chỉ khoảng 4% thời gian vì làm cảnh kém đẹp, tuyết khoảng 4% số ngày để còn có lúc gặp, mưa ngắn nhất 3 giờ để không đổi quá nhanh. Kết quả là trời quang khoảng 87% thời gian. Bài thử `sky.mjs` giữ các tỉ lệ này.

- Thời lượng tính theo giờ trong game. Ngày ngắn hơn 10 phút thì mây và mưa kéo tới nhanh hơn (`HURRY`).
- Mưa của ngày ẩm có 25% là mưa bóng mây, chỉ vào ban ngày.
- Thanh báo cảnh hiếm (`wondersOf()`) đọc trước lịch này một giờ trong game. Mỗi cảnh chỉ báo một lần, tàu được báo trước. Thời tiết do người chơi tự chọn thì không báo. Cầu vồng chỉ báo khi mặt trời đủ thấp để cầu vồng nhô khỏi mặt biển.
- Tự chọn thời tiết trong menu thì lịch vẫn chạy ngầm. Chọn lại Tự động là theo lịch ngay.
- Tải lại trang thì ngày cũ chạy tiếp: `bay-weather` lưu trạng thái và số may rủi của ngày, ví dụ `wet:48213`, từ đó `plan()` xếp lại đúng lịch cũ.

### Biển

| Phần | File |
| --- | --- |
| Màu nước, bọt, nắng lấp lánh, ray chìm | [waterShader.ts](../src/environment/waterShader.ts) |
| Sóng | [waves.ts](../src/environment/waves.ts) |
| Khoảng cách tới bờ và chân cột, chỗ kín gió | [coast.ts](../src/environment/coast.ts) |
| Ảnh soi bóng phố | [sea.ts](../src/environment/sea.ts) |
| Ảnh trời phản chiếu | [skyMirror.ts](../src/environment/skyMirror.ts) |

- Mặt biển luôn là mặt phẳng, sóng chỉ đổi hướng phản chiếu, vì `finish` nhận ra nước nhờ độ cao.
- Camera chỉ vẽ tới `camera.far`, nên có thêm một tấm biển (`openSea`) nối nước tới chân trời. Bỏ nó đi thì nhìn từ cao sẽ thấy mép biển bị cắt và một dải trống dưới trời.
- Biển chỉ hoà vào trời ở một dải mỏng sát chân trời, camera càng cao thì càng mỏng (`low` trong `waterShader`). Nới dải này ra thì dải trống quay lại.
- `coast` chỉ tính lại khi đất, lưới hoặc chân cột đổi. Nước nông, bọt bờ và bọt quanh cột đều dựa vào nó.
- Bến có đất bao quanh thì lặng hơn, ngoài khơi thì sóng cao hơn (`near.b` là lượng đất xung quanh).
- Ảnh soi bóng rộng tối đa 1.250 px, sát mặt nước thì 2.000 px. Camera đứng yên thì khoảng 8 lần mỗi giây mới vẽ lại.
- Có tàu thì mỗi khung hình chỉ vẽ lại phần gương chứa tàu (`railway.bounds`, `partOf()`). Thứ gì của tàu chuyển động mà nằm ngoài khung đó sẽ bị giật trong bóng nước.
- `skyMirror` mỗi khung hình vẽ lại một phần tám. Đổi giờ hay thời tiết bằng tay thì vẽ lại hết một lượt. Tia nắng (`sunbeams`) dùng chung cho trời và gương.

### Cây, thuyền, chim, mèo

| Phần | File |
| --- | --- |
| Chọn và đặt cây, hoa, chậu | [garden.ts](../src/environment/garden.ts) |
| 12 loài cây, 10 loài hoa, 7 loại chậu | [trees.ts](../src/environment/plants/trees.ts), [flowers.ts](../src/environment/plants/flowers.ts), [pots.ts](../src/environment/plants/pots.ts) |
| Bộ dựng lá, cánh, cành | [sprout.ts](../src/environment/plants/sprout.ts) |
| Thuyền | [harbor.ts](../src/environment/harbor.ts) |
| Đàn hải âu, 16 con, 4 loại | [flock.ts](../src/birds/flock.ts), [bird.ts](../src/birds/bird.ts) |
| Nhịp cánh, hạ cánh, tránh nhà | [motion.ts](../src/birds/motion.ts), [landing.ts](../src/birds/landing.ts), [skyline.ts](../src/birds/skyline.ts) |
| Khớp, màu lông, chuyển động của khớp | [plumage.ts](../src/birds/plumage.ts), [gull.ts](../src/birds/gull.ts) |
| Mèo: chọn chỗ và nếp sống, khớp và bộ lông | [clowder.ts](../src/cats/clowder.ts), [cat.ts](../src/cats/cat.ts) |
| Hình mèo nặn bằng Blender, đọc file hình | [cat.py](../src/cats/cat.py), [sculpted.ts](../src/cats/sculpted.ts) |
| Hình chim nặn bằng Blender, đọc file hình | [gull.py](../src/birds/gull.py), [sculpted.ts](../src/birds/sculpted.ts) |

- Loài cây chọn theo vị trí, nên cùng mã phố thì cùng cây.
- Bản xa của cây phải rút số ngẫu nhiên giống bản gần, nếu không cây đổi dáng khi zoom. Phần nào rút khác nhau thì bọc trong `apart()`.
- **Sửa hình hải âu:** sửa `gull.py`, chạy `Blender -b -P src/birds/gull.py` (khoảng 5 giây) để ghi lại `gull.bin`. Số khớp, số màu, vai và cổ tay trong đó phải khớp với `plumage.ts`.
- **Mèo:** chỗ mèo thích khai báo bằng `Kit.nook()`: bậu cửa, bậc cửa, ghế, sân thượng, dọc bến. Cứ 5 chỗ có một con, nhiều nhất 6 con. `settle()` chọn theo mã phố nên cùng phố thì cùng mèo. Mưa hay tuyết thì mèo vào nhà. Sửa hình: sửa `cat.py`, chạy `Blender -b -P src/cats/cat.py` (khoảng 12 giây).
- **Lá lót trong tán** rút số trong `extra()`, nên không làm đổi hoa và lá khác của cây.
- Chỗ chim đậu khai báo bằng `Kit.perch()`. `skyline` là bản đồ độ cao thô, nên chim vẫn có thể xuyên qua chi tiết mảnh.

### Đường tàu

| Phần | File |
| --- | --- |
| Nối mọi phần lại, giờ chạy, tuyến | [railway.ts](../src/railway/railway.ts), [timetable.ts](../src/railway/timetable.ts), [track.ts](../src/railway/track.ts) |
| Hiện dần và tan dần, sóng rẽ, ray chìm | [passing.ts](../src/railway/passing.ts) |
| Toa tàu | [carriage.ts](../src/railway/carriage.ts), [shell.ts](../src/railway/shell.ts), [bodywork.ts](../src/railway/bodywork.ts), [cabin.ts](../src/railway/cabin.ts), [running.ts](../src/railway/running.ts) |
| Kích thước, màu và chất liệu | [style.ts](../src/railway/style.ts), [paint.ts](../src/railway/paint.ts) |
| Hành khách: chỗ ngồi, dáng, quần áo | [passengers.ts](../src/railway/passengers.ts), [figures.ts](../src/railway/figures.ts), [wardrobe.ts](../src/railway/wardrobe.ts) |
| Hành khách: nặn hình, gộp nhóm, chất bóng đêm | [sculpt.ts](../src/railway/sculpt.ts), [crowd.ts](../src/railway/crowd.ts), [crowdWorker.ts](../src/railway/crowdWorker.ts), [ghost.ts](../src/railway/ghost.ts) |
| Ga nhỏ, người xuống tàu | [station.ts](../src/railway/station.ts), [alighting.ts](../src/railway/alighting.ts) |
| Cột điện và dây | [pole.ts](../src/railway/pole.ts), [line.ts](../src/railway/line.ts) |
| Đèn pha, ô | [headlamp.ts](../src/railway/headlamp.ts), [umbrella.ts](../src/railway/umbrella.ts) |
| Ngồi trên tàu | [ride.ts](../src/railway/ride.ts) |
| Hải âu đậu trên cột điện | [roost.ts](../src/railway/roost.ts) |
| Nước bắn | [spray.ts](../src/railway/spray.ts), [splash.ts](../src/railway/splash.ts) |

Thử nhanh: `?sample&hour=19.7`, hoặc gọi `pho.train(-15)` trong bảng điều khiển của trình duyệt. Số trong ngoặc là giây so với lúc tàu đứng ở ga, `pho.train(null)` trả về lịch chạy thường.

- **Giờ chạy:** cứ `EVERY` = 3 ngày một chuyến, luân phiên lúc 21 giờ và 9 giờ sáng (`ARRIVALS`). Chuyến đầu là đêm của lần chơi đầu tiên. Số ngày đã qua lưu ở `bay-train`, nên tải lại trang không làm đổi lịch. Thanh báo hiện trước chuyến `NOTICE` = 25 giây. Tàu không làm đổi giờ, thời tiết hay bầu trời.
- **Không có tàu thì biển trống.** Cột, dây, ga và người ở ga hiện dần trước mũi tàu rồi tan dần sau đuôi, chung `AHEAD` và `BEHIND` trong `passing`. Chúng hiện tại chỗ, không trồi lên từ nước.
- **Tuyến:** `spotAt()` đổi quãng đường ra chỗ trên biển. `alongAt()` và `trackAt()` trong shader đổi ngược lại. Sửa một chỗ phải sửa cả ba.
- **Tàu tan vào sương:** toa ở xa hơn `HAZE.from` được vẽ bằng vật liệu trong suốt (`createMelting`), nét viền mờ theo `hazeAt()` trong `finish`, vệt sóng tắt dần theo `calmAt()`. Khi hết chuyến không được còn gì trên màn hình, nếu không nó sẽ biến mất đột ngột.
- **Vỏ toa** là các dải chạy theo một đường viền nhìn từ trên (`Shell`), nên cửa, kính và gờ đều uốn theo mũi tàu.
- **Hành khách** là bóng đêm nhìn xuyên được, càng lại gần càng rõ (`INDOORS`, `OUTDOORS`). Mỗi người được nặn thành một khối liền (`Clay`), vật mỏng như vành mũ, gậy, quai túi thì dùng `sheet` và `cord`. Việc nặn chạy ở luồng riêng. Mỗi nhóm có bản mịn và bản thô, đổi nhau ở khoảng cách `CLOSE`.
- **Người xuống tàu** đi theo các đường trong `WALKS`, trời mưa thì mở ô. Họ chỉ bước đi khi cửa đã mở hẳn (`OPEN`).
- **Cửa toa:** hai cửa phía sân ga của toa giữa trượt vào trong vách theo `doorsAt()`, giờ mở và đóng ở `DOORS` trong `timetable`. Các cửa khác đúc liền với vỏ toa.
- **Đèn trên nước:** `trainLightAt()` trong `passing` tính ánh cửa toa, đèn pha và đèn ga. `lullSlope()` là vòng sóng lặng dần quanh ga.
- **Đi tàu** chỉ mở trong khoảng `RIDE` của `timetable`, và tự kết thúc trước khi tàu vào sương.
- **Nước bắn:** mỗi nhịp nước giữ lực lúc rời mũi (`gushAt`). Tấm nước, giọt và bụi dùng chung đường bay trong `flightGLSL`.

### Âm thanh

Tất cả tạo bằng Web Audio, không có file âm thanh.

| Phần | File |
| --- | --- |
| Nhìn cảnh rồi chỉnh từng phần, độ to (`MIX`) | [soundscape.ts](../src/sound/soundscape.ts) |
| Bật, tắt, đầu ra chung | [speaker.ts](../src/sound/speaker.ts) |
| Nhiễu nền, tiếng vang, chống vỡ tiếng | [stage.ts](../src/sound/stage.ts) |
| Nhạc, tiếng thao tác | [music.ts](../src/sound/music.ts), [touch.ts](../src/sound/touch.ts) |
| Tiếng gạch, đá lát, đổ vỡ, nước vào kênh | [masonry.ts](../src/sound/masonry.ts) |
| Chuông tháp, giờ điểm (`STRIKES`, `PEALS`) | [bells.ts](../src/sound/bells.ts) |
| Bến đêm: dây buồm, dây neo, nước dưới kè | [quay.ts](../src/sound/quay.ts) |
| Sóng, gió, mưa, sấm | [sea.ts](../src/sound/sea.ts), [wind.ts](../src/sound/wind.ts), [rain.ts](../src/sound/rain.ts), [thunder.ts](../src/sound/thunder.ts) |
| Hải âu, tàu | [gulls.ts](../src/sound/gulls.ts), [flockVoices.ts](../src/sound/flockVoices.ts), [train.ts](../src/sound/train.ts) |
| Tính tiếng nặng ở luồng riêng | [workshop.ts](../src/sound/workshop.ts), [crafts.ts](../src/sound/crafts.ts), [worker.ts](../src/sound/worker.ts) |

- Mọi âm thanh phải đi qua `speaker` thì video quay ra mới có tiếng.
- Tiếng phải tính lâu là hàm chỉ nhận số và trả về mẫu âm, khai báo trong `crafts`, gọi bằng `order()`. Tiếng dùng lại nhiều lần thì gọi bằng `keep()`: tính vài bản rồi giữ lại.
- **Độ to cả game** là `LOUDNESS` trong `stage.ts`, từng phần là `MIX`. Tăng xong phải đo lại lúc giông: đỉnh không được chạm 0 dB.
- **Chuông** cao độ Mi và Si vì chuông thật có quãng ba thứ (Sol, Rê), nên hợp với nhạc Sol trưởng. Đổi cao độ thì kiểm tra cả quãng đó.
- **Chuông** chỉ kêu khi giờ trôi qua mốc. Nhảy giờ quá nửa tiếng thì không kêu, để khỏi điểm dồn khi mở lại tab.
- **Mưa** là hàng nghìn cú gõ ngắn đủ mọi tần số. Đừng thay bằng tiếng ngân hay tiếng ào bị cắt phần cao, tai sẽ nghe thành tiếng suối.
- **Sấm** là một tia sét ngoằn ngoèo, cộng tiếng nổ của từng đoạn theo quãng đường tới tai.
- **Hải âu** hát lại cao độ và bội âm đo từ bản ghi thật.
- **Nhạc** tự soạn theo ngày, chiều tối và đêm, giữa hai bản là khoảng lặng. Tàu vào ga thì có ba hợp âm riêng (`greet`). Nốt nhạc và tiếng gảy khi xây cùng giọng Sol trưởng.

### Giao diện

| Phần | File |
| --- | --- |
| Khung trang, CSS | [index.html](../index.html), [ui.css](../src/ui/ui.css) |
| Màn loading | [loading.ts](../src/ui/loading.ts), [loading.css](../src/ui/loading.css) |
| Đang xây, đi dạo hay đi tàu | [modes.ts](../src/ui/modes.ts) |
| Thứ tự các lớp mà Esc đóng | [layers.ts](../src/ui/layers.ts) |
| Bảng màu, gợi ý theo công cụ, chơi bằng bàn phím | [palette.ts](../src/ui/palette.ts), [hints.ts](../src/ui/hints.ts), [keyboard.ts](../src/ui/keyboard.ts) |
| Báo sắp có cảnh hiếm, hướng nhìn của từng cảnh | [wonders.ts](../src/environment/wonders.ts), [newsBar.ts](../src/ui/newsBar.ts), [skyView.ts](../src/ui/skyView.ts) |
| Báo tàu tới, đưa camera tới chỗ ngắm | [trainBar.ts](../src/ui/trainBar.ts), [flight.ts](../src/ui/flight.ts) |
| Menu, icon | [ui.ts](../src/ui/ui.ts), [weatherButton.ts](../src/ui/weatherButton.ts) |
| Chữ và ngôn ngữ | [words.ts](../src/ui/words.ts), [language.ts](../src/ui/language.ts) |
| Camera khi xây | [cameraRig.ts](../src/ui/cameraRig.ts), [grab.ts](../src/ui/grab.ts) |
| Camera tự do | [navigation.ts](../src/ui/navigation.ts) |
| Chụp ảnh | [snapshot.ts](../src/ui/snapshot.ts) |
| Quay video | [recorder.ts](../src/ui/recorder.ts), [reel.ts](../src/ui/reel.ts) |
| Thẻ hiện ảnh hoặc video vừa xong | [keepsake.ts](../src/ui/keepsake.ts) |
| Phím tắt, con trỏ, công cụ | [main.ts](../src/main.ts) |

**Màn loading** nằm sẵn trong `index.html` nên hiện trước khi có script. Lúc game khởi động, trang bận tới mức không chạy nổi hiệu ứng thường, nên mọi chuyển động ở đó chỉ dùng `transform` và `opacity`, đặt trên cả khối chứ không ở bên trong SVG. `main.ts` có hai chỗ `await`: trong lúc chờ, các hàm gọi lại (chim, mèo tải xong) vẫn chạy, nên thứ chúng cần phải khai báo phía trên.

- **Chữ:** mỗi ngôn ngữ một bảng trong `words.ts`, thiếu bản dịch thì TypeScript báo lỗi. Thẻ HTML lấy chữ qua `data-text`, `data-title`, `data-label`. Chữ phụ thuộc trạng thái thì bọc trong `translated()`.
- **Esc:** thứ gì mở ra che lên phố thì đăng ký bằng `addLayer()`, không tự nghe phím Esc.
- **Màn nhỏ:** bảng màu thu về màu đang chọn. Khoảng cách tới mép cộng thêm `--top`, `--bottom`… để chừa tai thỏ. Vùng chạm tối thiểu 44 × 44 px.
- **Ngón tay:** [fingers.ts](../src/ui/fingers.ts) lo giữ để ngắm, kính lúp, rung, và chọn ô chiếm nhiều nhất dưới đầu ngón tay. Màn cảm ứng mở game gần hơn để ô đủ to, nút toàn cảnh vẫn thấy cả phố.
- **Chụp ảnh:** phải gọi `take()` ngay sau khi vẽ xong khung hình, vì trình duyệt xoá canvas sau đó.
- **Quay video:** chép khung hình bằng WebGL, vì canvas 2D làm game chậm đi một nửa. Ghi MP4, trình duyệt không ghi được thì ra WebM. Tab bị ẩn thì tạm dừng quay.

### Trang tổng hợp

[gallery.html](../gallery.html) gọi đúng code của game, không có bản sao riêng. Đổi được giờ, thời tiết, dáng cây, lưới và vị trí tàu. Địa chỉ nhớ món đang xem, ví dụ `#cay/3`, `#cot`, `#am-thanh`. Chữ trên trang này chỉ có tiếng Việt.

| Phần | File |
| --- | --- |
| Danh sách món để xem | [boards.ts](../src/gallery/boards.ts) |
| Cây, chim, thuyền, tàu, ga | [props.ts](../src/gallery/props.ts), [names.ts](../src/gallery/names.ts) |
| Nhà, cột chống, trời | [towns.ts](../src/gallery/towns.ts) |
| Khung xem, camera | [studio.ts](../src/gallery/studio.ts), [gallery.ts](../src/gallery.ts) |
| Âm thanh để nghe thử | [desk.ts](../src/gallery/desk.ts), [soundPanel.ts](../src/gallery/soundPanel.ts) |

Thêm món mới trong `boards`, âm thanh mới trong `desk`.

## Năm chỗ dễ gây lỗi

1. **Bóng còn sót sau khi dỡ nhà.** `sync()` chỉ dựng lại các ô chung đỉnh. Nếu tính che sáng từ xa hơn, phải mở rộng tập ô này và so với việc tải lại cùng mã phố.
2. **Chi tiết nhấp nháy khi zoom.** Nhóm chi tiết bật khi một cửa rộng hơn 90 px trên màn hình và tắt dưới 70 px. Giữ hai ngưỡng, giữ tối đa 12 nhóm ẩn, và không gọi `sync()` khi zoom.
3. **Shader nhận sai vật liệu.** `surfaceShader` phân loại theo thứ tự số của `Surface`. Thêm loại mới thì thêm nhánh riêng và xem lại phần ướt, tuyết trong `surfaces`.
4. **Nét viền vẽ nhầm lên biển.** `finish` tìm cạnh nhà bằng độ sâu, nên mép biển ở chân trời và mặt nước nhìn sát dễ thành vệt ngang hoặc sọc tối. Lỗi chỉ hiện ở một số cỡ cửa sổ. Khi sửa, thử nhiều cỡ, cả màn thường lẫn Retina, cả mức thường lẫn Ultra.
5. **Tâm nhìn trôi khỏi phố.** Tâm của OrbitControls quyết định tốc độ dời, điểm zoom gần nhất và trục xoay. Nếu nó lơ lửng thì không tới được nhà. Mọi chỗ dời tâm phải để `cameraRig` giữ nó trong phố.

## Kiểm thử

| Lệnh | Kiểm tra |
| --- | --- |
| `npm run eslint` | Lỗi code |
| `npm run format:check` | Định dạng. `npm run format` để tự sửa. File `.md` được bỏ qua |
| `npm test` | Các bài trong `tests/unit/`: mã phố và hoàn tác, hình học, cột chống, bản dịch, nhịp khung hình, ngày đêm và thời tiết, đường tàu |
| `npm run build` | Kiểu dữ liệu, rồi tạo `dist/` |
| `npm run test:browser` | Các bài trong `tests/browser/`, chạy lần lượt trên Chrome: xây, camera, cây, trời, chim, mặt tiền, biển, ánh sáng, giao diện ở năm cỡ màn, cảm ứng mô phỏng. Cần máy chủ ở cổng 3002 |

Đặt bài mới vào đúng thư mục là lệnh tự chạy, không phải sửa `package.json`.

Sau khi sửa đồ hoạ, xem lại bằng mắt: xoay một vòng, zoom gần rồi lùi xa, đổi lưới, đổi ngày đêm, xây rồi hoàn tác.

TypeScript được cài hai bản có chủ đích: `tsc` là bản 7, còn gói tên `typescript` là bản 6 dành cho ESLint.

## Phát hành

- Bản web chạy tại [cloudbay.peter-present.xyz](https://cloudbay.peter-present.xyz/). Vercel tự dựng từ nhánh `main`.
- [vercel.json](../vercel.json) cho trình duyệt giữ mọi file trong `assets/` một năm. Tên file đổi theo nội dung nên không bao giờ bị cũ.
- `dist/` là trang tĩnh, đặt được ở gốc của bất kỳ tên miền nào. Muốn đặt trong thư mục con thì thêm `base` vào [vite.config.ts](../vite.config.ts).
- **Đổi tên miền:** sửa `SITE_URL` trong vite.config.ts rồi build lại. Thẻ canonical, ảnh chia sẻ, `robots.txt`, `sitemap.xml` và `llms.txt` đều lấy địa chỉ từ đó.
- Icon và ảnh chia sẻ nằm trong [public](../public/), nội dung cho máy tìm kiếm nằm trong [seo](../seo/).
- Metadata cho máy tìm kiếm và ảnh chia sẻ viết bằng tiếng Anh ở mọi trang, kể cả trang [vi](../vi/index.html): nội dung trang đó vẫn là tiếng Việt.
- Trang game tự đổi ngôn ngữ theo trình duyệt, nên máy tìm kiếm hay thấy bản tiếng Anh. Vì vậy có thêm hai trang giới thiệu, mỗi trang cố định một thứ tiếng: [vi](../vi/index.html) và [en](../en/index.html). Sửa trang này thì sửa cả trang kia. Ba địa chỉ khai báo lẫn nhau bằng `hreflang`, thêm hay bớt một trang thì sửa ở cả ba và ở `seo/sitemap.xml`.
