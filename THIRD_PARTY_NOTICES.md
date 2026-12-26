# 依赖与媒体来源清单

本清单用于发布审核。各组件适用其自身的条款，发布人应按实际构建版本核对并补充必要的许可与通知。

| 项目 | 用途与发布检查 |
| --- | --- |
| [Microsoft Edge WebView2 SDK](https://www.nuget.org/packages/Microsoft.Web.WebView2/) | Windows 窗口渲染。编译会嵌入 Core、WinForms 与 x64 Loader。按使用版本核对 SDK 许可和再分发文件清单。 |
| .NET Framework、Windows SQLite、Windows 凭据管理器 | 由操作系统或本机运行环境提供。 |
| Playwright、Chrome | 本地界面测试使用，源码包未包含这些程序。 |
| ui/sample.wav、ui/sample.js、sample.ps1 | 校园对话示例包含语音合成输出。检查实际语音引擎的再分发条件，必要时改用自行录制的音频并更新句子时间戳。 |
| brand.png、ui/logo.png、ui/forest.png、ui/icons.js | 应用图标、首页背景和界面图形，发布前确认来源与适用授权。 |
| ui/catalog.js | 收录站点链接和分段索引。音频来源为 [南京大学站点](https://eol.nju.edu.cn/cet6/) 和 [EDUaah](https://www.eduaah.com/)，原文来自 [第三方整理站点](https://jlshdsdk.github.io/cet6/)。源码包不附带真题音频或整套原文。 |

在软件中标示来源不代表已取得音频、试题、译文或其他内容的再分发许可。请勿将个人缓存及离线资源包作为项目附件公开发布。
