import { englishChapters } from './leafformer-report-en.js';

function figure(file, width, height, alt, caption, language = 'vi') {
  const url = `../assets/projects/leafformer/${file}.png`;
  const open = language === 'en' ? 'Open original image' : 'Mở ảnh gốc';
  return `<figure><a href="${url}" target="_blank" rel="noopener" aria-label="${open}: ${alt}">
    <img src="${url}" width="${width}" height="${height}" loading="lazy" alt="${alt}">
    </a><figcaption>${caption}</figcaption></figure>`;
}

const chapters = [
  {
    id: 'bai-toan', title: 'Bài toán nghiên cứu',
    body: `<p>Một đốm nhỏ trên lá có thể chứa dấu hiệu bệnh, nhưng hình dạng và vị trí của nó so với gân lá cũng mang thông tin. LeafFormer nghiên cứu cách kết hợp hai góc nhìn đó trong một mô hình đủ nhỏ để phân loại ảnh lá ổi, xoài và bưởi.</p>
    <p>Trong vai trò tác giả chính, mình phát triển mô hình kết hợp CNN và Transformer, xây dựng quy trình xử lý ảnh và đánh giá kết quả trên GMP-Leaf12. Câu hỏi trọng tâm là có thể giữ độ chính xác đến đâu với khoảng 1,59 triệu tham số.</p>`,
  },
  {
    id: 'du-lieu', title: 'Bộ ảnh GMP-Leaf12',
    body: `<p>Ảnh được thu thập ngoài thực địa tại xã Tân Thuận Bình, Đồng Tháp. Bộ dữ liệu có 12 nhóm theo loài cây và tình trạng lá, gồm ba nhóm lá khỏe và chín nhóm mang dấu hiệu bệnh hoặc sâu hại. Chẳng hạn, bọ phấn trên lá ổi và sâu vẽ bùa trên lá bưởi là hai nhãn riêng.</p>
    <dl class="dataset-counts"><div><dt>Huấn luyện</dt><dd>15.000 ảnh</dd></div><div><dt>Kiểm định</dt><dd>1.240 ảnh</dd></div><div><dt>Kiểm thử</dt><dd>1.254 ảnh</dd></div></dl>
    <p>Trong tổng số 17.494 ảnh, tập kiểm thử được giữ riêng để đánh giá mô hình sau huấn luyện. Các chỉ số dưới đây được tính trên 1.254 ảnh của tập này.</p>`,
  },
  {
    id: 'mo-hinh', title: 'Cách LeafFormer đọc một chiếc lá',
    body: `<p>Nhánh CNN trích xuất đặc điểm cục bộ như kết cấu bề mặt và ranh giới đốm lá. Nhánh Transformer biểu diễn quan hệ giữa các vùng cách xa nhau trong ảnh. Mỗi nhánh tạo ra một biểu diễn 128 chiều.</p>
    <p>Một cổng hợp nhất học cách phân bổ trọng số cho hai biểu diễn theo từng ảnh. Vì vậy, hai ảnh cùng một loài cây vẫn có thể nhận trọng số khác nhau. Biểu diễn sau hợp nhất được dùng để dự đoán một trong 12 nhãn.</p>`,
  },
  {
    id: 'ket-qua', title: 'Kết quả kiểm thử',
    body: `<table><caption>LeafFormer trên tập kiểm thử GMP-Leaf12</caption><thead><tr><th scope="col">Chỉ số</th><th scope="col">Kết quả</th></tr></thead><tbody>
    <tr><th scope="row">Độ chính xác</th><td>97,37%</td></tr><tr><th scope="row">Macro precision</th><td>97,30%</td></tr><tr><th scope="row">Macro recall</th><td>97,59%</td></tr><tr><th scope="row">Macro F1</th><td>97,43%</td></tr></tbody></table>
    <p>Độ chính xác tính trên toàn bộ ảnh kiểm thử. Các chỉ số macro cho mỗi lớp trọng số ngang nhau, nên kết quả của lớp ít ảnh vẫn có ảnh hưởng tương đương khi lấy trung bình. Các số liệu trong bảng thuộc mô hình dùng chưng cất tri thức.</p>
    <p>Trong thí nghiệm riêng ở seed 42, mô hình không dùng chưng cất đạt 97,53% với cổng thích ứng, 97,21% khi lấy trung bình hai nhánh và 97,45% khi nối đặc trưng. Kiểm định McNemar theo từng cặp chưa cho thấy khác biệt có ý nghĩa thống kê. Qua ba seed, phiên bản thích ứng không dùng chưng cất đạt trung bình 97,29% ± 0,35%.</p>`,
  },
  {
    id: 'giai-thich', title: 'Đọc kết quả trên từng ảnh',
    body: `<p>Bốn hình dưới đây đặt ảnh đầu vào cạnh kết quả trực quan hóa. Tỷ lệ phía trên mỗi hình là điểm dự đoán của ảnh đó. Các vùng màu giúp khảo sát tín hiệu mô hình sử dụng khi chọn nhãn.</p>
    <h3>Đường viền tổn thương trên lá bưởi</h3>` +
    figure('contour', 1291, 746, 'Đốm trên lá bưởi được khoanh viền vàng', 'IMG_3252 · Mô hình dự đoán Pomelo_Orange_Mold với điểm 69,6%. Đường viền vàng bao quanh vùng có đốm sáng gần mép phải của lá, giúp đối chiếu vị trí được làm nổi bật với ảnh gốc.') +
    `<h3>LIME trên lá ổi</h3>` +
    figure('lime', 1849, 727, 'Ba khung LIME cho dự đoán bọ phấn trên lá ổi', 'IMG_0768 · Với nhãn Guava_Whitefly, LIME ước lượng ảnh hưởng khi thay đổi từng vùng ảnh. Khung giữa đánh dấu các vùng đóng góp tích cực bằng viền vàng. Ở khung bên phải, màu xanh cho thấy vùng ủng hộ dự đoán, màu đỏ biểu thị chiều ngược lại.') +
    `<h3>Score-CAM trên lá xoài và lá bưởi</h3><p>Score-CAM dùng tín hiệu từ nhánh CNN để tạo bản đồ nhiệt theo lớp dự đoán. Màu nóng cho thấy vùng có đáp ứng mạnh hơn trong hình trực quan hóa. Trọng số cổng CNN ghi trên hình mô tả cách hợp nhất hai nhánh cho riêng ảnh đó.</p>` +
    figure('score-cam-mango', 1291, 746, 'Ảnh lá xoài có đốm và bản đồ nhiệt Score-CAM', 'IMG_0414 · Dự đoán Mango_Gall đạt 74,2%, trọng số cổng CNN là 0,15. Vùng nóng trải rộng về bên phải phiến lá, bao gồm cả khu vực có nhiều đốm trên ảnh gốc.') +
    figure('score-cam-pomelo', 1291, 746, 'Ảnh lá bưởi có đường ngoằn ngoèo và bản đồ nhiệt', 'IMG_4584 · Dự đoán Pomelo_Leaf_Miner đạt 75,5%, trọng số cổng CNN là 0,12. Đường ngoằn ngoèo hiện rõ trong ảnh gốc, còn vùng nóng trải trên diện tích rộng hơn đường này.'),
  },
  {
    id: 'ket-luan', title: 'Kết luận và giới hạn',
    body: `<p>Qua đối chiếu với 23 cấu hình tham chiếu, điểm mạnh của LeafFormer là cân bằng giữa độ chính xác và số tham số. Các hình giải thích cho thấy vị trí mô hình phản ứng trên từng mẫu. Việc xác nhận ranh giới tổn thương cần chú thích độc lập từ chuyên gia.</p><p>Kết quả hiện phản ánh ba loài cây trong GMP-Leaf12. Khả năng khái quát sang vùng canh tác khác và tốc độ suy luận trên thiết bị biên cần được đo riêng trước khi triển khai thực địa.</p>`,
  },
];

export function renderLeafReport(container, language = 'vi') {
  const isEnglish = language === 'en';
  const localized = isEnglish ? englishChapters((...fields) => figure(...fields, 'en')) : chapters;
  const toc = isEnglish ? 'Contents' : 'Mục lục';
  const resources = isEnglish ? 'References and source code' : 'Tài liệu và mã nguồn';
  const contents = localized.map(({ id, title }) => `<li><a href="#${id}">${title}</a></li>`).join('');
  container.innerHTML = `<nav class="report-toc" aria-label="${toc}"><h2>${toc}</h2><ol>${contents}<li><a href="#tai-lieu">${resources}</a></li></ol></nav>
    <div class="report-chapters">${localized.map(({ id, title, body }) => `<section id="${id}"><h2>${title}</h2>${body}</section>`).join('')}</div>`;
  container.hidden = false;
}
