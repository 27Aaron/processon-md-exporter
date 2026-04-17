# ProcessOn Markdown Exporter

一键将 ProcessOn 思维导图和流程图导出为 Markdown 文件的浏览器扩展。

## 支持的图表类型

| 图表类型 | 导出格式                  |
| -------- | ------------------------- |
| 思维导图 | Markdown 列表（嵌套缩进） |
| 流程图   | Mermaid flowchart 代码块  |

## 安装

1. 前往 [Releases](https://github.com/27Aaron/processon-md-exporter/releases) 下载最新版本的 `.zip` 文件
2. 解压下载的文件
3. 打开 Chrome，访问 `chrome://extensions/`
4. 开启右上角「开发者模式」
5. 点击「加载已解压的扩展程序」，选择解压后的目录

## 使用方法

1. 在浏览器中打开 ProcessOn 分享链接（`processon.com/view/link/...`）
2. 点击工具栏中的扩展图标
3. 点击「导出为 Markdown」按钮
4. 选择保存位置，完成下载

## 导出示例

### 思维导图 → Markdown

```
# 项目规划

- 需求分析
  - 用户调研
  - 竞品分析 `优先`
- 技术方案
  - 架构设计
  - 技术选型
```

### 流程图 → Mermaid

````markdown
# 审批流程

```mermaid
flowchart TD
    N0[提交申请] --> N1{审批}
    N1 -->|通过| N2(执行)
    N1 -->|驳回| N0
```
````

## 技术细节

- **Manifest V3**：使用 Service Worker 替代 Background Page
- **非标准 JSON 处理**：ProcessOn API 返回的 `def` 字段包含未加引号的 key、尾逗号、`undefined` 值，`parseLooseJSON` 会自动修复
- **HTML 实体解码**：利用页面 DOM 的 `textarea.innerHTML` 进行解码，确保中文和特殊字符正确输出
- **流程图形状识别**：根据 shape title 中的关键词匹配 Mermaid 语法（菱形、圆角矩形、圆形等）

## 权限说明

| 权限               | 用途                       |
| ------------------ | -------------------------- |
| `activeTab`        | 获取当前标签页信息         |
| `downloads`        | 触发文件下载               |
| `host_permissions` | 仅访问 `processon.com` API |
