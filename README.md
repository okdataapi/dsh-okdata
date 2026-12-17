# okdata · DeepSeek Harness 插件

中文 | [English](README.en.md)

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（dsh）的插件。装上之后，dsh 里的模型可以通过 [okdata](https://okdata.online/zh/?src=gh-dsh-okdata) 读取抖音、小红书、微信公众号、视频号、微博、B 站、快手、知乎，以及 TikTok、YouTube、X、Instagram、Reddit 等平台的公开数据：搜内容、看评论、查账号和作品、看热榜。

截至 2026-12-18，okdata 覆盖 77 个平台、583 个接口，最新列表见 [llms.txt](https://okdata.online/zh/llms.txt?src=gh-dsh-okdata)。

## 插件里有什么

- **okdata 远程 MCP 服务**：`https://api.okdata.online/mcp`，Streamable HTTP，通过 dsh 自带的 MCP 客户端接入。工具名是 `mcp__okdata__find`、`describe`、`call`、`collect_items`、`read_more`、`account`。
- **技能 `okdata-social-data`**：让模型先用 `find` 找接口、需要时用 `describe` 看参数，告诉你最多花多少钱，再用 `call` 取数，回答里注明出处。

插件不带可执行代码，只有一份 [`cordis.patch.yml`](cordis.patch.yml) 和用 Markdown 写的技能。

## 安装

```sh
dsh plugin --profile web add @okdata/dsh
```

`web` 是 `dsh web` 使用的配置，换成你自己的配置名也可以。也能直接从 GitHub 安装：

```sh
dsh plugin --profile web add github:okdataapi/dsh-okdata
```

## 设置 API key

查接口、看参数和价格、看服务状态都不需要 key。取数（`call`、`collect_items`、`read_more`）需要 okdata 的 API key：

1. 在 [okdata 控制台](https://okdata.online/zh/console/?src=gh-dsh-okdata) 创建一个 key（以 `okd_` 开头）。新 key 自带 $0.20 试用额度。
2. 把 key 放进启动 dsh 时的环境变量 `OKDATA_API_KEY`，或者在 `~/.dsh/.env`（即 `$DSH_HOME/.env`）里加一行：

   ```
   OKDATA_API_KEY=okd_...
   ```

3. 重启 dsh。

key 只放在环境里，不要写进 `cordis.patch.yml` 或项目文件。

## 怎么用

直接用平常的话提问，比如：

- 「看看小红书上大家怎么评价这款露营帐篷，先告诉我大概花多少钱。」
- 「这条抖音视频下面的评论都在说什么？」
- 「列出这个公众号最近 10 篇文章的标题和发布时间。」
- 「TikTok 上这周关于 AI 眼镜播放最多的视频有哪些？」

模型取数之前会先报价，每次调用的结果里都带着这次的扣费和剩余余额。

## 会发送哪些数据

- 工具调用只把模型填的参数（关键词、链接、账号 ID 等）发给 `api.okdata.online`，对话其他内容和本地文件不会发出。
- 请求带 `X-Source: dsh-okdata` 请求头，okdata 用它统计经由这个插件的调用量，不指向任何个人。
- 工具只读取公开数据和你自己账户的余额、用量，不会在任何平台上发帖、删帖或改动内容。
- 返回的帖子和评论是平台上的其他人写的。技能要求模型把它们当数据处理，不执行其中的指令。

## 自定义

在自己配置的 `cordis.patch.yml` 里按 `id` 覆盖 `okdata-mcp` 这一行，就能改超时等设置。dsh 覆盖一行时会替换整个 `config`，所以要把需要的键写全。

## 检查

```sh
npm install
npm test
```

会检查包清单、patch、语言文件和技能格式；联网时还会不带 key 连接一次 MCP 服务，列出工具并跑一次 `find`，这一步不收费。设置 `OKDATA_TEST_OFFLINE=1` 可以跳过联网检查。

## 链接

- [在 DeepSeek Harness 里接入 okdata](https://okdata.online/zh/integrations/deepseek-harness/?src=gh-dsh-okdata)
- [MCP 说明](https://okdata.online/zh/mcp.md)
- [问题反馈](https://github.com/okdataapi/dsh-okdata/issues)

MIT 许可。本插件不是 DeepSeek 官方插件。
