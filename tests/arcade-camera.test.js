import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { arcadeCameraPose } from '../js/config/arcade-camera.js';

test('zooming into the cabinet preserves its framing when its Home position moves', () => {
  const camera = new PerspectiveCamera(30, 16 / 9, 0.01, 100);
  const projectScreen = (x) => {
    const { position, lookAt } = arcadeCameraPose({ x, y: -1.2, z: -2.5 });
    camera.position.copy(position);
    camera.lookAt(lookAt.x, lookAt.y, lookAt.z);
    camera.updateMatrixWorld();
    return new Vector3(x - 0.1, -0.25, -2.25).project(camera).toArray();
  };
  const reference = projectScreen(6.5);
  const onLaptop = projectScreen(5.2);
  reference.forEach((value, index) => assert.ok(Math.abs(value - onLaptop[index]) < 1e-10));
});
