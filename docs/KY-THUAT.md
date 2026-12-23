# Vịnh Mây · Tài liệu kỹ thuật

Dành cho người sửa code: chạy game, tìm đúng file cần sửa, tránh những lỗi đã gặp. Việc sắp làm nằm trong [lộ trình](LO-TRINH.md), cách đo hiệu năng nằm trong [tests/README.md](../tests/README.md).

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
| `weather=rain` | Một kiểu thời tiết: `clear`, `cloudy`, `rain`, `storm`, `fog`, `snow` |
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
| Cảm ứng | Chạm để xây. Một ngón làm việc đang chọn, hai ngón làm việc còn lại, chụm để phóng. Khi tô: hai ngón để dời. Khi tự do: kéo để nhìn, hai ngón để di chuyển |
| Hoàn tác, làm lại | Ctrl hoặc Cmd + Z, thêm Shift để làm lại |
| Chụp ảnh | P. Ảnh JPEG đúng khung đang hiện, không có nút hay con trỏ |
| Quay video | V để bắt đầu và dừng, tối đa 2 phút, cạnh dài tối đa 1920 px, có tiếng của game |
| Ẩn giao diện | H. Vẫn xây được khi giao diện đang ẩn |
| Menu Tuỳ chọn | Thời tiết, đồ hoạ Ultra, Chuyển động, Âm thanh, Nhạc nền, kiểu lưới, ngôn ngữ, chép link, xoá trắng (hoàn tác được) |

- **Ngày đêm** tự chạy và không có nút chỉnh tay, tính cả lúc tab bị ẩn. Lần đầu mở là 8 giờ sáng, các lần sau chạy tiếp từ giờ cũ.
- **Tắt Chuyển động** thì mọi thứ đứng yên, kể cả trời, chim và tàu, nhưng vẫn xoay và xây được.
- **Âm thanh** chỉ phát sau cú bấm hoặc phím đầu tiên, vì trình duyệt không cho phát sớm hơn. Tab bị ẩn thì im.
- **Ngôn ngữ** theo trình duyệt: có tiếng Việt thì dùng tiếng Việt, còn lại dùng tiếng Anh. Thêm `?lang=vi` hoặc `?lang=en` vào link để ép.

## Bản lưu và mã phố

Khi mở, game thử lần lượt: mã trong URL, phố lưu trong máy, phố khởi đầu (`STARTER` trong [town.ts](../src/core/town.ts)).

| Khoá trong `localStorage` | Lưu gì |
| --- | --- |
| `vinh-may` | Phố đang chơi |
| `vinh-may-truoc` | Phố đã lưu mà bản hiện tại không đọc được |
| `bay-hour` | Giờ trong game |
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
| Bố cục cửa | [facadeLayout.ts](../src/building/facadeLayout.ts) |
| Hốc cửa, cửa sổ | [openings.ts](../src/building/openings.ts) |
| Ban công, bồn hoa, lan can | [facades.ts](../src/building/facades.ts), [pieces.ts](../src/building/pieces.ts) |
| Chi tiết khi zoom gần | [facadeDetail.ts](../src/building/facadeDetail.ts) |
| Màu cửa và cánh chớp | [paint.ts](../src/building/paint.ts) |
| Dây phơi, dây leo, cột đèn, bảng hiệu, cọc buộc thuyền | [life.ts](../src/building/life.ts) |
| Đáy nhà treo, cột chống | [underside.ts](../src/building/underside.ts), [piers.ts](../src/building/piers.ts) |

- **Tường:** cửa và phụ kiện dựng bằng `Kit.on()` theo kích thước thật của từng mặt tường, nên không bị kéo dãn theo ô. Phụ kiện không được vượt mép tường. Góc chỉ vát khi không chạm nhà nào cùng tầng.
- **Cửa:** lỗ tường, khung và phụ kiện dùng chung một bố cục. Tường hẹp có một cửa ở giữa, hai cửa chỉ xuất hiện khi đủ chỗ. Kính lùi vào 14% chiều rộng cửa. Rèm do shader vẽ, không có nội thất.
- **Mái:** độ chìa tính theo đơn vị ô, nhờ vậy mái hai nhà cạnh nhau gặp đúng một điểm.
- **Nhà treo:** `supports` chọn chỗ đặt cột và cặp cột được giằng với nhau. `underside` dựng sàn, đà gỗ, dầm thép hoặc vòm gạch: khe một ô sát nhà bên là vòm (`isArched`), khe dài hơn là dầm. `piers` dựng cột, giằng, thang, bệ đá. Đổi độ cao đầu cột ở `postTop()`.

