# 字体与图片维护

网站直接使用仓库中的静态文件。以下脚本用于更新生产素材。

## 字体

准备 Python 3、fontTools 与 brotli。将原始字体保存到项目内的 `.work/tmp/font-source/`。

| 文件 | 上游 |
| --- | --- |
| `song.ttf` | [思源宋体 Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc) |
| `hei.ttf` | [思源黑体 Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc) |
| `latin.ttf`、`italic.ttf` | [Cormorant Garamond 常规与斜体](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond) |
| `type.ttf` | [Courier Prime Regular](https://github.com/google/fonts/tree/main/ofl/courierprime) |
| `hand.ttf` | [LXGW WenKai Regular](https://github.com/lxgw/LxgwWenKai/tree/main/fonts/TTF) |

更新页面文案、3D 招牌或阅读器批注后，在仓库根目录重新生成字体。公开目录只包含 WOFF2 子集与 OFL 授权文件。

```powershell
$env:TEMP = (Resolve-Path .work/tmp).Path
$env:TMP = $env:TEMP
$env:PYTHONDONTWRITEBYTECODE = "1"
python tools/subset-fonts.py
```

宋体正文子集涵盖当前小说、站内文案和 GB2312 一级汉字中的 3500 个常用字。黑体集中覆盖界面文字，文楷覆盖签名和批注。

## 图片

只需更新社交分享图、封面或 AVIF 版本之一时，指定对应参数。换新封面时保留未缩放的 WebP 原图。优化器按源图分辨率输出，最高档不会放大原图。

```powershell
$env:TEMP = (Resolve-Path .work/tmp).Path
$env:TMP = $env:TEMP
$env:npm_config_cache = (Resolve-Path .work/cache).Path
npm install --prefix tools
node tools/optimize-images.mjs --covers --brand
node tools/optimize-images.mjs --images
```

如果只更新了阅读器图片，可以把已有 WebP 保留在 `assets/`，再运行 `--images` 生成同名 AVIF。网站的 `picture` 元素使用 WebP 作为回退。
## 3D 运行文件

修改 stage.js、surfaces.js、interior.js、shop.js 或 room.js 后，运行 `npm --prefix tools run build:tour`，更新提交到仓库的场景压缩文件。该命令也会从本地 Three.js 源码生成合并压缩版，保留原许可声明。

若使用已有的 esbuild，可将 `MIKKAUO_ESBUILD` 设置为模块路径。网站直接使用生成结果，无需在 Cloudflare 上安装 Node 依赖。
