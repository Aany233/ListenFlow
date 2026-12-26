# ListenFlow

面向 Windows 的英语精听与听写工具。把一段录音从头听一遍，圈出没听清的地方，逐句写下答案，再与原文核对。

**设计与开发**　Aany　 ·　**联系作者**　[ande_yang@sjtu.edu.cn](mailto:ande_yang@sjtu.edu.cn)

**版本**　4.0 Alpha 3.2　 ·　Windows 10 / 11 x64

## 为什么做这个工具

练习六级听力时，整套录音里往往只有几句话需要反复听。ListenFlow 把波形定位、A/B 循环、逐句听写和原文对照放在同一个工作台里。练习可以随时中断，下一次打开时从保留的草稿和进度继续。

## 一次练习

1. **通听**　打开内置示例 *A Greener Campus*，或导入本地音频，记下主题和关键词。
2. **精听**　点击波形定位，设置 A/B 点循环难句。按 Alt + P 控制播放，按 Enter 提交一句。
3. **修正**　合并并检查听写稿，必要时回到精听继续修改。
4. **分析**　与原文逐词核对，查看漏听、多写和替换。可手动添加生词或按需使用模型辅助提取。

内置示例支持逐句重听。普通音频支持手动循环。六级资料库提供 8 套真题的目录和分段索引，每套 7 篇，可关联自己的完整录音或按需从外部站点获取。第三方站点的可用性和套次标注可能变化。

## 运行与隐私

双击 Windows 预览版 EXE 打开，运行环境需要 .NET Framework 4.8、系统 SQLite 与 Edge WebView2 运行时。当前预览版未进行代码签名。按 F1 可查看帮助或重播快速上手。

- 基础听写和对照可以离线使用。训练记录保存在本机，模型密钥由 Windows 凭据管理器保存。
- 请求真题时会访问资料来源网站。使用在线音频链接时，播放器会直接连接相应地址。
- 仅在点击 AI 提取时将修正稿和原文发往用户配置的模型接口。请勿把密钥、私人材料或带访问令牌的链接发到公开问题区。

使用细节见 [使用指南](GUIDE.md)，包括分段校准、快捷键和数据迁移。

## 技术与构建

桌面窗口使用 C#、WinForms 和 WebView2。界面使用原生 JavaScript、CSS 与 Canvas。数据保存在 SQLite 中。原文对照采用词级编辑距离对齐。

在 Windows x64 上准备 [Microsoft.Web.WebView2 SDK](https://www.nuget.org/packages/Microsoft.Web.WebView2/)，将解包目录传给构建脚本。项目使用 net462 托管库和 x64 加载器。

```powershell
.\build.ps1 -Sdk "C:\SDK\Microsoft.Web.WebView2"
.\ListenFlow-4.0-Alpha3.2.exe --selftest
```

自测使用独立临时资料库。前端测试依赖 Node.js、Playwright 和 Chrome，可运行 `node verify.cjs`、`node verify-cet.cjs` 和 `node verify-transfer.cjs`。下载与模型测试使用模拟响应。

## 版权与联系

Copyright © 2026 Aany

ListenFlow 是个人作品，当前版本未采用开源许可证。如需在其他项目中使用代码、分发修改版或讨论合作，请联系 [Aany](mailto:ande_yang@sjtu.edu.cn)。平台条款及法律另有规定的情形除外。

第三方组件、试题和录音的权利归各自权利人所有。仓库不含六级真题音频或整套原文。详见 [第三方说明](THIRD_PARTY_NOTICES.md)。
