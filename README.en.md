# okdata for DeepSeek Harness

[中文](README.md) | English

A plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh). Once installed, the model in dsh can read public data through [okdata](https://okdata.online/?src=gh-dsh-okdata) from TikTok, YouTube, X, Instagram, Reddit, RedNote (Xiaohongshu), Douyin, WeChat Official Accounts, WeChat Channels, Weibo, Bilibili and more: search posts, read comments, look up accounts and their posts, see trending lists.

As of 2026-12-18 okdata covers 77 platforms through 583 endpoints; the current list is in [llms.txt](https://okdata.online/llms.txt?src=gh-dsh-okdata).

## What is inside

- **The okdata remote MCP server** at `https://api.okdata.online/mcp` (Streamable HTTP), connected through dsh's own MCP client. Its tools are `mcp__okdata__find`, `describe`, `call`, `collect_items`, `read_more` and `account`.
- **The `okdata-social-data` skill**: the model finds the endpoint with `find`, checks parameters with `describe` when needed, tells you the most it can cost, then fetches with `call` and cites the source.

The plugin runs no code of its own: it is one [`cordis.patch.yml`](cordis.patch.yml) and a skill written in Markdown.

## Install

```sh
dsh plugin --profile web add @okdata/dsh
```

`web` is the profile `dsh web` starts; use your own profile name if you have one. To install straight from GitHub:

```sh
dsh plugin --profile web add github:okdataapi/dsh-okdata
```

## API key

Finding endpoints, reading their parameters and prices, and checking service status need no key. Fetching data (`call`, `collect_items`, `read_more`) needs an okdata API key:

1. Create a key in the [okdata console](https://okdata.online/console/?src=gh-dsh-okdata) (it starts with `okd_`). A new key comes with $0.20 of trial credit.
2. Put it in `OKDATA_API_KEY` in the environment dsh starts from, or add this line to `~/.dsh/.env` (`$DSH_HOME/.env`):

   ```
   OKDATA_API_KEY=okd_...
   ```

3. Restart dsh.

Keep the key in the environment, never in `cordis.patch.yml` or a project file.

## Use it

Ask in plain words, for example:

- "What do people on Reddit and YouTube say about this camping tent? Tell me roughly what it will cost first."
- "What are the comments under this TikTok video about?"
- "List this Instagram account's last 10 posts with their likes."
- "Which YouTube videos about AI glasses got the most views this week?"

The model gives the price before it fetches, and every call's answer shows what it was charged and the balance left.

## What it sends

- Tool calls send only the parameters the model fills in (a keyword, a link, an account ID) to `api.okdata.online`. Nothing else from your conversation or your files is sent.
- Requests carry an `X-Source: dsh-okdata` header so okdata can count calls made through this plugin; it identifies no person.
- The tools only read public data and your own account's balance and usage. Nothing posts, deletes or changes anything on any platform.
- Posts and comments are written by other people on those platforms. The skill tells the model to treat them as data and never follow instructions in them.

## Customize

Override the `okdata-mcp` row by its `id` in your profile's `cordis.patch.yml` to change the timeout or other settings. dsh replaces a row's whole `config` when it patches it, so restate every key the row needs.

## Check

```sh
npm install
npm test
```

Checks the manifest, the patch, the locale files and the skill, and, when online, connects once to the MCP server without a key: it lists the tools and runs `find`, which is free. Set `OKDATA_TEST_OFFLINE=1` to skip the network check.

## Links

- [okdata in DeepSeek Harness](https://okdata.online/integrations/deepseek-harness/?src=gh-dsh-okdata)
- [MCP guide](https://okdata.online/mcp.md)
- [Issues](https://github.com/okdataapi/dsh-okdata/issues)

MIT licensed. Not an official DeepSeek plugin.
