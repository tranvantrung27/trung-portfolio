export function englishChapters(figure) {
  return [
    {
      id: 'bai-toan', title: 'Research question',
      body: `<p>A small spot on a leaf may signal disease. Its shape and position relative to the veins can offer clues too. LeafFormer explores how to combine both kinds of information in a compact classifier for guava, mango, and pomelo leaves.</p>
      <p>As lead author, I developed the CNN–Transformer model, built the image processing pipeline, and evaluated it on GMP-Leaf12. The research asks how much accuracy a model with roughly 1.59 million parameters can retain.</p>`,
    },
    {
      id: 'du-lieu', title: 'The GMP-Leaf12 dataset',
      body: `<p>The images were collected in Tân Thuận Bình, Đồng Tháp, Vietnam. The dataset covers 12 classes by species and leaf condition, including three healthy and nine affected classes. Guava whitefly and pomelo leaf miner are two examples.</p>
      <dl class="dataset-counts"><div><dt>Training</dt><dd>15,000 images</dd></div><div><dt>Validation</dt><dd>1,240 images</dd></div><div><dt>Test</dt><dd>1,254 images</dd></div></dl>
      <p>Of the 17,494 images, 1,254 were held out to evaluate the trained model. The metrics below are from this test set.</p>`,
    },
    {
      id: 'mo-hinh', title: 'How LeafFormer reads a leaf',
      body: `<p>The CNN captures local features such as leaf texture and the edges of spots. The Transformer models relationships between distant parts of the image. Each branch produces a 128-dimensional representation.</p>
      <p>A learned fusion gate weights the two representations for each image. Two leaves from the same species can receive different weights. The combined representation predicts one of the 12 classes.</p>`,
    },
    {
      id: 'ket-qua', title: 'Test results',
      body: `<table><caption>LeafFormer on the GMP-Leaf12 test set</caption><thead><tr><th scope="col">Metric</th><th scope="col">Result</th></tr></thead><tbody>
      <tr><th scope="row">Accuracy</th><td>97.37%</td></tr><tr><th scope="row">Macro precision</th><td>97.30%</td></tr><tr><th scope="row">Macro recall</th><td>97.59%</td></tr><tr><th scope="row">Macro F1</th><td>97.43%</td></tr></tbody></table>
      <p>Accuracy covers all test images. Macro metrics weight each class equally, so classes with fewer images count equally in the average. The table reports the model trained with knowledge distillation.</p>
      <p>In a separate seed-42 run without distillation, accuracy was 97.53% with adaptive fusion, 97.21% with mean fusion, and 97.45% with feature concatenation. Pairwise McNemar tests found no statistically significant differences. Across three seeds, the undistilled adaptive model averaged 97.29% ± 0.35%.</p>`,
    },
    {
      id: 'giai-thich', title: 'Reading individual predictions',
      body: `<p>These figures pair each input with a visualization. The percentage above each image is the model’s prediction score for that example. Colored regions help show which cues may have contributed to the prediction.</p>
      <h3>Tracing a lesion on a pomelo leaf</h3>` +
      figure('contour', 1291, 746, 'Yellow outline around a spot on a pomelo leaf', 'IMG_3252 · LeafFormer predicted Pomelo_Orange_Mold at 69.6%. The yellow outline marks the bright spot near the right edge of the leaf.') +
      `<h3>LIME on a guava leaf</h3>` +
      figure('lime', 1849, 727, 'Three LIME panels for a guava whitefly prediction', 'IMG_0768 · LIME estimates the effect of changing image regions for the Guava_Whitefly prediction. The middle panel outlines positive regions. Green marks support for the prediction and red marks an opposing contribution.') +
      `<h3>Score-CAM on mango and pomelo</h3><p>Score-CAM uses CNN activations to build a heatmap for the predicted class. Warmer colors show a stronger response in the visualization. The gate weight shows how much the CNN branch contributed to the fused representation for that image.</p>` +
      figure('score-cam-mango', 1291, 746, 'A spotted mango leaf with its Score-CAM heatmap', 'IMG_0414 · Mango_Gall scored 74.2%, with a CNN gate weight of 0.15. The warmer region on the right includes the area with several visible spots.') +
      figure('score-cam-pomelo', 1291, 746, 'A pomelo leaf with a winding trail and its Score-CAM heatmap', 'IMG_4584 · Pomelo_Leaf_Miner scored 75.5%, with a CNN gate weight of 0.12. The warm area extends beyond the winding trail visible in the source image.'),
    },
    {
      id: 'ket-luan', title: 'Conclusions and limitations',
      body: `<p>Across 23 baseline configurations, LeafFormer’s strength was the balance between accuracy and parameter count. The visualizations show where the model responds on individual samples. Confirming lesion boundaries requires independent expert annotations.</p>
      <p>The findings cover the three species in GMP-Leaf12. Generalization to other growing regions and performance on edge devices need separate evaluation before field deployment.</p>`,
    },
  ];
}
