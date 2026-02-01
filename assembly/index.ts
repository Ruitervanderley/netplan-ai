// AssemblyScript Pathfinding for NetPlan AI
// Optimized for strict types and speed using Flat Grid (No Maps)

// --- Memory Layout ---
// Walls: [x1, y1, x2, y2]
let wallsPtr: usize = 0;
let wallsCount: i32 = 0;
const WALL_STRIDE: i32 = 4;

const MAX_PATH_NODES = 2000;
let pathBufferPtr: usize = 0;
let pathLen: i32 = 0;

const GRID_SIZE: f64 = 10.0;

// Grid for Closed Set
const MAX_GRID_WIDTH: i32 = 4000; // 40,000 px
const MAX_GRID_HEIGHT: i32 = 3000; // 30,000 px
// Total = 12,000,000 bytes = 12MB
let closedSetPtr: usize = 0;

// --- Init ---
export function init(maxWalls: i32): void {
    wallsPtr = heap.alloc(maxWalls * WALL_STRIDE * 8) as usize;
    pathBufferPtr = heap.alloc(MAX_PATH_NODES * 2 * 8) as usize;
    closedSetPtr = heap.alloc(MAX_GRID_WIDTH * MAX_GRID_HEIGHT) as usize;
}

export function getWallsPointer(): usize {
    return wallsPtr;
}

export function setWallsCount(count: i32): void {
    wallsCount = count;
}

export function getPathPointer(): usize {
    return pathBufferPtr;
}

export function getPathLength(): i32 {
    return pathLen;
}

// --- Helpers ---
function clearClosedSet(): void {
    memory.fill(closedSetPtr, 0, MAX_GRID_WIDTH * MAX_GRID_HEIGHT);
}

function isPointBlocked(x: f64, y: f64, padding: f64): boolean {
    let ptr = wallsPtr;
    for (let i = 0; i < wallsCount; i++) {
        let x1 = load<f64>(ptr);
        let y1 = load<f64>(ptr + 8);
        let x2 = load<f64>(ptr + 16);
        let y2 = load<f64>(ptr + 24);
        ptr += 32;

        let minX = Math.min(x1, x2) - padding;
        let maxX = Math.max(x1, x2) + padding;
        let minY = Math.min(y1, y2) - padding;
        let maxY = Math.max(y1, y2) + padding;

        if (x < minX || x > maxX || y < minY || y > maxY) continue;

        let A = x - x1;
        let B = y - y1;
        let C = x2 - x1;
        let D = y2 - y1;

        let lenSq = C * C + D * D;
        let param = -1.0;
        if (lenSq != 0.0) param = (A * C + B * D) / lenSq;

        let xx: f64, yy: f64;

        if (param < 0.0) {
            xx = x1;
            yy = y1;
        } else if (param > 1.0) {
            xx = x2;
            yy = y2;
        } else {
            xx = x1 + param * C;
            yy = y1 + param * D;
        }

        let dx = x - xx;
        let dy = y - yy;
        let dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < padding) return true;
    }
    return false;
}

// --- Structures ---
class PathNode {
    x: f64;
    y: f64;
    g: f64;
    f: f64;
    parent: PathNode | null;

    constructor(x: f64, y: f64, g: f64, f: f64, parent: PathNode | null) {
        this.x = x;
        this.y = y;
        this.g = g;
        this.f = f;
        this.parent = parent;
    }
}

class MinHeap {
    data: PathNode[] = [];

    push(node: PathNode): void {
        this.data.push(node);
        this.bubbleUp(this.data.length - 1);
    }

    pop(): PathNode | null {
        if (this.data.length == 0) return null;
        let result = this.data[0];
        let last = this.data.pop();
        if (this.data.length > 0) {
            this.data[0] = last;
            this.sinkDown(0);
        }
        return result;
    }

    size(): i32 {
        return this.data.length;
    }

