import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { meshToTriangles } from './trimesh.ts';

describe('meshToTriangles', () => {
  it('returns world-space vertices and the index', () => {
    const mesh = new Mesh(new BoxGeometry(2, 2, 2));
    mesh.position.set(10, 0, 0);
    const { vertices, indices } = meshToTriangles(mesh);
    expect(vertices.length).toBe(mesh.geometry.getAttribute('position').count * 3);
    expect(indices.length).toBe(36);
    expect(Math.min(...vertices.filter((_, i) => i % 3 === 0))).toBe(9);
  });

  it('builds an index for non-indexed geometry', () => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 0, 1], 3));
    expect([...meshToTriangles(new Mesh(geometry)).indices]).toEqual([0, 1, 2]);
  });
});
