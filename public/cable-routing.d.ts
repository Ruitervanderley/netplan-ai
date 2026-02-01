/** Exported memory */
export declare const memory: WebAssembly.Memory;
/**
 * assembly/index/init
 * @param maxWalls `i32`
 */
export declare function init(maxWalls: number): void;
/**
 * assembly/index/getWallsPointer
 * @returns `usize`
 */
export declare function getWallsPointer(): number;
/**
 * assembly/index/setWallsCount
 * @param count `i32`
 */
export declare function setWallsCount(count: number): void;
/**
 * assembly/index/getPathPointer
 * @returns `usize`
 */
export declare function getPathPointer(): number;
/**
 * assembly/index/getPathLength
 * @returns `i32`
 */
export declare function getPathLength(): number;
/**
 * assembly/index/findPath
 * @param sx `f64`
 * @param sy `f64`
 * @param ex `f64`
 * @param ey `f64`
 * @returns `bool`
 */
export declare function findPath(sx: number, sy: number, ex: number, ey: number): boolean;