    bubbleUp(index: i32): void {
        while (index > 0) {
            let parent = (index - 1) >> 1;
            if (this.data[index].f >= this.data[parent].f) break;
            let temp = this.data[index];
            this.data[index] = this.data[parent];
            this.data[parent] = temp;
            index = parent;
        }
    }

    sinkDown(index: i32): void {
        let size = this.data.length;
        while (true) {
            let left = (index << 1) + 1;
            let right = left + 1;
            let swap = -1;

            if (left < size) {
                if (this.data[left].f < this.data[index].f) swap = left;
            }
            if (right < size) {
                if (
                    (swap == -1 && this.data[right].f < this.data[index].f) ||
                    (swap != -1 && this.data[right].f < this.data[left].f)
                ) {
                    swap = right;
                }
            }

            if (swap == -1) break;
            let temp = this.data[index];
            this.data[index] = this.data[swap];
            this.data[swap] = temp;
            index = swap;
        }
    }
}

// --- Main Pathfinding ---
export function findPath(sx: f64, sy: f64, ex: f64, ey: f64): boolean {
    pathLen = 0;
    clearClosedSet();

    let openSet = new MinHeap();

    let hStart = Math.abs(sx - ex) + Math.abs(sy - ey);
    openSet.push(new PathNode(sx, sy, 0.0, hStart, null));

    let iterations: i32 = 0;
    const MAX_ITERATIONS: i32 = 50000;

    while (openSet.size() > 0) {
        if (iterations > MAX_ITERATIONS) return false;
        iterations++;

        let current = openSet.pop();
        if (current == null) break;

        // Check Goal
        if (Math.abs(current.x - ex) < GRID_SIZE && Math.abs(current.y - ey) < GRID_SIZE) {
            let count: i32 = 0;
            let temp: PathNode | null = current;
            while (temp != null) {
                count++;
                temp = temp.parent;
            }

            if (count > MAX_PATH_NODES) count = MAX_PATH_NODES;
            pathLen = count + 1;

            let p = pathBufferPtr + (count * 16);
            store<f64>(p, ex);
            store<f64>(p + 8, ey);

            let idx = count - 1;
            let node: PathNode | null = current;
            while (node != null && idx >= 0) {
                let ptr = pathBufferPtr + (idx * 16);
                store<f64>(ptr, node.x);
                store<f64>(ptr + 8, node.y);
                node = node.parent;
                idx--;
            }
            return true;
        }

        // Grid Coordinates
        let kx = (current.x / GRID_SIZE) as i32;
        let ky = (current.y / GRID_SIZE) as i32;

        // Bounds Check & Closed Set
        if (kx >= 0 && kx < MAX_GRID_WIDTH && ky >= 0 && ky < MAX_GRID_HEIGHT) {
            let idx = ky * MAX_GRID_WIDTH + kx;
            // Check closed (byte at ptr + idx)
            if (load<u8>(closedSetPtr + idx) != 0) continue;
            // Mark closed
            store<u8>(closedSetPtr + idx, 1);
        } else {
            continue; // OOB
        }

        // Neighbors
        let neighborsX: f64[] = [GRID_SIZE, -GRID_SIZE, 0.0, 0.0];
        let neighborsY: f64[] = [0.0, 0.0, GRID_SIZE, -GRID_SIZE];

        for (let i = 0; i < 4; i++) {
            let nx = current.x + neighborsX[i];
            let ny = current.y + neighborsY[i];

            let blocked = isPointBlocked(nx, ny, 10.0);
            let isNearTarget = (Math.abs(nx - ex) + Math.abs(ny - ey)) < 100.0;
            let isNearStart = (Math.abs(nx - sx) + Math.abs(ny - sy)) < 100.0;

            if (blocked && !isNearTarget && !isNearStart) continue;

            let g = current.g + GRID_SIZE;
            if (blocked) g += 10000.0;

            let h = (Math.abs(nx - ex) + Math.abs(ny - ey)) * 1.001;
            let f = g + h;

            openSet.push(new PathNode(nx, ny, g, f, current));
        }
    }

    return false;
}
