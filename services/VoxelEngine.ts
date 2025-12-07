/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/


import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { AppState, SimulationVoxel, RebuildTarget, VoxelData } from '../types';
import { CONFIG, COLORS } from '../utils/voxelConstants';

export class VoxelEngine {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private instanceMesh: THREE.InstancedMesh | null = null;
  private dummy = new THREE.Object3D();
  
  private voxels: SimulationVoxel[] = [];
  private rebuildTargets: RebuildTarget[] = [];
  private rebuildStartTime: number = 0;
  
  private state: AppState = AppState.STABLE;
  private onStateChange: (state: AppState) => void;
  private onCountChange: (count: number) => void;
  private animationId: number = 0;

  constructor(
    container: HTMLElement, 
    onStateChange: (state: AppState) => void,
    onCountChange: (count: number) => void
  ) {
    this.container = container;
    this.onStateChange = onStateChange;
    this.onCountChange = onCountChange;

    // Init Three.js
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(CONFIG.BG_COLOR);
    // Adjusted fog for larger models (Robot)
    this.scene.fog = new THREE.Fog(CONFIG.BG_COLOR, 120, 500);

    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.set(40, 40, 80);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.5;
    this.controls.target.set(0, 10, 0);

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(50, 80, 50);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.left = -50;
    dirLight.shadow.camera.right = 50;
    dirLight.shadow.camera.top = 50;
    dirLight.shadow.camera.bottom = -50;
    dirLight.shadow.bias = -0.0005;
    this.scene.add(dirLight);

    // Floor
    const planeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 1 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), planeMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = CONFIG.FLOOR_Y;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.animate = this.animate.bind(this);
    this.animate();
  }

  public loadInitialModel(data: VoxelData[]) {
    this.createVoxels(data);
    this.onCountChange(this.voxels.length);
    this.state = AppState.STABLE;
    this.onStateChange(this.state);
    
    // Auto adjust camera target roughly based on height
    let maxY = 0;
    data.forEach(v => { if (v.y > maxY) maxY = v.y; });
    
    // Smoothly move target
    this.controls.target.set(0, maxY / 2, 0);
    
    // Adjust camera distance if model is huge
    if (maxY > 50) {
        this.camera.position.set(80, 60, 120);
    } else {
        this.camera.position.set(40, 40, 80);
    }
  }

  private createVoxels(data: VoxelData[]) {
    // Clear existing
    if (this.instanceMesh) {
      this.scene.remove(this.instanceMesh);
      this.instanceMesh.geometry.dispose();
      if (Array.isArray(this.instanceMesh.material)) {
          this.instanceMesh.material.forEach(m => m.dispose());
      } else {
          this.instanceMesh.material.dispose();
      }
    }

    this.voxels = data.map((v, i) => {
        const c = new THREE.Color(v.color);
        const baseColor = v.color;
        // Slight color variation for realism
        c.offsetHSL(0, 0, (Math.random() * 0.06) - 0.03);
        return {
            id: i,
            x: v.x, y: v.y, z: v.z, 
            color: c,
            baseColor: baseColor,
            vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0,
            rvx: 0, rvy: 0, rvz: 0
        };
    });

    const geometry = new THREE.BoxGeometry(CONFIG.VOXEL_SIZE - 0.05, CONFIG.VOXEL_SIZE - 0.05, CONFIG.VOXEL_SIZE - 0.05);
    const material = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.2 });
    this.instanceMesh = new THREE.InstancedMesh(geometry, material, this.voxels.length);
    this.instanceMesh.castShadow = true;
    this.instanceMesh.receiveShadow = true;
    this.scene.add(this.instanceMesh);

    this.draw();
  }

  private draw() {
    if (!this.instanceMesh) return;
    this.voxels.forEach((v, i) => {
        this.dummy.position.set(v.x, v.y, v.z);
        this.dummy.rotation.set(v.rx, v.ry, v.rz);
        this.dummy.updateMatrix();
        this.instanceMesh!.setMatrixAt(i, this.dummy.matrix);
        this.instanceMesh!.setColorAt(i, v.color);
    });
    this.instanceMesh.instanceMatrix.needsUpdate = true;
    this.instanceMesh.instanceColor!.needsUpdate = true;
  }

  public dismantle() {
    if (this.state !== AppState.STABLE) return;
    this.state = AppState.DISMANTLING;
    this.onStateChange(this.state);

    this.voxels.forEach(v => {
        const force = 0.5 + Math.random() * 0.5;
        v.vx = (Math.random() - 0.5) * force;
        v.vy = Math.random() * 0.5;
        v.vz = (Math.random() - 0.5) * force;
        v.rvx = (Math.random() - 0.5) * 0.2;
        v.rvy = (Math.random() - 0.5) * 0.2;
        v.rvz = (Math.random() - 0.5) * 0.2;
    });
  }

  // Get color distance between a HEX integer and another HEX integer
  private getColorDistHex(c1: number, c2: number): number {
      const r1 = (c1 >> 16) & 255;
      const g1 = (c1 >> 8) & 255;
      const b1 = c1 & 255;
      
      const r2 = (c2 >> 16) & 255;
      const g2 = (c2 >> 8) & 255;
      const b2 = c2 & 255;
      
      return Math.sqrt(Math.pow(r1 - r2, 2) + Math.pow(g1 - g2, 2) + Math.pow(b1 - b2, 2));
  }

  public rebuild(targetModel: VoxelData[]) {
    if (this.state === AppState.REBUILDING) return;

    // --- OPTIMIZED MATCHING ALGORITHM ---
    
    // 1. Bucket available voxels by their base color
    const availableByColor = new Map<number, number[]>();
    this.voxels.forEach((v, i) => {
        if (!availableByColor.has(v.baseColor)) {
            availableByColor.set(v.baseColor, []);
        }
        availableByColor.get(v.baseColor)!.push(i);
    });

    const mappings: RebuildTarget[] = new Array(this.voxels.length).fill(null);
    const assignedVoxels = new Set<number>();

    // 2. Assign targets
    targetModel.forEach(target => {
        let bestIdx = -1;
        const targetColor = target.color;

        // Try exact match
        const exactMatches = availableByColor.get(targetColor);
        if (exactMatches && exactMatches.length > 0) {
            bestIdx = exactMatches.pop()!;
        } else {
            // Try fallback: find closest color bucket that has availability
            let minDist = Infinity;
            let bestColorKey = -1;

            for (const [colorKey, indices] of availableByColor.entries()) {
                if (indices.length === 0) continue;
                const dist = this.getColorDistHex(colorKey, targetColor);
                if (dist < minDist) {
                    minDist = dist;
                    bestColorKey = colorKey;
                }
            }

            if (bestColorKey !== -1) {
                bestIdx = availableByColor.get(bestColorKey)!.pop()!;
            }
        }

        if (bestIdx !== -1) {
            assignedVoxels.add(bestIdx);
            // Height-based delay for "building up" effect
            const h = Math.max(0, (target.y - CONFIG.FLOOR_Y) / 10);
            mappings[bestIdx] = {
                x: target.x, y: target.y, z: target.z,
                delay: h * 100 // ms per unit height roughly
            };
        }
    });

    // 3. Mark remaining as rubble
    for (let i = 0; i < this.voxels.length; i++) {
        if (!mappings[i]) {
            mappings[i] = {
                x: this.voxels[i].x, y: this.voxels[i].y, z: this.voxels[i].z,
                isRubble: true, delay: 0
            };
        }
    }

    this.rebuildTargets = mappings;
    this.rebuildStartTime = Date.now();
    this.state = AppState.REBUILDING;
    this.onStateChange(this.state);
  }

  private updatePhysics() {
    if (this.state === AppState.DISMANTLING) {
        this.voxels.forEach(v => {
            v.vy -= 0.04; // Gravity
            v.x += v.vx; v.y += v.vy; v.z += v.vz;
            v.rx += v.rvx; v.ry += v.rvy; v.rz += v.rvz;

            // Floor bounce
            if (v.y < CONFIG.FLOOR_Y + 0.5) {
                v.y = CONFIG.FLOOR_Y + 0.5;
                v.vy *= -0.6; // Damping
                v.vx *= 0.95; 
                v.vz *= 0.95;
                v.rvx *= 0.9; v.rvy *= 0.9; v.rvz *= 0.9;
                
                // Stop small jitters
                if (Math.abs(v.vy) < 0.1) v.vy = 0;
            }
        });
    } else if (this.state === AppState.REBUILDING) {
        const now = Date.now();
        const elapsed = now - this.rebuildStartTime;
        let allDone = true;

        this.voxels.forEach((v, i) => {
            const t = this.rebuildTargets[i];
            if (t.isRubble) {
                // Rubble stays on floor / physics-simulated slowly or just stopped
                if (v.y > CONFIG.FLOOR_Y + 0.5) {
                    v.vy -= 0.05;
                    v.y += v.vy;
                    if (v.y < CONFIG.FLOOR_Y + 0.5) {
                        v.y = CONFIG.FLOOR_Y + 0.5;
                        v.vy = 0;
                    }
                }
                return;
            }

            if (elapsed < t.delay) {
                allDone = false;
                // Keep physics alive while waiting
                 if (v.y > CONFIG.FLOOR_Y + 0.5) {
                    v.vy -= 0.05;
                    v.y += v.vy;
                    if (v.y < CONFIG.FLOOR_Y + 0.5) {
                        v.y = CONFIG.FLOOR_Y + 0.5;
                        v.vy = 0;
                    }
                }
                return;
            }

            const speed = 0.15; // Building speed
            const dx = t.x - v.x;
            const dy = t.y - v.y;
            const dz = t.z - v.z;
            
            v.x += dx * speed;
            v.y += dy * speed;
            v.z += dz * speed;

            // Rotate back to zero
            v.rx += (0 - v.rx) * speed;
            v.ry += (0 - v.ry) * speed;
            v.rz += (0 - v.rz) * speed;

            // Check if reached
            if (dx*dx + dy*dy + dz*dz > 0.01) {
                allDone = false;
            } else {
                // Snap to grid
                v.x = t.x; v.y = t.y; v.z = t.z;
                v.rx = 0; v.ry = 0; v.rz = 0;
            }
        });

        if (allDone) {
            this.state = AppState.STABLE;
            this.onStateChange(this.state);
        }
    }
  }

  private animate() {
    this.animationId = requestAnimationFrame(this.animate);
    this.controls.update();
    this.updatePhysics();
    
    // Optimize: only draw if moving or camera rotating
    if (this.state !== AppState.STABLE || this.controls.autoRotate || this.controls.enableDamping) {
        this.draw();
    }
    
    this.renderer.render(this.scene, this.camera);
  }

  public handleResize() {
      if (this.camera && this.renderer) {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
      }
  }
  
  public setAutoRotate(enabled: boolean) {
    if (this.controls) {
        this.controls.autoRotate = enabled;
    }
  }

  public getJsonData(): string {
      const data = this.voxels.map((v, i) => ({
          id: i,
          x: +v.x.toFixed(2),
          y: +v.y.toFixed(2),
          z: +v.z.toFixed(2),
          c: '#' + v.color.getHexString()
      }));
      return JSON.stringify(data, null, 2);
  }
  
  public getUniqueColors(): string[] {
    const colors = new Set<string>();
    this.voxels.forEach(v => {
        colors.add('#' + v.color.getHexString());
    });
    return Array.from(colors);
  }

  public cleanup() {
    cancelAnimationFrame(this.animationId);
    this.container.removeChild(this.renderer.domElement);
    this.renderer.dispose();
  }
}