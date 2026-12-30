import { CanvasTexture, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry } from 'three';

/** Soft dark spots under things that move. They hold everything on the ground, on every computer. */
export class Blobs {
  readonly mesh: InstancedMesh;
  private at = 0;
  private matrix = new Matrix4();

  constructor(private most = 48, strength = 0.5) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const pen = canvas.getContext('2d')!;
    const soft = pen.createRadialGradient(32, 32, 2, 32, 32, 32);
    soft.addColorStop(0, 'rgba(255,255,255,1)');
    soft.addColorStop(0.45, 'rgba(255,255,255,0.7)');
    soft.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = soft;
    pen.fillRect(0, 0, 64, 64);
    const paint = new MeshBasicMaterial({ color: '#030b14', alphaMap: new CanvasTexture(canvas), transparent: true, opacity: strength, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    // The picture has its shape in alpha, an alpha map reads green.
    pen.globalCompositeOperation = 'destination-over';
    pen.fillStyle = '#000';
    pen.fillRect(0, 0, 64, 64);
    this.mesh = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), paint, most);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.count = 0;
  }

  begin() { this.at = 0; }
  /** A spot at x, z on a floor, as wide and long as the thing, turned with it. */
  put(x: number, y: number, z: number, wide: number, long = wide, turn = 0) {
    if (this.at >= this.most) return;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    this.matrix.set(wide * c, 0, long * s, x, 0, 1, 0, y + 0.004, -wide * s, 0, long * c, z, 0, 0, 0, 1);
    this.mesh.setMatrixAt(this.at++, this.matrix);
  }
  end() { this.mesh.count = this.at; this.mesh.instanceMatrix.needsUpdate = true; }
}
