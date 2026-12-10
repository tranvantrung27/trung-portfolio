export function arcadeCameraPose({ x, y, z }) {
  return {
    position: { x: x - 1, y: y + 1.2, z: z + 1 },
    lookAt: { x, y: y + 1.1, z },
  };
}
