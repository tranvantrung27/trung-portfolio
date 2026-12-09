/**
 * CONTENT CONFIG — Single source of truth for all dynamic content.
 * To update links, projects, or skills — edit THIS file only.
 */

export const social = {
  github: 'https://github.com/tranvantrung27',
  email: 'trantrung04.contact@gmail.com',
};

export const projects = [
  {
    slug: 'leafformer',
    domain: 'Thị giác máy tính',
    title: 'LeafFormer',
    featured: true,
    role: 'Tác giả chính · ICEBA 2026',
    desc: 'Mô hình CNN–Transformer nhẹ phân loại 12 nhóm lá ổi, xoài và bưởi, gồm cả lá khỏe và lá bệnh.',
    contribution: 'Mình phát triển mô hình kết hợp đặc trưng cục bộ từ CNN và ngữ cảnh toàn ảnh từ Transformer. Mình xây dựng quy trình tiền xử lý, huấn luyện và đánh giá bằng PyTorch, đồng thời áp dụng knowledge distillation khi huấn luyện.',
    outcome: 'Nhóm đánh giá mô hình trên 1.254 ảnh kiểm thử trong bộ GMP-Leaf12. Với cấu hình huấn luyện dùng knowledge distillation, LeafFormer đạt độ chính xác 97,37% và macro F1 đạt 97,43%.',
    paper: { label: 'Đọc bài báo ICEBA 2026 (PDF)', href: '../assets/pdf/leafformer-iceba-2026.pdf' },
    metrics: [
      { value: '97,37%', label: 'Độ chính xác trên tập kiểm thử GMP-Leaf12' },
      { value: '1,59 triệu', label: 'Tham số có thể huấn luyện' },
    ],
    tech: ['Python', 'PyTorch', 'CNN', 'Vision Transformer'],
    links: { github: 'https://github.com/tranvantrung27/GMP-Leaf12-Benchmark' },
  },
  {
    slug: 'maxconst',
    domain: 'Phát triển web',
    title: 'MAXCONST',
    role: 'Lập trình viên full-stack',
    desc: 'Website giới thiệu doanh nghiệp thiết kế và xây dựng trọn gói.',
    contribution: 'Mình xây dựng giao diện responsive, REST API và hệ thống quản lý dữ liệu, đồng thời tích hợp chatbot tư vấn khách hàng.',
    outcome: 'Frontend được triển khai trên Cloudflare Pages, backend trên Render.',
    tech: ['React', 'TypeScript', 'Node.js', 'MongoDB'],
    links: { website: 'https://maxconst.pages.dev/' },
  },
  {
    slug: 'bai-do-xe-thong-minh',
    domain: 'Điện toán đám mây và IoT',
    title: 'Hệ thống bãi đỗ xe thông minh',
    role: 'Thực tập sinh · First Cloud Journey AI',
    desc: 'Hệ thống nhận diện biển số để theo dõi và ghi nhận phương tiện ra vào.',
    contribution: 'Mình phát triển luồng nhận diện biển số và tích hợp ESP32-CAM, cảm biến IoT cùng các dịch vụ AWS để thu thập, xử lý và lưu thông tin lượt xe.',
    tech: ['AWS', 'ESP32-CAM', 'IoT', 'Computer Vision'],
    links: { report: 'https://tranvantrung27.github.io/aws-report/' },
  },
];
