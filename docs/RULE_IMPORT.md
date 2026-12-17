# 规则快速添加与表格导入

本功能位于 **订阅** 页面：对任意配置卡片右键 → **编辑规则**，规则编辑器上方提供“快速添加”区域。

## 1. 手动添加网站

在“网站、域名或 IP”输入框中填写：

- `example.com`
- `https://example.com/path`
- `sub.example.com`
- `1.2.3.4` 或 `1.2.3.0/24`

选择是否“同时匹配子域名”和要使用的代理策略，点击“添加网站规则”。下方会实时预览将要写入的规则，保存后生效。

- 普通域名关闭“同时匹配子域名”时生成精确的 `DOMAIN` 规则。
- 开启“同时匹配子域名”时生成 `DOMAIN-SUFFIX` 规则，覆盖该域名及其子域名。
- IPv4 使用 `IP-CIDR`，IPv6 使用 `IP-CIDR6`，网段会保留 CIDR 前缀并附带 `no-resolve`。
- 保存前规则只存在于编辑器草稿中；点击“保存”后写入配置并应用到 Clash 核心。

## 2. 从运行中的程序添加

点击“从运行中的程序添加”，在弹出的列表中选择进程。列表会展示进程名及其可执行文件路径，默认添加 `PROCESS-NAME` 规则；打开按完整路径匹配后生成 `PROCESS-PATH` 规则。常见游戏或桌面客户端可以直接按进程名匹配，避免把其他流量误走代理。

## 3. 导入表格/规则文件

支持 `.xlsx`、`.csv`、`.tsv`、`.txt`，导入前会显示预览、重复项数量和无法识别的行。

### 最简单的表格

| 网站 |
| --- |
| example.com |
| https://www.google.com |
| 1.2.3.4 |

如果没有“策略”列，使用界面上方当前选择的代理策略。

### 带规则类型和策略

| 规则类型 | 目标 | 策略 |
| --- | --- | --- |
| DOMAIN-SUFFIX | example.com | 节点选择 |
| DOMAIN-SUFFIX | google.com | 自动选择 |
| IP-CIDR | 1.2.3.0/24 | DIRECT |
| PROCESS-NAME | game.exe | 节点选择 |

表头支持中英文列名，如 `域名/网站/URL/规则`、`策略/代理`、`类型/规则类型`。也可以直接粘贴或导入完整规则文本：

```text
DOMAIN-SUFFIX,example.com,节点选择
DOMAIN-SUFFIX,google.com,节点选择
MATCH,节点选择
```

注意：

- `.xlsx` 只读取第一个工作表。
- 旧版 `.xls` 不受支持，请先另存为 `.xlsx` 或 `.csv`。
- 文件中与已有规则完全相同的项会自动去重。
- 有错误的行会在预览中列出，不影响其他有效行导入。
- 导入后仍可逐条编辑、拖拽调整优先级或删除，点击“保存”后生效。

## 4. 导出规则

规则编辑器右上角的“导出规则”按钮提供两种导出格式，导出前不会修改当前配置，仍需点击“保存”才会应用草稿中的改动：

- **导出生效规则 (.txt)**：按当前优先级输出 `prepend + 未被删除的原规则 + append` 的最终生效规则，每行一条。该文件可直接通过“导入表格 / 规则文件”再次导入。
- **导出规则配置 (.yaml)**：导出发送编辑器当前草稿中的 `prepend`、`append`、`delete` 序列配置，适合备份或迁移到其他配置文件。高级（YAML）模式下导出当前编辑的 YAML 文本。

两种格式都会打开系统“另存为”对话框，默认文件名带时间戳（例如 `clash-rules-20261217-1705.txt`）。该导出保存的是编辑器草稿，不是 Clash 合并后包含所有外部配置的完整运行时配置。

## 5. 一键添加常用被墙网站

“一键添加常用被墙网站”会批量加入常见站点的 `DOMAIN-SUFFIX` 规则（含子域名），例如 Google、YouTube、Facebook、X/Twitter、Instagram、WhatsApp、Telegram、Wikipedia、Reddit 等。添加后可继续在列表中编辑或删除不需要的项，再保存。

## 6. 构建说明

本项目为 Clash Verge Rev v2.6.0 的独立增强分支。Windows 安装包可按上游流程使用 Tauri CLI 构建：

```bash
pnpm install --frozen-lockfile
pnpm run web:build
pnpm exec tauri build --bundles nsis
```

构建前需准备 Rust 工具链、Visual Studio Build Tools、NSIS 及核心 sidecar（具体版本见上游 `scripts/prebuild.mjs` 和 `package.json`）。
