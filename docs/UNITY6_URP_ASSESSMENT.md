# 《星界裂隙：萬象紛爭》正式引擎遷移評估：Three.js Web → Unity 6 + URP

> 原則：保留現有 `aether-rift-moba` Web 版可玩專案不動，若確認邁向正式 PC / iOS / Android 商業級手遊，於獨立資料夾（如 `aether-rift-unity6/`）建立原型驗證，絕不直接推倒重做。

---

## 1. 為什麼正式 PC／手機遊戲應評估遷移至 Unity 6 + URP？

| 面向 | Three.js (目前 Web 版) | Unity 6 + URP (正式引擎方向) |
| :--- | :--- | :--- |
| **渲染畫質與管線** | 手動組裝陰影、PBR 與後製；無內建光照貼圖 (Lightmapping)、反射探針與 Decal 系統。 | 原生 **URP Forward+ / Render Graph**、烘焙 Lightmap + Light Probes、真實水面 Shader Graph、選擇性 Bloom、Screen-Space AO，輕鬆逼近《傳說對決》與《英雄聯盟》畫質。 |
| **手機效能與發熱** | 瀏覽器 JS GC 與單執行緒限制，同屏多英雄＋大量粒子容易掉幀。 | **IL2CPP 原生編譯 + SRP Batcher + GPU Instancing + Addressables 串流**，中階手機可穩跑 60 FPS，PC 1080p 輕鬆 120+ FPS。 |
| **角色動畫系統** | `AnimationMixer` 基礎混合，缺少狀態機、上半身遮罩與根運動工具。 | **Animator Controller + Avatar Mask（邊跑邊砍）+ Animation Rigging + Timeline 技能演出**。 |
| **美術資產相容性** | 直接使用目前管線輸出的 `.glb` 模型與 PBR 貼圖。 | **100% 無縫複用同一批 Blender 輸出的 `.glb` / `.fbx`、PBR 貼圖、角色立繪與技能圖示**（零重工）。 |
| **多人連線與上架** | 需自行封裝 WebRTC / WebSocket 同步與 Capacitor 打包。 | 原生 **Netcode for GameObjects / FishNet / 狀態同步或幀同步**，一鍵輸出 Android (AAB)、iOS (Xcode) 與 Windows/Steam。 |

---

## 2. 零浪費資產複用策略（Web 與 Unity 6 共用同一套免費生產管線）

目前的 **ComfyUI (Qwen 2.1 + Hunyuan3D 2 Mini) → Blender 4.5 LTS (Clean Mesh + UV + PBR + Armature + 5 Animations)** 生產管線所產出的每一份資產，都能直接服務兩邊：
- `assets/models/*.glb`：Web (Three.js `GLTFLoader`) 與 Unity 6 (`glTFast` 官方套件) 皆原生支援。
- `assets/textures/*_albedo.png` / `*_orm.png` / `*_emissive.png`：直接對應 URP Lit Shader。
- `assets/portraits/*.png` 與 `src/data/heroes.js` / `items.js`：資料可一鍵轉出 JSON，由 Unity 6 `ScriptableObject` 批次匯入。

---

## 3. 建議漸進式遷移里程碑（不中斷現有版本）

1. **階段 A（目前執行中）**：在 `aether-rift-moba` 完成高品質可玩 3D 戰場（真實 GLB 模型＋動作＋PBR 地圖＋完整 UI＋1080p 60FPS 驗收），並持續擴展至 20 位英雄。
2. **階段 B（獨立 Unity 6 + URP 驗證原型）**：於 `aether-rift-unity6/` 建立 Unity 6000.x URP 3D 專案，安裝 `com.unity.cloud.gltfast`、`Input System`、`Cinemachine`，直接導入同一套中路地圖與凌辰／零號 `.glb`，驗證：
   - URP Baked GI + 實時角色陰影 + Shader Graph 河道水面
   - Avatar Mask 上半身攻擊混合與 VFX Graph 劍氣／萬劍歸宗特效
   - Android 實機 60 FPS 與發熱測試
3. **階段 C（全面切換）**：驗證達標後，將 `heroes.json`、`items.json` 與戰鬥數值邏輯遷移至 C#，並接入多人連線大廳。
