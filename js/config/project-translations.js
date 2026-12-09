const english = {
  leafformer: {
    domain: 'Computer Vision',
    role: 'Lead author · ICEBA 2026',
    desc: 'A lightweight CNN–Transformer that classifies 12 healthy and diseased leaf categories across guava, mango, and pomelo.',
    contribution: 'I developed the model combining local CNN features and global Transformer context. I built the preprocessing, training, and evaluation pipeline in PyTorch and applied knowledge distillation during training.',
    outcome: 'We evaluated LeafFormer on 1,254 GMP-Leaf12 test images. The knowledge distillation model achieved 97.37% accuracy and a macro F1 of 97.43%.',
    metrics: [
      { value: '97.37%', label: 'Accuracy on the GMP-Leaf12 test set' },
      { value: '1.59 million', label: 'Trainable parameters' },
    ],
  },
  maxconst: {
    domain: 'Web Development',
    role: 'Full-stack Developer',
    desc: 'A website for a design-build firm offering turnkey construction services.',
    contribution: 'I built the responsive interface, REST API, and data management features, and integrated a chatbot for customer questions.',
    outcome: 'The frontend runs on Cloudflare Pages and the backend on Render.',
  },
  'bai-do-xe-thong-minh': {
    domain: 'Cloud & IoT',
    title: 'Smart Parking System',
    role: 'Intern · First Cloud Journey AI',
    desc: 'License plate recognition for tracking and recording vehicle entry and exit.',
    contribution: 'I built the license plate recognition pipeline and integrated ESP32-CAM, IoT sensors, and AWS services to capture, process, and store vehicle events.',
  },
};

export function localizeProject(project, language) {
  return language === 'en' ? { ...project, ...english[project.slug] } : project;
}
