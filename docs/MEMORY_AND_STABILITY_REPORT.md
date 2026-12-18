# 《末日方舟》第一部 · 内存占用与长程稳定性报告 (MEMORY_AND_STABILITY_REPORT.md)

---

## 一、内存控制与防泄漏策略

1. **首屏零冗余剧本/测试驻留**：未触发的章节正文字典（`CH_02`–`CH_09`）与 5 套测试脚本（`101.9 KB`）在首屏完全不加载，避免初始化阶段无谓分配大量 AST/对象节点。
2. **人物立绘 LRU 缓存裁剪**：`enterChapter()` 与 `loadSave()` 切章或读档时自动调用 `characterManager.pruneUnusedAssetCache(12)`，仅保留最近使用的立绘实例与解码纹理，防止九章全程游玩后 WebP 解码缓存无限堆积。
3. **音频解码缓冲清理**：
   - `AudioAssetLoader.ts` 移除 `decodeAudioData(arrayBuffer.slice(0))` 中多余的整段 `ArrayBuffer` 浅拷贝（每次解码立省 `~4.1 MB` 瞬时峰值内存）。
   - `enterChapter()` 与 `loadSave()` 调用 `audioManager.pruneUnusedAssets(4)`，在维持引用计数保护的前提下释放已不再播放的旧 BGM 缓冲。
4. **rAF / 定时器生命周期收敛**：`CameraManager` 与 `SceneManager` 空闲停帧；`DialogueBox` 局部订阅在组件卸载时立即解绑。

---

## 二、多章节连续切换 + 全测试模式内存压测（CDP `Performance.getMetrics` + 主动 GC 实测）

| 压测阶段节点 | `JSHeapUsedSize` | `JSHeapTotalSize` | DOM 节点数 | 页面 `<img>` 数 | Layout 累计 | Style Recalc 累计 |
|---|---|---|---|---|---|---|
| `main_menu`（启动态） | **`2.02 MB`** | `2.75 MB` | `132` | `1` | `5` | `17` |
| `ch01`（开始游戏进第1章） | **`2.60 MB`** | `3.25 MB` | `217` | `1` | `25` | `36` |
| `after_5_test_modes`（连续进出 5 套测试并退出） | **`3.53 MB`** | `4.25 MB` | `219` | `1` | `118` | `222` |
| `after_第二章`（跳转第2章） | **`3.55 MB`** | `4.00 MB` | `345` | `9` | `122` | `240` |
| `after_第四章`（跳转第4章） | **`3.57 MB`** | `4.00 MB` | `345` | `9` | `124` | `256` |
| `after_第六章`（跳转第6章） | **`3.59 MB`** | `4.00 MB` | `345` | `9` | `126` | `272` |
| `after_第八章`（跳转第8章） | **`3.61 MB`** | `4.00 MB` | `345` | `9` | `128` | `288` |
| `after_第九章`（跳转第9章） | **`3.62 MB`** | `4.00 MB` | `345` | `9` | `130` | `302` |

### 关键结论
- **基线 vs 优化后对比**（60 步推进后 `performance.memory` 粗粒度读数）：`13.64 MB` → **`9.54 MB`（-30.1%）**。
- **跨五章连续跳转泄漏检测**：从 `after_第二章`（`3.55 MB`）连续切换至 `after_第九章`（`3.62 MB`），经历 5 次全章场景/立绘/剧本重载，JS 堆增量仅 **`+0.07 MB`**，DOM 节点数严格稳定在 **`345` 个**、活跃 `<img>` 严格稳定在 **`9` 个**，未见任何 DOM 或闭包泄漏。
- **错误与异常零容忍**：全流程压测中 `console.error = 0`、`runtimeExceptions = 0`、`failedUrls (HTTP >= 400) = 0`。
- **长时间真机挂机验证**（如连续游玩 1 小时以上真机 GPU 纹理内存）：**`尚未实机验证`**。