### Vật liệu và hậu kỳ

| Phần | File |
| --- | --- |
| Bộ dựng hình | [kit.ts](../src/render/kit.ts), [piece.ts](../src/render/piece.ts), [pack.ts](../src/render/pack.ts) |
| Vật liệu nhà | [surfaces.ts](../src/render/surfaces.ts), [surfaceShader.ts](../src/render/surfaceShader.ts) |
| Vùng bóng đổ | [shadowFocus.ts](../src/render/shadowFocus.ts) |
| Nét viền, chỉnh màu, ghép ảnh cuối | [finish.ts](../src/render/finish.ts) |
| Bóng ở khe | [creases.ts](../src/render/creases.ts) |
| Quầng sáng, nắng tràn mép nhà | [bloom.ts](../src/render/bloom.ts), [sunShafts.ts](../src/render/sunShafts.ts) |

- Tường giữ màu sơn sạch, không thêm vết loang, rêu hay gạch lộ.
- Sắt, cửa và cánh chớp bóng hơn tường, nhận ra theo mã màu trong `GLOSSY`. Thuộc tính `pattern` phải còn sau bước gộp hình.
- Khoá của mẫu hình dùng lại phải gồm mọi biến thể làm đổi hình.
- **Alpha của ảnh chính có nghĩa riêng:** nước bắn và bóng người ghi alpha thấp để `finish` làm mờ nét viền ở đó. Vật liệu mới không được để alpha dưới 1 nếu không có ý này.
- Đèn hoặc hình đổi thì phải báo vẽ lại bóng đổ (`shadowMap.needsUpdate`).

### Tốc độ

| Phần | File |
| --- | --- |
| Nhịp khung hình đều | [pace.ts](../src/render/pace.ts) |
| Ngừng vẽ khi cảnh đứng yên | [rest.ts](../src/render/rest.ts) |
| Tìm vùng toàn nước hay toàn trời | [calm.ts](../src/render/calm.ts) |
| Bỏ qua đèn đang tắt | [thriftyLight.ts](../src/render/thriftyLight.ts) |
| Bộ đo | [profiler.ts](../src/render/profiler.ts) |

- **Dựng nhà:** `k.box` và `k.rod` nhanh hơn hẳn `k.add`. `pack` ghép các mảnh của một ô và bỏ đỉnh trùng.
- **Nhịp:** card đồ hoạ không kịp tần số màn hình thì `pace` vẽ cách một nhịp cho đều, rồi thử lại khi card rảnh. Trang có `profile` không qua `pace`.
- **Đứng yên:** tắt Chuyển động và không ai chạm vào thì `rest` ngừng vẽ. Thứ gì đổi hình mà không qua chuột, phím hay camera thì phải gọi `rest.wake()`.
- **Shader:** vật có sẵn trong cảnh được dựng shader lúc mở trang (`draw.warm()`), vật thêm vào sau phải đưa vào `extras`. Đừng bật tắt `visible` của đèn, vì số đèn đổi thì mọi shader phải dựng lại.
- **Bóng ở khe:** `creases` chỉ tính cho một phần tư số điểm, `finish` trải ra theo từng mặt, ở mép thì tính đủ.
- **Nâng cấp Three.js:** `thriftyLight` sửa một đoạn shader của thư viện. Đoạn đó đổi thì nó báo lỗi ngay.

### Trời và thời tiết

