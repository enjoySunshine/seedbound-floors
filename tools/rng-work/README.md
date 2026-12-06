# RNG 归属改造的验证工具（verification harness）

这个目录用来证明「随机源归属理顺」前后的生成结果完全一致。所有脚本都用
Node 直接运行（本目录 `package.json` 声明了 ESM），依赖的是仓库构建产物 `lib/`。

## 文件

- `common.js` — 共用逻辑：各生成器的固定尺寸、Cellular（随机填充 0.5 →
  迭代三轮 → 一次连通）、名字生成器（种子 9、观察 6 个名字、生成 5 个）、
  指纹（每格内容 + 房间四边/门 + 走廊 + 连通隧道）。
- `baseline-export.js [out.json]` — 导出当前 `lib/` 的全量指纹。
- `baseline/before.json` — **改造前**对原始 `lib/` 导出的存档，作为对照基线，
  请勿覆盖。
- `compare.js` — 改造后的全量等价性检查：对 8 种生成器 × 种子 1/2/3，分别用
  「老调用（只 setSeed 全局 RNG，不传随机源）」和「独立随机源（clone 后按本层
  种子 setSeed，显式传入）」各生成一遍，与 `baseline/before.json` 逐项比对；
  同时覆盖名字生成器、Simplex 噪声、Color.randomize。
- `node-spec-check.js` — 在没有浏览器/puppeteer 的环境下，用 Node 复跑
  `tests/spec` 里与本次改动相关的断言（rng / dungeon / color）。
- `dist-check.cjs` — 对重新构建的 UMD 包 `dist/rot.js`（浏览器测试和
  package `main` 入口用的产物）做同样的全量指纹比对，确认发布产物与
  `baseline/before.json` 一致。

## 用法

```
node baseline-export.js            # 重新导出当前 lib 的指纹
node compare.js                    # 全量等价性检查（退出码非 0 即有差异）
node node-spec-check.js            # 关键 spec 断言
node dist-check.cjs                # UMD dist 产物的全量等价性检查
```

仓库根目录的 `concurrency-check.mjs` 是服务器交错场景的端到端模拟：三个楼层
各自持有独立随机源，Cellular 的迭代与另外两个地牢生成器按帧交错，期间还持续
消耗全局 RNG，最终把每张图的指纹和单独生成时并排打印。

## 如何得到独立随机源

顶层 `ROT.RNG` 仍是全局单例（老代码行为不变）。需要独立随机源时：

```js
let rng = ROT.RNG.clone();   // 或：import { RNG } from "rot-js/lib/rng.js"; new RNG();
rng.setSeed(levelSeed);
let gen = new ROT.Map.Digger(w, h, options, rng);
```

各构造函数的随机源参数位置：

| API | 随机源参数位置 |
| --- | --- |
| `Map.Arena` | 不使用随机数 |
| `Map.Digger / Uniform / Rogue / Cellular` | 第 4 参 `(w, h, options, rng)` |
| `Map.DividedMaze / EllerMaze` | 第 3 参 `(w, h, rng)` |
| `Map.IceyMaze` | 第 4 参 `(w, h, regularity, rng)` |
| `StringGenerator` | 第 2 参 `(options, rng)` |
| `Noise.Simplex` | 第 2 参 `(gradients, rng)` |
| `Color.randomize` | 第 3 参 `(color, diff, rng)` |

所有随机源参数都可选；不传时默认使用全局 `ROT.RNG`，与改造前逐格一致。
