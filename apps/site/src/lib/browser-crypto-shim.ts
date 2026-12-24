/**
 * 浏览器端空桩：防止客户端组件经由 @powerrack/catalog 桶导出触发 Turbopack 解析未调用的 node:crypto。
 * 服务端与构建期仍使用真实 Node.js `node:crypto`。
 */
export function createHash(): never {
  throw new Error("node:crypto createHash is server-only and not available in browser bundles.");
}