| Phần | File |
| --- | --- |
| Giờ, vị trí mặt trời và mặt trăng | [daylight.ts](../src/environment/daylight.ts) |
| Thời tiết, mưa và tuyết rơi | [weather.ts](../src/environment/weather.ts), [precipitation.ts](../src/environment/precipitation.ts) |
| Đèn, sương và màu theo giờ và thời tiết | [lighting.ts](../src/environment/lighting.ts) |
| Bầu trời, màu trời | [sky.ts](../src/environment/sky.ts), [skyColour.ts](../src/environment/skyColour.ts) |
| Trời mỗi ngày một khác | [skyMood.ts](../src/environment/skyMood.ts) |
| Mây | [clouds.ts](../src/environment/clouds.ts), [cloudShape.ts](../src/environment/cloudShape.ts), [cloudNoise.ts](../src/environment/cloudNoise.ts) |
| Tia nắng qua khe mây | [skyRays.ts](../src/environment/skyRays.ts) |
| Trăng, sao băng, sao | [nightSky.ts](../src/environment/nightSky.ts), [stars.ts](../src/environment/stars.ts) |
| Dải Ngân Hà | [milkyWay.ts](../src/environment/milkyWay.ts), [nightLens.ts](../src/environment/nightLens.ts) |
| Khói bếp, vệt đèn trên nước | [smoke.ts](../src/environment/smoke.ts), [lampGlow.ts](../src/environment/lampGlow.ts) |

**Mây**

- Mây khối được dò theo tia và vẽ dần vào một ảnh toàn bầu trời trong `SPAN` giây. Giữa hai ảnh, `cloudsAt()` dời từng cụm theo gió (`WIND`) dựa vào khoảng cách đã nhớ.
- Trời và sao dùng bản đủ. Biển và cửa kính dùng bản rẻ, vì bản đủ ở đó từng làm bản đồ đầy nhà chậm thêm khoảng 6 ms.
- `carved()` trong `sky` khắc nếp nhỏ lúc hiển thị. Bầu trời cong xuống theo khoảng cách (`BEND`) và mỗi cụm có độ cao đáy riêng, nên chân trời không có vạch phẳng.
- Thời tiết mới kéo tới từ phía gió (`forecast()`), không đổi cả trời cùng lúc.

**Trời đêm**

- Camera nhìn rất hẹp (23°), nên sao và Ngân Hà có ống kính rộng riêng. Mọi thứ thuộc trời sao phải đi qua `throughLens()` và `intoPicture()`. Mây, trăng và sao băng thì không.
- Sao không rải đều: `createCrowd()` chia trời thành vùng nhiều sao và khoảng trống, `LEAST` là lượng sao còn lại ở chỗ trống.
- Ngân Hà hiện khoảng một phần ba số đêm, không vắng quá ba đêm liền. Mỗi lần là một dải khác: `another()` chọn hình, `VARIED` trong `nightSky` chọn chỗ đứng và độ nghiêng. Hình mới được vẽ dần vào ban ngày để không gây khựng.

**Ánh sáng lên phố**

- Bảng `AWAKE` là tỉ lệ nhà còn sáng đèn theo giờ. Độ ướt và tuyết đọng nằm trong `surfaces`.
- Phố chỉ có 8 đèn đường thật, `placeLights()` trong main.ts dời chúng tới gần chỗ đang nhìn.

### Biển

| Phần | File |
| --- | --- |
| Màu nước, bọt, nắng lấp lánh, ray chìm | [waterShader.ts](../src/environment/waterShader.ts) |
| Sóng | [waves.ts](../src/environment/waves.ts) |
| Khoảng cách tới bờ và chân cột | [coast.ts](../src/environment/coast.ts) |
| Ảnh soi bóng phố | [sea.ts](../src/environment/sea.ts) |
| Ảnh trời phản chiếu | [skyMirror.ts](../src/environment/skyMirror.ts) |

- Mặt biển luôn là mặt phẳng, sóng chỉ đổi hướng phản chiếu, vì `finish` nhận ra nước nhờ độ cao.
- `coast` chỉ tính lại khi đất, lưới hoặc chân cột đổi. Nước nông, bọt bờ và bọt quanh cột đều dựa vào nó.
- Ảnh soi bóng rộng tối đa 1.250 px. Camera đứng yên thì khoảng 8 lần mỗi giây mới vẽ lại, có tàu thì khoảng 40 lần.
- `skyMirror` mỗi khung hình vẽ lại một phần tám. Đổi giờ hay thời tiết bằng tay thì vẽ lại hết một lượt.

### Cây, thuyền, chim

| Phần | File |
| --- | --- |
| Chọn và đặt cây, hoa, chậu | [garden.ts](../src/environment/garden.ts) |
| 12 loài cây, 10 loài hoa, 7 loại chậu | [trees.ts](../src/environment/plants/trees.ts), [flowers.ts](../src/environment/plants/flowers.ts), [pots.ts](../src/environment/plants/pots.ts) |
| Bộ dựng lá, cánh, cành | [sprout.ts](../src/environment/plants/sprout.ts) |
| Thuyền | [harbor.ts](../src/environment/harbor.ts) |
| Đàn hải âu, 16 con, 4 loại | [flock.ts](../src/birds/flock.ts), [bird.ts](../src/birds/bird.ts) |
| Nhịp cánh, hạ cánh, tránh nhà | [motion.ts](../src/birds/motion.ts), [landing.ts](../src/birds/landing.ts), [skyline.ts](../src/birds/skyline.ts) |
| Hình chim, khớp xương | [plumage.ts](../src/birds/plumage.ts), [gull.ts](../src/birds/gull.ts) |

- Loài cây chọn theo vị trí, nên cùng mã phố thì cùng cây.
- Bản xa của cây phải rút số ngẫu nhiên giống bản gần, nếu không cây đổi dáng khi zoom. Phần nào rút khác nhau thì bọc trong `apart()`.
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
| Nước bắn | [spray.ts](../src/railway/spray.ts), [splash.ts](../src/railway/splash.ts) |

Thử nhanh: `?sample&hour=16.9`, hoặc gọi `pho.train(-15)` trong bảng điều khiển của trình duyệt. Số trong ngoặc là giây so với lúc tàu đứng ở ga, `pho.train(null)` trả về lịch chạy thường.

- **Giờ chạy:** hai chuyến mỗi ngày, giờ tới ga trong `ARRIVALS`. Tàu không làm đổi giờ, thời tiết hay bầu trời.
- **Không có tàu thì biển trống.** Cột, dây, ga và người ở ga hiện dần trước mũi tàu rồi tan dần sau đuôi, chung `AHEAD` và `BEHIND` trong `passing`. Chúng hiện tại chỗ, không trồi lên từ nước.
- **Tuyến:** `spotAt()` đổi quãng đường ra chỗ trên biển. `alongAt()` và `trackAt()` trong shader đổi ngược lại. Sửa một chỗ phải sửa cả ba.
- **Vỏ toa** là các dải chạy theo một đường viền nhìn từ trên (`Shell`), nên cửa, kính và gờ đều uốn theo mũi tàu.
- **Hành khách** là bóng đêm nhìn xuyên được, càng lại gần càng rõ (`INDOORS`, `OUTDOORS`). Mỗi người được nặn thành một khối liền (`Clay`), vật mỏng như vành mũ, gậy, quai túi thì dùng `sheet` và `cord`. Việc nặn chạy ở luồng riêng. Mỗi nhóm có bản mịn và bản thô, đổi nhau ở khoảng cách `CLOSE`.
- **Người xuống tàu** đi theo các đường trong `WALKS`.
- **Nước bắn:** mỗi nhịp nước giữ lực lúc rời mũi (`gushAt`). Tấm nước, giọt và bụi dùng chung đường bay trong `flightGLSL`.

### Âm thanh

Tất cả tạo bằng Web Audio, không có file âm thanh.

| Phần | File |
| --- | --- |
| Nhìn cảnh rồi chỉnh từng phần, độ to (`MIX`) | [soundscape.ts](../src/sound/soundscape.ts) |
| Bật, tắt, đầu ra chung | [speaker.ts](../src/sound/speaker.ts) |
| Nhiễu nền, tiếng vang, chống vỡ tiếng | [stage.ts](../src/sound/stage.ts) |
| Nhạc, tiếng thao tác | [music.ts](../src/sound/music.ts), [touch.ts](../src/sound/touch.ts) |
| Sóng, gió, mưa, sấm | [sea.ts](../src/sound/sea.ts), [wind.ts](../src/sound/wind.ts), [rain.ts](../src/sound/rain.ts), [thunder.ts](../src/sound/thunder.ts) |
| Hải âu, tàu | [gulls.ts](../src/sound/gulls.ts), [flockVoices.ts](../src/sound/flockVoices.ts), [train.ts](../src/sound/train.ts) |
| Tính tiếng nặng ở luồng riêng | [workshop.ts](../src/sound/workshop.ts), [crafts.ts](../src/sound/crafts.ts), [worker.ts](../src/sound/worker.ts) |

- Mọi âm thanh phải đi qua `speaker` thì video quay ra mới có tiếng.
- Tiếng phải tính lâu là hàm chỉ nhận số và trả về mẫu âm, khai báo trong `crafts`, gọi bằng `order()`.
- **Mưa** là hàng nghìn cú gõ ngắn đủ mọi tần số. Đừng thay bằng tiếng ngân hay tiếng ào bị cắt phần cao, tai sẽ nghe thành tiếng suối.
- **Sấm** là một tia sét ngoằn ngoèo, cộng tiếng nổ của từng đoạn theo quãng đường tới tai.
- **Hải âu** hát lại cao độ và bội âm đo từ bản ghi thật.
- **Nhạc** tự soạn theo ngày, chiều tối và đêm, giữa hai bản là khoảng lặng. Nốt nhạc và tiếng gảy khi xây cùng giọng Sol trưởng.

### Giao diện

| Phần | File |
| --- | --- |
| Khung trang, CSS | [index.html](../index.html) |
| Menu, icon | [ui.ts](../src/ui/ui.ts), [weatherButton.ts](../src/ui/weatherButton.ts) |
| Chữ và ngôn ngữ | [words.ts](../src/ui/words.ts), [language.ts](../src/ui/language.ts) |
| Camera khi xây | [cameraRig.ts](../src/ui/cameraRig.ts), [grab.ts](../src/ui/grab.ts) |
| Camera tự do | [navigation.ts](../src/ui/navigation.ts) |
| Chụp ảnh | [snapshot.ts](../src/ui/snapshot.ts) |
| Quay video | [recorder.ts](../src/ui/recorder.ts), [reel.ts](../src/ui/reel.ts) |
| Thẻ hiện ảnh hoặc video vừa xong | [keepsake.ts](../src/ui/keepsake.ts) |
| Phím tắt, con trỏ, công cụ | [main.ts](../src/main.ts) |

- **Chữ:** mỗi ngôn ngữ một bảng trong `words.ts`, thiếu bản dịch thì TypeScript báo lỗi. Thẻ HTML lấy chữ qua `data-text`, `data-title`, `data-label`. Chữ phụ thuộc trạng thái thì bọc trong `translated()`.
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
| `npm run test:browser` | Các bài trong `tests/browser/`, chạy lần lượt trên Chrome: xây, camera, cây, trời, chim, mặt tiền, cảm ứng mô phỏng. Cần máy chủ ở cổng 3002 |

Đặt bài mới vào đúng thư mục là lệnh tự chạy, không phải sửa `package.json`.

Sau khi sửa đồ hoạ, xem lại bằng mắt: xoay một vòng, zoom gần rồi lùi xa, đổi lưới, đổi ngày đêm, xây rồi hoàn tác.

TypeScript được cài hai bản có chủ đích: `tsc` là bản 7, còn gói tên `typescript` là bản 6 dành cho ESLint.

## Phát hành

- Bản web chạy tại [cloudbay.peter-present.xyz](https://cloudbay.peter-present.xyz/). Vercel tự dựng từ nhánh `main`.
- `dist/` là trang tĩnh, đặt được ở gốc của bất kỳ tên miền nào. Muốn đặt trong thư mục con thì thêm `base` vào [vite.config.ts](../vite.config.ts).
- **Đổi tên miền:** sửa `SITE_URL` trong vite.config.ts rồi build lại. Thẻ canonical, ảnh chia sẻ, `robots.txt`, `sitemap.xml` và `llms.txt` đều lấy địa chỉ từ đó.
- Icon và ảnh chia sẻ nằm trong [public](../public/), nội dung cho máy tìm kiếm nằm trong [seo](../seo/).
